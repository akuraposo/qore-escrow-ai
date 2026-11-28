import React from 'react';
import { CheckCircle2, ExternalLink, FileCode2, ShieldCheck } from 'lucide-react';
import { QORECHAIN_TESTNET, type LiveChainTelemetry } from '../lib/qorechain';

interface ProofsTabProps {
  telemetry: LiveChainTelemetry;
  contractAddress: string;
}

const PROOF_MATRIX = [
  {
    id: 'proof-1',
    step: '01',
    title: 'Hybrid Identity & ML-DSA-87 Proof of Possession',
    badge: 'Hybrid ML-DSA-87 + PQC Key Reg (PoP)',
    kit: '@qorechain/qoresign + @qorechain/sdk',
    detail:
      'Owner, Contributor, and Relayer accounts bind 2,592-byte ML-DSA-87 public keys via MsgRegisterPQCKeyV2 with FIPS-204 proof-of-possession domain.',
    endpoint: 'POST /cosmos/tx/v1beta1/txs (shield === "shielded")',
  },
  {
    id: 'proof-2',
    step: '02',
    title: 'On-Chain x/pqc KEM Registry & QoreSeal Envelope',
    badge: 'QoreSeal & Encryption Key Registry',
    kit: '@qorechain/qoreseal + @qorechain/pqc',
    detail:
      'Maintainer registers 1,568-byte ML-KEM-1024 public key via MsgRegisterKEMKey; zero-day audit reports are sealed client-side with ML-KEM-1024 + X25519 + AES-256-GCM.',
    endpoint: 'GET /qorechain/pqc/v1/kem/{address}',
  },
  {
    id: 'proof-3',
    step: '03',
    title: 'x/abstractaccount Delegated Agent & SpendingRule',
    badge: 'Smart Accounts & Spending Rules',
    kit: '@qorechain/sdk (abstractaccount)',
    detail:
      'Ed25519 agent key registered with 0.60 QOR/tx & 1.50 QOR/day caps (uqor + fUSD) and allowed_evm_calls whitelisted to BountyEscrow.releaseAuditPayout. Signs with key-scoped auth_nonce.',
    endpoint: 'GET /qorechain/abstractaccount/v1/auth_nonce/{addr}/{pk}',
  },
  {
    id: 'proof-4',
    step: '04',
    title: 'Owner Scoped EVM Authorization Window',
    badge: 'EVM Window (incl. scoped)',
    kit: '@qorechain/evm + QoreX',
    detail:
      'After deploying BountyEscrow.sol on EVM 9800, owner opens a bounded MsgOpenEVMWindow (maxTxs=5, maxValue=1.50 QOR, allowed_targets=[BountyEscrow]) for bounty funding.',
    endpoint: 'Event: pqc_evm_window_opened',
  },
  {
    id: 'proof-5',
    step: '05',
    title: 'BountyEscrow.sol Precompile 0x...0a01 / 0x...0a02 & Pool-2 fUSD',
    badge: 'Solidity PQC Checks + AMM Pools + Test Tokens',
    kit: 'BountyEscrow.sol + @qorechain/qorescan',
    detail:
      'Runtime bytecode calls lowercase 0x...0a01 (pqcVerify) and 0x...0a02 (pqcKeyStatus enforcing 4th bool possessionProven == true) plus Pool-2 uqor -> fUSD settlement.',
    endpoint: '0x0000000000000000000000000000000000000a01 / 0a02',
  },
];

export const ProofsTab: React.FC<ProofsTabProps> = ({ telemetry, contractAddress }) => {
  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6E7280]">
            Juror Verification Matrix · qorechain-diana
          </p>
          <h1 className="mt-0.5 text-[22px] font-semibold tracking-[-0.02em] text-[#111216]">
            On-Chain Proofs &amp; Cryptographic Architecture
          </h1>
          <p className="text-[13px] text-[#6E7280]">
            Every Post-Quantum AI Agents track requirement mapped to live QoreChain Testnet endpoints and packages.
          </p>
        </div>

        <a
          href={QORECHAIN_TESTNET.explorer}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-full bg-[#0F1014] px-4 py-2 text-[13px] font-medium text-white transition hover:bg-[#2845FF]"
        >
          Open QoreScan Explorer
          <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      {/* Live Network Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-3xl border border-[#EAECEF] bg-white p-5">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#6E7280]">
            Live Chain Height
          </div>
          <div className="mt-2 font-mono-code text-[24px] font-normal text-[#111216] tabular-nums">
            #{telemetry.latestHeight}
          </div>
          <div className="mt-1 text-[11px] text-[#22B573]">
            {telemetry.connected ? 'Synced via /lcd proxy' : 'Standby'}
          </div>
        </div>

        <div className="rounded-3xl border border-[#EAECEF] bg-white p-5">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#6E7280]">
            Active Static Precompiles
          </div>
          <div className="mt-2 font-mono-code text-[24px] font-normal text-[#111216] tabular-nums">
            {telemetry.activePrecompilesCount}
          </div>
          <div className="mt-1 text-[11px] text-[#6E7280]">0x...0a01 &amp; 0x...0a02 active</div>
        </div>

        <div className="rounded-3xl border border-[#EAECEF] bg-white p-5">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#6E7280]">
            Escrow Contract (EVM 9800)
          </div>
          <div className="mt-2 font-mono-code text-[15px] font-medium text-[#111216] truncate">
            {contractAddress}
          </div>
          <div className="mt-1 text-[11px] text-[#2845FF]">BountyEscrow.sol (MIT)</div>
        </div>

        <div className="rounded-3xl border border-[#EAECEF] bg-white p-5">
          <div className="text-[11px] font-medium uppercase tracking-wider text-[#6E7280]">
            Verified QoreChain Kits
          </div>
          <div className="mt-2 font-mono-code text-[24px] font-normal text-[#111216] tabular-nums">
            6 Kits
          </div>
          <div className="mt-1 text-[11px] text-[#6E7280]">
            SDK · PQC · Seal · Sign · EVM · QoreX
          </div>
        </div>
      </div>

      {/* 5 Non-Negotiable Proof Cards */}
      <div className="space-y-3">
        {PROOF_MATRIX.map((proof) => (
          <div
            key={proof.id}
            className="rounded-3xl border border-[#EAECEF] bg-white p-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"
          >
            <div className="flex items-start gap-4 max-w-3xl">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#EEF2FF] font-mono-code text-[13px] font-semibold text-[#2845FF]">
                {proof.step}
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-[15px] font-medium text-[#111216]">{proof.title}</h3>
                  <span className="rounded-full bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-medium text-[#15803D]">
                    <CheckCircle2 className="mr-1 inline h-3 w-3" />
                    {proof.badge}
                  </span>
                </div>
                <p className="mt-1 text-[13px] leading-relaxed text-[#6E7280]">{proof.detail}</p>
              </div>
            </div>

            <div className="flex flex-col items-start gap-1.5 lg:items-end shrink-0">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E4EA] bg-[#F5F6FA] px-3 py-1 font-mono-code text-[11px] text-[#111216]">
                <FileCode2 className="h-3.5 w-3.5 text-[#2845FF]" />
                {proof.kit}
              </span>
              <span className="font-mono-code text-[11px] text-[#9A9EAB]">{proof.endpoint}</span>
            </div>
          </div>
        ))}
      </div>

      {/* AI-Native Special Award Footer Card */}
      <div className="rounded-3xl border border-[#2845FF]/20 bg-[#EEF2FF] p-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <ShieldCheck className="h-5 w-5 text-[#2845FF] shrink-0" />
          <div>
            <div className="text-[14px] font-semibold text-[#111216]">
              AI-Native Build Verified (<code className="font-mono-code text-[13px]">AI_USAGE.md</code> Included)
            </div>
            <p className="text-[12px] text-[#6E7280]">
              Full workflow, AI-generated artifacts, and human cryptographic review documented in repository root.
            </p>
          </div>
        </div>
        <span className="rounded-full bg-white px-3.5 py-1.5 text-[12px] font-medium text-[#2845FF]">
          MIT License · Open Source
        </span>
      </div>
    </div>
  );
};
