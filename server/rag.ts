import type { KbMatchResult, KnowledgeEntry } from '../src/shared/types.ts';

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'that',
  'this',
  'from',
  'must',
  'have',
  'will',
  'are',
  'was',
  'were',
  'can',
  'all',
  'any',
  'per',
  'max',
  'min',
  'not',
  'into',
  'our',
  'your',
  'their',
  'been',
  'also',
  'including',
  'within',
  'over',
  'under',
  'should',
  'required',
  'requirement',
  'minimum',
  'years',
  'year',
  'plan',
]);

export function tokenizeForMatch(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s/-]+/gu, ' ')
    .split(/[\s/]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

export const RAG_THRESHOLD = 0.15;

/**
 * Deterministic RAG-lite matcher: token-overlap + tag-boost over knowledge_entries.
 * Returns top 3 with score [0..1] above threshold 0.15 (or [] when below threshold).
 */
export function matchKnowledgeEntries(
  queryText: string,
  entries: KnowledgeEntry[],
  topK: number = 3,
): { matches: KbMatchResult[]; note: string | null } {
  const queryTokens = new Set(tokenizeForMatch(queryText));
  const queryLower = queryText.toLowerCase();

  if (queryTokens.size === 0 || entries.length === 0) {
    return { matches: [], note: 'not in knowledge base' };
  }

  const scored: KbMatchResult[] = [];
  for (const entry of entries) {
    const docText = `${entry.title} ${entry.category} ${entry.summary} ${entry.proof_metric}`;
    const docTokens = new Set(tokenizeForMatch(docText));
    let overlap = 0;
    for (const t of queryTokens) {
      if (docTokens.has(t)) {
        overlap += 1;
      } else {
        // Soft prefix match for plurals/stems (e.g., "access" / "accessible", "portal" / "portals")
        for (const dt of docTokens) {
          if (t.length >= 4 && dt.length >= 4 && (dt.startsWith(t.slice(0, 4)) || t.startsWith(dt.slice(0, 4)))) {
            overlap += 0.6;
            break;
          }
        }
      }
    }

    let tagBoost = 0;
    for (const tag of entry.tags) {
      const tagLower = tag.toLowerCase();
      if (queryLower.includes(tagLower)) {
        tagBoost += 0.28;
      } else {
        const tagTokens = tokenizeForMatch(tagLower);
        if (tagTokens.some((tt) => queryTokens.has(tt))) {
          tagBoost += 0.14;
        }
      }
    }

    const baseScore = overlap / Math.max(2, Math.min(queryTokens.size, 6));
    const score = Number(Math.min(1, baseScore * 0.72 + Math.min(0.45, tagBoost)).toFixed(2));
    if (score >= RAG_THRESHOLD) {
      scored.push({ entry, score });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.entry.id.localeCompare(b.entry.id));
  const top = scored.slice(0, topK);
  if (top.length === 0) {
    return { matches: [], note: 'not in knowledge base' };
  }
  return { matches: top, note: null };
}
