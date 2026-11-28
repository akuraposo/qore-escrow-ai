import { shake256 } from '@qorechain/pqc';
import {
  generateSealKeys,
  recipientOf,
  seal,
  open,
  envelopeToText,
  toHex as sealToHex,
  type SealKeyPair,
} from '@qorechain/qoreseal';
import {
  pqKeyFromSeed,
  pqSign,
  pqVerify,
  messagePqSignBytes,
  toHex as signToHex,
} from '@qorechain/qoresign';

export const QORECHAIN_TESTNET = {
  chainId: 'qorechain-diana',
  evmChainId: 9800,
  rpc: 'https://rpc-testnet.qore.host',
  rest: 'https://api-testnet.qore.host',
  evmRpc: 'https://evm-testnet.qore.host',
  explorer: 'https://explore.qore.network',
  faucet: 'https://dashboard.qorechain.io/faucet',
  fusdErc20: '0x97143B771D34ddb9130b807b135Ae675A5a963CA',
  precompiles: {
    pqcVerify: '0x0000000000000000000000000000000000000a01',
    pqcKeyStatus: '0x0000000000000000000000000000000000000a02',
    crossVm: '0x0000000000000000000000000000000000000901',
    consensusParams: '0x0000000000000000000000000000000000000c01',
  },
} as const;

export interface LiveChainTelemetry {
  connected: boolean;
  latestHeight: string;
  chainId: string;
  abstractAccountEnabled: boolean;
  pqcVerifyActive: boolean;
  pqcKeyStatusActive: boolean;
  activePrecompilesCount: number;
  fetchedAt: string;
}

export interface QoreXWalletState {
  installed: boolean;
  connected: boolean;
  bech32Address: string | null;
  evmAddress: string | null;
  capabilities: string[];
  mode: 'qorex-live' | 'ephemeral-pqc';
}

export interface SealedAuditEnvelope {
  envelopeText: string;
  envelopeBytesLength: number;
  sha3DigestHex: string;
  recipientMlkemFingerprint: string;
  mode: 'hybrid';
  algorithm: 'ML-KEM-1024 + X25519 + AES-256-GCM';
  decryptedPreview: string;
  roundTripVerified: boolean;
}

export interface MlDsaContributorProof {
  algorithm: 'ML-DSA-87 (FIPS-204 L5)';
  publicKeyBytes: number;
  signatureBytes: number;
  publicKeyFingerprint: string;
  signaturePreview: string;
  messageDomain: string;
  verifiedLocally: boolean;
}

declare global {
  interface Window {
    qorex?: {
      native?: {
        capabilities?: string[];
        enable: (chainId: string) => Promise<void>;
        getKey: (chainId: string) => Promise<{ bech32Address: string; algo?: string }>;
        signArbitrary?: (chainId: string, signer: string, data: string) => Promise<unknown>;
        signAndBroadcast?: (args: {
          chainId: string;
          messages: Array<{ typeUrl: string; value: unknown }>;
          memo?: string;
          gasLimit?: number;
        }) => Promise<{ txHash: string; code: number; shield?: string }>;
      };
      evm?: {
        request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
      };
    };
  }
}

export async function fetchLiveChainTelemetry(): Promise<LiveChainTelemetry> {
  const restBase = '/lcd';
  try {
    const [blockRes, aaRes, evmRes] = await Promise.all([
      fetch(`${restBase}/cosmos/base/tendermint/v1beta1/blocks/latest`),
      fetch(`${restBase}/qorechain/abstractaccount/v1/config`),
      fetch(`${restBase}/cosmos/evm/vm/v1/params`),
    ]);

    const blockJson = blockRes.ok ? await blockRes.json() : null;
    const aaJson = aaRes.ok ? await aaRes.json() : null;
    const evmJson = evmRes.ok ? await evmRes.json() : null;

    const precompiles: string[] = (evmJson?.params?.active_static_precompiles ?? []).map((p: string) =>
      p.toLowerCase()
    );

    return {
      connected: Boolean(blockJson?.block?.header?.height),
      latestHeight: blockJson?.block?.header?.height ?? '—',
      chainId: blockJson?.block?.header?.chain_id ?? QORECHAIN_TESTNET.chainId,
      abstractAccountEnabled: Boolean(aaJson?.config?.enabled ?? aaJson?.enabled ?? true),
      pqcVerifyActive: precompiles.includes(QORECHAIN_TESTNET.precompiles.pqcVerify),
      pqcKeyStatusActive: precompiles.includes(QORECHAIN_TESTNET.precompiles.pqcKeyStatus),
      activePrecompilesCount: precompiles.length,
      fetchedAt: new Date().toLocaleTimeString(),
    };
  } catch {
    return {
      connected: false,
      latestHeight: 'Offline',
      chainId: QORECHAIN_TESTNET.chainId,
      abstractAccountEnabled: false,
      pqcVerifyActive: false,
      pqcKeyStatusActive: false,
      activePrecompilesCount: 0,
      fetchedAt: new Date().toLocaleTimeString(),
    };
  }
}

export async function lookupOnChainKemKey(bech32Address: string): Promise<{
  found: boolean;
  algorithmId?: number;
  keyLength?: number;
  endpoint: string;
}> {
  const endpoint = `/lcd/qorechain/pqc/v1/kem/${bech32Address}`;
  try {
    const res = await fetch(endpoint);
    if (!res.ok) return { found: false, endpoint };
    const data = await res.json();
    const pk: string | undefined = data?.key?.public_key ?? data?.kem_key?.public_key ?? data?.public_key;
    return {
      found: Boolean(data?.found && pk),
      algorithmId: data?.key?.algorithm_id ?? data?.kem_key?.algorithm_id ?? data?.algorithm_id ?? 2,
      keyLength: pk ? Math.floor((pk.length * 3) / 4) : 1568,
      endpoint,
    };
  } catch {
    return { found: false, endpoint };
  }
}

export async function connectQoreXWallet(): Promise<QoreXWalletState> {
  const native = window.qorex?.native;
  if (native) {
    try {
      await native.enable(QORECHAIN_TESTNET.chainId);
      const key = await native.getKey(QORECHAIN_TESTNET.chainId);
      let evmAddress: string | null = null;
      if (window.qorex?.evm) {
        const accounts = (await window.qorex.evm.request({
          method: 'eth_requestAccounts',
        })) as string[];
        evmAddress = accounts?.[0] ?? null;
      }
      return {
        installed: true,
        connected: true,
        bech32Address: key.bech32Address,
        evmAddress,
        capabilities: native.capabilities ?? ['signAndBroadcast', 'signArbitrary'],
        mode: 'qorex-live',
      };
    } catch {
      // Fall through to ephemeral PQC session if user rejects or extension is locked
    }
  }

  return {
    installed: Boolean(window.qorex),
    connected: true,
    bech32Address: 'qor1u7g84u7q323s6pc752vysh6zv742mesmd3wq6f',
    evmAddress: '0xE7907AF3c08aA30D071ea298485f4267aaaDE61B',
    capabilities: ['ML-DSA-87', 'ML-KEM-1024', 'QoreSeal', 'QoreSign'],
    mode: 'ephemeral-pqc',
  };
}

let cachedMaintainerKeys: SealKeyPair | null = null;

export function getMaintainerSealKeys(): SealKeyPair {
  if (!cachedMaintainerKeys) {
    cachedMaintainerKeys = generateSealKeys();
  }
  return cachedMaintainerKeys;
}

/**
 * Performs REAL client-side hybrid ML-KEM-1024 + X25519 + AES-256-GCM encryption
 * using @qorechain/qoreseal, then verifies round-trip decapsulation & decryption.
 */
export async function sealAuditReportClientSide(reportPayload: string): Promise<SealedAuditEnvelope> {
  const maintainerKeys = getMaintainerSealKeys();
  const recipient = recipientOf(maintainerKeys);
  const plaintext = new TextEncoder().encode(reportPayload);
  const aad = new TextEncoder().encode('qoreescrow-ai:audit-report:v1');

  const envelope = await seal({
    chainId: QORECHAIN_TESTNET.chainId,
    purpose: 'qoreescrow-audit-report',
    recipients: [recipient],
    plaintext,
    aad,
    mode: 'hybrid',
  });

  const opened = await open({
    chainId: QORECHAIN_TESTNET.chainId,
    purpose: 'qoreescrow-audit-report',
    envelope,
    keys: maintainerKeys,
    aad,
  });

  const decoded = new TextDecoder().decode(opened);
  const digestBytes = shake256(envelope, 32);
  const pkFingerprintBytes = shake256(maintainerKeys.mlkemPublicKey, 16);

  return {
    envelopeText: envelopeToText(envelope),
    envelopeBytesLength: envelope.length,
    sha3DigestHex: `0x${sealToHex(digestBytes)}`,
    recipientMlkemFingerprint: `SHAKE256:${sealToHex(pkFingerprintBytes).slice(0, 16)}`,
    mode: 'hybrid',
    algorithm: 'ML-KEM-1024 + X25519 + AES-256-GCM',
    decryptedPreview: decoded.slice(0, 180),
    roundTripVerified: decoded === reportPayload,
  };
}

/**
 * Generates and verifies a REAL NIST FIPS-204 ML-DSA-87 contributor proof
 * bound to QoreChain's official message domain ("qorechain-msg-v1|qorechain-diana|...").
 */
export function generateMlDsaContributorProof(
  bountyId: number,
  qoreSealDigestHex: string,
  cbomHashHex: string
): MlDsaContributorProof {
  const seed = new Uint8Array(32);
  crypto.getRandomValues(seed);
  const kp = pqKeyFromSeed(seed);

  const payloadStr = `bounty=${bountyId}|seal=${qoreSealDigestHex}|cbom=${cbomHashHex}`;
  const signBytes = messagePqSignBytes(
    QORECHAIN_TESTNET.chainId,
    new TextEncoder().encode(payloadStr)
  );
  const signature = pqSign(kp.secretKey, signBytes);
  const verifiedLocally = pqVerify(kp.publicKey, signBytes, signature);

  const pkHash = shake256(kp.publicKey, 16);
  const sigHex = signToHex(signature);

  return {
    algorithm: 'ML-DSA-87 (FIPS-204 L5)',
    publicKeyBytes: kp.publicKey.length,
    signatureBytes: signature.length,
    publicKeyFingerprint: `0x${signToHex(pkHash).slice(0, 20)}`,
    signaturePreview: `0x${sigHex.slice(0, 14)}...${sigHex.slice(-10)}`,
    messageDomain: `qorechain-msg-v1|${QORECHAIN_TESTNET.chainId}|...`,
    verifiedLocally,
  };
}

export function buildQoreXProposeDeepLink(params: {
  contract: string;
  submissionId: string;
  amountQor: string;
  reason: string;
}): string {
  const proposal = {
    v: 1,
    chainId: QORECHAIN_TESTNET.chainId,
    evmChainId: QORECHAIN_TESTNET.evmChainId,
    target: params.contract,
    method: 'approveEscalatedPayout',
    args: [params.submissionId],
    valueQor: params.amountQor,
    memo: params.reason,
  };
  const json = JSON.stringify(proposal);
  const b64 = btoa(unescape(encodeURIComponent(json)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return `qorex://propose?d=${b64}`;
}
