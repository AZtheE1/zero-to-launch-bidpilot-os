import { GoogleGenAI } from '@google/genai';
import { MODEL_SLOTS, estimateCostUsd, estimateTokens } from './config/models.ts';
import { appendAuditLog, appendErrorLog, sha256, type DataStore } from './store.ts';

export interface GatewayRequest<T> {
  store: DataStore;
  sessionId: string;
  actorRole: string;
  agent: 'IntakeAgent' | 'DraftAgent';
  promptVersion: string;
  preferredSlot: 'small' | 'strong';
  systemInstruction: string;
  inputText: string;
  jsonSchema: Record<string, unknown>;
  validate: (parsed: unknown) => T | null;
  fallback: () => T;
  bypassRateLimit?: boolean;
  forceFallback?: boolean;
}

export interface GatewayResult<T> {
  ok: boolean;
  data: T;
  source: 'ai' | 'fallback';
  model: string;
  status: 'valid' | 'fallback' | 'blocked';
  warnings: string[];
  latency_ms: number;
  run_id: string;
}

const TIMEOUT_MS = 10_000;
const CIRCUIT_FAILURE_THRESHOLD = 3;
const CIRCUIT_OPEN_MS = 60_000;

let consecutiveFailures = 0;
let circuitOpenUntil = 0;
const sessionCalls = new Map<string, number[]>();

let cachedClient: GoogleGenAI | null = null;
let cachedKey: string | undefined;

function getClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') return null;
  if (cachedClient && cachedKey === key) return cachedClient;
  cachedKey = key;
  cachedClient = new GoogleGenAI({
    apiKey: key,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
  return cachedClient;
}

export function isAiAvailable(store: DataStore): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY' && !store.config.kill_switch);
}

export function getCircuitState() {
  return {
    consecutive_failures: consecutiveFailures,
    circuit_open: Date.now() < circuitOpenUntil,
    circuit_open_until: circuitOpenUntil > Date.now() ? new Date(circuitOpenUntil).toISOString() : null,
  };
}

function checkRateLimit(sessionId: string, maxPerHour: number): boolean {
  const now = Date.now();
  const windowStart = now - 3_600_000;
  const timestamps = (sessionCalls.get(sessionId) ?? []).filter((t) => t > windowStart);
  if (timestamps.length >= maxPerHour) {
    sessionCalls.set(sessionId, timestamps);
    return false;
  }
  timestamps.push(now);
  sessionCalls.set(sessionId, timestamps);
  return true;
}

async function callSingleModel<T>(
  client: GoogleGenAI,
  model: string,
  req: GatewayRequest<T>,
): Promise<{ parsed: T; tokensIn: number; tokensOut: number; rawOut: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const callPromise = client.interactions.create({
      model,
      input: req.inputText,
      system_instruction: req.systemInstruction,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: req.jsonSchema,
      },
    });
    const timeoutPromise = new Promise<never>((_, reject) => {
      controller.signal.addEventListener('abort', () => reject(new Error(`Model timeout after ${TIMEOUT_MS}ms`)), {
        once: true,
      });
    });
    const interaction = await Promise.race([callPromise, timeoutPromise]);
    const rawOut = interaction.output_text?.trim() ?? '';
    if (!rawOut) {
      throw new Error('Model returned empty JSON text');
    }
    const json = JSON.parse(rawOut) as unknown;
    const validated = req.validate(json);
    if (validated === null) {
      throw new Error('Model JSON failed server schema validation');
    }
    const tokensIn = estimateTokens(req.systemInstruction + req.inputText);
    const tokensOut = estimateTokens(rawOut);
    return { parsed: validated, tokensIn, tokensOut, rawOut };
  } finally {
    clearTimeout(timer);
  }
}

function recordRun(
  store: DataStore,
  params: {
    agent: string;
    promptVersion: string;
    model: string;
    tokensIn: number;
    tokensOut: number;
    latencyMs: number;
    status: 'valid' | 'fallback' | 'blocked';
    inputHash: string;
    summary: string;
  },
): string {
  const id = `RUN-${String(store.ai_runs.length + 1).padStart(3, '0')}`;
  store.ai_runs.unshift({
    id,
    agent: params.agent,
    prompt_version: params.promptVersion,
    model: params.model,
    tokens_in: params.tokensIn,
    tokens_out: params.tokensOut,
    latency_ms: params.latencyMs,
    est_cost_usd: estimateCostUsd(params.model, params.tokensIn, params.tokensOut),
    status: params.status,
    input_hash: params.inputHash,
    summary: params.summary,
    created_at: new Date().toISOString(),
  });
  if (store.ai_runs.length > 200) {
    store.ai_runs.length = 200;
  }
  return id;
}

/**
 * Sole Gemini entry point. Enforces kill switch, 8,000-char cap, rate limit,
 * circuit breaker, JSON schema validation, cascade (strong -> small -> fallback),
 * and logs every execution to ai_runs (hashes only, never raw PII).
 */
export async function invokeModelGateway<T>(req: GatewayRequest<T>): Promise<GatewayResult<T>> {
  const start = Date.now();
  const inputHash = sha256(req.inputText).slice(0, 16);
  const warnings: string[] = [];

  if (req.inputText.length > req.store.config.max_input_chars) {
    const data = req.fallback();
    const latency = Date.now() - start;
    const runId = recordRun(req.store, {
      agent: req.agent,
      promptVersion: req.promptVersion,
      model: 'fallback',
      tokensIn: 0,
      tokensOut: 0,
      latencyMs: latency,
      status: 'blocked',
      inputHash,
      summary: `Blocked: input exceeded ${req.store.config.max_input_chars} chars`,
    });
    return {
      ok: false,
      data,
      source: 'fallback',
      model: 'fallback',
      status: 'blocked',
      warnings: [`Input exceeded ${req.store.config.max_input_chars} character cap.`],
      latency_ms: latency,
      run_id: runId,
    };
  }

  if (req.forceFallback || req.store.config.kill_switch) {
    if (req.store.config.kill_switch) {
      warnings.push('Admin AI kill switch is ON; deterministic fallback executed.');
    }
    const data = req.fallback();
    const latency = Date.now() - start;
    const runId = recordRun(req.store, {
      agent: req.agent,
      promptVersion: req.promptVersion,
      model: 'fallback',
      tokensIn: estimateTokens(req.inputText),
      tokensOut: estimateTokens(JSON.stringify(data)),
      latencyMs: latency,
      status: 'fallback',
      inputHash,
      summary: req.store.config.kill_switch ? 'Kill switch active (deterministic fallback)' : 'Deterministic fallback mode',
    });
    return { ok: true, data, source: 'fallback', model: 'fallback', status: 'fallback', warnings, latency_ms: latency, run_id: runId };
  }

  const client = getClient();
  if (!client) {
    warnings.push('AI key unavailable in runtime environment; deterministic fallback executed.');
    const data = req.fallback();
    const latency = Date.now() - start;
    const runId = recordRun(req.store, {
      agent: req.agent,
      promptVersion: req.promptVersion,
      model: 'fallback',
      tokensIn: estimateTokens(req.inputText),
      tokensOut: estimateTokens(JSON.stringify(data)),
      latencyMs: latency,
      status: 'fallback',
      inputHash,
      summary: 'Zero-AI mode (no GEMINI_API_KEY configured)',
    });
    return { ok: true, data, source: 'fallback', model: 'fallback', status: 'fallback', warnings, latency_ms: latency, run_id: runId };
  }

  if (Date.now() < circuitOpenUntil) {
    warnings.push('Circuit breaker open after repeated model errors; deterministic fallback executed.');
    const data = req.fallback();
    const latency = Date.now() - start;
    const runId = recordRun(req.store, {
      agent: req.agent,
      promptVersion: req.promptVersion,
      model: 'fallback',
      tokensIn: estimateTokens(req.inputText),
      tokensOut: estimateTokens(JSON.stringify(data)),
      latencyMs: latency,
      status: 'fallback',
      inputHash,
      summary: 'Circuit breaker open (deterministic fallback)',
    });
    return { ok: true, data, source: 'fallback', model: 'fallback', status: 'fallback', warnings, latency_ms: latency, run_id: runId };
  }

  if (!req.bypassRateLimit && !checkRateLimit(req.sessionId, req.store.config.rate_limit_per_hour)) {
    warnings.push(`Rate limit (${req.store.config.rate_limit_per_hour} AI calls/session/hr) reached; deterministic fallback executed.`);
    const data = req.fallback();
    const latency = Date.now() - start;
    const runId = recordRun(req.store, {
      agent: req.agent,
      promptVersion: req.promptVersion,
      model: 'fallback',
      tokensIn: 0,
      tokensOut: 0,
      latencyMs: latency,
      status: 'blocked',
      inputHash,
      summary: 'Session rate limit hit; served fallback',
    });
    return { ok: true, data, source: 'fallback', model: 'fallback', status: 'blocked', warnings, latency_ms: latency, run_id: runId };
  }

  const slotSequence: Array<'strong' | 'small'> =
    req.preferredSlot === 'strong' ? ['strong', 'small'] : ['small'];

  for (let i = 0; i < slotSequence.length; i++) {
    const slot = slotSequence[i];
    const model = MODEL_SLOTS[slot];
    try {
      const res = await callSingleModel(client, model, req);
      consecutiveFailures = 0;
      const latency = Date.now() - start;
      const runId = recordRun(req.store, {
        agent: req.agent,
        promptVersion: req.promptVersion,
        model,
        tokensIn: res.tokensIn,
        tokensOut: res.tokensOut,
        latencyMs: latency,
        status: 'valid',
        inputHash,
        summary: `${req.agent} succeeded via ${slot} slot`,
      });
      appendAuditLog(req.store, req.actorRole, 'ai_run', req.agent, runId, `Valid JSON output (${latency}ms)`);
      return {
        ok: true,
        data: res.parsed,
        source: 'ai',
        model,
        status: 'valid',
        warnings,
        latency_ms: latency,
        run_id: runId,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      warnings.push(`${slot} slot failed: ${msg}`);
      appendErrorLog(req.store, `/gateway/${req.agent}`, 'MODEL_ERROR', msg);
    }
  }

  consecutiveFailures += 1;
  if (consecutiveFailures >= CIRCUIT_FAILURE_THRESHOLD) {
    circuitOpenUntil = Date.now() + CIRCUIT_OPEN_MS;
    warnings.push('Circuit breaker tripped for 60s after repeated failures.');
  }

  const data = req.fallback();
  const latency = Date.now() - start;
  const runId = recordRun(req.store, {
    agent: req.agent,
    promptVersion: req.promptVersion,
    model: 'fallback',
    tokensIn: estimateTokens(req.inputText),
    tokensOut: estimateTokens(JSON.stringify(data)),
    latencyMs: latency,
    status: 'fallback',
    inputHash,
    summary: `Cascade exhausted -> deterministic fallback (${warnings[0] ?? 'error'})`,
  });
  return {
    ok: true,
    data,
    source: 'fallback',
    model: 'fallback',
    status: 'fallback',
    warnings,
    latency_ms: latency,
    run_id: runId,
  };
}
