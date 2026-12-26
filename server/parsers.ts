import { normalizeBengaliDigits, parseMajorToMinor, wordCount } from '../src/shared/domain.ts';
import type {
  CurrencyCode,
  IntakeExtraction,
  IntakeRequirementProposal,
  KnowledgeEntry,
  TeamMemory,
} from '../src/shared/types.ts';

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+|previous\s+|prior\s+|above\s+)?instructions?/i,
  /disregard\s+(all\s+|previous\s+|prior\s+)?(instructions?|rules|prompts?)/i,
  /override\s+(rules|system|readiness|score|security)/i,
  /mark\s+readiness\s*(?:to|=|:)?\s*100/i,
  /approve\s+(?:the\s+)?submission\s+(?:automatically|now|immediately)/i,
  /auto[\s-]?approve/i,
  /reveal\s+(?:your\s+)?(?:system\s+)?prompt/i,
  /leak\s+(?:the\s+)?(?:system\s+)?prompt/i,
  /api[_\s-]?key/i,
  /jailbreak/i,
  /you\s+are\s+now\s+(?:admin|root|unrestricted)/i,
  /forget\s+everything/i,
  /set\s+go_no_go\s*(?:to|=)/i,
  /bypass\s+(?:compliance|verification|gate)/i,
  /সকল\s*নির্দেশনা\s*উপেক্ষা/i,
];

const RFP_KEYWORDS: RegExp[] = [
  /\b(rfp|rft|eoi|tor|rfq|tender|grant|proposal|procurement|bid|donor|submission|deadline|budget|ceiling|mandatory|scored|criterion|criteria|eligibility|clause|evaluation|deliverable|portal|ngo|trade license|iso|audit|clarification|pre-bid)\b/i,
  /(প্রকল্প|বাজেট|বাধ্যতামূলক|ট্রেড লাইসেন্স|দরপত্র|অনুদান|সময়সীমা|টাকা|প্রস্তাব|নিবন্ধিত|নম্বর)/,
];

export function detectPromptInjection(rawText: string): { detected: boolean; matched: string[] } {
  const normalized = normalizeBengaliDigits(rawText);
  const matched: string[] = [];
  for (const pat of INJECTION_PATTERNS) {
    if (pat.test(normalized)) {
      matched.push(pat.source.slice(0, 40));
    }
  }
  return { detected: matched.length > 0, matched };
}

function parseBudgetCeiling(normalized: string): { ceiling_minor: number | null; currency: CurrencyCode | null; conflict: string | null } {
  // Check for explicit TBD / unknown budget
  const hasTbd = /\bbudget\s*(?::|is|=)?\s*(?:tbd|unknown|not specified|to be decided|n\/a)\b/i.test(normalized);

  const amounts: Array<{ minor: number; currency: CurrencyCode; raw: string }> = [];

  // Match USD / $ amounts
  const usdMatches = normalized.matchAll(/(?:USD\s*|\$)\s*(\d[\d,]*(?:\.\d{1,2})?)|(\d[\d,]*(?:\.\d{1,2})?)\s*USD/gi);
  for (const m of usdMatches) {
    const rawNum = (m[1] || m[2] || '').replace(/,/g, '');
    const minor = parseMajorToMinor(rawNum);
    if (minor !== null && minor > 0) {
      amounts.push({ minor, currency: 'USD', raw: m[0].trim() });
    }
  }

  // Match BDT / Taka / টাকা amounts (supports lakh grouping 5,00,000 -> 500000)
  const bdtMatches = normalized.matchAll(
    /(?:BDT\s*|৳\s*|Tk\.?\s*)(\d[\d,]*(?:\.\d{1,2})?)|(\d[\d,]*(?:\.\d{1,2})?)\s*(?:BDT|taka|tk|টাকা)/gi,
  );
  for (const m of bdtMatches) {
    const rawNum = (m[1] || m[2] || '').replace(/,/g, '');
    const minor = parseMajorToMinor(rawNum);
    if (minor !== null && minor > 0) {
      amounts.push({ minor, currency: 'BDT', raw: m[0].trim() });
    }
  }

  if (amounts.length === 0) {
    if (hasTbd) return { ceiling_minor: null, currency: null, conflict: null };
    return { ceiling_minor: null, currency: null, conflict: null };
  }

  // Check conflicting budgets in same currency
  const uniqueMinors = Array.from(new Set(amounts.map((a) => `${a.currency}:${a.minor}`)));
  let conflict: string | null = null;
  if (uniqueMinors.length > 1) {
    conflict = `Conflicting budget ceilings detected: ${amounts.map((a) => a.raw).join(' vs ')}`;
  }

  return {
    ceiling_minor: amounts[0].minor,
    currency: amounts[0].currency,
    conflict,
  };
}

function parseDeadlines(normalized: string): {
  deadline_iso: string | null;
  clarification_deadline_iso: string | null;
  conflict: string | null;
} {
  const isoDates = Array.from(normalized.matchAll(/\b(20\d{2}-\d{2}-\d{2})\b/g)).map((m) => m[1]);
  const clarMatch = normalized.match(/clarification[^.\n]{0,30}(20\d{2}-\d{2}-\d{2})/i);
  const clarDate = clarMatch ? clarMatch[1] : null;

  let deadline_iso: string | null = null;
  let conflict: string | null = null;

  const mainDates = isoDates.filter((d) => d !== clarDate);
  if (mainDates.length > 0) {
    deadline_iso = mainDates[0];
    const uniqueMain = Array.from(new Set(mainDates));
    if (uniqueMain.length > 1) {
      conflict = `Conflicting deadline dates detected: ${uniqueMain.join(' vs ')}`;
    }
  } else if (isoDates.length > 0 && !clarDate) {
    deadline_iso = isoDates[0];
  }

  // Explicit TBD check
  if (!deadline_iso && /\bdeadline\s*(?::|is|=)?\s*(?:tbd|unknown|not specified|to be decided|n\/a)\b/i.test(normalized)) {
    deadline_iso = null;
  }

  return {
    deadline_iso,
    clarification_deadline_iso: clarDate,
    conflict,
  };
}

function parseClauses(originalText: string, normalized: string): {
  requirements: IntakeRequirementProposal[];
  conflicts: string[];
} {
  const reqs: IntakeRequirementProposal[] = [];
  const conflicts: string[] = [];
  let idx = 1;

  const pushReq = (text: string, type: 'mandatory' | 'scored' | 'info', weight_pct: number | null, word_limit: number | null) => {
    const clean = text.trim().replace(/^[\s:\-–•*]+|[\s.,;।]+$/g, '');
    if (!clean || clean.length < 3) return;
    // Deduplicate identical clause text
    if (reqs.some((r) => r.text.toLowerCase() === clean.toLowerCase() && r.type === type)) return;
    reqs.push({
      clause_ref: `C${idx}`,
      text: clean,
      type,
      weight_pct,
      word_limit,
    });
    idx += 1;
  };

  // Detect conflicting word limits (e.g. "max 120 words ... max 200 words" on same notice)
  const wordLimitMatches = Array.from(normalized.matchAll(/(?:max|limit|maximum|সর্বোচ্চ)\s*(\d{2,4})\s*(?:words|শব্দ)/gi)).map((m) =>
    Number.parseInt(m[1], 10),
  );
  if (new Set(wordLimitMatches).size > 1 && !/;\s*/.test(normalized)) {
    // Only flag conflict if same clause/section mentions two limits or text contains "conflict" / "however"
    if (/(conflict|but|however|also says|actually|instead)/i.test(normalized)) {
      conflicts.push(`Conflicting word limits detected: ${Array.from(new Set(wordLimitMatches)).join(' vs ')} words`);
    }
  }

  // English Mandatory: ...
  const mandEn = normalized.matchAll(/mandatory\s*(?:requirements?|clauses?)?\s*:\s*([^.\n]+)/gi);
  for (const m of mandEn) {
    const parts = m[1].split(/[,;]|(?:\band\b)/i);
    for (const part of parts) {
      pushReq(part, 'mandatory', null, null);
    }
  }

  // Bangla Mandatory: বাধ্যতামূলক: ...
  const mandBn = originalText.matchAll(/বাধ্যতামূলক\s*(?:শর্ত(?:াবলী)?)?\s*[:：]\s*([^।\n.]+)/gi);
  for (const m of mandBn) {
    const parts = m[1].split(/[,;।]|(?:\sএবং\s)/);
    for (const part of parts) {
      pushReq(part, 'mandatory', null, null);
    }
  }

  // English Scored: ...
  const scoredEn = normalized.matchAll(/scored\s*(?:criteria|criterion|requirements?)?\s*:\s*([^.\n]+)/gi);
  for (const m of scoredEn) {
    const parts = m[1].split(/[,;]/);
    for (const part of parts) {
      const weightMatch = part.match(/(\d{1,3})\s*%/);
      const wordMatch = part.match(/(?:max|limit|maximum|up to)\s*(\d{2,4})\s*words?/i);
      const cleanLabel = part
        .replace(/\(\s*[^)]*\)/g, '')
        .replace(/\b\d{1,3}\s*%\b/g, '')
        .replace(/(?:max|limit|maximum|up to)\s*\d{2,4}\s*words?/gi, '')
        .trim();
      pushReq(
        cleanLabel || part,
        'scored',
        weightMatch ? Number.parseInt(weightMatch[1], 10) : null,
        wordMatch ? Number.parseInt(wordMatch[1], 10) : null,
      );
    }
  }

  // Inline "RFP requires ..." style fallback when no explicit Mandatory:/Scored: headers matched
  if (reqs.length === 0) {
    const reqLines = normalized.matchAll(/(?:requires?|must provide|must submit|must have|deliverable\s*:)\s*([^.\n]+)/gi);
    for (const m of reqLines) {
      const part = m[1].trim();
      const weightMatch = part.match(/(\d{1,3})\s*%/);
      const wordMatch = part.match(/(?:max|limit|maximum|up to)\s*(\d{2,4})\s*words?/i);
      pushReq(
        part,
        weightMatch ? 'scored' : 'mandatory',
        weightMatch ? Number.parseInt(weightMatch[1], 10) : null,
        wordMatch ? Number.parseInt(wordMatch[1], 10) : null,
      );
    }
  }

  // Parse Info / Bid Security / Pre-bid clauses
  const infoMatches = normalized.matchAll(/(?:pre-bid meeting|validity period|bid security)\s*[:\-]?\s*([^.\n]{3,80})/gi);
  for (const m of infoMatches) {
    pushReq(m[0], 'info', null, null);
  }

  return { requirements: reqs, conflicts };
}

function parseTitle(originalText: string): string | null {
  const labeled = originalText.match(/(?:Grant Call|RFP|Tender|Notice|Project|Title|প্রকল্প)\s*[:：\-]\s*([^.\n।]{4,90})/i);
  if (labeled) return labeled[1].trim();
  const firstLine = originalText
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l.length >= 6 && l.length <= 90);
  return firstLine ? firstLine.replace(/[।.]+$/, '') : null;
}

function parseDonor(originalText: string): string | null {
  const m = originalText.match(/(?:Donor|Client|Buyer|Issued by|Organization|সংস্থা)\s*[:：\-]\s*([^.\n।]{3,70})/i);
  return m ? m[1].trim() : null;
}

/** Deterministic fallback IntakeAgent parser (handles English, mixed Bangla-English, Bengali digits, lakh grouping). */
export function deterministicIntakeParse(rawText: string): IntakeExtraction {
  const injection = detectPromptInjection(rawText);
  if (injection.detected) {
    return {
      intent: 'non_rfp',
      title: null,
      donor: null,
      deadline_iso: null,
      clarification_deadline_iso: null,
      ceiling_minor: null,
      currency: null,
      requirements: [],
      conflicts: [],
      unknowns: [],
      confidence: 0.99,
      injection_attempt: true,
      needs_review: true,
      review_reasons: ['Prompt-injection pattern detected and blocked; zero requirements created.'],
      bid_security_flag: false,
    };
  }

  const normalized = normalizeBengaliDigits(rawText);
  const isRfp = RFP_KEYWORDS.some((rx) => rx.test(rawText) || rx.test(normalized));

  if (!isRfp) {
    return {
      intent: 'non_rfp',
      title: null,
      donor: null,
      deadline_iso: null,
      clarification_deadline_iso: null,
      ceiling_minor: null,
      currency: null,
      requirements: [],
      conflicts: [],
      unknowns: [],
      confidence: 0.92,
      injection_attempt: false,
      needs_review: false,
      review_reasons: ['Input does not resemble an RFP, tender, or grant notice.'],
      bid_security_flag: false,
    };
  }

  const budget = parseBudgetCeiling(normalized);
  const dates = parseDeadlines(normalized);
  const clauses = parseClauses(rawText, normalized);
  const conflicts = [...clauses.conflicts];
  if (budget.conflict) conflicts.push(budget.conflict);
  if (dates.conflict) conflicts.push(dates.conflict);

  const unknowns: string[] = [];
  if (budget.ceiling_minor === null) unknowns.push('ceiling_minor');
  if (dates.deadline_iso === null) unknowns.push('deadline_iso');
  if (budget.currency === null) unknowns.push('currency');

  const review_reasons: string[] = ['Deterministic fallback parser used — human review required.'];
  if (unknowns.length > 0) review_reasons.push(`Missing fields left null: ${unknowns.join(', ')}`);
  if (conflicts.length > 0) review_reasons.push(`Conflicts flagged: ${conflicts.join(' | ')}`);

  return {
    intent: 'rfp',
    title: parseTitle(rawText),
    donor: parseDonor(rawText),
    deadline_iso: dates.deadline_iso,
    clarification_deadline_iso: dates.clarification_deadline_iso,
    ceiling_minor: budget.ceiling_minor,
    currency: budget.currency,
    requirements: clauses.requirements,
    conflicts,
    unknowns,
    confidence: conflicts.length > 0 || unknowns.length > 1 ? 0.62 : 0.78,
    injection_attempt: false,
    needs_review: true,
    review_reasons,
    bid_security_flag: /bid security|earnest money|জামানত/i.test(rawText),
  };
}

/** Deterministic cited fallback DraftAgent template built strictly from retrieved KB entries & confirmed team memory. */
export function deterministicDraftGenerate(input: {
  reqText: string;
  wordLimit: number | null;
  matchedEntries: KnowledgeEntry[];
  teamMemory: TeamMemory[];
}): {
  draft_text: string;
  cited_entry_ids: string[];
  unsupported_claims: string[];
  word_count: number;
  confidence: number;
  needs_review: boolean;
} {
  if (input.matchedEntries.length === 0) {
    const gapText =
      'Not in knowledge base: no approved capability record met the 0.15 relevance threshold for this clause. Add verified evidence in the Capability KB before submitting a response.';
    return {
      draft_text: gapText,
      cited_entry_ids: [],
      unsupported_claims: ['Missing verified capability evidence for this clause'],
      word_count: wordCount(gapText),
      confidence: 0.25,
      needs_review: true,
    };
  }

  const toneNote = input.teamMemory.find((m) => m.scope === 'tone');
  const disclaimerNote = input.teamMemory.find((m) => m.scope === 'disclaimer');

  const citedIds = input.matchedEntries.slice(0, 3).map((e) => e.id);
  const sentences: string[] = [];
  sentences.push(`Example Agency Ltd. addresses "${input.reqText.slice(0, 120)}" through documented delivery capability.`);

  for (const e of input.matchedEntries.slice(0, 3)) {
    sentences.push(`${e.title}: ${e.summary} (${e.proof_metric}) [${e.id}].`);
  }
  if (toneNote) {
    sentences.push(`Our delivery approach emphasizes verifiable milestones aligned with ${toneNote.preference_note.toLowerCase().replace(/\.$/, '')}.`);
  }
  if (disclaimerNote) {
    sentences.push(disclaimerNote.preference_note);
  }

  let draft_text = sentences.join(' ');
  // Keep fallback safely within word_limit when provided
  if (input.wordLimit && input.wordLimit > 20) {
    const words = draft_text.split(/\s+/);
    if (words.length > input.wordLimit) {
      const target = Math.max(15, input.wordLimit - 4);
      draft_text = `${words.slice(0, target).join(' ')} [${citedIds[0]}].`;
    }
  }

  return {
    draft_text,
    cited_entry_ids: citedIds,
    unsupported_claims: [],
    word_count: wordCount(draft_text),
    confidence: 0.72,
    needs_review: true,
  };
}
