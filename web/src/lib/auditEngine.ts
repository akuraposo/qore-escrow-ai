import { shake256 } from '@qorechain/pqc';
import { toHex } from '@qorechain/qoresign';

export interface AuditFinding {
  id: string;
  rule: string;
  target: string;
  severity: 'Critical' | 'High' | 'Medium' | 'Compliant';
  vector: string;
  remediation: string;
}

export interface AuditScanResult {
  presetName: string;
  score: number;
  urgencyLabel: string;
  findings: AuditFinding[];
  cbomFindingsHash: string;
  recommendedPayoutQor: number;
  exceedsAgentCap: boolean;
  settlementRoute: 'MsgExecuteEVM' | 'qorex://propose';
  scannedLines: number;
}

export interface CodePreset {
  id: string;
  label: string;
  filePath: string;
  branch: string;
  code: string;
}

export const CODE_PRESETS: CodePreset[] = [
  {
    id: 'vulnerable-ecdsa',
    label: 'PR #184 · Legacy ECDSA Vault',
    filePath: 'contracts/escrow/DianaEscrowVault.sol',
    branch: 'main <- fix/pqc-sig-verify',
    code: `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract DianaEscrowVault {
    address constant PQC_VERIFY = 0x0000000000000000000000000000000000000a01;

    function verifyLegacyECDSA(bytes32 digest, uint8 v, bytes32 r, bytes32 s) external pure returns (address) {
        // SHOR-VULNERABLE: ECDSA-only without ML-DSA-87 precompile check
        return ecrecover(digest, v, r, s);
    }

    function checkKey(address user) external view returns (bool reg) {
        // BUG: Legacy 3-value decode ignores 4th possessionProven boolean!
        (bool ok, bytes memory ret) = address(0x0000000000000000000000000000000000000a02)
            .staticcall(abi.encodeWithSignature("pqcKeyStatus(address)", user));
        require(ok, "call failed");
        (reg, , ) = abi.decode(ret, (bool, uint8, bytes));
    }

    function releaseUnlimited(address payable to, uint256 amount) external {
        // CRITICAL: Unbounded payout with no x/abstractaccount SpendingRule cap
        to.transfer(amount);
    }
}`,
  },
  {
    id: 'moderate-pop',
    label: 'PR #186 · Missing PoP Check',
    filePath: 'contracts/escrow/PqcPayoutRouter.sol',
    branch: 'main <- feat/mldsa-router',
    code: `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IQorePQC {
    function pqcVerify(bytes calldata pk, bytes calldata sig, bytes calldata msg_) external view returns (bool);
}

contract PqcPayoutRouter {
    address constant PQC_VERIFY = 0x0000000000000000000000000000000000000a01;
    uint256 public constant PER_TX_CAP = 0.60 ether;

    function verifyAndPay(bytes calldata pk, bytes calldata sig, bytes calldata msg_, address payable to, uint256 amt) external {
        require(amt <= PER_TX_CAP, "cap exceeded");
        require(IQorePQC(PQC_VERIFY).pqcVerify(pk, sig, msg_), "bad ml-dsa");
        // Missing 0x...0a02 pqcKeyStatus(to) possessionProven == true check
        to.transfer(amt);
    }
}`,
  },
  {
    id: 'quantum-safe',
    label: 'PR #190 · BountyEscrow.sol (Hardened)',
    filePath: 'contracts/BountyEscrow.sol',
    branch: 'main <- release/qore-escrow-v1',
    code: `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract BountyEscrow {
    address public constant PQC_VERIFY_PRECOMPILE = 0x0000000000000000000000000000000000000a01;
    address public constant PQC_KEY_STATUS_PRECOMPILE = 0x0000000000000000000000000000000000000a02;

    function verifyContributor(address contributor, bytes calldata sig, bytes calldata msg_) external view returns (bool) {
        (bool registered, , bytes memory pubkey, bool possessionProven) =
            IQorePQC(PQC_KEY_STATUS_PRECOMPILE).pqcKeyStatus(contributor);
        require(registered && possessionProven, "PoP required");
        return IQorePQC(PQC_VERIFY_PRECOMPILE).pqcVerify(pubkey, sig, msg_);
    }
    // Protected by x/abstractaccount SpendingRule (0.60 QOR/tx, 1.50 QOR/day) + QoreSeal ML-KEM-1024
}`,
  },
];

export const AGENT_PER_TX_CAP_QOR = 0.6;
export const AGENT_DAILY_CAP_QOR = 1.5;

export function runAutonomousPqcAudit(code: string, presetName = 'Custom Solidity Input'): AuditScanResult {
  const findings: AuditFinding[] = [];
  // Strip single-line and multi-line Solidity comments so commented notes never cause false positives
  const stripped = code.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  const lower = stripped.toLowerCase();

  const hasEcrecover = /ecrecover\s*\(/i.test(stripped);
  const hasPqcVerify =
    lower.includes('0x0000000000000000000000000000000000000a01') || /pqcverify/i.test(stripped);
  const hasKeyStatus =
    lower.includes('0x0000000000000000000000000000000000000a02') || /pqckeystatus/i.test(stripped);
  const hasPossessionProven = /possessionproven/i.test(stripped);
  const hasSpendingCap = /(per_tx_cap|agentpertxcap|spendingrule|dailyagentcap)/i.test(stripped);
  const hasUnboundedTransfer =
    /(releaseunlimited|\.transfer\s*\(|\.call\s*\{[^}]*value\s*:)/i.test(stripped) && !hasSpendingCap;

  if (hasEcrecover) {
    findings.push({
      id: 'QSCAN-001',
      rule: 'ECDSA-only Signature Detected',
      target: 'verifyLegacyECDSA() · ecrecover()',
      severity: 'Critical',
      vector: 'Vulnerable (Shor Risk)',
      remediation: 'Patch with ML-DSA-87 (0x...0a01)',
    });
  }

  if (hasKeyStatus && !hasPossessionProven) {
    findings.push({
      id: 'QSCAN-002',
      rule: 'pqcKeyStatus Missing possessionProven Check',
      target: '0x...0a02 4-tuple ABI',
      severity: 'Critical',
      vector: 'Rogue-Key Substitution',
      remediation: 'Enforce 4th bool possessionProven == true',
    });
  } else if (!hasKeyStatus) {
    findings.push({
      id: 'QSCAN-003',
      rule: 'Missing On-Chain PQC Key Registry Verification',
      target: 'No 0x...0a02 staticcall',
      severity: 'High',
      vector: 'Unbound Public Key',
      remediation: 'Query pqcKeyStatus(contributor) before verify',
    });
  }

  if (hasUnboundedTransfer) {
    findings.push({
      id: 'QSCAN-004',
      rule: 'Unbounded Treasury Settlement',
      target: 'Missing per-tx & daily SpendingRule cap',
      severity: 'High',
      vector: 'Agent Key Drain Risk',
      remediation: 'Bind x/abstractaccount SpendingRule (0.60 QOR/tx)',
    });
  }

  if (hasPqcVerify) {
    findings.push({
      id: 'QSCAN-005',
      rule: 'ML-DSA-87 Precompile Verified',
      target: '0x00...0a01 (Diana Standard)',
      severity: 'Compliant',
      vector: 'Verified Dilithium-5',
      remediation: 'Compliant',
    });
  }

  if (hasKeyStatus && hasPossessionProven) {
    findings.push({
      id: 'QSCAN-006',
      rule: 'Proof-of-Possession Enforced (v3.2.4+)',
      target: '0x00...0a02 possessionProven == true',
      severity: 'Compliant',
      vector: 'FIPS-204 Identity Bound',
      remediation: 'Compliant',
    });
  }

  const criticalCount = findings.filter((f) => f.severity === 'Critical').length;
  const highCount = findings.filter((f) => f.severity === 'High').length;

  let score = 24 + criticalCount * 30 + highCount * 16;
  if (criticalCount === 0 && highCount === 0) score = 12;
  score = Math.min(98, score);

  // Critical multi-bug vulnerabilities exceed the 0.60 QOR autonomous agent cap -> escalated to qorex://propose
  let recommendedPayoutQor = 0.25;
  if (criticalCount >= 2 || (criticalCount >= 1 && highCount >= 1)) {
    recommendedPayoutQor = 0.85;
  } else if (criticalCount === 1 || highCount >= 1) {
    recommendedPayoutQor = 0.45;
  }

  const exceedsAgentCap = recommendedPayoutQor > AGENT_PER_TX_CAP_QOR;
  const codeHash = toHex(shake256(new TextEncoder().encode(stripped), 32));
  const canonicalSummary = JSON.stringify({
    presetName,
    codeHash,
    score,
    ids: findings.map((f) => `${f.id}:${f.severity}`),
    recommendedPayoutQor,
  });
  const cbomFindingsHash = `0x${toHex(shake256(new TextEncoder().encode(canonicalSummary), 32))}`;

  return {
    presetName,
    score,
    urgencyLabel:
      score >= 75
        ? 'High PQC Transition Urgency'
        : score >= 40
        ? 'Moderate PQC Risk'
        : 'Quantum-Ready Verified',
    findings,
    cbomFindingsHash,
    recommendedPayoutQor,
    exceedsAgentCap,
    settlementRoute: exceedsAgentCap ? 'qorex://propose' : 'MsgExecuteEVM',
    scannedLines: code.split('\n').length,
  };
}
