# QoreChain Developer Fest submission packet

Ready-to-paste fields for `https://build.qorechain.io/` (Deadline: December 2, 2026 at 23:59 UTC).

## Project Name
QoreEscrow AI

## Category (Main Track)
Post-Quantum AI Agents

## Special Award Checkbox
- [x] Best AI-Native Build (`AI_USAGE.md` is in the repository root)
- Country / Region: Indonesia (Asia-Pacific)

## Short Description
Autonomous post-quantum code-audit and bounty settlement agent on QoreChain (`qorechain-diana`, EVM `9800`). Scans Solidity contracts for post-quantum vulnerabilities, seals disclosures client-side with `ML-KEM-1024` (`@qorechain/qoreseal`), verifies `ML-DSA-87` contributor proofs via `0x...0a01` and `0x...0a02` (`possessionProven == true`), settles capped payouts through `x/abstractaccount` `MsgExecuteEVM`, and escalates over-cap findings to the owner via `qorex://propose`.

## How it's made
QoreEscrow AI was scaffolded with `npx create-qorechain-dapp` (`fullstack-web` template) and built with React, TypeScript, Tailwind CSS, Solidity (`solc` 0.8.34 with `viaIR`), and `viem`.

Core architecture:
1. `contracts/BountyEscrow.sol`: Enforces lowercase static precompiles `0x0000000000000000000000000000000000000a01` (`pqcVerify`) and `0x0000000000000000000000000000000000000a02` (`pqcKeyStatus` v3.2.4+ 4-tuple checking `registered`, `algorithmId == 1`, `pubkey.length == 2592`, and `possessionProven == true`). Contributor claims are bound on-chain to `block.chainid`, `address(this)`, submission fields, and per-contributor nonces to stop signature replay. Distinct `authorizedAgent != owner` enforcement ensures `0.60 QOR` per-tx and `1.50 QOR` daily caps trigger `Escalated` state transitions for owner `qorex://propose` approval.
2. Client-side cryptography (`web/src/lib/qorechain.ts`): Uses `@qorechain/qoreseal` for hybrid `ML-KEM-1024 + X25519 + AES-256-GCM` encryption and round-trip verification, `@qorechain/qoresign` for FIPS-204 `ML-DSA-87` proof-of-possession and message signing, `@qorechain/pqc` for `SHAKE-256` digests, and base64url-encoded `qorex://propose?d=...` deep links.
3. Live testnet telemetry: Queries `https://api-testnet.qore.host` through `/lcd/*` proxy (`vite.config.ts` locally and `netlify.toml` in production) for live block height, `x/abstractaccount` config, active precompiles, and `/qorechain/pqc/v1/kem/{address}` lookups.
4. Deterministic PQC scanner (`web/src/lib/auditEngine.ts`): Strips Solidity comments before checking for `ecrecover`, missing `0x...0a02` `possessionProven` checks, and unbounded treasury transfers.

## Public GitHub Repository URL
https://github.com/akuraposo/qore-escrow-ai

## Declared Kits (only kits genuinely used in code)
- `create-qorechain-dapp`
- `@qorechain/sdk`
- `@qorechain/pqc`
- `@qorechain/qoreseal`
- `@qorechain/qoresign`
- `@qorechain/evm`
- `@qorechain/qorex-types`

## Final Checklist Before Dec 2, 2026 23:59 UTC
1. Fund a testnet owner key and separate agent address at `https://dashboard.qorechain.io/faucet` and run `QORE_OWNER_PRIVATE_KEY=0x... QORE_AGENT_ADDRESS=0x... npm run testnet:proofs` to broadcast live `BountyEscrow.sol` deployment on EVM `9800`.
2. Deploy `web/dist` to Netlify Public (`npx netlify-cli login` -> `npx netlify-cli deploy --prod`) and paste the live URL in the submission form.
3. Upload `qore-escrow-ai-demo-1080p.mp4` (or re-render with `ELEVENLABS_API_KEY` for ElevenLabs Brian voice) and paste the video URL.
4. Enter your connected QoreX `qor1...` testnet address(es) on `https://build.qorechain.io/`.
