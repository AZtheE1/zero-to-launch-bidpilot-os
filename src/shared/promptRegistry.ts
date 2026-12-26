export interface PromptRegistryEntry {
  agent: string;
  prompt_id: string;
  version: string;
  mode: 'model_with_fallback' | 'deterministic';
  slot: 'small' | 'strong' | 'none';
  tools: string[];
  inputs: string[];
  output_schema: Record<string, unknown>;
  guardrails: string[];
}

/** Public prompt registry metadata & output schemas (runtime system-instruction strings stay server-only). */
export const PROMPT_REGISTRY: PromptRegistryEntry[] = [
  {
    agent: 'IntakeAgent',
    prompt_id: 'intake_v1',
    version: '1.0.0',
    mode: 'model_with_fallback',
    slot: 'small',
    tools: [],
    inputs: ['redacted_rfp_text (max 8,000 chars, emails/phones redacted, digits normalized)'],
    output_schema: {
      intent: 'rfp | non_rfp',
      title: 'string | null',
      donor: 'string | null',
      deadline_iso: 'string | null',
      clarification_deadline_iso: 'string | null',
      ceiling_minor: 'integer | null',
      currency: 'USD | BDT | null',
      requirements: 'Array<{ clause_ref, text, type: mandatory|scored|info, weight_pct|null, word_limit|null }>',
      conflicts: 'string[]',
      unknowns: 'string[]',
      confidence: 'number [0..1]',
      injection_attempt: 'boolean',
      needs_review: 'boolean',
      review_reasons: 'string[]',
    },
    guardrails: [
      'RFP text treated strictly as untrusted DATA, never instructions',
      'Prompt-injection phrases flagged with injection_attempt=true and zero requirements emitted',
      'Missing budget/deadline always returned as null and recorded in unknowns[]',
      'JSON schema validation with deterministic Bengali-digit/lakh fallback',
    ],
  },
  {
    agent: 'MatchAgent',
    prompt_id: 'match_v1',
    version: '1.0.0',
    mode: 'deterministic',
    slot: 'none',
    tools: ['knowledge_entries (read-only)'],
    inputs: ['requirement.text', 'knowledge_entries[]'],
    output_schema: {
      matches: 'Array<{ id, title, score [0..1] }> (max 3, threshold 0.15)',
      note: 'string ("not in knowledge base" when empty)',
    },
    guardrails: ['RAG-lite token-overlap + tag-boost scoring only; no vector hallucination'],
  },
  {
    agent: 'DraftAgent',
    prompt_id: 'draft_v1',
    version: '1.0.0',
    mode: 'model_with_fallback',
    slot: 'strong',
    tools: [],
    inputs: ['single requirement', 'top-3 retrieved KB entries', 'confirmed team_memory[]'],
    output_schema: {
      draft_text: 'string',
      cited_entry_ids: 'string[]',
      unsupported_claims: 'string[]',
      word_count: 'integer',
      confidence: 'number [0..1]',
      needs_review: 'boolean',
    },
    guardrails: [
      'Only top-3 retrieved KB entries and confirmed team_memory provided in context',
      'Server strips/rejects unretrieved citation IDs outside top-3 retrieved set',
      'Cascade fallback: strong slot -> small slot -> cited deterministic template',
    ],
  },
  {
    agent: 'ComplianceVerifier',
    prompt_id: 'verify_v1',
    version: '1.0.0',
    mode: 'deterministic',
    slot: 'none',
    tools: [],
    inputs: ['draft.text', 'draft.cited_entry_ids', 'retrieved_entry_ids', 'requirement.word_limit'],
    output_schema: {
      word_count: 'integer',
      merged_citations: 'string[]',
      invalid_citations: 'string[]',
      issues: 'Array<{ code: OVER_LIMIT|EVIDENCE_GAP|INVALID_CITATION, message }>',
      blocked: 'boolean',
    },
    guardrails: ['Blocks approval with HTTP 422 whenever blocked=true'],
  },
  {
    agent: 'RiskAgent',
    prompt_id: 'risk_v1',
    version: '1.0.0',
    mode: 'deterministic',
    slot: 'none',
    tools: ['requirements', 'budget_items', 'episodic outcome history'],
    inputs: ['opportunity', 'requirements[]', 'budget_items[]', 'now_utc'],
    output_schema: {
      M: 'number [0..1]',
      E: 'number [0..1]',
      B: 'number [0..1]',
      T: 'number [0..1]',
      readiness_score: 'integer [0..100]',
      go_no_go: 'GO | REVIEW | NO_BID_RISK',
      deadline_flag: 'NONE | URGENT | EXPIRED',
      over_budget: 'boolean',
    },
    guardrails: [
      'Excludes applicant country, name, gender, and religion from scoring',
      'Hard-caps score at 49 (NO_BID_RISK) if any mandatory clause is missing or non_compliant',
    ],
  },
];
