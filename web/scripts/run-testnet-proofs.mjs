import fs from 'node:fs';
import path from 'node:path';
import { createPublicClient, createWalletClient, http, parseEther } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { shake256 } from '@qorechain/pqc';
import { generateSealKeys, buildRegisterKemKeyMessage } from '@qorechain/qoreseal';
import {
  pqKeyFromSeed,
  classicalKeyFromPrivate,
  addressFromPublicKey,
  buildRegisterPqKeyMessage,
} from '@qorechain/qoresign';

/**
 * QoreEscrow AI: Testnet Deployment & On-Chain Proof Runner (qorechain-diana / EVM 9800)
 *
 * Usage:
 *   QORE_OWNER_PRIVATE_KEY=0x... QORE_AGENT_ADDRESS=0x... node scripts/run-testnet-proofs.mjs
 *
 * Requires a testnet owner account funded via https://dashboard.qorechain.io/faucet (100 QOR + 1,000 fUSD)
 * and a distinct delegated agent address (owner != agent is enforced by BountyEscrow.sol).
 */

const EVM_RPC = 'https://evm-testnet.qore.host';
const CHAIN_ID = 'qorechain-diana';

const qoreDianaEvm = {
  id: 9800,
  name: 'QoreChain Diana Testnet',
  nativeCurrency: { name: 'QOR', symbol: 'QOR', decimals: 18 },
  rpcUrls: { default: { http: [EVM_RPC] } },
};

async function main() {
  const pk = process.env.QORE_OWNER_PRIVATE_KEY;
  const agentAddress = process.env.QORE_AGENT_ADDRESS;
  const artifactPath = path.resolve('src/contracts/BountyEscrow.json');
  const artifact = JSON.parse(fs.readFileSync(artifactPath, 'utf8'));

  // Prepare and validate real PQC registration messages using @qorechain/qoresign & @qorechain/qoreseal
  const seed = new Uint8Array(32).fill(7);
  const pqKey = pqKeyFromSeed(seed);
  const classicalSeed = new Uint8Array(32).fill(11);
  const classicalKey = classicalKeyFromPrivate(classicalSeed);
  const derived = addressFromPublicKey(classicalKey.publicKey);

  const regPqMsg = buildRegisterPqKeyMessage({
    chainId: CHAIN_ID,
    account: derived.bech32,
    pqKey,
    classicalPublicKey: classicalKey.publicKey,
  });
  const sealKeys = generateSealKeys();
  const regKemMsg = buildRegisterKemKeyMessage({
    sender: derived.bech32,
    mlkemPublicKey: sealKeys.mlkemPublicKey,
  });

  console.log(`Prepared ${regPqMsg.typeUrl} & ${regKemMsg.typeUrl} for ${derived.bech32}`);
  console.log(`Loaded BountyEscrow.sol artifact (${artifact.bytecode.length / 2} bytes)`);

  if (!pk || !agentAddress) {
    console.log(
      '\n[DRY RUN] Set QORE_OWNER_PRIVATE_KEY=0x... and a distinct QORE_AGENT_ADDRESS=0x... (funded via https://dashboard.qorechain.io/faucet) to broadcast live deployment on EVM 9800.'
    );
    return;
  }

  const account = privateKeyToAccount(pk);
  if (account.address.toLowerCase() === agentAddress.toLowerCase()) {
    throw new Error('QORE_AGENT_ADDRESS must be distinct from the owner address.');
  }

  const publicClient = createPublicClient({ chain: qoreDianaEvm, transport: http(EVM_RPC) });
  const walletClient = createWalletClient({ account, chain: qoreDianaEvm, transport: http(EVM_RPC) });

  console.log(`Deploying BountyEscrow.sol from ${account.address} (agent: ${agentAddress}) to EVM 9800...`);
  const hash = await walletClient.deployContract({
    abi: artifact.abi,
    bytecode: artifact.bytecode,
    args: [agentAddress, parseEther('1.5')],
  });
  console.log(`Deploy tx hash: ${hash}`);
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  console.log(`BountyEscrow deployed at: ${receipt.contractAddress} (Block #${receipt.blockNumber})`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
