import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Plus, Trash2 } from 'lucide-react';
import { AppShell } from '../components/ui/AppShell.tsx';
import { MoneyText, StatusBadge } from '../components/ui/Primitives.tsx';
import { t } from '../i18n.ts';
import { ApiError, apiFetch } from '../lib/api.ts';
import { useApp } from '../lib/appContext.tsx';
import { parseMajorToMinor } from '../shared/domain.ts';
import type { BudgetItem, CurrencyCode } from '../shared/types.ts';

interface BudgetResponse {
  opp_id: string;
  currency: CurrencyCode;
  ceiling_minor: number | null;
  budget_total_minor: number;
  over_budget: boolean;
  items: BudgetItem[];
}

export function BudgetPage() {
  const { lang, activeOppId, refreshOpportunities, pushToast } = useApp();
  const [data, setData] = useState<BudgetResponse | null>(null);
  const [label, setLabel] = useState('');
  const [qty, setQty] = useState('1');
  const [unitMajor, setUnitMajor] = useState('5000');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await apiFetch<BudgetResponse>(`/api/budget/${activeOppId}`);
    setData(res);
  }, [activeOppId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const parsedQty = Number(qty);
    const parsedUnitMinor = parseMajorToMinor(unitMajor);
    if (!Number.isInteger(parsedQty) || parsedQty < 1) {
      setErrorMsg('Quantity must be a whole integer >= 1.');
      return;
    }
    if (parsedUnitMinor === null || parsedUnitMinor < 0) {
      setErrorMsg('Unit price must be a valid non-negative amount (max 2 decimals).');
      return;
    }
    try {
      const res = await apiFetch<{ item: BudgetItem; over_budget: boolean }>(`/api/budget/${activeOppId}/items`, {
        method: 'POST',
        body: JSON.stringify({
          label: label.trim(),
          qty: parsedQty,
          unit_price_minor: parsedUnitMinor,
        }),
      });
      setLabel('');
      setQty('1');
      await Promise.all([load(), refreshOpportunities()]);
      if (res.over_budget) {
        pushToast({ tone: 'danger', text: 'OVER_BUDGET alert: line-item total exceeds ceiling.' });
      } else {
        pushToast({ tone: 'success', text: `Added ${res.item.id}.` });
      }
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Could not add budget item.';
      setErrorMsg(msg);
      pushToast({ tone: 'danger', text: msg });
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiFetch(`/api/budget/items/${id}`, { method: 'DELETE' });
      await Promise.all([load(), refreshOpportunities()]);
      pushToast({ tone: 'info', text: `Removed ${id}.` });
    } catch (err) {
      pushToast({ tone: 'danger', text: err instanceof ApiError ? err.message : 'Delete failed.' });
    }
  };

  const ratio =
    data && data.ceiling_minor && data.ceiling_minor > 0
      ? data.budget_total_minor / data.ceiling_minor
      : 0;

  return (
    <AppShell
      breadcrumbs={[{ label: 'BidPilot OS', to: '/' }, { label: t(lang, 'navDashboard'), to: '/app' }, { label: t(lang, 'navBudget') }]}
      showOppBar
    >
      <div className="mx-auto max-w-[1100px] space-y-5">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-[#0F172A]">Budget Ledger (Integer Minor Units)</h1>
          <p className="mt-0.5 text-[13px] text-[#475569]">
            All math runs in integer cents (USD) or paisa (BDT) with zero floating-point drift. Supports lakh-grouped inputs like <span className="font-mono">5,00,000</span>.
          </p>
        </div>

        {/* Sticky ceiling utilization bar */}
        {data ? (
          <div className="sticky top-[56px] z-20 rounded-[8px] border border-[#E2E8F0] bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[12px] text-[#475569]">Total vs Ceiling</div>
                <div className="mt-0.5 flex flex-wrap items-baseline gap-2">
                  <MoneyText minor={data.budget_total_minor} currency={data.currency} className="text-[20px] font-semibold text-[#0F172A]" />
                  <span className="text-[13px] text-[#475569]">/</span>
                  <MoneyText minor={data.ceiling_minor} currency={data.currency} className="text-[14px] text-[#475569]" />
                </div>
              </div>
              {data.over_budget ? (
                <StatusBadge tone="danger" label="OVER_BUDGET" icon={<AlertTriangle size={13} />} />
              ) : data.ceiling_minor === null ? (
                <StatusBadge tone="warn" label="Ceiling TBD (null)" />
              ) : (
                <StatusBadge tone="success" label={`${Math.round(ratio * 100)}% of ceiling`} />
              )}
            </div>
            {data.ceiling_minor && data.ceiling_minor > 0 ? (
              <div className="mt-3 h-2 w-full overflow-hidden rounded bg-[#F1F5F9]">
                <div
                  className={`bp-meter-fill h-full ${
                    data.over_budget ? 'bg-[#B91C1C]' : ratio >= 0.85 ? 'bg-[#B45309]' : 'bg-[#047857]'
                  }`}
                  style={{ transform: `scaleX(${Math.min(1, ratio)})` }}
                />
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Add item form */}
        <form onSubmit={handleAdd} className="rounded-[8px] border border-[#E2E8F0] bg-white p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-5">
              <label className="mb-1 block text-[12px] font-medium text-[#475569]">Line Item Label</label>
              <input
                type="text"
                required
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="e.g., Security Audit & Load Testing"
                className="h-9 w-full rounded-[6px] border border-[#CBD5E1] px-2.5 text-[13px]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[12px] font-medium text-[#475569]">Qty (int ≥ 1)</label>
              <input
                type="text"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
                className="bp-mono h-9 w-full rounded-[6px] border border-[#CBD5E1] px-2.5 text-[13px]"
              />
            </div>
            <div className="sm:col-span-3">
              <label className="mb-1 block text-[12px] font-medium text-[#475569]">Unit Price ({data?.currency ?? 'USD'})</label>
              <input
                type="text"
                value={unitMajor}
                onChange={(e) => setUnitMajor(e.target.value)}
                placeholder="e.g., 15000 or 5,00,000"
                className="bp-mono h-9 w-full rounded-[6px] border border-[#CBD5E1] px-2.5 text-[13px]"
              />
            </div>
            <div className="flex items-end sm:col-span-2">
              <button
                type="submit"
                className="inline-flex h-9 w-full items-center justify-center gap-1 rounded-[6px] bg-[#0F766E] px-3 text-[13px] font-medium text-white hover:bg-[#115E59]"
              >
                <Plus size={14} /> Add
              </button>
            </div>
          </div>
          {errorMsg ? <p className="mt-2 text-[12px] text-[#B91C1C]">{errorMsg}</p> : null}
        </form>

        {/* Ledger Table */}
        <div className="overflow-x-auto rounded-[8px] border border-[#E2E8F0] bg-white">
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[12px] text-[#475569]">
              <tr>
                <th className="px-4 py-2.5 font-medium">ID</th>
                <th className="px-4 py-2.5 font-medium">Description</th>
                <th className="px-4 py-2.5 text-right font-medium">Qty</th>
                <th className="px-4 py-2.5 text-right font-medium">Unit Price</th>
                <th className="px-4 py-2.5 text-right font-medium">Line Total</th>
                <th className="px-4 py-2.5 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0]">
              {(data?.items ?? []).length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-[13px] text-[#475569]">
                    No line items yet for {activeOppId}.
                  </td>
                </tr>
              ) : (
                (data?.items ?? []).map((item) => (
                  <tr key={item.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3 font-mono text-[12px] text-[#475569]">{item.id}</td>
                    <td className="px-4 py-3 font-medium text-[#0F172A]">{item.label}</td>
                    <td className="bp-mono bp-tabular px-4 py-3 text-right">{item.qty}</td>
                    <td className="px-4 py-3 text-right">
                      <MoneyText minor={item.unit_price_minor} currency={data?.currency} />
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">
                      <MoneyText minor={item.qty * item.unit_price_minor} currency={data?.currency} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => void handleDelete(item.id)}
                        aria-label={`Remove ${item.id}`}
                        className="inline-flex h-7 w-7 items-center justify-center rounded text-[#B91C1C] hover:bg-[#FEF2F2]"
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
