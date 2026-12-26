/**
 * Server-side model slot mapping (kept out of client bundles & UI prose).
 * Uses free-tier Gemini models supported by @google/genai Interactions API.
 */
export const MODEL_SLOTS = {
  small: process.env.GEMINI_SMALL_MODEL || 'gemini-3.5-flash-lite',
  strong: process.env.GEMINI_STRONG_MODEL || 'gemini-helium',
} as const;

/** Estimated token cost rates in USD per 1M tokens (explicit Assumption for ledger). */
export const ESTIMATED_RATES_PER_1M: Record<string, { input: number; output: number }> = {
  'gemini-3.5-flash-lite': { input: 0.1, output: 0.4 },
  'gemini-helium': { input: 0.3, output: 2.5 },
  fallback: { input: 0, output: 0 },
};

export function estimateCostUsd(model: string, tokensIn: number, tokensOut: number): number {
  const rate = ESTIMATED_RATES_PER_1M[model] ?? ESTIMATED_RATES_PER_1M['gemini-3.5-flash-lite'];
  const cost = (tokensIn / 1_000_000) * rate.input + (tokensOut / 1_000_000) * rate.output;
  return Number(cost.toFixed(6));
}

export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.length / 4));
}
