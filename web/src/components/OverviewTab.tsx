import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronRight,
  ExternalLink,
  Filter,
  RefreshCw,
  ScanSearch,
  Search,
  ShieldCheck,
} from 'lucide-react';
import type { LiveChainTelemetry } from '../lib/qorechain';

export interface LedgerEntry {
  id: string;
  initials: string;
  title: string;
  subtitle: string;
  timestamp: string;
  status: 'Settled' | 'Sealed' | 'Escalated';
  method: 'MsgExecuteEVM' | 'QoreSeal' | 'qorex://propose';
  amountDisplay: string;
  amountQor: number;
  txHash?: string;
}

interface OverviewTabProps {
  telemetry: LiveChainTelemetry;
  ledger: LedgerEntry[];
  dailySpentQor: number;
  dailyCapQor: number;
  onRefreshTelemetry: () => void;
  onNavigate: (tab: 'overview' | 'audit' | 'smart-account' | 'proofs') => void;
}

const WEEKLY_DATA = [
  { day: 'Mon', pct: 48, highlight: false },
  { day: 'Tue', pct: 56, highlight: false },
  { day: 'Wed', pct: 44, highlight: false },
  { day: 'Thu', pct: 68, highlight: false },
  { day: 'Fri', pct: 94, highlight: true },
  { day: 'Sat', pct: 42, highlight: false },
  { day: 'Sun', pct: 46, highlight: false },
];

export const OverviewTab: React.FC<OverviewTabProps> = ({
  telemetry,
  ledger,
  dailySpentQor,
  dailyCapQor,
  onRefreshTelemetry,
  onNavigate,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Settled' | 'Sealed' | 'Escalated'>('All');
  const [showSearch, setShowSearch] = useState(false);

  const settledCount = useMemo(
    () => ledger.filter((row) => row.status === 'Settled').length,
    [ledger]
  );

  const filteredLedger = useMemo(() => {
    return ledger.filter((row) => {
      const matchesStatus = statusFilter === 'All' || row.status === statusFilter;
      const matchesQuery =
        !searchQuery.trim() ||
        row.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        row.subtitle.toLowerCase().includes(searchQuery.toLowerCase()) ||
        row.method.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesStatus && matchesQuery;
    });
  }, [ledger, searchQuery, statusFilter]);

  const spentPct = Math.min(100, Math.round((dailySpentQor / dailyCapQor) * 100));

  return (
    <div className="space-y-5">
      {/* Sub-header strip */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#111216]">
            Agent Command Overview
          </h1>
          <p className="text-[13px] text-[#6E7280]">
            Autonomous post-quantum code-audit &amp; bounty settlement loop on{' '}
            <span className="font-mono-code text-[#111216]">{telemetry.chainId}</span> (EVM 9800)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#EAECEF] bg-white px-3.5 py-1.5 text-[12px] text-[#6E7280] tabular-nums">
            <span>Block</span>
            <span className="font-mono-code font-medium text-[#111216]">
              #{telemetry.latestHeight}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('audit')}
            className="inline-flex items-center gap-2 rounded-full border border-[#E2E4EA] bg-white px-4 py-1.5 text-[13px] font-medium text-[#111216] transition hover:border-[#111216] cursor-pointer"
          >
            <ScanSearch className="h-3.5 w-3.5 text-[#2845FF]" />
            Execute Audit Run
          </button>
        </div>
      </div>

      {/* Top Row: 3 Equal Bento Cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Card 1: Single Electric Cobalt Hero Card */}
        <div className="relative overflow-hidden rounded-3xl bg-[#2845FF] p-6 text-white flex flex-col justify-between min-h-[252px]">
          {/* Subtle concentric geometric line rings */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-12 h-72 w-72 text-white/20"
            viewBox="0 0 280 280"
            fill="none"
          >
            <circle cx="140" cy="140" r="64" stroke="currentColor" strokeWidth="1" />
            <circle cx="140" cy="140" r="108" stroke="currentColor" strokeWidth="1" />
            <circle cx="140" cy="140" r="138" stroke="currentColor" strokeWidth="1" />
          </svg>

          <div className="relative z-10 flex items-center justify-between">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-3 py-1 text-[12px] font-medium text-white">
              <span className="h-1.5 w-1.5 rounded-full bg-[#4ADE80]" />
              PQC Agent Live
            </span>
            <button
              type="button"
              onClick={onRefreshTelemetry}
              title="Refresh live QoreChain telemetry"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/30 bg-white/10 text-white transition hover:bg-white/20 cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>

          <div className="relative z-10 mt-8">
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-white/75">
              Autonomous Settlement Velocity
            </p>
            <h2 className="mt-2 text-[23px] font-normal leading-[1.28] tracking-[-0.015em] text-white">
              Autonomous Agent Settled {settledCount} Audited Bounties Under ML-DSA-87
            </h2>
            <div className="mt-4 flex items-center gap-2 text-[12px] text-white/80 font-mono-code">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span>FIPS-204 Verified · 0 Escrow Breaches</span>
            </div>
          </div>
        </div>

        {/* Card 2: On-Chain PQC Proofs */}
        <div className="rounded-3xl border border-[#EAECEF] bg-white p-6 flex flex-col justify-between min-h-[252px]">
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-medium tracking-[-0.015em] text-[#111216]">
                On-Chain PQC Proofs
              </h3>
              <span className="rounded-full bg-[#EEF0F6] px-3 py-1 text-[12px] font-medium text-[#6E7280]">
                5/5 Testnet Ready
              </span>
            </div>

            <div className="mt-4 flex items-baseline gap-3">
              <span className="text-[42px] font-normal leading-none tracking-[-0.03em] text-[#111216] tabular-nums">
                100%
              </span>
              <span className="text-[13px] font-medium text-[#22B573]">
                Proof of Possession valid
              </span>
            </div>

            {/* 3-segment progress bar */}
            <div className="mt-5 grid grid-cols-3 gap-1.5">
              <div className="h-1.5 rounded-full bg-[#2845FF]" />
              <div className="h-1.5 rounded-full bg-[#FF6D28]" />
              <div className="h-1.5 rounded-full bg-[#CBD1E0]" />
            </div>
            <div className="mt-2.5 flex items-center justify-between text-[11px] text-[#6E7280]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#2845FF]" />
                ML-DSA-87 PoP
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#FF6D28]" />
                KEM Registry
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-[#9A9EAB]" />
                Smart Account
              </span>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('audit')}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E4EA] bg-white px-3.5 py-2 text-[12px] font-medium text-[#111216] transition hover:border-[#111216] cursor-pointer"
            >
              <ScanSearch className="h-3.5 w-3.5 text-[#2845FF]" />
              Run CBOM Scan
            </button>
            <button
              type="button"
              onClick={() => onNavigate('smart-account')}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E4EA] bg-white px-3.5 py-2 text-[12px] font-medium text-[#111216] transition hover:border-[#111216] cursor-pointer"
            >
              <ExternalLink className="h-3.5 w-3.5 text-[#6E7280]" />
              Open EVM Window
            </button>
          </div>
        </div>

        {/* Card 3: Audit Pass Rate */}
        <div className="rounded-3xl border border-[#EAECEF] bg-white p-6 flex flex-col justify-between min-h-[252px]">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-[16px] font-medium tracking-[-0.015em] text-[#111216]">
                Audit Pass Rate
              </h3>
              <div className="mt-2 text-[42px] font-normal leading-none tracking-[-0.03em] text-[#111216] tabular-nums">
                86%
              </div>
              <p className="mt-1 text-[12px] text-[#6E7280]">Autonomous settlement rate</p>
            </div>
            <span className="rounded-full bg-[#EEF0F6] px-2.5 py-1 text-[11px] font-medium text-[#6E7280]">
              7d Loop
            </span>
          </div>

          {/* 7-day stacked rounded-pill bar chart */}
          <div className="mt-4 flex items-end justify-between gap-2 pt-5">
            {WEEKLY_DATA.map((item) => (
              <div key={item.day} className="relative flex flex-1 flex-col items-center gap-2">
                {item.highlight && (
                  <span className="absolute -top-6 rounded-full bg-[#0F1014] px-2 py-0.5 text-[10px] font-semibold text-white tabular-nums">
                    {item.pct}%
                  </span>
                )}
                <div className="flex w-full flex-col justify-end h-[88px]">
                  <div
                    style={{ height: `${item.pct}%` }}
                    className={`w-full rounded-xl transition-all ${
                      item.highlight ? 'hatch-orange' : 'hatch-slate'
                    }`}
                  />
                </div>
                <span
                  className={`text-[11px] font-medium ${
                    item.highlight ? 'text-[#111216]' : 'text-[#9A9EAB]'
                  }`}
                >
                  {item.day}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Row: Asymmetric 2:1 Split */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Wide 2-col: Bounty Settlement Ledger */}
        <div className="rounded-3xl border border-[#EAECEF] bg-white p-6 lg:col-span-2 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-[17px] font-medium tracking-[-0.015em] text-[#111216]">
                  Bounty Settlement Ledger
                </h3>
                <p className="mt-0.5 text-[12px] text-[#6E7280] font-mono-code">
                  qorechain-diana · EVM 9800 precompile audit loop
                </p>
              </div>
              <div className="flex items-center gap-2">
                {showSearch && (
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Filter PR or method..."
                    className="h-9 rounded-full border border-[#E2E4EA] bg-[#F5F6FA] px-3.5 text-[12px] text-[#111216] outline-none focus:border-[#2845FF]"
                  />
                )}
                <button
                  type="button"
                  onClick={() => setShowSearch((prev) => !prev)}
                  aria-label="Toggle ledger search"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E4EA] bg-white text-[#6E7280] transition hover:border-[#111216] hover:text-[#111216] cursor-pointer"
                >
                  <Search className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setStatusFilter((prev) =>
                      prev === 'All'
                        ? 'Settled'
                        : prev === 'Settled'
                        ? 'Escalated'
                        : prev === 'Escalated'
                        ? 'Sealed'
                        : 'All'
                    )
                  }
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#E2E4EA] bg-white px-3 text-[12px] font-medium text-[#6E7280] transition hover:border-[#111216] hover:text-[#111216] cursor-pointer"
                >
                  <Filter className="h-3.5 w-3.5" />
                  {statusFilter}
                </button>
              </div>
            </div>

            <div className="mt-5 divide-y divide-[#EAECEF]">
              {filteredLedger.map((row) => (
                <div
                  key={row.id}
                  onClick={() =>
                    onNavigate(row.status === 'Escalated' ? 'smart-account' : 'proofs')
                  }
                  className="group flex flex-wrap items-center justify-between gap-3 py-3.5 transition hover:bg-[#F9FAFC] -mx-2 px-2 rounded-xl cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-[210px]">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold ${
                        row.status === 'Escalated'
                          ? 'bg-[#FFF3EC] text-[#FF6D28]'
                          : 'bg-[#EEF2FF] text-[#2845FF]'
                      }`}
                    >
                      {row.initials}
                    </div>
                    <div>
                      <div className="text-[14px] font-medium text-[#111216]">{row.title}</div>
                      <div className="text-[12px] text-[#9A9EAB]">
                        {row.timestamp} · {row.subtitle}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium ${
                        row.status === 'Settled'
                          ? 'bg-[#ECFDF5] text-[#15803D]'
                          : row.status === 'Escalated'
                          ? 'bg-[#FFF3EC] text-[#EA580C]'
                          : 'bg-[#EEF2FF] text-[#2845FF]'
                      }`}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          row.status === 'Settled'
                            ? 'bg-[#22B573]'
                            : row.status === 'Escalated'
                            ? 'bg-[#FF6D28]'
                            : 'bg-[#2845FF]'
                        }`}
                      />
                      {row.status}
                    </span>

                    <span className="rounded-full border border-[#E2E4EA] bg-[#F5F6FA] px-3 py-1 text-[11px] font-mono-code text-[#6E7280]">
                      {row.method}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 ml-auto sm:ml-0">
                    <span
                      className={`text-[13px] font-mono-code font-medium tabular-nums ${
                        row.status === 'Escalated' ? 'text-[#FF6D28]' : 'text-[#111216]'
                      }`}
                    >
                      {row.amountDisplay}
                    </span>
                    <ChevronRight className="h-4 w-4 text-[#9A9EAB] transition group-hover:translate-x-0.5 group-hover:text-[#111216]" />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-[#EAECEF] pt-4 text-[12px]">
            <span className="text-[#6E7280] tabular-nums">
              Showing {filteredLedger.length} of {ledger.length} audited settlements
            </span>
            <button
              type="button"
              onClick={() => onNavigate('proofs')}
              className="inline-flex items-center gap-1 font-medium text-[#2845FF] hover:text-[#1D35D8] cursor-pointer"
            >
              View On-Chain Proofs
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Right 1-col: SpendingRule Budget */}
        <div className="rounded-3xl border border-[#EAECEF] bg-white p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[17px] font-medium tracking-[-0.015em] text-[#111216]">
                  SpendingRule Budget
                </h3>
                <p className="mt-0.5 text-[12px] text-[#6E7280]">Automated x/abstractaccount cap</p>
              </div>
              <span className="rounded-full border border-[#E2E4EA] bg-white px-3 py-1 text-[12px] font-medium text-[#111216]">
                Daily Cap
              </span>
            </div>

            {/* 4-column stepped vertical bars with dashed threshold */}
            <div className="relative mt-8 pt-6">
              <div className="pointer-events-none absolute left-0 right-0 top-[46%] border-t border-dashed border-[#CBD1E0]" />
              <span className="pointer-events-none absolute right-0 top-[36%] rounded-full bg-[#0F1014] px-2.5 py-0.5 text-[10px] font-semibold text-white tabular-nums">
                {dailyCapQor.toFixed(2)} QOR Cap
              </span>

              <div className="grid grid-cols-4 items-end gap-2.5 h-[140px]">
                <div className="flex flex-col items-center h-full justify-end">
                  <div
                    style={{ height: `${Math.max(42, spentPct)}%` }}
                    className="hatch-cobalt w-full rounded-2xl p-2 flex items-start justify-center"
                  >
                    <span className="text-[11px] font-semibold text-white tabular-nums">
                      {spentPct}%
                    </span>
                  </div>
                  <span className="mt-2 text-[11px] font-medium text-[#111216] tabular-nums">
                    {dailySpentQor.toFixed(2)} QOR
                  </span>
                  <span className="text-[10px] text-[#9A9EAB]">Settled</span>
                </div>

                <div className="flex flex-col items-center h-full justify-end">
                  <div className="hatch-slate h-[62%] w-full rounded-2xl p-2 flex items-start justify-center">
                    <span className="text-[11px] font-medium text-[#111216] tabular-nums">53%</span>
                  </div>
                  <span className="mt-2 text-[11px] font-medium text-[#6E7280] tabular-nums">
                    0.79 QOR
                  </span>
                  <span className="text-[10px] text-[#9A9EAB]">Reserved</span>
                </div>

                <div className="flex flex-col items-center h-full justify-end">
                  <div className="hatch-slate h-[50%] w-full rounded-2xl p-2 flex items-start justify-center">
                    <span className="text-[11px] font-medium text-[#111216] tabular-nums">45%</span>
                  </div>
                  <span className="mt-2 text-[11px] font-medium text-[#6E7280] tabular-nums">
                    0.67 QOR
                  </span>
                  <span className="text-[10px] text-[#9A9EAB]">Pending</span>
                </div>

                <div className="flex flex-col items-center h-full justify-end">
                  <div className="hatch-slate h-[38%] w-full rounded-2xl p-2 flex items-start justify-center">
                    <span className="text-[11px] font-medium text-[#111216] tabular-nums">38%</span>
                  </div>
                  <span className="mt-2 text-[11px] font-medium text-[#6E7280] tabular-nums">
                    0.57 QOR
                  </span>
                  <span className="text-[10px] text-[#9A9EAB]">Buffer</span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 border-t border-[#EAECEF] pt-4 text-[12px]">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#111216]">
                <span className="h-2 w-2 rounded-full bg-[#22B573]" />
                Rule: Hard Daily Cap
              </span>
              <span className="font-mono-code text-[11px] text-[#111216]">Precompile 0x...0a01</span>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-[#6E7280]">
              Payouts exceeding <span className="font-medium text-[#111216]">0.60 QOR/tx</span> or{' '}
              <span className="font-medium text-[#111216]">{dailyCapQor.toFixed(2)} QOR/day</span>{' '}
              automatically escalate via{' '}
              <span className="font-mono-code text-[#FF6D28]">qorex://propose</span>.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
