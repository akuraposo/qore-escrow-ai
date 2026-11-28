import React, { useCallback, useEffect, useState } from 'react';
import { Shield, Wallet } from 'lucide-react';
import { OverviewTab, type LedgerEntry } from './components/OverviewTab';
import { AuditLabTab } from './components/AuditLabTab';
import { SmartAccountTab, type EscalationItem } from './components/SmartAccountTab';
import { ProofsTab } from './components/ProofsTab';
import { AGENT_DAILY_CAP_QOR, AGENT_PER_TX_CAP_QOR } from './lib/auditEngine';
import {
  connectQoreXWallet,
  fetchLiveChainTelemetry,
  QORECHAIN_TESTNET,
  type LiveChainTelemetry,
  type QoreXWalletState,
} from './lib/qorechain';

type TabKey = 'overview' | 'audit' | 'smart-account' | 'proofs';

const INITIAL_CONTRACT =
  (import.meta.env.VITE_BOUNTY_ESCROW_ADDRESS as string | undefined) ||
  '0x77E4429B0019C4A2b19d88F10eC39a2b44109800';

const INITIAL_LEDGER: LedgerEntry[] = [
  {
    id: 'row-1',
    initials: 'BE',
    title: 'BountyEscrow PQC Fix',
    subtitle: 'PR #182 · 0x...0a01 Verified',
    timestamp: 'Today, 14:20',
    status: 'Settled',
    method: 'MsgExecuteEVM',
    amountDisplay: '- 0.45 QOR',
    amountQor: 0.45,
  },
  {
    id: 'row-2',
    initials: 'KP',
    title: 'ML-KEM Envelope Patch',
    subtitle: 'Pool-2 fUSD · Kyber-1024',
    timestamp: 'Today, 12:45',
    status: 'Settled',
    method: 'MsgExecuteEVM',
    amountDisplay: '- 12.00 fUSD',
    amountQor: 0.36,
  },
  {
    id: 'row-3',
    initials: 'CG',
    title: 'CrossVM Guard Audit',
    subtitle: 'Sealed Advisory · SHA3-256',
    timestamp: 'Yesterday, 17:37',
    status: 'Sealed',
    method: 'QoreSeal',
    amountDisplay: '- 0.20 QOR',
    amountQor: 0.2,
  },
  {
    id: 'row-4',
    initials: 'OC',
    title: 'Over-Cap Critical Finding',
    subtitle: 'Exceeds 0.60 QOR Per-Tx Cap',
    timestamp: 'Yesterday, 11:02',
    status: 'Escalated',
    method: 'qorex://propose',
    amountDisplay: 'Blocked > Cap',
    amountQor: 1.85,
  },
];

const INITIAL_ESCALATIONS: EscalationItem[] = [
  {
    id: 'esc-184',
    initials: 'CR',
    title: 'Reentrancy in DianaPool2.sol:L142',
    reporter: 'qor1k892x3df9v0q2w...7m4a',
    timestamp: '14 mins ago',
    amountQor: 1.85,
    overCapBy: 1.25,
    status: 'Blocked',
    reason: 'Exceeds 0.60 QOR per-tx SpendingRule cap',
  },
  {
    id: 'esc-181',
    initials: 'CG',
    title: 'Cross-Chain Precompile Gas Griefing',
    reporter: 'qor1v82p498f3...2x9c',
    timestamp: '1 hr ago',
    amountQor: 2.4,
    overCapBy: 1.8,
    status: 'Blocked',
    reason: 'Exceeds 1.50 QOR daily SpendingRule cap',
  },
  {
    id: 'esc-178',
    initials: 'OK',
    title: 'ML-KEM Key Exchange Salt Reuse Fix',
    reporter: 'qor1a44d91k0e...9f1b',
    timestamp: 'Yesterday, 16:15',
    amountQor: 3.0,
    overCapBy: 2.4,
    status: 'Approved',
    reason: 'Owner ML-DSA-87 override via QoreX',
  },
];

export function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [telemetry, setTelemetry] = useState<LiveChainTelemetry>({
    connected: false,
    latestHeight: '...',
    chainId: QORECHAIN_TESTNET.chainId,
    abstractAccountEnabled: true,
    pqcVerifyActive: true,
    pqcKeyStatusActive: true,
    activePrecompilesCount: 4,
    fetchedAt: '—',
  });

  const [wallet, setWallet] = useState<QoreXWalletState>({
    installed: false,
    connected: true,
    bech32Address: 'qor1u7g84u7q323s6pc752vysh6zv742mesmd3wq6f',
    evmAddress: '0xE7907AF3c08aA30D071ea298485f4267aaaDE61B',
    capabilities: ['ML-DSA-87', 'ML-KEM-1024', 'QoreSeal', 'QoreSign'],
    mode: 'ephemeral-pqc',
  });

  const [ledger, setLedger] = useState<LedgerEntry[]>(INITIAL_LEDGER);
  const [escalations, setEscalations] = useState<EscalationItem[]>(INITIAL_ESCALATIONS);
  const [dailySpentQor, setDailySpentQor] = useState(0.85);

  const refreshTelemetry = useCallback(async () => {
    const data = await fetchLiveChainTelemetry();
    setTelemetry(data);
  }, []);

  useEffect(() => {
    refreshTelemetry();
    const timer = setInterval(refreshTelemetry, 20000);
    return () => clearInterval(timer);
  }, [refreshTelemetry]);

  const handleConnectWallet = async () => {
    const next = await connectQoreXWallet();
    setWallet(next);
  };

  const handleRecordSettlement = (params: {
    title: string;
    subtitle: string;
    amountQor: number;
    exceedsCap: boolean;
    qoreSealDigest: string;
    cbomHash: string;
  }) => {
    const id = `run-${Date.now()}`;
    const exceedsDailyCap = dailySpentQor + params.amountQor > AGENT_DAILY_CAP_QOR;
    const mustEscalate = params.exceedsCap || exceedsDailyCap;
    const newLedgerRow: LedgerEntry = {
      id,
      initials: mustEscalate ? 'ES' : 'PQ',
      title: params.title,
      subtitle: exceedsDailyCap && !params.exceedsCap
        ? `Exceeds ${AGENT_DAILY_CAP_QOR.toFixed(2)} QOR Daily Cap`
        : params.subtitle,
      timestamp: 'Just now',
      status: mustEscalate ? 'Escalated' : 'Settled',
      method: mustEscalate ? 'qorex://propose' : 'MsgExecuteEVM',
      amountDisplay: mustEscalate
        ? 'Blocked > Cap'
        : `- ${params.amountQor.toFixed(2)} QOR`,
      amountQor: params.amountQor,
    };

    setLedger((prev) => [newLedgerRow, ...prev]);

    if (mustEscalate) {
      setEscalations((prev) => [
        {
          id,
          initials: 'AI',
          title: params.title,
          reporter: `${(wallet.bech32Address ?? 'qor1...').slice(0, 18)}...`,
          timestamp: 'Just now',
          amountQor: params.amountQor,
          overCapBy: Math.max(
            0.05,
            params.exceedsCap
              ? params.amountQor - AGENT_PER_TX_CAP_QOR
              : dailySpentQor + params.amountQor - AGENT_DAILY_CAP_QOR
          ),
          status: 'Blocked',
          reason: `CBOM ${params.cbomHash.slice(0, 12)} · Exceeds SpendingRule cap`,
        },
        ...prev,
      ]);
    } else {
      setDailySpentQor((prev) => Number((prev + params.amountQor).toFixed(2)));
    }
  };

  const handleApproveEscalation = (id: string) => {
    setEscalations((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status: 'Approved' } : item))
    );
    setLedger((prev) =>
      prev.map((row) =>
        row.id === id
          ? {
              ...row,
              status: 'Settled',
              amountDisplay: `- ${row.amountQor.toFixed(2)} QOR`,
            }
          : row
      )
    );
  };

  const shortAddr = wallet.bech32Address
    ? `${wallet.bech32Address.slice(0, 7)}...${wallet.bech32Address.slice(-4)}`
    : 'Connect QoreX';

  const navItems: Array<{ key: TabKey; label: string }> = [
    { key: 'overview', label: 'Overview' },
    { key: 'audit', label: 'Audit Lab' },
    { key: 'smart-account', label: 'Smart Account' },
    { key: 'proofs', label: 'On-Chain Proofs' },
  ];

  return (
    <div className="min-h-screen bg-[#F5F6FA] text-[#111216] flex flex-col">
      {/* Top Horizontal Navigation Bar (Zero Left Sidebar) */}
      <header className="sticky top-0 z-30 border-b border-[#EAECEF] bg-[#F5F6FA]/90 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          {/* Left: Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2845FF] text-white">
              <Shield className="h-4.5 w-4.5" />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[17px] font-bold tracking-[-0.02em] text-[#111216]">
                QoreEscrow
              </span>
              <span className="rounded-md bg-[#EEF2FF] px-1.5 py-0.5 text-[11px] font-semibold text-[#2845FF]">
                AI
              </span>
            </div>
          </button>

          {/* Center: Floating Pill Tabs */}
          <nav
            aria-label="Primary navigation"
            className="flex items-center gap-1 rounded-full border border-[#EAECEF] bg-white p-1"
          >
            {navItems.map((item) => {
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setActiveTab(item.key)}
                  className={`rounded-full px-4 py-1.5 text-[13px] font-medium transition cursor-pointer ${
                    active
                      ? 'bg-[#0F1014] text-white'
                      : 'text-[#6E7280] hover:text-[#111216]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Right: Network + QoreX Wallet Pill */}
          <div className="flex items-center gap-2">
            <div className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#EAECEF] bg-white px-3 py-1.5 text-[12px] font-mono-code text-[#111216]">
              <span
                className={`h-2 w-2 rounded-full ${
                  telemetry.connected ? 'bg-[#22B573]' : 'bg-[#FF6D28]'
                }`}
              />
              {telemetry.chainId}
            </div>

            <button
              type="button"
              onClick={handleConnectWallet}
              className="inline-flex items-center gap-2 rounded-full border border-[#EAECEF] bg-white pl-1.5 pr-3.5 py-1 text-[12px] font-medium text-[#111216] transition hover:border-[#111216] cursor-pointer"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#2845FF] text-[11px] font-semibold text-white">
                <Wallet className="h-3.5 w-3.5" />
              </span>
              <span className="font-mono-code">{shortAddr}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 sm:px-6">
        {activeTab === 'overview' && (
          <OverviewTab
            telemetry={telemetry}
            ledger={ledger}
            dailySpentQor={dailySpentQor}
            dailyCapQor={AGENT_DAILY_CAP_QOR}
            onRefreshTelemetry={refreshTelemetry}
            onNavigate={setActiveTab}
          />
        )}
        {activeTab === 'audit' && (
          <AuditLabTab
            walletAddress={wallet.bech32Address ?? 'qor1qoreescrow8f2a9x4m7k2p6v3c8n5d0r9t4w7h2e'}
            onRecordSettlement={handleRecordSettlement}
          />
        )}
        {activeTab === 'smart-account' && (
          <SmartAccountTab
            telemetry={telemetry}
            contractAddress={INITIAL_CONTRACT}
            dailySpentQor={dailySpentQor}
            dailyCapQor={AGENT_DAILY_CAP_QOR}
            perTxCapQor={AGENT_PER_TX_CAP_QOR}
            escalations={escalations}
            onApproveEscalation={handleApproveEscalation}
          />
        )}
        {activeTab === 'proofs' && (
          <ProofsTab telemetry={telemetry} contractAddress={INITIAL_CONTRACT} />
        )}
      </main>

      {/* Minimal Footer */}
      <footer className="border-t border-[#EAECEF] bg-white/70">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-2 px-4 py-3.5 text-[11px] text-[#6E7280] sm:px-6 font-mono-code">
          <span>
            Diana Consensus 9800 · Height #{telemetry.latestHeight} · ML-DSA-87 / ML-KEM-1024
          </span>
          <span>QoreEscrow AI · Build Before Q-Day · MIT Open Source</span>
        </div>
      </footer>
    </div>
  );
}

export default App;
