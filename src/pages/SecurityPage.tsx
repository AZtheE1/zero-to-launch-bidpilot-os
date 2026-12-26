import { AppShell } from '../components/ui/AppShell.tsx';
import { StatusBadge } from '../components/ui/Primitives.tsx';

export function SecurityPage() {
  return (
    <AppShell breadcrumbs={[{ label: 'BidPilot OS', to: '/' }, { label: 'Security Controls' }]}>
      <div className="mx-auto max-w-[1200px] space-y-6">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-[#0F172A]">Security &amp; Threat Model</h1>
          <p className="mt-0.5 text-[13px] text-[#475569]">
            Implemented controls and OWASP LLM-aligned threat mitigations. No external compliance certification (SOC 2 / ISO) is claimed.
          </p>
        </div>

        {/* Role Matrix */}
        <div className="overflow-x-auto rounded-[8px] border border-[#E2E8F0] bg-white">
          <div className="border-b border-[#E2E8F0] px-4 py-3 text-[14px] font-semibold text-[#0F172A]">
            Server-Enforced Role Matrix (HTTP 403 on unauthorized mutation)
          </div>
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] text-[#475569]">
              <tr>
                <th className="px-4 py-2.5 font-medium">Capability</th>
                <th className="px-4 py-2.5 font-medium">member</th>
                <th className="px-4 py-2.5 font-medium">reviewer</th>
                <th className="px-4 py-2.5 font-medium">admin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              <tr><td className="px-4 py-2.5">Ingest RFP, edit clauses, draft, budget items</td><td className="px-4 py-2.5 text-[#047857]">Allowed</td><td className="px-4 py-2.5 text-[#047857]">Allowed</td><td className="px-4 py-2.5 text-[#047857]">Allowed</td></tr>
              <tr><td className="px-4 py-2.5">Approve requirements &amp; drafts</td><td className="px-4 py-2.5 text-[#B91C1C]">HTTP 403</td><td className="px-4 py-2.5 text-[#047857]">Allowed</td><td className="px-4 py-2.5 text-[#047857]">Allowed</td></tr>
              <tr><td className="px-4 py-2.5">Delete opportunities, KB entries, log addenda</td><td className="px-4 py-2.5 text-[#B91C1C]">HTTP 403</td><td className="px-4 py-2.5 text-[#047857]">Allowed</td><td className="px-4 py-2.5 text-[#047857]">Allowed</td></tr>
              <tr><td className="px-4 py-2.5">Toggle AI Kill Switch &amp; Reset Demo Store</td><td className="px-4 py-2.5 text-[#B91C1C]">HTTP 403</td><td className="px-4 py-2.5 text-[#B91C1C]">HTTP 403</td><td className="px-4 py-2.5 text-[#047857]">Allowed</td></tr>
            </tbody>
          </table>
        </div>

        {/* Defense Table */}
        <div className="overflow-x-auto rounded-[8px] border border-[#E2E8F0] bg-white">
          <div className="border-b border-[#E2E8F0] px-4 py-3 text-[14px] font-semibold text-[#0F172A]">
            OWASP LLM-Aligned Controls &amp; HTTP Protections
          </div>
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] text-[#475569]">
              <tr>
                <th className="px-4 py-2.5 font-medium">Threat / Control</th>
                <th className="px-4 py-2.5 font-medium">Mitigation</th>
                <th className="px-4 py-2.5 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              <tr><td className="px-4 py-2.5 font-medium">LLM01 Prompt Injection</td><td className="px-4 py-2.5 text-[#334155]">Pre-model regex filter + strict DATA system boundary; sets injection_attempt=true and creates zero requirements.</td><td className="px-4 py-2.5"><StatusBadge tone="success" label="Implemented" /></td></tr>
              <tr><td className="px-4 py-2.5 font-medium">LLM02 Insecure Output / XSS</td><td className="px-4 py-2.5 text-[#334155]">React escaped JSX rendering only (zero dangerouslySetInnerHTML) + JSON schema validation + X-Content-Type-Options: nosniff.</td><td className="px-4 py-2.5"><StatusBadge tone="success" label="Implemented" /></td></tr>
              <tr><td className="px-4 py-2.5 font-medium">LLM06 Sensitive Data / PII Egress</td><td className="px-4 py-2.5 text-[#334155]">Emails and phones masked to [REDACTED_EMAIL]/[REDACTED_PHONE]; server logs SHA-256 hashes only; secrets stay in process.env.</td><td className="px-4 py-2.5"><StatusBadge tone="success" label="Implemented" /></td></tr>
              <tr><td className="px-4 py-2.5 font-medium">Hallucinated Evidence / Forged IDs</td><td className="px-4 py-2.5 text-[#334155]">ComplianceVerifier extracts [KB-XX] from edited text and rejects IDs outside top-3 retrieved set (HTTP 422).</td><td className="px-4 py-2.5"><StatusBadge tone="success" label="Implemented" /></td></tr>
              <tr><td className="px-4 py-2.5 font-medium">DoS / Token Abuse</td><td className="px-4 py-2.5 text-[#334155]">64kb JSON body cap, 8,000-char intake cap, 20 AI calls/session/hr rate limit, 10s timeout, circuit breaker, admin Kill Switch.</td><td className="px-4 py-2.5"><StatusBadge tone="success" label="Implemented" /></td></tr>
              <tr><td className="px-4 py-2.5 font-medium">Session Cookie &amp; Headers</td><td className="px-4 py-2.5 text-[#334155]">HMAC-signed HttpOnly SameSite=Lax cookie (Secure when req.secure), trust proxy=1, X-Frame-Options: DENY, Referrer-Policy: no-referrer.</td><td className="px-4 py-2.5"><StatusBadge tone="success" label="Implemented" /></td></tr>
              <tr><td className="px-4 py-2.5 font-medium">Production SSO &amp; MFA</td><td className="px-4 py-2.5 text-[#334155]">Omitted intentionally for zero-login demo sandbox; planned for enterprise production tenant deployments.</td><td className="px-4 py-2.5"><StatusBadge tone="info" label="Planned" /></td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
