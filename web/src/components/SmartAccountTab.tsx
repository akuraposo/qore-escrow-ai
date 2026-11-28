import React, { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  PlusCircle,
  Shield,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { buildQoreXProposeDeepLink, type LiveChainTelemetry } from '../lib/qorechain';

export interface EscalationItem {
  id: string;
  initials: string;
  title: string;
  reporter: string;
  timestamp: string;
  amountQor: number;
  overCapBy: number;
  status: 'Blocked' | 'Approved';
  reason: string;
}

interface SmartAccountTabProps {
  telemetry: LiveChainTelemetry;
  contractAddress: string;
  dailySpentQor: number;
  dailyCapQor: number;
  perTxCapQor: number;
  escalations: EscalationItem[];
  onApproveEscalation: (id: string) => void;
}

export const SmartAccountTab: React.FC<SmartAccountTabProps> = ({
  telemetry,
  contractAddress,
  dailySpentQor,
  dailyCapQor,
  perTxCapQor,
  escalations,
  onApproveEscalation,
}) => {
  const [windowBlocksLeft, setWindowBlocksLeft] = useState(542);
  const [windowTxsUsed, setWindowTxsUsed] = useState(2);
  const [windowBanner, setWindowBanner] = useState<string | null>(null);
  const [selectedDeepLink, setSelectedDeepLink] = useState<string | null>(null);

  const handleOpenWindow = () => {
    setWindowBlocksLeft(600);
    setWindowTxsUsed(0);
    setWindowBanner(
      `Prepared hybrid-signed MsgOpenEVMWindow (600 blocks, maxTxs=5, maxValue=1.50 QOR, allowed_targets=[${contractAddress.slice(0, 12)}...]).`
    );
  };

  const spentPct = Math.min(100, Math.round((dailySpentQor / dailyCapQor) * 100));
  const blockedCount = escalations.filter((e) => e.status === 'Blocked').length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6E7280]">
            Cosmos SDK x/abstractaccount · Scoped EVM Window
          </p>
          <h1 className="mt-0.5 text-[22px] font-semibold tracking-[-0.02em] text-[#111216]">
            Smart Account Policy &amp; Escrow Vault
          </h1>
          <p className="text-[13px] text-[#6E7280]">
            Delegated Ed25519 agent execution guardrails, real-time SpendingRule caps, and QoreX multi-sig escalation queue.
          </p>
        </div>

        <div className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-[#EAECEF] bg-white px-4 py-1.5 text-[12px]">
          <span className="h-2 w-2 rounded-full bg-[#22B573]" />
          <span className="text-[#6E7280]">Target:</span>
          <span className="font-mono-code font-medium text-[#111216]">
            {contractAddress.slice(0, 10)}...{contractAddress.slice(-4)} · EVM 9800
          </span>
        </div>
      </div>

      {windowBanner && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-[#2845FF]/20 bg-[#EEF2FF] px-4 py-3 text-[13px] text-[#1D35D8]">
          <Sparkles className="h-4 w-4 shrink-0" />
          <span>{windowBanner}</span>
        </div>
      )}

      {/* Top Row: 3 Equal Cards */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Card 1: Solid Electric Cobalt Hero Card */}
        <div className="relative overflow-hidden rounded-3xl bg-[#2845FF] p-6 text-white flex flex-col justify-between min-h-[248px]">
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute -right-12 -top-12 h-64 w-64 text-white/20"
            viewBox="0 0 260 260"
            fill="none"
          >
            <circle cx="130" cy="130" r="60" stroke="currentColor" strokeWidth="1" />
            <circle cx="130" cy="130" r="102" stroke="currentColor" strokeWidth="1" />
          </svg>

          <div className="relative z-10 flex items-center justify-between">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-3 py-1 text-[12px] font-medium text-white">
              <span className="h-1.5 w-1.5 rounded-full bg-[#4ADE80]" />
              x/abstractaccount {telemetry.abstractAccountEnabled ? 'Active' : 'Ready'}
            </span>
            <span className="text-[11px] font-mono-code text-white/75">Proposal 18</span>
          </div>

          <div className="relative z-10 mt-6">
            <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-white/75">
              Delegated Runtime Session
            </p>
            <h2 className="mt-2 text-[22px] font-normal leading-snug text-white">
              Delegated Ed25519 Agent Key · Owner ML-DSA-87 Offline
            </h2>
            <div className="mt-4 flex items-center justify-between text-[12px] text-white/80 font-mono-code">
              <span>auth_nonce: key-scoped</span>
              <span>30d rotation window</span>
            </div>
          </div>
        </div>

        {/* Card 2: SpendingRule Guardrails */}
        <div className="rounded-3xl border border-[#EAECEF] bg-white p-6 flex flex-col justify-between min-h-[248px]">
          <div>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[16px] font-medium text-[#111216]">SpendingRule Guardrails</h3>
                <p className="text-[12px] text-[#6E7280]">Deterministic on-chain payout caps</p>
              </div>
              <Shield className="h-4 w-4 text-[#2845FF]" />
            </div>

            <div className="mt-4 grid grid-cols-2 gap-4">
              <div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-[32px] font-normal leading-none tracking-[-0.03em] text-[#111216] tabular-nums">
                    {perTxCapQor.toFixed(2)}
                  </span>
                  <span className="text-[12px] font-mono-code text-[#6E7280]">QOR</span>
                </div>
                <p className="mt-1 text-[11px] text-[#6E7280]">Per-Tx Hard Limit</p>
              </div>
              <div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-[32px] font-normal leading-none tracking-[-0.03em] text-[#6E7280] tabular-nums">
                    {dailyCapQor.toFixed(2)}
                  </span>
                  <span className="text-[12px] font-mono-code text-[#6E7280]">QOR</span>
                </div>
                <p className="mt-1 text-[11px] text-[#6E7280]">24h Aggregate Cap</p>
              </div>
            </div>

            <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-[#EEF0F6]">
              <div
                style={{ width: `${spentPct}%` }}
                className="h-full rounded-full bg-[#2845FF] transition-all"
              />
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] text-[#6E7280] tabular-nums">
              <span>{dailySpentQor.toFixed(2)} QOR Settled ({spentPct}%)</span>
              <span>{(Math.max(0, dailyCapQor - dailySpentQor)).toFixed(2)} QOR Remaining</span>
            </div>
          </div>

          <div className="mt-4 border-t border-[#EAECEF] pt-3 space-y-2 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="text-[#6E7280]">Allowed Denoms</span>
              <div className="flex gap-1.5">
                <span className="rounded-full bg-[#EEF0F6] px-2.5 py-0.5 font-mono-code text-[#111216]">
                  uqor
                </span>
                <span className="rounded-full bg-[#EEF0F6] px-2.5 py-0.5 font-mono-code text-[#111216]">
                  fUSD
                </span>
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#6E7280]">Whitelisted EVM Call</span>
              <span className="font-mono-code text-[#111216]">releaseAuditPayout(bytes32)</span>
            </div>
          </div>
        </div>

        {/* Card 3: Scoped EVM Window */}
        <div className="rounded-3xl border border-[#EAECEF] bg-white p-6 flex flex-col justify-between min-h-[248px]">
          <div>
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-[16px] font-medium text-[#111216]">Scoped EVM Window</h3>
                <p className="text-[12px] text-[#6E7280]">Owner funding lease &amp; quota</p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] px-2.5 py-1 text-[11px] font-medium text-[#15803D]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#22B573]" />
                Active Lease
              </span>
            </div>

            <div className="mt-4 flex items-baseline gap-2">
              <span className="text-[36px] font-normal leading-none tracking-[-0.03em] text-[#111216] tabular-nums">
                {windowBlocksLeft}
              </span>
              <span className="text-[13px] text-[#6E7280]">blocks remaining</span>
            </div>

            <div className="mt-4 rounded-2xl border border-[#EAECEF] bg-[#F5F6FA] p-3 text-[12px]">
              <div className="flex items-center justify-between">
                <span className="text-[#6E7280]">Owner Call Quota</span>
                <span className="font-mono-code font-medium text-[#111216] tabular-nums">
                  {windowTxsUsed} / 5 txs consumed
                </span>
              </div>
              <div className="mt-1.5 font-mono-code text-[11px] text-[#6E7280] truncate">
                allowed_targets: [BountyEscrow.sol]
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleOpenWindow}
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#E2E4EA] bg-white px-4 py-2 text-[12px] font-medium text-[#111216] transition hover:border-[#111216] cursor-pointer"
          >
            <PlusCircle className="h-3.5 w-3.5 text-[#2845FF]" />
            Open New Scoped Window
          </button>
        </div>
      </div>

      {/* Bottom Row: 2:1 Split */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Over-Cap Escalation Queue */}
        <div className="rounded-3xl border border-[#EAECEF] bg-white p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-[17px] font-medium text-[#111216]">
                  Over-Cap Escalation Queue
                </h3>
                <span className="rounded-full bg-[#EEF0F6] px-2.5 py-0.5 font-mono-code text-[11px] text-[#6E7280]">
                  qorex://propose
                </span>
              </div>
              <p className="mt-0.5 text-[12px] text-[#6E7280]">
                High-severity findings exceeding {perTxCapQor.toFixed(2)} QOR agent cap — awaiting owner ML-DSA-87 sign-off.
              </p>
            </div>
            <span className="rounded-full bg-[#FFF3EC] px-3 py-1 text-[12px] font-medium text-[#EA580C] tabular-nums">
              {blockedCount} Blocked
            </span>
          </div>

          {selectedDeepLink && (
            <div className="mt-4 rounded-2xl border border-[#EAECEF] bg-[#F5F6FA] p-3.5 text-[11px] font-mono-code text-[#111216] break-all">
              <div className="mb-1 text-[10px] font-sans font-semibold uppercase tracking-wider text-[#6E7280]">
                Generated QoreX Deep Link
              </div>
              {selectedDeepLink}
            </div>
          )}

          <div className="mt-5 divide-y divide-[#EAECEF]">
            {escalations.map((item) => {
              const deepLink = buildQoreXProposeDeepLink({
                contract: contractAddress,
                submissionId: item.id,
                amountQor: item.amountQor.toFixed(2),
                reason: item.reason,
              });
              return (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-4"
                >
                  <div className="flex items-center gap-3 min-w-[220px]">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[12px] font-semibold ${
                        item.status === 'Blocked'
                          ? 'bg-[#FFF3EC] text-[#FF6D28]'
                          : 'bg-[#ECFDF5] text-[#22B573]'
                      }`}
                    >
                      {item.initials}
                    </div>
                    <div>
                      <div className="text-[14px] font-medium text-[#111216]">{item.title}</div>
                      <div className="text-[11px] font-mono-code text-[#9A9EAB]">
                        {item.reporter} · {item.timestamp}
                      </div>
                    </div>
                  </div>

                  <div>
                    {item.status === 'Blocked' ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF3EC] px-3 py-1 text-[11px] font-medium text-[#EA580C]">
                        <ShieldAlert className="h-3.5 w-3.5" />
                        SpendingRule Blocked
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#ECFDF5] px-3 py-1 text-[11px] font-medium text-[#15803D]">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Owner ML-DSA Settled
                      </span>
                    )}
                  </div>

                  <div className="text-right tabular-nums">
                    <div className="font-mono-code text-[14px] font-semibold text-[#111216]">
                      {item.amountQor.toFixed(2)} QOR
                    </div>
                    <div className="text-[11px] text-[#FF6D28]">
                      +{item.overCapBy.toFixed(2)} over limit
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {item.status === 'Blocked' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => setSelectedDeepLink(deepLink)}
                          className="rounded-full border border-[#E2E4EA] bg-white px-3 py-1.5 text-[11px] font-medium text-[#6E7280] hover:border-[#111216] hover:text-[#111216] cursor-pointer"
                        >
                          Inspect URI
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDeepLink(deepLink);
                            onApproveEscalation(item.id);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#0F1014] px-3.5 py-1.5 text-[12px] font-medium text-white transition hover:bg-[#2845FF] cursor-pointer"
                        >
                          Approve in QoreX
                          <ExternalLink className="h-3 w-3" />
                        </button>
                      </>
                    ) : (
                      <span className="rounded-full border border-[#EAECEF] px-3 py-1.5 text-[11px] font-medium text-[#6E7280]">
                        Settled On-Chain
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right 1-col: Precompile Health */}
        <div className="rounded-3xl border border-[#EAECEF] bg-white p-6 space-y-3.5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-[16px] font-medium text-[#111216]">Precompile Health</h3>
              <p className="text-[12px] text-[#6E7280]">Diana EVM 9800 live state</p>
            </div>
            <span className="rounded-full bg-[#EEF0F6] px-2.5 py-1 font-mono-code text-[10px] text-[#6E7280]">
              v3.2.9
            </span>
          </div>

          <div className="rounded-2xl border border-[#EAECEF] bg-[#F5F6FA] p-3.5">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-medium text-[#111216]">BountyEscrow.sol</span>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#22B573]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#22B573]" />
                Block #{telemetry.latestHeight}
              </span>
            </div>
            <div className="mt-1 font-mono-code text-[11px] text-[#6E7280] truncate">
              {contractAddress}
            </div>
          </div>

          <div className="rounded-2xl border border-[#EAECEF] bg-[#F5F6FA] p-3.5">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-mono-code font-medium text-[#111216]">0x...0a01 pqcVerify</span>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#22B573]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#22B573]" />
                {telemetry.pqcVerifyActive ? 'Active' : 'Checking'}
              </span>
            </div>
            <div className="mt-1 flex justify-between text-[11px] text-[#6E7280]">
              <span>NIST FIPS-204 ML-DSA-87</span>
              <span className="font-mono-code">~85k gas</span>
            </div>
          </div>

          <div className="rounded-2xl border border-[#EAECEF] bg-[#F5F6FA] p-3.5">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-mono-code font-medium text-[#111216]">0x...0a02 pqcKeyStatus</span>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#22B573]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#22B573]" />
                {telemetry.pqcKeyStatusActive ? 'Active' : 'Offline'}
              </span>
            </div>
            <div className="mt-1 flex justify-between text-[11px] text-[#6E7280]">
              <span>4-tuple possessionProven ABI</span>
              <span className="font-mono-code">2,500 gas</span>
            </div>
          </div>

          <div className="rounded-2xl border border-[#EAECEF] bg-[#F5F6FA] p-3.5">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-medium text-[#111216]">Pool-2 fUSD / QOR AMM</span>
              <span className="text-[11px] font-medium text-[#2845FF]">Active</span>
            </div>
            <div className="mt-1 font-mono-code text-[10px] text-[#6E7280] truncate">
              fUSD: 0x97143B771D34ddb9130b807b135Ae675A5a963CA
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
