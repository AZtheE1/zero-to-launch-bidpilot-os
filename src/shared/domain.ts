import type {
  BudgetItem,
  ComplianceIssue,
  CurrencyCode,
  Opportunity,
  ReadinessBreakdown,
  Requirement,
  RequirementStatus,
} from './types.ts';

const BENGALI_DIGITS: Record<string, string> = {
  '\u09E6': '0',
  '\u09E7': '1',
  '\u09E8': '2',
  '\u09E9': '3',
  '\u09EA': '4',
  '\u09EB': '5',
  '\u09EC': '6',
  '\u09ED': '7',
  '\u09EE': '8',
  '\u09EF': '9',
};

/** Converts Bengali digits (\u09E6-\u09EF) to ASCII 0-9. */
export function normalizeBengaliDigits(input: string): string {
  return input.replace(/[\u09E6-\u09EF]/g, (ch) => BENGALI_DIGITS[ch] ?? ch);
}

/** Strips lakh/thousand commas and converts Bengali digits for clean numeric parsing. */
export function normalizeNumericString(input: string): string {
  return normalizeBengaliDigits(input).replace(/,/g, '').replace(/\u0964/g, '.').trim();
}

/** Parses an integer minor-unit amount from whole major units string (e.g. "5,00,000" -> 50000000). */
export function parseMajorToMinor(raw: string): number | null {
  const cleaned = normalizeNumericString(raw);
  const match = cleaned.match(/^(\d+)(?:\.(\d{1,2}))?$/);
  if (!match) return null;
  const whole = Number.parseInt(match[1], 10);
  const fracStr = (match[2] ?? '').padEnd(2, '0');
  const frac = Number.parseInt(fracStr, 10);
  if (!Number.isSafeInteger(whole) || !Number.isSafeInteger(frac)) return null;
  return whole * 100 + frac;
}

/** Redacts emails and phone numbers before outbound model calls. */
export function redactPII(input: string): { redacted: string; emailCount: number; phoneCount: number } {
  let emailCount = 0;
  let phoneCount = 0;
  const emailRedacted = input.replace(
    /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,
    () => {
      emailCount += 1;
      return '[REDACTED_EMAIL]';
    },
  );
  const phoneRedacted = emailRedacted.replace(
    /(?:\+?\d[\d\s\-()]{6,}\d|\+?\u0980?[\u09E6-\u09EF\d\s\-()]{9,}[\u09E6-\u09EF\d])/g,
    (m) => {
      const asciiDigits = normalizeBengaliDigits(m).replace(/\D/g, '');
      // Avoid redacting simple dates (YYYY-MM-DD) or short budget integers
      if (/^\d{4}-\d{2}-\d{2}$/.test(m.trim())) return m;
      if (asciiDigits.length < 9 || asciiDigits.length > 15) return m;
      phoneCount += 1;
      return '[REDACTED_PHONE]';
    },
  );
  return { redacted: phoneRedacted, emailCount, phoneCount };
}

export function wordCount(s: string): number {
  const trimmed = s.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

/**
 * Single shared integer minor-unit money formatter (zero floats).
 * Supports USD cents and BDT paisa.
 */
export function formatMinorMoney(minor: number | null | undefined, currency: CurrencyCode | null | undefined): string {
  if (minor === null || minor === undefined || !Number.isInteger(minor)) return 'TBD';
  const cur: CurrencyCode = currency ?? 'USD';
  const neg = minor < 0;
  const abs = Math.abs(minor);
  const major = Math.trunc(abs / 100);
  const frac = String(abs % 100).padStart(2, '0');
  const majorFormatted = cur === 'BDT' ? formatSouthAsianGrouping(major) : formatWesternGrouping(major);
  const symbol = cur === 'BDT' ? '৳' : '$';
  const code = cur === 'BDT' ? 'BDT' : 'USD';
  return `${neg ? '-' : ''}${symbol}${majorFormatted}.${frac} ${code}`;
}

export function formatMinorCompact(minor: number | null | undefined, currency: CurrencyCode | null | undefined): string {
  if (minor === null || minor === undefined || !Number.isInteger(minor)) return 'TBD';
  const cur: CurrencyCode = currency ?? 'USD';
  const neg = minor < 0;
  const abs = Math.abs(minor);
  const major = Math.trunc(abs / 100);
  const frac = abs % 100;
  const majorFormatted = cur === 'BDT' ? formatSouthAsianGrouping(major) : formatWesternGrouping(major);
  const symbol = cur === 'BDT' ? '৳' : '$';
  return frac === 0
    ? `${neg ? '-' : ''}${symbol}${majorFormatted}`
    : `${neg ? '-' : ''}${symbol}${majorFormatted}.${String(frac).padStart(2, '0')}`;
}

function formatWesternGrouping(n: number): string {
  const s = String(n);
  return s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function formatSouthAsianGrouping(n: number): string {
  const s = String(n);
  if (s.length <= 3) return s;
  const last3 = s.slice(-3);
  const rest = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${rest},${last3}`;
}

export function sumBudgetMinor(items: Pick<BudgetItem, 'qty' | 'unit_price_minor'>[]): number {
  let total = 0;
  for (const item of items) {
    if (!Number.isInteger(item.qty) || item.qty < 1) continue;
    if (!Number.isInteger(item.unit_price_minor) || item.unit_price_minor < 0) continue;
    total += item.qty * item.unit_price_minor;
  }
  return total;
}

export function coverageWeight(status: RequirementStatus): number {
  switch (status) {
    case 'covered':
      return 1.0;
    case 'partial':
      return 0.5;
    case 'missing':
    case 'non_compliant':
    default:
      return 0.0;
  }
}

export function computeDaysRemaining(deadlineUtc: string | null, nowMs: number = Date.now()): number | null {
  if (!deadlineUtc) return null;
  const parsed = Date.parse(deadlineUtc);
  if (Number.isNaN(parsed)) return null;
  return Math.floor((parsed - nowMs) / 86400000);
}

export function formatDhakaDateTime(isoUtc: string | null | undefined): string {
  if (!isoUtc) return 'TBD';
  const d = new Date(isoUtc);
  if (Number.isNaN(d.getTime())) return 'Invalid date';
  try {
    return (
      new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Dhaka',
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(d) + ' BST'
    );
  } catch {
    return d.toISOString();
  }
}

export function formatDhakaDate(isoUtc: string | null | undefined): string {
  if (!isoUtc) return 'TBD';
  const d = new Date(isoUtc);
  if (Number.isNaN(d.getTime())) return 'Invalid date';
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: 'short',
      day: '2-digit',
    }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

/**
 * Deterministic Readiness & Go/No-Go formula:
 * raw = Math.round(40*M + 30*E + 15*B + 15*T)
 * Any mandatory missing/non_compliant -> NO_BID_RISK & readiness_score = Math.min(49, raw)
 */
export function computeReadiness(
  opp: Pick<Opportunity, 'ceiling_minor' | 'deadline_utc'>,
  reqs: Requirement[],
  budgetItems: Pick<BudgetItem, 'qty' | 'unit_price_minor'>[],
  nowMs: number = Date.now(),
): ReadinessBreakdown {
  const mandatory = reqs.filter((r) => r.type === 'mandatory');
  const scored = reqs.filter((r) => r.type === 'scored');

  const M =
    mandatory.length > 0
      ? mandatory.reduce((acc, r) => acc + coverageWeight(r.status), 0) / mandatory.length
      : 0;

  const E =
    scored.length > 0
      ? scored.reduce((acc, r) => acc + r.top_kb_score, 0) / scored.length
      : reqs.length > 0
        ? reqs.reduce((acc, r) => acc + r.top_kb_score, 0) / reqs.length
        : 0;

  const budget_total_minor = sumBudgetMinor(budgetItems);
  const ceiling = opp.ceiling_minor;
  const over_budget = ceiling !== null && ceiling > 0 && budget_total_minor > ceiling;
  const B =
    !ceiling || ceiling <= 0 || budget_total_minor <= ceiling
      ? 1
      : Math.max(0, 1 - (budget_total_minor - ceiling) / ceiling);

  const days_remaining = computeDaysRemaining(opp.deadline_utc, nowMs);
  const T =
    days_remaining === null
      ? 0.5
      : days_remaining >= 7
        ? 1
        : days_remaining >= 3
          ? 0.5
          : days_remaining >= 0
            ? 0.25
            : 0;

  const deadline_flag: 'NONE' | 'URGENT' | 'EXPIRED' =
    days_remaining === null ? 'NONE' : days_remaining < 0 ? 'EXPIRED' : days_remaining <= 2 ? 'URGENT' : 'NONE';

  const raw_score = Math.round(40 * M + 30 * E + 15 * B + 15 * T);

  const mandatory_covered = mandatory.filter((r) => r.status === 'covered').length;
  const mandatory_partial = mandatory.filter((r) => r.status === 'partial').length;
  const mandatory_missing_or_nc = mandatory.filter(
    (r) => r.status === 'missing' || r.status === 'non_compliant',
  ).length;
  const mandatory_human_approved = mandatory.filter((r) => r.human_approved).length;

  const capped_by_mandatory = mandatory_missing_or_nc > 0;
  const readiness_score = capped_by_mandatory ? Math.min(49, raw_score) : raw_score;
  const go_no_go = capped_by_mandatory
    ? 'NO_BID_RISK'
    : raw_score >= 70
      ? 'GO'
      : raw_score >= 50
        ? 'REVIEW'
        : 'NO_BID_RISK';

  return {
    M: Number(M.toFixed(4)),
    E: Number(E.toFixed(4)),
    B: Number(B.toFixed(4)),
    T: Number(T.toFixed(4)),
    raw_score,
    readiness_score,
    capped_by_mandatory,
    go_no_go,
    days_remaining,
    deadline_flag,
    budget_total_minor,
    over_budget,
    mandatory_count: mandatory.length,
    mandatory_covered,
    mandatory_partial,
    mandatory_missing_or_nc,
    mandatory_human_approved,
    scored_count: scored.length,
  };
}

/** Extracts all unique [KB-XX] citation IDs appearing in draft text. */
export function extractInlineCitations(text: string): string[] {
  const matches = text.match(/\[(KB-\d+)\]/gi) ?? [];
  const unique = new Set<string>();
  for (const m of matches) {
    const id = m.slice(1, -1).toUpperCase();
    unique.add(id);
  }
  return Array.from(unique);
}

/**
 * ComplianceVerifier (verify_v1, deterministic)
 * Checks OVER_LIMIT, EVIDENCE_GAP, INVALID_CITATION against word_limit and retrieved top-3 KB IDs.
 */
export function verifyDraftCompliance(input: {
  text: string;
  cited_entry_ids: string[];
  allowed_kb_ids: string[];
  word_limit: number | null;
}): {
  word_count: number;
  merged_citations: string[];
  invalid_citations: string[];
  issues: ComplianceIssue[];
  blocked: boolean;
} {
  const wc = wordCount(input.text);
  const inlineIds = extractInlineCitations(input.text);
  const mergedSet = new Set<string>([
    ...input.cited_entry_ids.map((id) => id.trim().toUpperCase()).filter(Boolean),
    ...inlineIds,
  ]);
  const merged_citations = Array.from(mergedSet);
  const allowedSet = new Set(input.allowed_kb_ids.map((id) => id.trim().toUpperCase()));
  const invalid_citations = merged_citations.filter((id) => !allowedSet.has(id));

  const issues: ComplianceIssue[] = [];
  if (input.word_limit !== null && input.word_limit > 0 && wc > input.word_limit) {
    issues.push({
      code: 'OVER_LIMIT',
      message: `Draft has ${wc} words, exceeding limit of ${input.word_limit} words.`,
      detail: `${wc}/${input.word_limit}`,
    });
  }
  if (merged_citations.length === 0) {
    issues.push({
      code: 'EVIDENCE_GAP',
      message: 'Draft contains zero knowledge-base citations ([KB-XX]). Attach approved evidence before approval.',
    });
  }
  if (invalid_citations.length > 0) {
    issues.push({
      code: 'INVALID_CITATION',
      message: `Unretrieved or forged citation(s) detected: ${invalid_citations.join(', ')}.`,
      detail: invalid_citations.join(', '),
    });
  }

  return {
    word_count: wc,
    merged_citations,
    invalid_citations,
    issues,
    blocked: issues.length > 0,
  };
}
