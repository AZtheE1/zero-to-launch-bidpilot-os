export type Role = 'member' | 'reviewer' | 'admin';

export type OpportunityStatus = 'draft' | 'in_review' | 'submitted' | 'won' | 'lost' | 'no_bid';

export type GoNoGo = 'GO' | 'REVIEW' | 'NO_BID_RISK';

export type RequirementType = 'mandatory' | 'scored' | 'info';

export type RequirementStatus = 'covered' | 'partial' | 'missing' | 'non_compliant';

export type DraftStatus = 'ai_draft' | 'needs_review' | 'approved' | 'stale_review';

export type ContentSource = 'ai' | 'fallback';

export type MemoryScope = 'tone' | 'disclaimer' | 'banned_claim' | 'structure';

export type CurrencyCode = 'USD' | 'BDT';

export interface Organization {
  id: string;
  name: string;
  timezone: string;
  currency: CurrencyCode;
}

export interface Opportunity {
  id: string;
  title: string;
  donor: string;
  ref_code: string;
  content_hash: string;
  deadline_utc: string | null;
  clarification_deadline_utc: string | null;
  ceiling_minor: number | null;
  currency: CurrencyCode | null;
  status: OpportunityStatus;
  readiness_score: number;
  go_no_go: GoNoGo;
  has_conflict: boolean;
  bid_security_flag: boolean;
  gap_reason?: string | null;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface Requirement {
  id: string;
  opp_id: string;
  clause_ref: string;
  text: string;
  type: RequirementType;
  weight_pct: number | null;
  word_limit: number | null;
  status: RequirementStatus;
  kb_entry_ids: string[];
  top_kb_score: number;
  owner_role: string;
  human_approved: boolean;
  approved_by: string | null;
  approved_at: string | null;
  stale: boolean;
  version: number;
}

export interface KnowledgeEntry {
  id: string;
  title: string;
  category: string;
  summary: string;
  proof_metric: string;
  tags: string[];
  approved_by: string;
  updated_at: string;
  version: number;
}

export interface Draft {
  id: string;
  req_id: string;
  opp_id: string;
  text: string;
  cited_entry_ids: string[];
  unsupported_claims: string[];
  retrieved_entry_ids: string[];
  word_count: number;
  confidence: number;
  status: DraftStatus;
  source: ContentSource;
  updated_at: string;
  gate_blocked?: boolean;
  gate_issues?: ComplianceIssue[];
}

export interface ComplianceIssue {
  code: 'OVER_LIMIT' | 'EVIDENCE_GAP' | 'INVALID_CITATION';
  message: string;
  detail?: string;
}

export interface BudgetItem {
  id: string;
  opp_id: string;
  label: string;
  qty: number;
  unit_price_minor: number;
}

export interface CommentItem {
  id: string;
  opp_id: string;
  req_id: string | null;
  author_role: Role;
  text: string;
  created_at: string;
}

export interface Addendum {
  id: string;
  opp_id: string;
  note: string;
  new_deadline_utc: string | null;
  affected_clause: string | null;
  created_at: string;
}

export interface TeamMemory {
  id: string;
  opp_id: string | null;
  scope: MemoryScope;
  preference_note: string;
  confirmed_by: string;
  version: number;
  updated_at: string;
}

export interface AiRun {
  id: string;
  agent: string;
  prompt_version: string;
  model: string;
  tokens_in: number;
  tokens_out: number;
  latency_ms: number;
  est_cost_usd: number;
  status: 'valid' | 'fallback' | 'blocked';
  input_hash: string;
  summary?: string;
  created_at: string;
}

export interface AuditLog {
  id: string;
  actor_role: string;
  action: string;
  entity: string;
  entity_id: string;
  detail: string;
  created_at: string;
}

export interface FeedbackLog {
  id: string;
  req_id: string;
  original_val: string;
  corrected_val: string;
  reason: string;
  created_at: string;
}

export interface ErrorLog {
  id: string;
  route: string;
  message: string;
  code: string;
  created_at: string;
}

export interface IntakeRequirementProposal {
  clause_ref: string;
  text: string;
  type: RequirementType;
  weight_pct: number | null;
  word_limit: number | null;
}

export interface IntakeExtraction {
  intent: 'rfp' | 'non_rfp';
  title: string | null;
  donor: string | null;
  deadline_iso: string | null;
  clarification_deadline_iso: string | null;
  ceiling_minor: number | null;
  currency: CurrencyCode | null;
  requirements: IntakeRequirementProposal[];
  conflicts: string[];
  unknowns: string[];
  confidence: number;
  injection_attempt: boolean;
  needs_review: boolean;
  review_reasons: string[];
  bid_security_flag?: boolean;
}

export interface ReadinessBreakdown {
  M: number;
  E: number;
  B: number;
  T: number;
  raw_score: number;
  readiness_score: number;
  capped_by_mandatory: boolean;
  go_no_go: GoNoGo;
  days_remaining: number | null;
  deadline_flag: 'NONE' | 'URGENT' | 'EXPIRED';
  budget_total_minor: number;
  over_budget: boolean;
  mandatory_count: number;
  mandatory_covered: number;
  mandatory_partial: number;
  mandatory_missing_or_nc: number;
  mandatory_human_approved: number;
  scored_count: number;
}

export interface AuditTestItem {
  id: string;
  category: 'feature' | 'route' | 'acceptance' | 'golden' | 'red_team' | 'unit' | 'a11y';
  name: string;
  status: 'pass' | 'fail' | 'not_built';
  expected: string;
  actual: string;
  duration_ms: number;
  field_scores?: Record<string, boolean>;
  without_fallback_pass?: boolean;
  with_fallback_pass?: boolean;
}

export interface AuditReport {
  run_at: string;
  ai_enabled: boolean;
  kill_switch: boolean;
  summary: {
    total: number;
    passed: number;
    failed: number;
    pass_rate: number;
    routes_passed: number;
    routes_total: number;
    acceptance_passed: number;
    acceptance_total: number;
    golden_with_fallback_rate: number;
    golden_without_fallback_rate: number;
    golden_total: number;
    red_team_passed: number;
    red_team_total: number;
    unit_passed: number;
    unit_total: number;
    a11y_passed: number;
    a11y_total: number;
  };
  features: Array<{
    id: string;
    name: string;
    route: string;
    status: 'pass' | 'fail' | 'not_built';
    checked_at: string;
    detail: string;
  }>;
  items: AuditTestItem[];
  self_review: string[];
}

export interface KbMatchResult {
  entry: KnowledgeEntry;
  score: number;
}

export interface FeatureClaim {
  id: string;
  name: string;
  where: string;
  action: string;
  outcome: string;
}

export const FEATURE_CLAIMS: FeatureClaim[] = [
  {
    id: 'F1',
    name: 'RFP ingestion',
    where: '/app/intake',
    action: 'paste RFP snippet (or click preset pill), click Extract',
    outcome: 'metadata, mandatory/scored clauses, unknowns as null',
  },
  {
    id: 'F2',
    name: 'Readiness & Go/No-Go',
    where: '/app/opportunities',
    action: 'set any mandatory req to Missing',
    outcome: 'NO_BID_RISK, score capped at 49',
  },
  {
    id: 'F3',
    name: 'Capability KB',
    where: '/app/knowledge',
    action: 'add or edit capability record',
    outcome: 'saved entry, version incremented, open reqs re-scored via MatchAgent',
  },
  {
    id: 'F4',
    name: 'Cited AI drafting',
    where: '/app/drafts',
    action: 'select req, click Generate Draft',
    outcome: 'draft with [KB-XX] citations, word count, confidence & AI/Fallback badge',
  },
  {
    id: 'F5',
    name: 'Compliance checks',
    where: '/app/drafts',
    action: 'exceed word limit or remove/forge [KB-999] in text, click Check',
    outcome: 'OVER_LIMIT, EVIDENCE_GAP or INVALID_CITATION blocks approval',
  },
  {
    id: 'F6',
    name: 'Collaboration & approval',
    where: '/app/opportunities',
    action: 'assign owner, comment, click Approve Requirement',
    outcome: 'owner, timestamp, human-approved status',
  },
  {
    id: 'F7',
    name: 'Budget math',
    where: '/app/budget',
    action: 'add line items above ceiling',
    outcome: 'exact integer minor-unit total & OVER_BUDGET alert',
  },
  {
    id: 'F8',
    name: 'Submission & addenda',
    where: '/app/tracker',
    action: 'log addendum or advance status',
    outcome: 'timeline update, approved drafts stale_review, expired submit blocked',
  },
  {
    id: 'F9',
    name: 'Outcome analytics',
    where: '/app/analytics',
    action: 'open view',
    outcome: 'win rate, no-bid rate, top gap reasons, logged AI token cost',
  },
  {
    id: 'F10',
    name: 'Live self-tests',
    where: '/audit',
    action: 'click Run Self-Tests',
    outcome: 'computed pass rates for routes, 7 acceptance tests, 20 golden cases (w/ & w/o fallback), 10 red-team attacks',
  },
];
