import { shake256 } from '@qorechain/pqc';
import {
  generateSealKeys,
  recipientOf,
  seal,
  open,
  envelopeToText,
  envelopeFromText,
  toHex as sealToHex,
} from '@qorechain/qoreseal';
import {
  pqKeyFromSeed,
  pqSign,
  pqVerify,
  addressFromBytes,
  messagePqSignBytes,
  signProofOfPossession,
  verifyProofOfPossession,
  toHex as signToHex,
} from '@qorechain/qoresign';

const CHAIN_ID = 'qorechain-diana';
const REST_URL = 'https://api-testnet.qore.host';

async function main() {
  console.log('=== QoreEscrow AI — Post-Quantum E2E Cryptographic & Testnet Verification ===\n');

  const [blockRes, aaRes, evmRes] = await Promise.all([
    fetch(`${REST_URL}/cosmos/base/tendermint/v1beta1/blocks/latest`).then((r) => r.json()),
    fetch(`${REST_URL}/qorechain/abstractaccount/v1/config`).then((r) => r.json()),
    fetch(`${REST_URL}/cosmos/evm/vm/v1/params`).then((r) => r.json()),
  ]);

  const height = blockRes?.block?.header?.height;
  const precompiles = (evmRes?.params?.active_static_precompiles ?? []).map((p) => p.toLowerCase());
  const pqcVerifyActive = precompiles.includes('0x0000000000000000000000000000000000000a01');
  const pqcKeyStatusActive = precompiles.includes('0x0000000000000000000000000000000000000a02');

  console.log(`[1] Live Testnet (${CHAIN_ID}): Height #${height}`);
  console.log(`    x/abstractaccount enabled : ${aaRes?.config?.enabled ?? aaRes?.enabled}`);
  console.log(`    0x...0a01 pqcVerify active: ${pqcVerifyActive}`);
  console.log(`    0x...0a02 pqcKeyStatus    : ${pqcKeyStatusActive}`);

  if (!height || !pqcVerifyActive || !pqcKeyStatusActive) {
    throw new Error('Live QoreChain testnet precompile check failed!');
  }

  const maintainerKeys = generateSealKeys();
  const auditReport = JSON.stringify({
    contract: 'BountyEscrow.sol',
    finding: 'QSCAN-001: ECDSA-only signature detected',
    severityScore: 92,
    recommendedPayoutQor: 0.85,
  });
  const aad = new TextEncoder().encode('qoreescrow-ai:audit-report:v1');
  const envelope = await seal({
    chainId: CHAIN_ID,
    purpose: 'qoreescrow-audit-report',
    recipients: [recipientOf(maintainerKeys)],
    plaintext: new TextEncoder().encode(auditReport),
    aad,
    mode: 'hybrid',
  });
  const text = envelopeToText(envelope);
  const parsed = envelopeFromText(text);
  const opened = await open({
    chainId: CHAIN_ID,
    purpose: 'qoreescrow-audit-report',
    envelope: parsed,
    keys: maintainerKeys,
    aad,
  });
  const openedStr = new TextDecoder().decode(opened);
  if (openedStr !== auditReport) {
    throw new Error('QoreSeal round-trip plaintext mismatch!');
  }
  const sealDigest = `0x${sealToHex(shake256(envelope, 32))}`;
  console.log(`\n[2] QoreSeal Hybrid Envelope (ML-KEM-1024 + X25519 + AES-256-GCM): PASS`);
  console.log(`    Envelope Size : ${envelope.length} bytes`);
  console.log(`    SHAKE-256 Hash: ${sealDigest}`);

  const seed = new Uint8Array(32).fill(42);
  const kp = pqKeyFromSeed(seed);
  const account = addressFromBytes(shake256(kp.publicKey, 20)).bech32;
  const popSig = signProofOfPossession({ chainId: CHAIN_ID, account, pqKey: kp });
  const popOk = verifyProofOfPossession({ chainId: CHAIN_ID, account, publicKey: kp.publicKey, proof: popSig });

  const msgBytes = messagePqSignBytes(CHAIN_ID, new TextEncoder().encode(`seal=${sealDigest}`));
  const msgSig = pqSign(kp.secretKey, msgBytes);
  const msgOk = pqVerify(kp.publicKey, msgBytes, msgSig);

  if (!popOk || !msgOk) {
    throw new Error('ML-DSA-87 PoP or message verification failed!');
  }
  console.log(`\n[3] QoreSign ML-DSA-87 (FIPS-204 Level 5): PASS`);
  console.log(`    Public Key    : ${kp.publicKey.length} bytes`);
  console.log(`    Signature     : ${msgSig.length} bytes`);
  console.log(`    PoP Verified  : ${popOk}`);
  console.log(`    Msg Verified  : ${msgOk}`);
  console.log(`    Sig Preview   : 0x${signToHex(msgSig).slice(0, 24)}...`);

  console.log('\nALL E2E POST-QUANTUM & LIVE TESTNET CHECKS PASSED!');
}

main().catch((err) => {
  console.error('E2E Verification Failed:', err);
  process.exit(1);
});
