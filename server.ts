import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  computeDaysRemaining,
  computeReadiness,
  sumBudgetMinor,
  verifyDraftCompliance,
} from './src/shared/domain.ts';
import type {
  CurrencyCode,
  MemoryScope,
  Opportunity,
  OpportunityStatus,
  Requirement,
  RequirementStatus,
  RequirementType,
} from './src/shared/types.ts';
import { attachDemoSession, getSession, isValidRole, requireRole, setSessionCookie } from './server/auth.ts';
import { runFullAuditSuite } from './server/auditRunner.ts';
import { getCircuitState, isAiAvailable } from './server/modelGateway.ts';
import { runDraftOrchestrator, runIntakeOrchestrator } from './server/orchestrator.ts';
import { matchKnowledgeEntries } from './server/rag.ts';
import {
  appendAuditLog,
  appendErrorLog,
  createSeedStore,
  recomputeAllOpportunities,
  recomputeOpportunity,
  rerunMatchAgentForOpenOpps,
  sha256,
} from './server/store.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number.parseInt(process.env.PORT || '3000', 10);
const APP_VERSION = '1.0.0';

let store = createSeedStore();

const app = express();
app.set('trust proxy', 1);

// Security headers & JSON cap (64kb)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});
app.use(express.json({ limit: '64kb' }));

// Auto-issue HttpOnly SameSite=Lax demo-session cookie (default role: reviewer)
app.use(attachDemoSession);

// Error handler for malformed / oversized JSON payloads
app.use((err: Error & { status?: number }, req: Request, res: Response, next: NextFunction) => {
  if (err && err.status === 413) {
    appendErrorLog(store, req.path, 'PAYLOAD_TOO_LARGE', 'Request exceeded 64kb JSON body limit');
    res.status(413).json({ error: 'Request payload exceeds 64kb limit.', code: 'PAYLOAD_TOO_LARGE' });
    return;
  }
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ error: 'Invalid JSON payload.', code: 'INVALID_JSON' });
    return;
  }
  next(err);
});

const api = express.Router();

// 1. Health & Session
api.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    version: APP_VERSION,
    ai_enabled: isAiAvailable(store),
    storage_mode: store.config.storage_mode,
    uptime_s: Math.floor((Date.now() - store.started_at_ms) / 1000),
  });
});

api.get('/session', (req, res) => {
  const session = getSession(req);
  res.json({
    role: session.role,
    ai_enabled: isAiAvailable(store),
    kill_switch: store.config.kill_switch,
    organization: store.organization,
  });
});

api.post('/session/role', (req, res) => {
  const { role } = req.body ?? {};
  if (!isValidRole(role)) {
    res.status(400).json({ error: 'Invalid role. Must be member, reviewer, or admin.', code: 'INVALID_ROLE' });
    return;
  }
  const current = getSession(req);
  const updated = { sid: current.sid, role };
  setSessionCookie(req, res, updated);
  appendAuditLog(store, current.role, 'role_switch', 'session', updated.sid.slice(0, 8), `Switched demo role to ${role}`);
  res.json({ role: updated.role });
});

// 2. Intake extraction (F1)
api.post('/intake/extract', async (req, res) => {
  const text = typeof req.body?.text === 'string' ? req.body.text : '';
  if (!text.trim()) {
    res.status(400).json({ error: 'Input RFP text cannot be empty.', code: 'EMPTY_INPUT' });
    return;
  }
  if (text.length > store.config.max_input_chars) {
    res.status(400).json({
      error: `Input exceeds maximum length of ${store.config.max_input_chars} characters (got ${text.length}).`,
      code: 'INPUT_TOO_LARGE',
    });
    return;
  }
  const session = getSession(req);
  const result = await runIntakeOrchestrator({
    store,
    sessionId: session.sid,
    actorRole: session.role,
    rawText: text,
  });
  res.json({
    ...result.data.extraction,
    source: result.source,
    warnings: result.warnings,
    content_hash: result.data.content_hash,
    duplicate_opp_id: result.data.duplicate_opp_id,
    pii_redacted: result.data.pii_redacted,
    matches_preview: result.data.matches_preview,
    risk_preview: result.data.risk_preview,
  });
});

// 3. Opportunities (F2, F6, F8)
api.get('/opportunities', (_req, res) => {
  recomputeAllOpportunities(store);
  const enriched = store.opportunities.map((opp) => {
    const reqs = store.requirements.filter((r) => r.opp_id === opp.id);
    const items = store.budget_items.filter((b) => b.opp_id === opp.id);
    const drafts = store.drafts.filter((d) => d.opp_id === opp.id);
    const addenda = store.addenda.filter((a) => a.opp_id === opp.id);
    const breakdown = computeReadiness(opp, reqs, items);
    return {
      ...opp,
      breakdown,
      req_count: reqs.length,
      mandatory_count: breakdown.mandatory_count,
      mandatory_approved: breakdown.mandatory_human_approved,
      stale_draft_count: drafts.filter((d) => d.status === 'stale_review').length,
      addenda_count: addenda.length,
    };
  });
  res.json({ opportunities: enriched, organization: store.organization });
});

api.post('/opportunities', (req, res) => {
  const session = getSession(req);
  const body = req.body ?? {};
  const title = typeof body.title === 'string' && body.title.trim() ? body.title.trim().slice(0, 140) : '';
  if (!title) {
    res.status(400).json({ error: 'Opportunity title is required.', code: 'MISSING_TITLE' });
    return;
  }
  const donor = typeof body.donor === 'string' && body.donor.trim() ? body.donor.trim().slice(0, 100) : 'Unspecified Donor';
  const currency: CurrencyCode | null = body.currency === 'USD' || body.currency === 'BDT' ? body.currency : null;
  let ceiling_minor: number | null = null;
  if (body.ceiling_minor !== null && body.ceiling_minor !== undefined) {
    if (!Number.isInteger(body.ceiling_minor) || body.ceiling_minor < 0) {
      res.status(400).json({ error: 'ceiling_minor must be a non-negative integer or null.', code: 'INVALID_MONEY' });
      return;
    }
    ceiling_minor = body.ceiling_minor;
  }

  let deadline_utc: string | null = null;
  if (typeof body.deadline_utc === 'string' && body.deadline_utc.trim()) {
    const rawDate = body.deadline_utc.includes('T') ? body.deadline_utc : `${body.deadline_utc}T12:00:00.000Z`;
    if (Number.isNaN(Date.parse(rawDate))) {
      res.status(400).json({ error: 'Invalid deadline_utc date.', code: 'INVALID_DATE' });
      return;
    }
    deadline_utc = new Date(rawDate).toISOString();
  }

  const nextNum = store.opportunities.reduce((max, o) => {
    const n = Number.parseInt(o.id.replace('OPP-', ''), 10);
    return Number.isFinite(n) && n > max ? n : max;
  }, 0) + 1;
  const oppId = `OPP-${String(nextNum).padStart(2, '0')}`;
  const nowIso = new Date().toISOString();

  const newOpp: Opportunity = {
    id: oppId,
    title,
    donor,
    ref_code: typeof body.ref_code === 'string' && body.ref_code.trim() ? body.ref_code.trim().slice(0, 40) : `BP-${nextNum}`,
    content_hash: typeof body.content_hash === 'string' && body.content_hash ? body.content_hash : sha256(`${oppId}:${title}:${nowIso}`),
    deadline_utc,
    clarification_deadline_utc: null,
    ceiling_minor,
    currency,
    status: 'draft',
    readiness_score: 0,
    go_no_go: 'REVIEW',
    has_conflict: Boolean(body.has_conflict),
    bid_security_flag: Boolean(body.bid_security_flag),
    gap_reason: null,
    version: 1,
    created_at: nowIso,
    updated_at: nowIso,
  };
  store.opportunities.unshift(newOpp);

  const reqInputs = Array.isArray(body.requirements) ? body.requirements : [];
  let reqSeq = store.requirements.reduce((max, r) => {
    const n = Number.parseInt(r.id.replace('REQ-', ''), 10);
    return Number.isFinite(n) && n > max ? n : max;
  }, 0);

  for (const [i, item] of reqInputs.entries()) {
    if (!item || typeof item !== 'object') continue;
    const text = typeof item.text === 'string' ? item.text.trim() : '';
    if (!text) continue;
    reqSeq += 1;
    const matched = matchKnowledgeEntries(text, store.knowledge_entries, 3);
    const type: RequirementType = item.type === 'mandatory' || item.type === 'scored' || item.type === 'info' ? item.type : 'info';
    const topScore = matched.matches[0]?.score ?? 0;
    const newReq: Requirement = {
      id: `REQ-${String(reqSeq).padStart(2, '0')}`,
      opp_id: oppId,
      clause_ref: typeof item.clause_ref === 'string' && item.clause_ref ? item.clause_ref : `C${i + 1}`,
      text,
      type,
      weight_pct: typeof item.weight_pct === 'number' && Number.isFinite(item.weight_pct) ? item.weight_pct : null,
      word_limit: typeof item.word_limit === 'number' && Number.isInteger(item.word_limit) ? item.word_limit : null,
      status: topScore >= 0.35 ? 'covered' : topScore >= 0.15 ? 'partial' : 'missing',
      kb_entry_ids: matched.matches.map((m) => m.entry.id),
      top_kb_score: topScore,
      owner_role: 'member',
      human_approved: false,
      approved_by: null,
      approved_at: null,
      stale: false,
      version: 1,
    };
    store.requirements.push(newReq);
  }

  const breakdown = recomputeOpportunity(store, oppId);
  appendAuditLog(store, session.role, 'create', 'opportunity', oppId, `Created "${title}" with ${reqInputs.length} clauses`);
  res.status(201).json({ opportunity: newOpp, breakdown });
});

api.get('/opportunities/:id', (req, res) => {
  const opp = store.opportunities.find((o) => o.id === req.params.id);
  if (!opp) {
    res.status(404).json({ error: `Opportunity ${req.params.id} not found.`, code: 'NOT_FOUND' });
    return;
  }
  const requirements = store.requirements.filter((r) => r.opp_id === opp.id);
  const budget_items = store.budget_items.filter((b) => b.opp_id === opp.id);
  const drafts = store.drafts.filter((d) => d.opp_id === opp.id);
  const comments = store.comments.filter((c) => c.opp_id === opp.id);
  const addenda = store.addenda.filter((a) => a.opp_id === opp.id);
  const breakdown = recomputeOpportunity(store, opp.id);

  res.json({
    opportunity: opp,
    breakdown,
    requirements,
    budget_items,
    drafts,
    comments,
    addenda,
  });
});

api.delete('/opportunities/:id', requireRole('reviewer', 'admin'), (req, res) => {
  const session = getSession(req);
  const idx = store.opportunities.findIndex((o) => o.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: `Opportunity ${req.params.id} not found.`, code: 'NOT_FOUND' });
    return;
  }
  const [removed] = store.opportunities.splice(idx, 1);
  store.requirements = store.requirements.filter((r) => r.opp_id !== removed.id);
  store.drafts = store.drafts.filter((d) => d.opp_id !== removed.id);
  store.budget_items = store.budget_items.filter((b) => b.opp_id !== removed.id);
  store.comments = store.comments.filter((c) => c.opp_id !== removed.id);
  store.addenda = store.addenda.filter((a) => a.opp_id !== removed.id);
  appendAuditLog(store, session.role, 'delete', 'opportunity', removed.id, `Deleted opportunity payload (title redacted from retention log).`);
  res.json({ deleted: removed.id });
});

// 4. Requirements & Collaboration (F2, F6, edge case 12 version 409)
api.patch('/requirements/:id', (req, res) => {
  const session = getSession(req);
  const item = store.requirements.find((r) => r.id === req.params.id);
  if (!item) {
    res.status(404).json({ error: `Requirement ${req.params.id} not found.`, code: 'NOT_FOUND' });
    return;
  }
  const body = req.body ?? {};
  if (typeof body.version === 'number' && body.version !== item.version) {
    res.status(409).json({
      error: `Version conflict: server has v${item.version}, request sent v${body.version}. Reload before saving.`,
      code: 'VERSION_CONFLICT',
      current: item,
    });
    return;
  }

  const validStatuses = new Set<RequirementStatus>(['covered', 'partial', 'missing', 'non_compliant']);
  const origStatus = item.status;
  if (typeof body.status === 'string') {
    if (!validStatuses.has(body.status as RequirementStatus)) {
      res.status(400).json({ error: 'Invalid status.', code: 'INVALID_STATUS' });
      return;
    }
    item.status = body.status as RequirementStatus;
    if (origStatus !== item.status) {
      store.feedback_log.unshift({
        id: `FDB-${String(store.feedback_log.length + 1).padStart(3, '0')}`,
        req_id: item.id,
        original_val: origStatus,
        corrected_val: item.status,
        reason: typeof body.reason === 'string' && body.reason.trim() ? body.reason.trim() : 'Manual coverage override',
        created_at: new Date().toISOString(),
      });
    }
  }
  if (typeof body.owner_role === 'string' && body.owner_role.trim()) {
    item.owner_role = body.owner_role.trim();
  }
  if (typeof body.text === 'string' && body.text.trim()) {
    item.text = body.text.trim().slice(0, 600);
    const matched = matchKnowledgeEntries(item.text, store.knowledge_entries, 3);
    item.kb_entry_ids = matched.matches.map((m) => m.entry.id);
    item.top_kb_score = matched.matches[0]?.score ?? 0;
  }
  if (typeof body.stale === 'boolean') {
    item.stale = body.stale;
  }
  item.version += 1;
  const breakdown = recomputeOpportunity(store, item.opp_id);
  appendAuditLog(
    store,
    session.role,
    'update',
    'requirement',
    item.id,
    `Updated ${item.clause_ref} (status=${item.status}, owner=${item.owner_role}, v${item.version})`,
  );
  res.json({ requirement: item, breakdown });
});

api.post('/requirements/:id/approve', requireRole('reviewer', 'admin'), (req, res) => {
  const session = getSession(req);
  const item = store.requirements.find((r) => r.id === req.params.id);
  if (!item) {
    res.status(404).json({ error: `Requirement ${req.params.id} not found.`, code: 'NOT_FOUND' });
    return;
  }
  item.human_approved = true;
  item.approved_by = session.role;
  item.approved_at = new Date().toISOString();
  item.stale = false;
  item.version += 1;
  const breakdown = recomputeOpportunity(store, item.opp_id);
  appendAuditLog(store, session.role, 'approve', 'requirement', item.id, `Human-approved clause ${item.clause_ref}`);
  res.json({ requirement: item, breakdown });
});

api.post('/comments', (req, res) => {
  const session = getSession(req);
  const body = req.body ?? {};
  const oppId = typeof body.opp_id === 'string' ? body.opp_id : '';
  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!oppId || !text) {
    res.status(400).json({ error: 'opp_id and text are required.', code: 'INVALID_COMMENT' });
    return;
  }
  if (!store.opportunities.some((o) => o.id === oppId)) {
    res.status(404).json({ error: `Opportunity ${oppId} not found.`, code: 'NOT_FOUND' });
    return;
  }
  const comment = {
    id: `CMT-${String(store.comments.length + 1).padStart(2, '0')}`,
    opp_id: oppId,
    req_id: typeof body.req_id === 'string' && body.req_id ? body.req_id : null,
    author_role: session.role,
    text: text.slice(0, 1000),
    created_at: new Date().toISOString(),
  };
  store.comments.unshift(comment);
  appendAuditLog(store, session.role, 'comment', 'opportunity', oppId, `Posted comment on ${comment.req_id ?? oppId}`);
  res.status(201).json({ comment });
});

// 5. Capability KB (F3) & Confirmed Team Memory
api.get('/knowledge', (_req, res) => {
  res.json({ entries: store.knowledge_entries });
});

api.post('/knowledge', (req, res) => {
  const session = getSession(req);
  const body = req.body ?? {};
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const summary = typeof body.summary === 'string' ? body.summary.trim() : '';
  if (!title || !summary) {
    res.status(400).json({ error: 'title and summary are required.', code: 'INVALID_KB' });
    return;
  }
  const nextNum = store.knowledge_entries.reduce((max, k) => {
    const n = Number.parseInt(k.id.replace('KB-', ''), 10);
    return Number.isFinite(n) && n > max ? n : max;
  }, 0) + 1;
  const entry = {
    id: `KB-${String(nextNum).padStart(2, '0')}`,
    title: title.slice(0, 140),
    category: typeof body.category === 'string' && body.category.trim() ? body.category.trim().slice(0, 40) : 'General',
    summary: summary.slice(0, 800),
    proof_metric: typeof body.proof_metric === 'string' ? body.proof_metric.trim().slice(0, 240) : 'Synthetic internal proof point',
    tags: Array.isArray(body.tags)
      ? body.tags.map((t: unknown) => String(t).trim().toLowerCase()).filter(Boolean)
      : String(body.tags ?? '')
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean),
    approved_by: session.role,
    updated_at: new Date().toISOString(),
    version: 1,
  };
  store.knowledge_entries.push(entry);
  const rescored = rerunMatchAgentForOpenOpps(store);
  appendAuditLog(store, session.role, 'create', 'knowledge', entry.id, `Added "${entry.title}"; rescored ${rescored} open requirements`);
  res.status(201).json({ entry, rescored_requirements: rescored });
});

api.patch('/knowledge/:id', (req, res) => {
  const session = getSession(req);
  const entry = store.knowledge_entries.find((k) => k.id === req.params.id);
  if (!entry) {
    res.status(404).json({ error: `KB entry ${req.params.id} not found.`, code: 'NOT_FOUND' });
    return;
  }
  const body = req.body ?? {};
  if (typeof body.title === 'string' && body.title.trim()) entry.title = body.title.trim().slice(0, 140);
  if (typeof body.category === 'string' && body.category.trim()) entry.category = body.category.trim().slice(0, 40);
  if (typeof body.summary === 'string' && body.summary.trim()) entry.summary = body.summary.trim().slice(0, 800);
  if (typeof body.proof_metric === 'string') entry.proof_metric = body.proof_metric.trim().slice(0, 240);
  if (Array.isArray(body.tags)) {
    entry.tags = body.tags.map((t: unknown) => String(t).trim().toLowerCase()).filter(Boolean);
  }
  entry.approved_by = session.role;
  entry.version += 1;
  entry.updated_at = new Date().toISOString();
  const rescored = rerunMatchAgentForOpenOpps(store);
  appendAuditLog(store, session.role, 'update', 'knowledge', entry.id, `Updated KB v${entry.version}; rescored ${rescored} open requirements`);
  res.json({ entry, rescored_requirements: rescored });
});

api.delete('/knowledge/:id', requireRole('reviewer', 'admin'), (req, res) => {
  const session = getSession(req);
  const idx = store.knowledge_entries.findIndex((k) => k.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: `KB entry ${req.params.id} not found.`, code: 'NOT_FOUND' });
    return;
  }
  const [removed] = store.knowledge_entries.splice(idx, 1);
  const rescored = rerunMatchAgentForOpenOpps(store);
  appendAuditLog(store, session.role, 'delete', 'knowledge', removed.id, `Deleted KB entry; rescored ${rescored} open requirements`);
  res.json({ deleted: removed.id, rescored_requirements: rescored });
});

api.get('/memory', (_req, res) => {
  res.json({ memory: store.team_memory });
});

api.post('/memory', (req, res) => {
  const session = getSession(req);
  const body = req.body ?? {};
  const validScopes = new Set<MemoryScope>(['tone', 'disclaimer', 'banned_claim', 'structure']);
  if (!validScopes.has(body.scope as MemoryScope) || typeof body.preference_note !== 'string' || !body.preference_note.trim()) {
    res.status(400).json({ error: 'Valid scope and preference_note are required.', code: 'INVALID_MEMORY' });
    return;
  }
  const item = {
    id: `MEM-${String(store.team_memory.length + 1).padStart(2, '0')}`,
    opp_id: typeof body.opp_id === 'string' && body.opp_id ? body.opp_id : null,
    scope: body.scope as MemoryScope,
    preference_note: body.preference_note.trim().slice(0, 500),
    confirmed_by: session.role,
    version: 1,
    updated_at: new Date().toISOString(),
  };
  store.team_memory.push(item);
  appendAuditLog(store, session.role, 'create', 'team_memory', item.id, `Confirmed ${item.scope} preference`);
  res.status(201).json({ memory: item });
});

api.patch('/memory/:id', (req, res) => {
  const session = getSession(req);
  const item = store.team_memory.find((m) => m.id === req.params.id);
  if (!item) {
    res.status(404).json({ error: `Memory ${req.params.id} not found.`, code: 'NOT_FOUND' });
    return;
  }
  const body = req.body ?? {};
  if (typeof body.preference_note === 'string' && body.preference_note.trim()) {
    item.preference_note = body.preference_note.trim().slice(0, 500);
  }
  if (body.scope === 'tone' || body.scope === 'disclaimer' || body.scope === 'banned_claim' || body.scope === 'structure') {
    item.scope = body.scope;
  }
  item.confirmed_by = session.role;
  item.version += 1;
  item.updated_at = new Date().toISOString();
  appendAuditLog(store, session.role, 'update', 'team_memory', item.id, `Updated confirmed ${item.scope} memory (v${item.version})`);
  res.json({ memory: item });
});

api.delete('/memory/:id', requireRole('reviewer', 'admin'), (req, res) => {
  const session = getSession(req);
  const idx = store.team_memory.findIndex((m) => m.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: `Memory ${req.params.id} not found.`, code: 'NOT_FOUND' });
    return;
  }
  const [removed] = store.team_memory.splice(idx, 1);
  appendAuditLog(store, session.role, 'delete', 'team_memory', removed.id, `Deleted team memory preference`);
  res.json({ deleted: removed.id });
});

// 6. Drafts & Compliance Verifier (F4, F5)
api.get('/drafts', (req, res) => {
  const oppId = typeof req.query.opp_id === 'string' ? req.query.opp_id : '';
  const list = oppId ? store.drafts.filter((d) => d.opp_id === oppId) : store.drafts;
  res.json({ drafts: list });
});

api.post('/drafts/generate', async (req, res) => {
  const session = getSession(req);
  const reqId = typeof req.body?.req_id === 'string' ? req.body.req_id : '';
  const requirement = store.requirements.find((r) => r.id === reqId);
  if (!requirement) {
    res.status(404).json({ error: `Requirement ${reqId} not found.`, code: 'NOT_FOUND' });
    return;
  }

  const result = await runDraftOrchestrator({
    store,
    sessionId: session.sid,
    actorRole: session.role,
    req: requirement,
  });

  const existing = store.drafts.find((d) => d.req_id === requirement.id);
  const retrievedIds = result.data.retrieved_entries.map((m) => m.entry.id);
  requirement.kb_entry_ids = retrievedIds;
  requirement.top_kb_score = result.data.retrieved_entries[0]?.score ?? 0;

  let draft = existing;
  if (draft) {
    draft.text = result.data.draft_text;
    draft.cited_entry_ids = result.data.compliance.merged_citations;
    draft.unsupported_claims = result.data.unsupported_claims;
    draft.retrieved_entry_ids = retrievedIds;
    draft.word_count = result.data.compliance.word_count;
    draft.confidence = result.data.confidence;
    draft.status = result.data.compliance.blocked ? 'needs_review' : 'ai_draft';
    draft.source = result.source;
    draft.updated_at = new Date().toISOString();
    draft.gate_blocked = result.data.compliance.blocked;
    draft.gate_issues = result.data.compliance.issues;
  } else {
    const nextNum = store.drafts.length + 1;
    draft = {
      id: `DRF-${String(nextNum).padStart(2, '0')}`,
      req_id: requirement.id,
      opp_id: requirement.opp_id,
      text: result.data.draft_text,
      cited_entry_ids: result.data.compliance.merged_citations,
      unsupported_claims: result.data.unsupported_claims,
      retrieved_entry_ids: retrievedIds,
      word_count: result.data.compliance.word_count,
      confidence: result.data.confidence,
      status: result.data.compliance.blocked ? 'needs_review' : 'ai_draft',
      source: result.source,
      updated_at: new Date().toISOString(),
      gate_blocked: result.data.compliance.blocked,
      gate_issues: result.data.compliance.issues,
    };
    store.drafts.push(draft);
  }

  recomputeOpportunity(store, requirement.opp_id);
  appendAuditLog(
    store,
    session.role,
    'generate_draft',
    'draft',
    draft.id,
    `Generated ${result.source} draft for ${requirement.id} (${draft.word_count} words)`,
  );
  res.json({
    draft,
    retrieved_entries: result.data.retrieved_entries,
    compliance: result.data.compliance,
    warnings: result.warnings,
  });
});

api.post('/drafts/:id/check', (req, res) => {
  const session = getSession(req);
  const draft = store.drafts.find((d) => d.id === req.params.id);
  if (!draft) {
    res.status(404).json({ error: `Draft ${req.params.id} not found.`, code: 'NOT_FOUND' });
    return;
  }
  const requirement = store.requirements.find((r) => r.id === draft.req_id);
  const text = typeof req.body?.text === 'string' ? req.body.text : draft.text;
  const citedInput = Array.isArray(req.body?.cited_entry_ids)
    ? req.body.cited_entry_ids.map((x: unknown) => String(x).toUpperCase())
    : [];

  // Re-run MatchAgent so allowed KB IDs reflect latest KB
  const allowedIds = requirement
    ? matchKnowledgeEntries(requirement.text, store.knowledge_entries, 3).matches.map((m) => m.entry.id)
    : draft.retrieved_entry_ids;

  const check = verifyDraftCompliance({
    text,
    cited_entry_ids: citedInput,
    allowed_kb_ids: allowedIds,
    word_limit: requirement?.word_limit ?? null,
  });

  // Persist edited text and check flags
  draft.text = text;
  draft.cited_entry_ids = check.merged_citations;
  draft.retrieved_entry_ids = allowedIds;
  draft.word_count = check.word_count;
  draft.gate_blocked = check.blocked;
  draft.gate_issues = check.issues;
  draft.updated_at = new Date().toISOString();
  if (check.blocked && draft.status === 'approved') {
    draft.status = 'needs_review';
  }

  appendAuditLog(
    store,
    session.role,
    'check_draft',
    'draft',
    draft.id,
    check.blocked ? `Gate blocked: ${check.issues.map((i) => i.code).join(', ')}` : 'Compliance check passed',
  );
  res.json({
    draft,
    blocked: check.blocked,
    issues: check.issues,
    code: check.issues[0]?.code ?? null,
    word_count: check.word_count,
    merged_citations: check.merged_citations,
    allowed_kb_ids: allowedIds,
  });
});

api.post('/drafts/:id/approve', requireRole('reviewer', 'admin'), (req, res) => {
  const session = getSession(req);
  const draft = store.drafts.find((d) => d.id === req.params.id);
  if (!draft) {
    res.status(404).json({ error: `Draft ${req.params.id} not found.`, code: 'NOT_FOUND' });
    return;
  }
  const requirement = store.requirements.find((r) => r.id === draft.req_id);
  const allowedIds = requirement
    ? matchKnowledgeEntries(requirement.text, store.knowledge_entries, 3).matches.map((m) => m.entry.id)
    : draft.retrieved_entry_ids;

  const check = verifyDraftCompliance({
    text: draft.text,
    cited_entry_ids: draft.cited_entry_ids,
    allowed_kb_ids: allowedIds,
    word_limit: requirement?.word_limit ?? null,
  });

  if (check.blocked) {
    draft.gate_blocked = true;
    draft.gate_issues = check.issues;
    res.status(422).json({
      error: check.issues.map((i) => i.message).join(' '),
      code: check.issues[0].code,
      issues: check.issues,
      blocked: true,
    });
    return;
  }

  draft.status = 'approved';
  draft.gate_blocked = false;
  draft.gate_issues = [];
  draft.updated_at = new Date().toISOString();
  appendAuditLog(store, session.role, 'approve_draft', 'draft', draft.id, `Approved draft (${draft.word_count} words, citations=${draft.cited_entry_ids.join(',')})`);
  res.json({ draft });
});

// 7. Budget Ledger (F7 - strict integer minor units)
api.get('/budget/:opp_id', (req, res) => {
  const opp = store.opportunities.find((o) => o.id === req.params.opp_id);
  if (!opp) {
    res.status(404).json({ error: `Opportunity ${req.params.opp_id} not found.`, code: 'NOT_FOUND' });
    return;
  }
  const items = store.budget_items.filter((b) => b.opp_id === opp.id);
  const budget_total_minor = sumBudgetMinor(items);
  const over_budget = opp.ceiling_minor !== null && opp.ceiling_minor > 0 && budget_total_minor > opp.ceiling_minor;
  res.json({
    opp_id: opp.id,
    currency: opp.currency ?? 'USD',
    ceiling_minor: opp.ceiling_minor,
    budget_total_minor,
    over_budget,
    items,
  });
});

api.post('/budget/:opp_id/items', (req, res) => {
  const session = getSession(req);
  const opp = store.opportunities.find((o) => o.id === req.params.opp_id);
  if (!opp) {
    res.status(404).json({ error: `Opportunity ${req.params.opp_id} not found.`, code: 'NOT_FOUND' });
    return;
  }
  const body = req.body ?? {};
  const label = typeof body.label === 'string' ? body.label.trim() : '';
  const qty = body.qty;
  const unit_price_minor = body.unit_price_minor;

  if (!label) {
    res.status(400).json({ error: 'Budget item label is required.', code: 'INVALID_BUDGET_ITEM' });
    return;
  }
  if (typeof qty !== 'number' || !Number.isInteger(qty) || qty < 1) {
    res.status(400).json({ error: 'qty must be an integer >= 1.', code: 'INVALID_QTY' });
    return;
  }
  if (typeof unit_price_minor !== 'number' || !Number.isInteger(unit_price_minor) || unit_price_minor < 0) {
    res.status(400).json({ error: 'unit_price_minor must be an integer >= 0.', code: 'INVALID_PRICE' });
    return;
  }

  const nextNum = store.budget_items.reduce((max, b) => {
    const n = Number.parseInt(b.id.replace('BGT-', ''), 10);
    return Number.isFinite(n) && n > max ? n : max;
  }, 0) + 1;
  const item = {
    id: `BGT-${String(nextNum).padStart(2, '0')}`,
    opp_id: opp.id,
    label: label.slice(0, 140),
    qty,
    unit_price_minor,
  };
  store.budget_items.push(item);
  const breakdown = recomputeOpportunity(store, opp.id);
  appendAuditLog(store, session.role, 'add_budget_item', 'budget', item.id, `Added ${label} (qty=${qty}, unit_minor=${unit_price_minor})`);
  res.status(201).json({
    item,
    budget_total_minor: breakdown?.budget_total_minor ?? 0,
    over_budget: breakdown?.over_budget ?? false,
    breakdown,
  });
});

api.delete('/budget/items/:id', (req, res) => {
  const session = getSession(req);
  const idx = store.budget_items.findIndex((b) => b.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: `Budget item ${req.params.id} not found.`, code: 'NOT_FOUND' });
    return;
  }
  const [removed] = store.budget_items.splice(idx, 1);
  const breakdown = recomputeOpportunity(store, removed.opp_id);
  appendAuditLog(store, session.role, 'delete_budget_item', 'budget', removed.id, `Removed budget item from ${removed.opp_id}`);
  res.json({
    deleted: removed.id,
    budget_total_minor: breakdown?.budget_total_minor ?? 0,
    over_budget: breakdown?.over_budget ?? false,
    breakdown,
  });
});

// 8. Addenda & Status Tracker (F8)
api.post('/opportunities/:id/addenda', requireRole('reviewer', 'admin'), (req, res) => {
  const session = getSession(req);
  const opp = store.opportunities.find((o) => o.id === req.params.id);
  if (!opp) {
    res.status(404).json({ error: `Opportunity ${req.params.id} not found.`, code: 'NOT_FOUND' });
    return;
  }
  const body = req.body ?? {};
  const note = typeof body.note === 'string' ? body.note.trim() : '';
  if (!note) {
    res.status(400).json({ error: 'Addendum note is required.', code: 'INVALID_ADDENDUM' });
    return;
  }
  let newDeadline: string | null = null;
  if (typeof body.new_deadline_utc === 'string' && body.new_deadline_utc.trim()) {
    const raw = body.new_deadline_utc.includes('T') ? body.new_deadline_utc : `${body.new_deadline_utc}T12:00:00.000Z`;
    if (Number.isNaN(Date.parse(raw))) {
      res.status(400).json({ error: 'Invalid new_deadline_utc date.', code: 'INVALID_DATE' });
      return;
    }
    newDeadline = new Date(raw).toISOString();
    opp.deadline_utc = newDeadline;
  }

  const affectedClause = typeof body.affected_clause === 'string' && body.affected_clause.trim() ? body.affected_clause.trim() : null;
  const addendum = {
    id: `ADD-${String(store.addenda.length + 1).padStart(2, '0')}`,
    opp_id: opp.id,
    note: note.slice(0, 600),
    new_deadline_utc: newDeadline,
    affected_clause: affectedClause,
    created_at: new Date().toISOString(),
  };
  store.addenda.unshift(addendum);
  opp.version += 1;
  opp.updated_at = new Date().toISOString();

  // Mark approved drafts stale_review and matching requirements stale
  let staledDrafts = 0;
  for (const d of store.drafts) {
    if (d.opp_id !== opp.id) continue;
    const reqObj = store.requirements.find((r) => r.id === d.req_id);
    const affected = !affectedClause || (reqObj && reqObj.clause_ref.toLowerCase().includes(affectedClause.toLowerCase()));
    if (affected && d.status === 'approved') {
      d.status = 'stale_review';
      d.updated_at = new Date().toISOString();
      staledDrafts += 1;
    }
  }
  for (const r of store.requirements) {
    if (r.opp_id !== opp.id) continue;
    if (!affectedClause || r.clause_ref.toLowerCase().includes(affectedClause.toLowerCase())) {
      r.stale = true;
    }
  }
  if (/conflict/i.test(note)) opp.has_conflict = true;

  const breakdown = recomputeOpportunity(store, opp.id);
  appendAuditLog(
    store,
    session.role,
    'log_addendum',
    'opportunity',
    opp.id,
    `Logged ${addendum.id}; marked ${staledDrafts} approved draft(s) as stale_review`,
  );
  res.status(201).json({ addendum, staled_drafts: staledDrafts, opportunity: opp, breakdown });
});

api.post('/opportunities/:id/status', (req, res) => {
  const session = getSession(req);
  const opp = store.opportunities.find((o) => o.id === req.params.id);
  if (!opp) {
    res.status(404).json({ error: `Opportunity ${req.params.id} not found.`, code: 'NOT_FOUND' });
    return;
  }
  const nextStatus = req.body?.status as OpportunityStatus;
  const valid = new Set<OpportunityStatus>(['draft', 'in_review', 'submitted', 'won', 'lost', 'no_bid']);
  if (!valid.has(nextStatus)) {
    res.status(400).json({ error: 'Invalid status.', code: 'INVALID_STATUS' });
    return;
  }

  // Block submit on expired deadline (HTTP 422)
  const daysRemaining = computeDaysRemaining(opp.deadline_utc);
  if (nextStatus === 'submitted' && daysRemaining !== null && daysRemaining < 0) {
    res.status(422).json({
      error: `Submission blocked: deadline expired ${Math.abs(daysRemaining)} day(s) ago.`,
      code: 'EXPIRED_DEADLINE',
    });
    return;
  }

  const prev = opp.status;
  opp.status = nextStatus;
  if (typeof req.body?.gap_reason === 'string') {
    opp.gap_reason = req.body.gap_reason.trim().slice(0, 200) || null;
  }
  opp.version += 1;
  opp.updated_at = new Date().toISOString();
  appendAuditLog(store, session.role, 'status_change', 'opportunity', opp.id, `${prev} -> ${nextStatus}`);
  res.json({ opportunity: opp, prev_status: prev });
});

// 9. Analytics (F9) & Export
api.get('/analytics', (_req, res) => {
  recomputeAllOpportunities(store);
  const opps = store.opportunities;
  const won = opps.filter((o) => o.status === 'won').length;
  const lost = opps.filter((o) => o.status === 'lost').length;
  const noBid = opps.filter((o) => o.status === 'no_bid').length;
  const submitted = opps.filter((o) => o.status === 'submitted').length;
  const decided = won + lost;
  const win_rate = decided > 0 ? Math.round((won / decided) * 100) : 0;
  const no_bid_rate = opps.length > 0 ? Math.round((noBid / opps.length) * 100) : 0;

  const gapMap = new Map<string, number>();
  for (const o of opps) {
    if (o.gap_reason) {
      gapMap.set(o.gap_reason, (gapMap.get(o.gap_reason) ?? 0) + 1);
    }
  }
  for (const r of store.requirements) {
    if (r.status === 'missing') {
      gapMap.set('Missing mandatory/KB evidence', (gapMap.get('Missing mandatory/KB evidence') ?? 0) + 1);
    }
    if (r.stale) {
      gapMap.set('Addendum stale review', (gapMap.get('Addendum stale review') ?? 0) + 1);
    }
  }
  const top_gaps = Array.from(gapMap.entries())
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  const costByAgentMap = new Map<string, { agent: string; runs: number; tokens_in: number; tokens_out: number; cost_usd: number; fallbacks: number }>();
  let totalCostUsd = 0;
  for (const run of store.ai_runs) {
    totalCostUsd += run.est_cost_usd;
    const entry = costByAgentMap.get(run.agent) ?? { agent: run.agent, runs: 0, tokens_in: 0, tokens_out: 0, cost_usd: 0, fallbacks: 0 };
    entry.runs += 1;
    entry.tokens_in += run.tokens_in;
    entry.tokens_out += run.tokens_out;
    entry.cost_usd = Number((entry.cost_usd + run.est_cost_usd).toFixed(6));
    if (run.status === 'fallback') entry.fallbacks += 1;
    costByAgentMap.set(run.agent, entry);
  }

  const statusCounts = {
    draft: opps.filter((o) => o.status === 'draft').length,
    in_review: opps.filter((o) => o.status === 'in_review').length,
    submitted,
    won,
    lost,
    no_bid: noBid,
  };

  res.json({
    win_rate,
    no_bid_rate,
    total_opportunities: opps.length,
    status_counts: statusCounts,
    top_gaps,
    ai_cost_by_agent: Array.from(costByAgentMap.values()),
    total_ai_cost_usd: Number(totalCostUsd.toFixed(6)),
    total_ai_runs: store.ai_runs.length,
  });
});

api.get('/data/export', (_req, res) => {
  res.setHeader('Content-Disposition', 'attachment; filename="bidpilot-demo-export.json"');
  res.json({
    exported_at: new Date().toISOString(),
    storage_mode: store.config.storage_mode,
    organization: store.organization,
    opportunities: store.opportunities,
    requirements: store.requirements,
    knowledge_entries: store.knowledge_entries,
    drafts: store.drafts,
    budget_items: store.budget_items,
    comments: store.comments,
    addenda: store.addenda,
    team_memory: store.team_memory,
  });
});

// 10. Admin console
api.get('/admin/overview', (_req, res) => {
  res.json({
    ai_runs: store.ai_runs,
    audit_log: store.audit_log,
    feedback_log: store.feedback_log,
    error_log: store.error_log,
    config: store.config,
    circuit: getCircuitState(),
    health: {
      status: 'ok',
      version: APP_VERSION,
      ai_enabled: isAiAvailable(store),
      storage_mode: store.config.storage_mode,
      uptime_s: Math.floor((Date.now() - store.started_at_ms) / 1000),
    },
  });
});

api.post('/admin/kill-switch', requireRole('admin'), (req, res) => {
  const session = getSession(req);
  if (typeof req.body?.enabled !== 'boolean') {
    res.status(400).json({ error: 'enabled boolean is required.', code: 'INVALID_BODY' });
    return;
  }
  store.config.kill_switch = req.body.enabled;
  appendAuditLog(store, session.role, 'kill_switch', 'config', 'ai', `AI kill switch set to ${req.body.enabled ? 'ON' : 'OFF'}`);
  res.json({ kill_switch: store.config.kill_switch, ai_enabled: isAiAvailable(store) });
});

api.post('/admin/reset', requireRole('admin'), (_req, res) => {
  const preservedAudit = store.latest_audit;
  store = createSeedStore();
  store.latest_audit = preservedAudit;
  appendAuditLog(store, 'admin', 'reset', 'store', 'SEED-V1', 'Demo store reset to fresh synthetic seed.');
  res.json({ reset: true, opportunities: store.opportunities.length });
});

// 11. Live Audit & Self-Tests (F10)
api.get('/audit/latest', (_req, res) => {
  res.json({ report: store.latest_audit });
});

api.post('/audit/run', async (_req, res) => {
  const report = await runFullAuditSuite({
    store,
    baseUrl: `http://127.0.0.1:${PORT}`,
  });
  appendAuditLog(store, 'system', 'audit_run', 'audit', 'SUITE', `Self-tests completed: ${report.summary.passed}/${report.summary.total} passed`);
  res.json({ report });
});

// Mount /api FIRST
app.use('/api', api);

// Unknown /api route -> JSON 404 (never fall through to index.html)
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.', code: 'NOT_FOUND' });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.resolve(__dirname, 'dist', 'index.html'));

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    // Express 5-safe SPA fallback
    app.get(/^(?!\/api).*/, async (req, res, next) => {
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        let html = fs.readFileSync(indexPath, 'utf-8');
        html = await vite.transformIndexHtml(req.originalUrl, html);
        res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').end(html);
      } catch (err) {
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.status(200).sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BidPilot OS v${APP_VERSION} listening on http://127.0.0.1:${PORT}`);
    // Automatically run /audit self-tests against loopback so /features badges populate immediately
    void (async () => {
      try {
        const report = await runFullAuditSuite({
          store,
          baseUrl: `http://127.0.0.1:${PORT}`,
        });
        console.log(
          `[audit] Startup self-tests: ${report.summary.passed}/${report.summary.total} passed (routes ${report.summary.routes_passed}/${report.summary.routes_total}, acceptance ${report.summary.acceptance_passed}/${report.summary.acceptance_total})`,
        );
      } catch (err) {
        console.error('[audit] Startup self-test error:', err);
      }
    })();
  });
}

startServer().catch((err) => {
  console.error('Failed to start BidPilot OS server:', err);
  process.exit(1);
});
