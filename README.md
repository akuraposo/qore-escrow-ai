# QoreEscrow AI

QoreEscrow AI is a post-quantum code-audit and bounty settlement agent for the QoreChain Developer Fest (Post-Quantum AI Agents track) on the `qorechain-diana` testnet (EVM Chain ID `9800`).

When a contributor submits a Solidity pull request or security report, the agent runs a deterministic post-quantum static scan, seals the findings client-side with `ML-KEM-1024` via `@qorechain/qoreseal`, checks the contributor's `ML-DSA-87` signature and proof of possession, and settles payouts inside `x/abstractaccount` spending rules. Payouts within the per-transaction cap (`0.60 QOR`) and daily cap (`1.50 QOR`) settle through `MsgExecuteEVM`. Payouts above either cap are blocked on-chain and routed to the vault owner through a `qorex://propose?d=<base64url>` deep link.

## Architecture and QoreChain integration

The project uses five QoreChain primitives so that contributor disclosures and agent treasury actions do not rely on classical ECDSA alone:

1. Hybrid identity and proof of possession (`@qorechain/qoresign`, `@qorechain/sdk`): Accounts bind 2,592-byte `ML-DSA-87` public keys with FIPS-204 proof-of-possession signatures (`MsgRegisterPQCKeyV2`) and sign contributor claims over `qorechain-msg-v1|qorechain-diana|...`.
2. Client-side encrypted disclosures (`@qorechain/qoreseal`, `@qorechain/pqc`): Vulnerability reports are encrypted in the browser using `ML-KEM-1024 + X25519 + AES-256-GCM` against the maintainer's on-chain KEM key (`GET /qorechain/pqc/v1/kem/{address}`), and only the `SHAKE-256` digest is anchored on-chain.
3. Smart account spending limits (`x/abstractaccount`): The delegated `ed25519` agent key signs with its key-scoped `auth_nonce` (`GET /qorechain/abstractaccount/v1/auth_nonce/{address}/{pubkey}`), constrained by explicit `uqor` and `fUSD` caps and an `allowed_evm_calls` allowlist targeting `BountyEscrow.releaseAuditPayout`.
4. Owner scoped EVM window (`@qorechain/evm`, QoreX): After `BountyEscrow.sol` is deployed on EVM `9800`, the owner funds bounties inside a bounded `MsgOpenEVMWindow` restricted to `allowed_targets: [BountyEscrow]`.
5. On-chain Solidity PQC precompiles (`contracts/BountyEscrow.sol`): Runtime bytecode calls lowercase static precompiles `0x0000000000000000000000000000000000000a01` (`pqcVerify`) and `0x0000000000000000000000000000000000000a02` (`pqcKeyStatus`), checking `registered`, `algorithmId == 1`, `pubkey.length == 2592`, and the fourth return value `possessionProven == true`. Claims are bound on-chain to `block.chainid`, `address(this)`, all submission fields, and a per-contributor nonce to prevent signature replay.

## Live vs. deploy-ready scope

Live right now in the web app and E2E scripts:
- Real-time `qorechain-diana` REST telemetry via `/lcd/*` proxy (latest block height, `x/abstractaccount` config, active static precompiles `0x...0a01` and `0x...0a02`, and `/qorechain/pqc/v1/kem/{address}` lookups).
- Real client-side `@qorechain/qoreseal` hybrid `ML-KEM-1024 + X25519 + AES-256-GCM` encryption and round-trip decryption, plus real `@qorechain/qoresign` `ML-DSA-87` proof-of-possession and message verification.
- Compiled `BountyEscrow.sol` artifact (`web/src/contracts/BountyEscrow.json`) with reentrancy guard, distinct owner/agent enforcement, and `closeAndWithdrawBounty`.

Requires a funded testnet key (`https://dashboard.qorechain.io/faucet`) to broadcast:
- Live deployment of `BountyEscrow.sol` on EVM `9800` via `npm run testnet:proofs` (`QORE_OWNER_PRIVATE_KEY` + distinct `QORE_AGENT_ADDRESS`). When no QoreX extension is installed, the browser UI runs in interactive ephemeral PQC mode for previewing settlement and escalation flows.

## Repository layout

- `contracts/BountyEscrow.sol`: Solidity escrow contract enforcing `0x...0a01`, `0x...0a02` (`possessionProven`), replay-proof claim digests, per-tx and daily agent caps, and `Escalated` state transitions for `qorex://propose`.
- `web/`: Vite + React + TypeScript application scaffolded with `npx create-qorechain-dapp` (`fullstack-web` template), styled with Tailwind CSS, and proxying `/lcd/*` to `https://api-testnet.qore.host`.
- `web/src/lib/qorechain.ts`: Live QoreChain testnet telemetry, QoreX wallet provider detection (`window.qorex.native` and `window.qorex.evm`), client-side `@qorechain/qoreseal` encryption/decryption, `@qorechain/qoresign` `ML-DSA-87` proof generation, and base64url `qorex://propose?d=...` encoding.
- `web/src/lib/auditEngine.ts`: Comment-stripping PQC static scanner checking for ECDSA-only `ecrecover`, missing `possessionProven` checks, and unbounded treasury transfers.
- `web/scripts/test-pqc-e2e.mjs`: End-to-end verification script testing live `qorechain-diana` REST telemetry, `ML-KEM-1024` round-trip encryption, and `ML-DSA-87` proof-of-possession verification.
- `web/scripts/run-testnet-proofs.mjs`: Testnet deployment and proof preparation script for EVM Chain ID `9800`.
- `AI_USAGE.md`: Documentation of AI workflow, generated artifacts, and human engineering work for the Best AI-Native Build award.

## Local setup and verification

Requirements: Node.js 20+ and npm 10+.

```bash
# 1. Install frontend dependencies
cd web
npm install

# 2. Run live testnet and post-quantum cryptographic E2E checks
npm run test:pqc

# 3. Start local dev server (proxies /lcd to https://api-testnet.qore.host)
npm run dev
```

To compile `contracts/BountyEscrow.sol` from the repository root:

```bash
npm run compile:contracts
```

To deploy `BountyEscrow.sol` to QoreChain EVM Testnet (`9800`):

```bash
QORE_OWNER_PRIVATE_KEY=0x... QORE_AGENT_ADDRESS=0x... npm run testnet:proofs
```

## Open-source credits

Scaffolded with `create-qorechain-dapp` (`v0.14.0`) and built with `@qorechain/sdk`, `@qorechain/pqc`, `@qorechain/qoreseal`, `@qorechain/qoresign`, `@qorechain/evm`, `@qorechain/qorex-types`, `viem`, React, Vite, Tailwind CSS, and `lucide-react`.

Licensed under the MIT License. See `LICENSE` for details.
