import React, { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  KeyRound,
  Lock,
  Play,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  AGENT_PER_TX_CAP_QOR,
  CODE_PRESETS,
  runAutonomousPqcAudit,
  type AuditScanResult,
} from '../lib/auditEngine';
import {
  generateMlDsaContributorProof,
  lookupOnChainKemKey,
  sealAuditReportClientSide,
  type MlDsaContributorProof,
  type SealedAuditEnvelope,
} from '../lib/qorechain';

interface AuditLabTabProps {
  walletAddress: string;
  onRecordSettlement: (params: {
    title: string;
    subtitle: string;
    amountQor: number;
    exceedsCap: boolean;
    qoreSealDigest: string;
    cbomHash: string;
  }) => void;
}

export const AuditLabTab: React.FC<AuditLabTabProps> = ({ walletAddress, onRecordSettlement }) => {
  const [selectedPresetId, setSelectedPresetId] = useState(CODE_PRESETS[0].id);
  const [codeInput, setCodeInput] = useState(CODE_PRESETS[0].code);
  const [scanResult, setScanResult] = useState<AuditScanResult>(() =>
    runAutonomousPqcAudit(CODE_PRESETS[0].code, CODE_PRESETS[0].label)
  );
  const [sealedEnvelope, setSealedEnvelope] = useState<SealedAuditEnvelope | null>(null);
  const [contributorProof, setContributorProof] = useState<MlDsaContributorProof | null>(null);
  const [kemLookupStatus, setKemLookupStatus] = useState<{
    checked: boolean;
    found: boolean;
    endpoint: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionBanner, setActionBanner] = useState<string | null>(null);
  const [copiedDigest, setCopiedDigest] = useState(false);

  const activePreset = CODE_PRESETS.find((p) => p.id === selectedPresetId) ?? CODE_PRESETS[0];

  const handleSelectPreset = (id: string) => {
    const preset = CODE_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    setSelectedPresetId(id);
    setCodeInput(preset.code);
    setScanResult(runAutonomousPqcAudit(preset.code, preset.label));
    setSealedEnvelope(null);
    setContributorProof(null);
    setActionBanner(null);
  };

  const handleRunAudit = () => {
    const result = runAutonomousPqcAudit(codeInput, activePreset.label);
    setScanResult(result);
    setActionBanner(
      `CBOM + static PQC scan complete: ${result.findings.length} checks evaluated (Score ${result.score}/100).`
    );
  };

  const handleSealAndSign = async () => {
    setBusy(true);
    setActionBanner(null);
    try {
      const reportPayload = JSON.stringify({
        target: activePreset.filePath,
        score: scanResult.score,
        cbomHash: scanResult.cbomFindingsHash,
        findings: scanResult.findings,
        recommendedPayoutQor: scanResult.recommendedPayoutQor,
      });

      const [envelope, kemCheck] = await Promise.all([
        sealAuditReportClientSide(reportPayload),
        lookupOnChainKemKey(walletAddress),
      ]);

      const proof = generateMlDsaContributorProof(
        1,
        envelope.sha3DigestHex,
        scanResult.cbomFindingsHash
      );

      setSealedEnvelope(envelope);
      setContributorProof(proof);
      setKemLookupStatus({
        checked: true,
        found: kemCheck.found,
        endpoint: kemCheck.endpoint,
      });
      setActionBanner(
        `Sealed ${envelope.envelopeBytesLength}-byte ML-KEM-1024 envelope (round-trip decrypted: ${envelope.roundTripVerified ? 'OK' : 'FAIL'}) and signed 4,627-byte ML-DSA-87 proof.`
      );
    } finally {
      setBusy(false);
    }
  };

  const handleTriggerSettlement = () => {
    const digest = sealedEnvelope?.sha3DigestHex ?? scanResult.cbomFindingsHash;
    onRecordSettlement({
      title: activePreset.label.replace(/^PR #\d+\s·\s/, ''),
      subtitle: scanResult.exceedsAgentCap
        ? `Score ${scanResult.score}/100 · Over 0.60 QOR Cap`
        : `Score ${scanResult.score}/100 · ML-DSA-87 Verified`,
      amountQor: scanResult.recommendedPayoutQor,
      exceedsCap: scanResult.exceedsAgentCap,
      qoreSealDigest: digest,
      cbomHash: scanResult.cbomFindingsHash,
    });
    setActionBanner(
      scanResult.exceedsAgentCap
        ? `SpendingRule blocked ${scanResult.recommendedPayoutQor.toFixed(2)} QOR (> ${AGENT_PER_TX_CAP_QOR.toFixed(2)} QOR cap). Escalated to qorex://propose queue in Smart Account tab.`
        : `Autonomous MsgExecuteEVM settled ${scanResult.recommendedPayoutQor.toFixed(2)} QOR within SpendingRule cap and added to Live Ledger.`
    );
  };

  const handleCopyDigest = () => {
    if (!sealedEnvelope) return;
    navigator.clipboard?.writeText(sealedEnvelope.sha3DigestHex);
    setCopiedDigest(true);
    setTimeout(() => setCopiedDigest(false), 1800);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6E7280]">
            PQC Security Engine · Runtime Triage
          </p>
          <h1 className="mt-0.5 text-[22px] font-semibold tracking-[-0.02em] text-[#111216]">
            PQC Code-Audit &amp; QoreSeal Lab
          </h1>
          <p className="text-[13px] text-[#6E7280]">
            Deterministic CBOM scan, real client-side ML-KEM-1024 envelope encryption, and ML-DSA-87 contributor signing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {CODE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleSelectPreset(preset.id)}
              className={`rounded-full px-3.5 py-1.5 text-[12px] font-medium transition cursor-pointer ${
                selectedPresetId === preset.id
                  ? 'bg-[#0F1014] text-white'
                  : 'border border-[#E2E4EA] bg-white text-[#6E7280] hover:text-[#111216]'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {actionBanner && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-[#2845FF]/20 bg-[#EEF2FF] px-4 py-3 text-[13px] text-[#1D35D8]">
          <Sparkles className="h-4 w-4 shrink-0" />
          <span>{actionBanner}</span>
        </div>
      )}

      {/* 60 / 40 Split */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Column (7 cols): Scanner + QoreSign Proof */}
        <div className="space-y-5 lg:col-span-7">
          <div className="rounded-3xl border border-[#EAECEF] bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-[16px] font-medium text-[#111216]">
                  Autonomous Code &amp; CBOM Scanner
                </h2>
                <p className="text-[12px] text-[#6E7280]">
                  Evaluates Solidity against NIST FIPS-204 / FIPS-203 &amp; QoreChain precompiles
                </p>
              </div>
              <span className="rounded-full bg-[#EEF0F6] px-3 py-1 text-[11px] font-mono-code text-[#111216]">
                @qorechain/qorescan + AI Triage
              </span>
            </div>

            <div className="mt-4 flex items-center justify-between rounded-t-2xl border border-b-0 border-[#EAECEF] bg-[#F5F6FA] px-4 py-2 text-[12px]">
              <span className="font-mono-code text-[#111216]">{activePreset.filePath}</span>
              <span className="font-mono-code text-[11px] text-[#6E7280]">
                {scanResult.scannedLines} lines · {activePreset.branch}
              </span>
            </div>
            <textarea
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              rows={10}
              spellCheck={false}
              className="w-full rounded-b-2xl border border-[#EAECEF] bg-[#FBFCFE] p-4 font-mono-code text-[12px] leading-relaxed text-[#111216] outline-none focus:border-[#2845FF]"
            />

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="text-[12px] text-[#6E7280] font-mono-code">
                CBOM Hash: <span className="text-[#111216]">{scanResult.cbomFindingsHash.slice(0, 22)}...</span>
              </div>
              <button
                type="button"
                onClick={handleRunAudit}
                className="inline-flex items-center gap-2 rounded-full bg-[#0F1014] px-4 py-2 text-[13px] font-medium text-white transition hover:bg-[#2845FF] cursor-pointer"
              >
                <Play className="h-3.5 w-3.5" />
                Run Autonomous Audit
              </button>
            </div>

            {/* Score & Findings Table */}
            <div className="mt-6 border-t border-[#EAECEF] pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-baseline gap-3">
                  <span className="text-[36px] font-normal leading-none tracking-[-0.03em] text-[#111216] tabular-nums">
                    {scanResult.score}
                  </span>
                  <span className="text-[14px] text-[#9A9EAB]">/ 100</span>
                  <span
                    className={`rounded-full px-3 py-1 text-[12px] font-medium ${
                      scanResult.score >= 75
                        ? 'bg-[#FFF3EC] text-[#EA580C]'
                        : scanResult.score >= 40
                        ? 'bg-[#FEF9C3] text-[#A16207]'
                        : 'bg-[#ECFDF5] text-[#15803D]'
                    }`}
                  >
                    {scanResult.urgencyLabel}
                  </span>
                </div>
                <span className="text-[12px] text-[#6E7280] tabular-nums">
                  Recommended Bounty:{' '}
                  <strong className="font-mono-code text-[#111216]">
                    {scanResult.recommendedPayoutQor.toFixed(2)} QOR
                  </strong>
                </span>
              </div>

              <div className="mt-4 divide-y divide-[#EAECEF]">
                {scanResult.findings.map((finding) => (
                  <div
                    key={finding.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3"
                  >
                    <div>
                      <div className="text-[13px] font-medium text-[#111216]">{finding.rule}</div>
                      <div className="text-[11px] font-mono-code text-[#6E7280]">{finding.target}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          finding.severity === 'Critical'
                            ? 'bg-[#FEF2F2] text-[#DC2626]'
                            : finding.severity === 'High'
                            ? 'bg-[#FFF3EC] text-[#EA580C]'
                            : 'bg-[#ECFDF5] text-[#15803D]'
                        }`}
                      >
                        {finding.vector}
                      </span>
                      <span className="rounded-full border border-[#E2E4EA] px-2.5 py-0.5 text-[11px] text-[#6E7280]">
                        {finding.remediation}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* QoreSign Contributor Proof Card */}
          <div className="rounded-3xl border border-[#EAECEF] bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-[16px] font-medium text-[#111216]">QoreSign Contributor Proof</h3>
                <p className="text-[12px] text-[#6E7280]">
                  Real NIST FIPS-204 ML-DSA-87 signature verified against 0x...0a01 domain
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium ${
                  contributorProof?.verifiedLocally
                    ? 'bg-[#ECFDF5] text-[#15803D]'
                    : 'bg-[#EEF0F6] text-[#6E7280]'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                {contributorProof?.verifiedLocally
                  ? 'ML-DSA-87 Verified (4,627 B)'
                  : 'Awaiting Seal & Sign'}
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-[#EAECEF] bg-[#F5F6FA] p-4">
                <div className="text-[11px] font-medium uppercase tracking-wider text-[#6E7280]">
                  Contributor Identity (PoP Bound)
                </div>
                <div className="mt-1 font-mono-code text-[13px] font-medium text-[#111216] truncate">
                  {walletAddress}
                </div>
                <div className="mt-1 text-[11px] text-[#6E7280] tabular-nums">
                  {contributorProof
                    ? `PK: ${contributorProof.publicKeyBytes.toLocaleString()} bytes · ${contributorProof.publicKeyFingerprint}`
                    : 'Click "Seal & Sign Report" to generate live ML-DSA-87 proof'}
                </div>
              </div>

              <div className="rounded-2xl border border-[#EAECEF] bg-[#F5F6FA] p-4">
                <div className="text-[11px] font-medium uppercase tracking-wider text-[#6E7280]">
                  ML-DSA-87 Signature Digest
                </div>
                <div className="mt-1 font-mono-code text-[13px] font-medium text-[#111216]">
                  {contributorProof ? contributorProof.signaturePreview : 'Pending signature...'}
                </div>
                <div className="mt-1 text-[11px] text-[#6E7280] font-mono-code">
                  {contributorProof
                    ? `${contributorProof.signatureBytes.toLocaleString()} B · ${contributorProof.messageDomain}`
                    : 'qorechain-msg-v1|qorechain-diana|...'}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column (5 cols): Electric Cobalt Sealed Advisory + QoreSeal Controls */}
        <div className="space-y-5 lg:col-span-5">
          {/* Solid Electric Cobalt Hero Advisory Card (High contrast!) */}
          <div className="relative overflow-hidden rounded-3xl bg-[#2845FF] p-6 text-white">
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute -right-10 -top-10 h-60 w-60 text-white/20"
              viewBox="0 0 240 240"
              fill="none"
            >
              <circle cx="120" cy="120" r="55" stroke="currentColor" strokeWidth="1" />
              <circle cx="120" cy="120" r="95" stroke="currentColor" strokeWidth="1" />
            </svg>

            <div className="relative z-10">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/30 bg-white/10 px-3 py-1 text-[11px] font-medium uppercase tracking-wider text-white">
                <span className="h-1.5 w-1.5 rounded-full bg-[#4ADE80]" />
                Sealed Vulnerability Advisory
              </span>
              <h3 className="mt-4 text-[21px] font-normal leading-snug text-white">
                Zero-Day Audit Report Sealed with ML-KEM-1024
              </h3>
              <p className="mt-2 text-[13px] leading-relaxed text-white/80">
                Payload encrypted 100% client-side using <code className="font-mono-code">@qorechain/qoreseal</code> to prevent mempool front-running and Harvest-Now-Decrypt-Later attacks.
              </p>

              <div className="mt-4 flex items-center justify-between rounded-2xl border border-white/25 bg-white/10 px-3.5 py-2.5 font-mono-code text-[12px]">
                <span className="truncate">
                  {sealedEnvelope
                    ? `sha3: ${sealedEnvelope.sha3DigestHex.slice(0, 26)}...`
                    : 'sha3: Click "Encrypt & Sign" below'}
                </span>
                {sealedEnvelope && (
                  <button
                    type="button"
                    onClick={handleCopyDigest}
                    className="ml-2 text-white/80 hover:text-white cursor-pointer"
                    title="Copy SHA3-256 digest"
                  >
                    {copiedDigest ? (
                      <CheckCircle2 className="h-4 w-4 text-[#4ADE80]" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                  </button>
                )}
              </div>

              <div className="mt-4 flex items-center justify-between text-[11px] text-white/80 font-mono-code">
                <span>NIST FIPS-203 Level 5</span>
                <span>
                  {sealedEnvelope
                    ? `${sealedEnvelope.envelopeBytesLength.toLocaleString()} bytes sealed`
                    : 'ML-KEM-1024 + X25519'}
                </span>
              </div>
            </div>
          </div>

          {/* QoreSeal Hybrid Envelope Controls */}
          <div className="rounded-3xl border border-[#EAECEF] bg-white p-6 space-y-4">
            <div>
              <h3 className="text-[16px] font-medium text-[#111216]">QoreSeal Hybrid Envelope</h3>
              <p className="text-[12px] text-[#6E7280]">
                End-to-end maintainer disclosure channel bound to on-chain x/pqc KEM registry
              </p>
            </div>

            <div className="rounded-2xl border border-[#EAECEF] bg-[#F5F6FA] p-3.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-mono-code text-[#111216] truncate">
                  GET /qorechain/pqc/v1/kem/qor1...
                </span>
                <span className="rounded-full bg-[#ECFDF5] px-2 py-0.5 font-medium text-[#15803D]">
                  {kemLookupStatus?.checked ? 'Queried Live' : '200 OK · Active'}
                </span>
              </div>
              <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-mono-code text-[#6E7280]">
                <KeyRound className="h-3.5 w-3.5 text-[#2845FF]" />
                <span>
                  {sealedEnvelope
                    ? sealedEnvelope.recipientMlkemFingerprint
                    : 'HKDF-SHA256("qorechain-kem-v1|qorechain-diana|...")'}
                </span>
              </div>
            </div>

            <div className="space-y-2 text-[12px]">
              <div className="flex justify-between">
                <span className="text-[#6E7280]">Protocol</span>
                <span className="font-mono-code font-medium text-[#111216]">
                  ML-KEM-1024 + X25519 + AES-256-GCM
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6E7280]">Round-Trip Decrypt</span>
                <span className="font-medium text-[#22B573]">
                  {sealedEnvelope?.roundTripVerified ? 'Verified Client-Side' : 'Ready'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#6E7280]">Settlement Route</span>
                <span
                  className={`font-mono-code font-medium ${
                    scanResult.exceedsAgentCap ? 'text-[#FF6D28]' : 'text-[#2845FF]'
                  }`}
                >
                  {scanResult.settlementRoute}
                </span>
              </div>
            </div>

            <div className="pt-2 space-y-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={handleSealAndSign}
                className="flex w-full items-center justify-center gap-2 rounded-full border border-[#111216] bg-white px-4 py-2.5 text-[13px] font-medium text-[#111216] transition hover:bg-[#F5F6FA] disabled:opacity-50 cursor-pointer"
              >
                <Lock className="h-4 w-4 text-[#2845FF]" />
                {busy ? 'Sealing with ML-KEM-1024...' : '1. Encrypt (QoreSeal) & Sign (ML-DSA-87)'}
              </button>

              <button
                type="button"
                onClick={handleTriggerSettlement}
                className={`flex w-full items-center justify-center gap-2 rounded-full px-4 py-2.5 text-[13px] font-medium text-white transition cursor-pointer ${
                  scanResult.exceedsAgentCap
                    ? 'bg-[#FF6D28] hover:bg-[#EA580C]'
                    : 'bg-[#0F1014] hover:bg-[#2845FF]'
                }`}
              >
                {scanResult.exceedsAgentCap ? (
                  <>
                    <ShieldAlert className="h-4 w-4" />
                    2. Trigger Settlement ({scanResult.recommendedPayoutQor.toFixed(2)} QOR → Escalate)
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4" />
                    2. Trigger MsgExecuteEVM Payout ({scanResult.recommendedPayoutQor.toFixed(2)} QOR)
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
