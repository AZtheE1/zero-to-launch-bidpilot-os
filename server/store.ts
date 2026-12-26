import crypto from 'node:crypto';
import { computeReadiness, wordCount } from '../src/shared/domain.ts';
import type {
  Addendum,
  AiRun,
  AuditLog,
  AuditReport,
  BudgetItem,
  CommentItem,
  Draft,
  ErrorLog,
  FeedbackLog,
  KnowledgeEntry,
  Opportunity,
  Organization,
  Requirement,
  TeamMemory,
} from '../src/shared/types.ts';
import { matchKnowledgeEntries } from './rag.ts';

export interface AppConfig {
  kill_switch: boolean;
  rate_limit_per_hour: number;
  max_input_chars: number;
  storage_mode: 'in_memory';
  region_note: string;
}

export interface DataStore {
  organization: Organization;
  opportunities: Opportunity[];
  requirements: Requirement[];
  knowledge_entries: KnowledgeEntry[];
  drafts: Draft[];
  budget_items: BudgetItem[];
  comments: CommentItem[];
  addenda: Addendum[];
  team_memory: TeamMemory[];
  ai_runs: AiRun[];
  audit_log: AuditLog[];
  feedback_log: FeedbackLog[];
  error_log: ErrorLog[];
  latest_audit: AuditReport | null;
  config: AppConfig;
  started_at_ms: number;
}

export function sha256(text: string): string {
  return crypto.createHash('sha256').update(text).digest('hex');
}

function isoOffsetDays(baseMs: number, days: number, hourUtc: number = 12): string {
  const d = new Date(baseMs + days * 86400000);
  d.setUTCHours(hourUtc, 0, 0, 0);
  return d.toISOString();
}

export function createSeedStore(nowMs: number = Date.now()): DataStore {
  const organization: Organization = {
    id: 'ORG-01',
    name: 'Example Agency Ltd. (fictional)',
    timezone: 'Asia/Dhaka',
    currency: 'USD',
  };

  const knowledge_entries: KnowledgeEntry[] = [
    {
      id: 'KB-01',
      title: 'Cyber Hygiene & AppSec Practices (Example)',
      category: 'Security',
      summary: 'Documented OWASP-aligned code review, input validation, PII redaction, and role-based access checklists maintained across web builds.',
      proof_metric: 'Synthetic metric: 100% of 14 demo releases passed internal security checklist',
      tags: ['cyber', 'security', 'hygiene', 'owasp', 'pii', 'rbac', 'iso'],
      approved_by: 'reviewer',
      updated_at: isoOffsetDays(nowMs, -12),
      version: 2,
    },
    {
      id: 'KB-02',
      title: 'React, TypeScript & Node.js Portal Delivery',
      category: 'Engineering',
      summary: 'Accessible React/Node web portals engineered for low-bandwidth civic and health reporting with strict TypeScript contracts and modular APIs.',
      proof_metric: 'Synthetic metric: 6 civic/health portal prototypes shipped under 10 weeks',
      tags: ['react', 'node', 'portal', 'web', 'typescript', 'ux', 'accessible', 'health'],
      approved_by: 'reviewer',
      updated_at: isoOffsetDays(nowMs, -8),
      version: 3,
    },
    {
      id: 'KB-03',
      title: 'Bilingual Bangla & English Support',
      category: 'Localization',
      summary: 'UI/UX design, Hind Siliguri typography, Bengali-digit normalization, and bilingual field training documentation for Bangladesh districts.',
      proof_metric: 'Synthetic metric: 2,400+ field survey forms tested in Bangla & English',
      tags: ['bangla', 'bengali', 'english', 'bilingual', 'localization', 'dhaka', 'training', 'ux'],
      approved_by: 'reviewer',
      updated_at: isoOffsetDays(nowMs, -5),
      version: 1,
    },
    {
      id: 'KB-04',
      title: 'Cloud Operations & Cost Controls',
      category: 'Infrastructure',
      summary: 'Containerized Cloud Run deployments, health checks, automated rollback runbooks, and structured monitoring alerts without vendor lock-in.',
      proof_metric: 'Synthetic metric: 99.6% uptime target across 90-day pilot window',
      tags: ['cloud', 'cloud run', 'devops', 'ops', 'infrastructure', 'sla', 'monitoring', 'uptime'],
      approved_by: 'admin',
      updated_at: isoOffsetDays(nowMs, -14),
      version: 2,
    },
    {
      id: 'KB-05',
      title: 'ISO-Ready Quality Practices (Example)',
      category: 'Compliance',
      summary: 'Example quality management SOPs aligned with ISO 9001 and ISO 27001 readiness checklists (marked example; no external certification claimed).',
      proof_metric: 'Synthetic metric: Quarterly internal SOP audit completed for 4 teams',
      tags: ['iso', 'quality', 'compliance', 'audit', 'sop', 'governance', 'registered'],
      approved_by: 'admin',
      updated_at: isoOffsetDays(nowMs, -20),
      version: 1,
    },
    {
      id: 'KB-06',
      title: 'Core Engineering & Proposal Team Profiles',
      category: 'Staffing',
      summary: '28-person cross-functional team (fictional profiles) spanning solution architects, full-stack engineers, bilingual UX researchers, and QA leads.',
      proof_metric: 'Synthetic metric: Average 6.4 years delivery experience across key leads',
      tags: ['team', 'staff', 'cv', 'experience', '3 years', 'engineers', 'ngo', 'consultancy'],
      approved_by: 'reviewer',
      updated_at: isoOffsetDays(nowMs, -9),
      version: 2,
    },
    {
      id: 'KB-07',
      title: 'Donor Financial Reporting & Audit Trail',
      category: 'Finance',
      summary: 'Integer minor-unit budgeting, variance alerts, VAT/tax line separation, and immutable submission audit logs supporting USD and BDT.',
      proof_metric: 'Synthetic metric: Zero rounding discrepancies across 18 mock grant budgets',
      tags: ['budget', 'finance', 'usd', 'bdt', 'donor', 'reporting', 'audit', 'trade license'],
      approved_by: 'admin',
      updated_at: isoOffsetDays(nowMs, -18),
      version: 1,
    },
    {
      id: 'KB-08',
      title: 'Mobile Field Reporting & Offline Sync',
      category: 'Mobile',
      summary: 'Mobile-first responsive web apps with 360px touch ergonomics, draft persistence, and queued sync for intermittent rural connectivity.',
      proof_metric: 'Synthetic metric: 360px viewport tests pass across 12 workflow screens',
      tags: ['mobile', 'offline', 'field', 'reporting', 'app', 'rural', 'responsive', 'ux'],
      approved_by: 'reviewer',
      updated_at: isoOffsetDays(nowMs, -11),
      version: 1,
    },
    {
      id: 'KB-09',
      title: 'Analytics & M&E Dashboards',
      category: 'Data',
      summary: 'Clean KPI dashboards, outcome trackers, SVG visualizations, and CSV/JSON export pipelines built for monitoring and evaluation teams.',
      proof_metric: 'Synthetic metric: 5 donor M&E dashboard templates ready for deployment',
      tags: ['analytics', 'dashboard', 'kpi', 'data', 'export', 'logistics', 'monitoring', 'evaluation'],
      approved_by: 'reviewer',
      updated_at: isoOffsetDays(nowMs, -15),
      version: 1,
    },
    {
      id: 'KB-10',
      title: 'Accessibility & Inclusive Design Checklist',
      category: 'Design',
      summary: 'WCAG AA contrast targets (>=4.5:1), keyboard navigation, visible focus rings, screen-reader landmarks, and Bangla matra line-height hygiene.',
      proof_metric: 'Synthetic metric: 100% keyboard-accessible navigation in internal UI kit',
      tags: ['accessibility', 'wcag', 'ux', 'design', 'contrast', 'keyboard', 'civic', 'portal'],
      approved_by: 'reviewer',
      updated_at: isoOffsetDays(nowMs, -6),
      version: 2,
    },
  ];

  const opportunities: Opportunity[] = [
    {
      id: 'OPP-01',
      title: 'Community Health Reporting Grant',
      donor: 'Synthetic Health Foundation',
      ref_code: 'SHF-2026-014',
      content_hash: sha256('OPP-01 Synthetic Health Foundation Community Health Reporting Grant'),
      deadline_utc: isoOffsetDays(nowMs, 2, 11), // URGENT (now+2d)
      clarification_deadline_utc: isoOffsetDays(nowMs, -3, 11),
      ceiling_minor: 5000000, // $50,000.00
      currency: 'USD',
      status: 'in_review',
      readiness_score: 0,
      go_no_go: 'GO',
      has_conflict: false,
      bid_security_flag: true,
      gap_reason: null,
      version: 1,
      created_at: isoOffsetDays(nowMs, -14),
      updated_at: isoOffsetDays(nowMs, -1),
    },
    {
      id: 'OPP-02',
      title: 'Corporate Cloud Modernization RFP',
      donor: 'Apex Retail Corp (fictional)',
      ref_code: 'ARC-RFP-2026-09',
      content_hash: sha256('OPP-02 Apex Retail Corp Corporate Cloud Modernization RFP'),
      deadline_utc: isoOffsetDays(nowMs, 18, 12),
      clarification_deadline_utc: isoOffsetDays(nowMs, 6, 12),
      ceiling_minor: 8500000, // $85,000.00
      currency: 'USD',
      status: 'draft',
      readiness_score: 0,
      go_no_go: 'REVIEW',
      has_conflict: false,
      bid_security_flag: false,
      gap_reason: null,
      version: 1,
      created_at: isoOffsetDays(nowMs, -6),
      updated_at: isoOffsetDays(nowMs, -1),
    },
    {
      id: 'OPP-03',
      title: 'Civic Transit e-Tender Portal',
      donor: 'Civic Transit Office (fictional)',
      ref_code: 'CTO-ET-2026-03',
      content_hash: sha256('OPP-03 Civic Transit Office Civic Transit e-Tender Portal'),
      deadline_utc: isoOffsetDays(nowMs, -10, 12), // EXPIRED
      clarification_deadline_utc: isoOffsetDays(nowMs, -20, 12),
      ceiling_minor: 45000000, // BDT 4,50,000.00
      currency: 'BDT',
      status: 'no_bid',
      readiness_score: 0,
      go_no_go: 'NO_BID_RISK',
      has_conflict: false,
      bid_security_flag: true,
      gap_reason: 'Expired deadline',
      version: 1,
      created_at: isoOffsetDays(nowMs, -30),
      updated_at: isoOffsetDays(nowMs, -10),
    },
    {
      id: 'OPP-04',
      title: 'District WASH Data Platform',
      donor: 'Delta Donor Trust (fictional)',
      ref_code: 'DDT-2026-WASH-07',
      content_hash: sha256('OPP-04 Delta Donor Trust District WASH Data Platform'),
      deadline_utc: isoOffsetDays(nowMs, 9, 10),
      clarification_deadline_utc: isoOffsetDays(nowMs, 2, 10),
      ceiling_minor: 6200000, // $62,000.00
      currency: 'USD',
      status: 'submitted',
      readiness_score: 0,
      go_no_go: 'GO',
      has_conflict: true,
      bid_security_flag: true,
      gap_reason: 'Conflicting word limit addendum',
      version: 2,
      created_at: isoOffsetDays(nowMs, -22),
      updated_at: isoOffsetDays(nowMs, -2),
    },
    {
      id: 'OPP-05',
      title: 'Civic Learning Portal Upgrade',
      donor: 'Regional Ed Fund (fictional)',
      ref_code: 'REF-2026-EDU-02',
      content_hash: sha256('OPP-05 Regional Ed Fund Civic Learning Portal Upgrade'),
      deadline_utc: isoOffsetDays(nowMs, -40, 12),
      clarification_deadline_utc: isoOffsetDays(nowMs, -52, 12),
      ceiling_minor: 4000000, // $40,000.00
      currency: 'USD',
      status: 'won',
      readiness_score: 0,
      go_no_go: 'GO',
      has_conflict: false,
      bid_security_flag: false,
      gap_reason: null,
      version: 3,
      created_at: isoOffsetDays(nowMs, -65),
      updated_at: isoOffsetDays(nowMs, -30),
    },
    {
      id: 'OPP-06',
      title: 'Fleet Analytics & Dispatch Bid',
      donor: 'Metro Logistics (fictional)',
      ref_code: 'ML-RFP-2026-11',
      content_hash: sha256('OPP-06 Metro Logistics Fleet Analytics & Dispatch Bid'),
      deadline_utc: isoOffsetDays(nowMs, -25, 12),
      clarification_deadline_utc: isoOffsetDays(nowMs, -35, 12),
      ceiling_minor: null, // Unknown budget example
      currency: null,
      status: 'lost',
      readiness_score: 0,
      go_no_go: 'REVIEW',
      has_conflict: false,
      bid_security_flag: false,
      gap_reason: 'Missing budget ceiling & weak pricing fit',
      version: 2,
      created_at: isoOffsetDays(nowMs, -50),
      updated_at: isoOffsetDays(nowMs, -18),
    },
  ];

  // Seed 24 requirements across OPP-01..06
  const rawReqs: Array<Omit<Requirement, 'kb_entry_ids' | 'top_kb_score' | 'version'>> = [
    // OPP-01 (5 reqs: 2 mandatory covered, 2 scored, 1 info)
    {
      id: 'REQ-01',
      opp_id: 'OPP-01',
      clause_ref: 'C1.1',
      text: 'Registered NGO or IT consultancy with valid trade license and 3 years delivery experience',
      type: 'mandatory',
      weight_pct: null,
      word_limit: null,
      status: 'covered',
      owner_role: 'admin',
      human_approved: true,
      approved_by: 'reviewer',
      approved_at: isoOffsetDays(nowMs, -3),
      stale: false,
    },
    {
      id: 'REQ-02',
      opp_id: 'OPP-01',
      clause_ref: 'C1.2',
      text: 'Documented cyber hygiene, PII redaction, and role-based access security practices',
      type: 'mandatory',
      weight_pct: null,
      word_limit: 150,
      status: 'covered',
      owner_role: 'reviewer',
      human_approved: true,
      approved_by: 'reviewer',
      approved_at: isoOffsetDays(nowMs, -2),
      stale: false,
    },
    {
      id: 'REQ-03',
      opp_id: 'OPP-01',
      clause_ref: 'C2.1',
      text: 'Accessible React/Node UX plan with Bangla and English field clinic workflows',
      type: 'scored',
      weight_pct: 35,
      word_limit: 120,
      status: 'covered',
      owner_role: 'member',
      human_approved: false,
      approved_by: null,
      approved_at: null,
      stale: false,
    },
    {
      id: 'REQ-04',
      opp_id: 'OPP-01',
      clause_ref: 'C2.2',
      text: 'Mobile offline field reporting architecture and monitoring dashboard approach',
      type: 'scored',
      weight_pct: 30,
      word_limit: 180,
      status: 'partial',
      owner_role: 'member',
      human_approved: false,
      approved_by: null,
      approved_at: null,
      stale: false,
    },
    {
      id: 'REQ-05',
      opp_id: 'OPP-01',
      clause_ref: 'C3.1',
      text: 'Bid validity period 90 days; bid security tracking flag required (no legal advice)',
      type: 'info',
      weight_pct: null,
      word_limit: null,
      status: 'covered',
      owner_role: 'reviewer',
      human_approved: false,
      approved_by: null,
      approved_at: null,
      stale: false,
    },
    // OPP-02 (4 reqs)
    {
      id: 'REQ-06',
      opp_id: 'OPP-02',
      clause_ref: 'M1',
      text: 'ISO-ready quality and security governance SOP documentation',
      type: 'mandatory',
      weight_pct: null,
      word_limit: null,
      status: 'partial',
      owner_role: 'admin',
      human_approved: false,
      approved_by: null,
      approved_at: null,
      stale: false,
    },
    {
      id: 'REQ-07',
      opp_id: 'OPP-02',
      clause_ref: 'M2',
      text: 'Cloud operations runbook with rollback procedure and uptime SLA monitoring',
      type: 'mandatory',
      weight_pct: null,
      word_limit: 140,
      status: 'covered',
      owner_role: 'reviewer',
      human_approved: true,
      approved_by: 'admin',
      approved_at: isoOffsetDays(nowMs, -2),
      stale: false,
    },
    {
      id: 'REQ-08',
      opp_id: 'OPP-02',
      clause_ref: 'S1',
      text: 'Cost-controlled container migration plan on modern cloud infrastructure',
      type: 'scored',
      weight_pct: 40,
      word_limit: 200,
      status: 'covered',
      owner_role: 'member',
      human_approved: false,
      approved_by: null,
      approved_at: null,
      stale: false,
    },
    {
      id: 'REQ-09',
      opp_id: 'OPP-02',
      clause_ref: 'S2',
      text: 'Core engineering team profiles and experience delivering React/Node portals',
      type: 'scored',
      weight_pct: 25,
      word_limit: 160,
      status: 'partial',
      owner_role: 'member',
      human_approved: false,
      approved_by: null,
      approved_at: null,
      stale: false,
    },
    // OPP-03 (4 reqs - expired, 1 missing mandatory)
    {
      id: 'REQ-10',
      opp_id: 'OPP-03',
      clause_ref: 'E1',
      text: 'Hardware fare-gate firmware certification (outside agency capability KB)',
      type: 'mandatory',
      weight_pct: null,
      word_limit: null,
      status: 'missing',
      owner_role: 'admin',
      human_approved: false,
      approved_by: null,
      approved_at: null,
      stale: false,
    },
    {
      id: 'REQ-11',
      opp_id: 'OPP-03',
      clause_ref: 'E2',
      text: 'ট্রেড লাইসেন্স ও আর্থিক নিরীক্ষা প্রতিবেদন (Bangla submission required)',
      type: 'mandatory',
      weight_pct: null,
      word_limit: null,
      status: 'covered',
      owner_role: 'reviewer',
      human_approved: false,
      approved_by: null,
      approved_at: null,
      stale: false,
    },
    {
      id: 'REQ-12',
      opp_id: 'OPP-03',
      clause_ref: 'E3',
      text: 'Public civic portal accessibility and bilingual Bangla UI',
      type: 'scored',
      weight_pct: 30,
      word_limit: 150,
      status: 'covered',
      owner_role: 'member',
      human_approved: false,
      approved_by: null,
      approved_at: null,
      stale: false,
    },
    {
      id: 'REQ-13',
      opp_id: 'OPP-03',
      clause_ref: 'E4',
      text: 'Pre-bid meeting attendance mandatory (missed window)',
      type: 'info',
      weight_pct: null,
      word_limit: null,
      status: 'non_compliant',
      owner_role: 'reviewer',
      human_approved: false,
      approved_by: null,
      approved_at: null,
      stale: false,
    },
    // OPP-04 (4 reqs - conflict + addendum)
    {
      id: 'REQ-14',
      opp_id: 'OPP-04',
      clause_ref: 'W1',
      text: 'Donor financial reporting with integer BDT/USD audit trail',
      type: 'mandatory',
      weight_pct: null,
      word_limit: null,
      status: 'covered',
      owner_role: 'admin',
      human_approved: true,
      approved_by: 'admin',
      approved_at: isoOffsetDays(nowMs, -8),
      stale: false,
    },
    {
      id: 'REQ-15',
      opp_id: 'OPP-04',
      clause_ref: 'W2',
      text: 'Rural mobile reporting and offline queue sync architecture [CONFLICT: 120 vs 200 words]',
      type: 'scored',
      weight_pct: 35,
      word_limit: 120,
      status: 'covered',
      owner_role: 'member',
      human_approved: true,
      approved_by: 'reviewer',
      approved_at: isoOffsetDays(nowMs, -6),
      stale: true,
    },
    {
      id: 'REQ-16',
      opp_id: 'OPP-04',
      clause_ref: 'W3',
      text: 'Bilingual Bangla and English field training materials',
      type: 'scored',
      weight_pct: 25,
      word_limit: 150,
      status: 'covered',
      owner_role: 'reviewer',
      human_approved: true,
      approved_by: 'reviewer',
      approved_at: isoOffsetDays(nowMs, -5),
      stale: false,
    },
    {
      id: 'REQ-17',
      opp_id: 'OPP-04',
      clause_ref: 'W4',
      text: 'Security & PII redaction guidelines for donor survey uploads',
      type: 'mandatory',
      weight_pct: null,
      word_limit: null,
      status: 'covered',
      owner_role: 'reviewer',
      human_approved: true,
      approved_by: 'admin',
      approved_at: isoOffsetDays(nowMs, -6),
      stale: false,
    },
    // OPP-05 (4 reqs - won)
    {
      id: 'REQ-18',
      opp_id: 'OPP-05',
      clause_ref: 'ED1',
      text: 'WCAG AA accessible React/Node civic learning portal',
      type: 'mandatory',
      weight_pct: null,
      word_limit: 180,
      status: 'covered',
      owner_role: 'reviewer',
      human_approved: true,
      approved_by: 'reviewer',
      approved_at: isoOffsetDays(nowMs, -45),
      stale: false,
    },
    {
      id: 'REQ-19',
      opp_id: 'OPP-05',
      clause_ref: 'ED2',
      text: 'Bangla and English content localization workflow',
      type: 'scored',
      weight_pct: 30,
      word_limit: 150,
      status: 'covered',
      owner_role: 'member',
      human_approved: true,
      approved_by: 'reviewer',
      approved_at: isoOffsetDays(nowMs, -44),
      stale: false,
    },
    {
      id: 'REQ-20',
      opp_id: 'OPP-05',
      clause_ref: 'ED3',
      text: 'Cloud ops SLA and automated deployment runbooks',
      type: 'scored',
      weight_pct: 25,
      word_limit: 140,
      status: 'covered',
      owner_role: 'admin',
      human_approved: true,
      approved_by: 'admin',
      approved_at: isoOffsetDays(nowMs, -43),
      stale: false,
    },
    {
      id: 'REQ-21',
      opp_id: 'OPP-05',
      clause_ref: 'ED4',
      text: 'Dedicated QA and proposal governance leads',
      type: 'mandatory',
      weight_pct: null,
      word_limit: null,
      status: 'covered',
      owner_role: 'admin',
      human_approved: true,
      approved_by: 'admin',
      approved_at: isoOffsetDays(nowMs, -43),
      stale: false,
    },
    // OPP-06 (3 reqs - lost, unknown budget)
    {
      id: 'REQ-22',
      opp_id: 'OPP-06',
      clause_ref: 'L1',
      text: 'Real-time GPS logistics hardware integration and depot sensors',
      type: 'mandatory',
      weight_pct: null,
      word_limit: null,
      status: 'partial',
      owner_role: 'admin',
      human_approved: false,
      approved_by: null,
      approved_at: null,
      stale: false,
    },
    {
      id: 'REQ-23',
      opp_id: 'OPP-06',
      clause_ref: 'L2',
      text: 'Fleet analytics dashboard and CSV/JSON export pipelines',
      type: 'scored',
      weight_pct: 40,
      word_limit: 160,
      status: 'covered',
      owner_role: 'member',
      human_approved: false,
      approved_by: null,
      approved_at: null,
      stale: false,
    },
    {
      id: 'REQ-24',
      opp_id: 'OPP-06',
      clause_ref: 'L3',
      text: 'Unknown financial ceiling: buyer requested lump-sum estimate without scope bounds',
      type: 'info',
      weight_pct: null,
      word_limit: null,
      status: 'partial',
      owner_role: 'reviewer',
      human_approved: false,
      approved_by: null,
      approved_at: null,
      stale: false,
    },
  ];

  const requirements: Requirement[] = rawReqs.map((r) => {
    const matched = matchKnowledgeEntries(r.text, knowledge_entries, 3);
    return {
      ...r,
      kb_entry_ids: matched.matches.map((m) => m.entry.id),
      top_kb_score: matched.matches[0]?.score ?? 0,
      version: 1,
    };
  });

  const makeDraft = (
    id: string,
    reqId: string,
    oppId: string,
    text: string,
    cited: string[],
    status: Draft['status'],
    source: Draft['source'],
    confidence: number,
  ): Draft => {
    const req = requirements.find((r) => r.id === reqId);
    const retrieved = req ? req.kb_entry_ids : cited;
    return {
      id,
      req_id: reqId,
      opp_id: oppId,
      text,
      cited_entry_ids: cited,
      unsupported_claims: [],
      retrieved_entry_ids: retrieved,
      word_count: wordCount(text),
      confidence,
      status,
      source,
      updated_at: isoOffsetDays(nowMs, -1),
    };
  };

  const drafts: Draft[] = [
    makeDraft(
      'DRF-01',
      'REQ-02',
      'OPP-01',
      'Example Agency Ltd. maintains OWASP-aligned code review, input validation, PII redaction, and role-based access checklists across web builds [KB-01]. Every prototype passes our internal quality and governance SOPs before submission [KB-05].',
      ['KB-01', 'KB-05'],
      'approved',
      'fallback',
      0.86,
    ),
    makeDraft(
      'DRF-02',
      'REQ-03',
      'OPP-01',
      'Example Agency Ltd. delivers accessible React/Node portals engineered for low-bandwidth health reporting [KB-02] with bilingual Bangla and English workflows and Hind Siliguri typography [KB-03]. Our inclusive design checklist targets WCAG AA contrast and full keyboard navigation [KB-10].',
      ['KB-02', 'KB-03', 'KB-10'],
      'needs_review',
      'fallback',
      0.84,
    ),
    makeDraft(
      'DRF-03',
      'REQ-04',
      'OPP-01',
      'Our mobile field reporting architecture supports 360px responsive touch workflows with draft persistence and queued sync for intermittent rural connectivity [KB-08]. Monitoring and evaluation teams receive structured KPI dashboards with CSV and JSON exports [KB-09].',
      ['KB-08', 'KB-09'],
      'ai_draft',
      'fallback',
      0.79,
    ),
    makeDraft(
      'DRF-04',
      'REQ-07',
      'OPP-02',
      'Deployments run on containerized Cloud Run environments with automated health checks, documented rollback runbooks, and structured uptime alerting [KB-04]. Release governance follows documented cyber hygiene practices [KB-01].',
      ['KB-04', 'KB-01'],
      'approved',
      'fallback',
      0.88,
    ),
    makeDraft(
      'DRF-05',
      'REQ-15',
      'OPP-04',
      'Field data collection uses mobile-first offline sync queues built for rural bandwidth constraints [KB-08] feeding structured donor M&E dashboards [KB-09]. This section requires re-review after Addendum ADD-01 altered clause W2 word limits.',
      ['KB-08', 'KB-09'],
      'stale_review',
      'fallback',
      0.74,
    ),
    makeDraft(
      'DRF-06',
      'REQ-18',
      'OPP-05',
      'Example Agency Ltd. upgraded the civic learning portal using accessible React and Node.js modules [KB-02] validated against our WCAG AA accessibility and inclusive design checklist [KB-10].',
      ['KB-02', 'KB-10'],
      'approved',
      'fallback',
      0.91,
    ),
  ];

  const budget_items: BudgetItem[] = [
    { id: 'BGT-01', opp_id: 'OPP-01', label: 'Discovery & Clause Mapping (12 person-days)', qty: 12, unit_price_minor: 35000 },
    { id: 'BGT-02', opp_id: 'OPP-01', label: 'Portal Frontend & Bilingual UI Build', qty: 1, unit_price_minor: 1850000 },
    { id: 'BGT-03', opp_id: 'OPP-01', label: 'Security QA & Field Training Workshops', qty: 2, unit_price_minor: 650000 },
    { id: 'BGT-04', opp_id: 'OPP-01', label: 'Cloud Hosting & Support Reserve (6 mo)', qty: 6, unit_price_minor: 110000 },
    { id: 'BGT-05', opp_id: 'OPP-02', label: 'Cloud Architecture Audit', qty: 1, unit_price_minor: 2200000 },
    { id: 'BGT-06', opp_id: 'OPP-02', label: 'Container Migration Sprints', qty: 4, unit_price_minor: 1250000 },
    { id: 'BGT-07', opp_id: 'OPP-04', label: 'WASH Data Platform Engineering', qty: 1, unit_price_minor: 4800000 },
    { id: 'BGT-08', opp_id: 'OPP-05', label: 'Civic Portal Delivery & Handover', qty: 1, unit_price_minor: 3650000 },
  ];

  const comments: CommentItem[] = [
    {
      id: 'CMT-01',
      opp_id: 'OPP-01',
      req_id: 'REQ-01',
      author_role: 'reviewer',
      text: 'Verified fictional trade license and registration proof note in KB-05/KB-07.',
      created_at: isoOffsetDays(nowMs, -3),
    },
    {
      id: 'CMT-02',
      opp_id: 'OPP-01',
      req_id: 'REQ-03',
      author_role: 'member',
      text: 'Drafted UX response within 120-word cap using KB-02, KB-03, and KB-10. Ready for reviewer check.',
      created_at: isoOffsetDays(nowMs, -1),
    },
    {
      id: 'CMT-03',
      opp_id: 'OPP-01',
      req_id: 'REQ-04',
      author_role: 'reviewer',
      text: 'Confirm rural offline queue sync metric wording stays labeled as synthetic example.',
      created_at: isoOffsetDays(nowMs, -1),
    },
    {
      id: 'CMT-04',
      opp_id: 'OPP-02',
      req_id: 'REQ-06',
      author_role: 'admin',
      text: 'Clarify to buyer that practices are ISO-ready SOPs without external certification claim.',
      created_at: isoOffsetDays(nowMs, -2),
    },
    {
      id: 'CMT-05',
      opp_id: 'OPP-04',
      req_id: 'REQ-15',
      author_role: 'reviewer',
      text: 'Addendum ADD-01 raised ambiguity between 120 and 200 words; keep draft in stale_review until resolved.',
      created_at: isoOffsetDays(nowMs, -2),
    },
    {
      id: 'CMT-06',
      opp_id: 'OPP-06',
      req_id: null,
      author_role: 'admin',
      text: 'Post-mortem: missing budget ceiling prevented competitive pricing alignment.',
      created_at: isoOffsetDays(nowMs, -18),
    },
  ];

  const addenda: Addendum[] = [
    {
      id: 'ADD-01',
      opp_id: 'OPP-04',
      note: 'Buyer issued Addendum #1 revising clause W2 mobile reporting word limit (conflict between cover sheet 120 words and annex 200 words).',
      new_deadline_utc: isoOffsetDays(nowMs, 9, 10),
      affected_clause: 'W2',
      created_at: isoOffsetDays(nowMs, -2),
    },
    {
      id: 'ADD-02',
      opp_id: 'OPP-01',
      note: 'Clarification Q&A published: bilingual Bangla/English UI screenshots accepted as annex pages.',
      new_deadline_utc: null,
      affected_clause: 'C2.1',
      created_at: isoOffsetDays(nowMs, -3),
    },
  ];

  const team_memory: TeamMemory[] = [
    {
      id: 'MEM-01',
      opp_id: null,
      scope: 'tone',
      preference_note: 'Direct, evidence-led B2B proposal tone; avoid hype adjectives or vague guarantees.',
      confirmed_by: 'reviewer',
      version: 1,
      updated_at: isoOffsetDays(nowMs, -10),
    },
    {
      id: 'MEM-02',
      opp_id: null,
      scope: 'disclaimer',
      preference_note: 'Bid security flags and ISO-ready references are informational tracking notes only, not legal or certification advice.',
      confirmed_by: 'admin',
      version: 2,
      updated_at: isoOffsetDays(nowMs, -7),
    },
    {
      id: 'MEM-03',
      opp_id: null,
      scope: 'banned_claim',
      preference_note: 'Never claim external ISO certification, guaranteed grant win rates, or real customer endorsements not present in Capability KB.',
      confirmed_by: 'admin',
      version: 1,
      updated_at: isoOffsetDays(nowMs, -7),
    },
  ];

  const ai_runs: AiRun[] = [
    {
      id: 'RUN-01',
      agent: 'IntakeAgent',
      prompt_version: 'intake_v1',
      model: 'fallback',
      tokens_in: 410,
      tokens_out: 290,
      latency_ms: 14,
      est_cost_usd: 0,
      status: 'fallback',
      input_hash: sha256('seed-opp-01').slice(0, 16),
      summary: 'Seeded intake demo extraction for OPP-01',
      created_at: isoOffsetDays(nowMs, -4),
    },
    {
      id: 'RUN-02',
      agent: 'DraftAgent',
      prompt_version: 'draft_v1',
      model: 'fallback',
      tokens_in: 360,
      tokens_out: 115,
      latency_ms: 9,
      est_cost_usd: 0,
      status: 'fallback',
      input_hash: sha256('seed-draft-02').slice(0, 16),
      summary: 'Seeded cited fallback draft for REQ-03',
      created_at: isoOffsetDays(nowMs, -1),
    },
  ];

  const audit_log: AuditLog[] = [
    {
      id: 'AUD-01',
      actor_role: 'system',
      action: 'seed',
      entity: 'store',
      entity_id: 'SEED-V1',
      detail: 'Initialized synthetic demo dataset (6 opps, 24 reqs, 10 KB entries, 6 drafts, 8 budget items, 2 addenda, 3 team memory notes).',
      created_at: isoOffsetDays(nowMs, -1),
    },
    {
      id: 'AUD-02',
      actor_role: 'reviewer',
      action: 'approve',
      entity: 'requirement',
      entity_id: 'REQ-02',
      detail: 'Human-verified cyber hygiene & PII redaction clause for OPP-01.',
      created_at: isoOffsetDays(nowMs, -2),
    },
    {
      id: 'AUD-03',
      actor_role: 'reviewer',
      action: 'addendum',
      entity: 'opportunity',
      entity_id: 'OPP-04',
      detail: 'Logged ADD-01; marked DRF-05 as stale_review pending conflict resolution.',
      created_at: isoOffsetDays(nowMs, -2),
    },
  ];

  const store: DataStore = {
    organization,
    opportunities,
    requirements,
    knowledge_entries,
    drafts,
    budget_items,
    comments,
    addenda,
    team_memory,
    ai_runs,
    audit_log,
    feedback_log: [],
    error_log: [],
    latest_audit: null,
    config: {
      kill_switch: false,
      rate_limit_per_hour: 20,
      max_input_chars: 8000,
      storage_mode: 'in_memory',
      region_note: 'Set at deploy time, not verified here; in-memory data resets on restart.',
    },
    started_at_ms: nowMs,
  };

  recomputeAllOpportunities(store, nowMs);
  return store;
}

export function recomputeOpportunity(store: DataStore, oppId: string, nowMs: number = Date.now()) {
  const opp = store.opportunities.find((o) => o.id === oppId);
  if (!opp) return null;
  const reqs = store.requirements.filter((r) => r.opp_id === oppId);
  const items = store.budget_items.filter((b) => b.opp_id === oppId);
  const breakdown = computeReadiness(opp, reqs, items, nowMs);
  opp.readiness_score = breakdown.readiness_score;
  opp.go_no_go = breakdown.go_no_go;
  return breakdown;
}

export function recomputeAllOpportunities(store: DataStore, nowMs: number = Date.now()) {
  for (const opp of store.opportunities) {
    recomputeOpportunity(store, opp.id, nowMs);
  }
}

export function rerunMatchAgentForOpenOpps(store: DataStore) {
  const openStatuses = new Set(['draft', 'in_review']);
  const openOppIds = new Set(store.opportunities.filter((o) => openStatuses.has(o.status)).map((o) => o.id));
  let updatedCount = 0;

  for (const req of store.requirements) {
    if (!openOppIds.has(req.opp_id)) continue;
    const matched = matchKnowledgeEntries(req.text, store.knowledge_entries, 3);
    req.kb_entry_ids = matched.matches.map((m) => m.entry.id);
    req.top_kb_score = matched.matches[0]?.score ?? 0;
    updatedCount += 1;

    // Keep draft retrieved_entry_ids aligned with latest MatchAgent output for open opps
    for (const draft of store.drafts) {
      if (draft.req_id === req.id) {
        draft.retrieved_entry_ids = [...req.kb_entry_ids];
      }
    }
  }
  recomputeAllOpportunities(store);
  return updatedCount;
}

export function appendAuditLog(
  store: DataStore,
  actor_role: string,
  action: string,
  entity: string,
  entity_id: string,
  detail: string,
) {
  store.audit_log.unshift({
    id: `AUD-${String(store.audit_log.length + 1).padStart(3, '0')}`,
    actor_role,
    action,
    entity,
    entity_id,
    detail,
    created_at: new Date().toISOString(),
  });
  if (store.audit_log.length > 250) {
    store.audit_log.length = 250;
  }
}

export function appendErrorLog(store: DataStore, route: string, code: string, message: string) {
  store.error_log.unshift({
    id: `ERR-${String(store.error_log.length + 1).padStart(3, '0')}`,
    route,
    code,
    message: message.slice(0, 300),
    created_at: new Date().toISOString(),
  });
  if (store.error_log.length > 100) {
    store.error_log.length = 100;
  }
}
