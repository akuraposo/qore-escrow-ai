# AI usage disclosure

This file documents how AI tools were used while building QoreEscrow AI for the Best AI-Native Build award.

## 1. AI development workflow

We used an agentic IDE workflow with Google Gemini models, Google Stitch CLI, and automated browser checks:

1. Rubric and competitor research: A browser subagent inspected `build.qorechain.io` (rules, FAQ, judging weights, kits, and existing submissions) and `docs.qorechain.io` (precompile addresses, `x/abstractaccount` endpoints, and QoreX injection APIs).
2. Adversarial concept selection: A separate reasoning model scored three candidate concepts against the 100-point rubric, flagged concept collisions in the live gallery, and selected the Post-Quantum AI Agents track.
3. Interface design: Google Stitch CLI (`@google/stitch`) generated three desktop layouts from our design tokens (`design/design.md`) and a light-mode reference screenshot.
4. Implementation and audit: AI agents drafted the Solidity contract, TypeScript SDK bindings, and React components, then ran `solc` compilation, `tsc --noEmit && vite build`, live `qorechain-diana` REST checks, headless browser QA, and an adversarial code audit.

## 2. AI-generated work

- Design tokens in `design/design.md`, screen prompts in `design/prompts-screens.json`, and initial HTML/PNG mockups under `design/stitch-export/`.
- Initial drafts of `contracts/BountyEscrow.sol`, `web/src/lib/qorechain.ts`, `web/src/lib/auditEngine.ts`, and the four React view components (`OverviewTab.tsx`, `AuditLabTab.tsx`, `SmartAccountTab.tsx`, `ProofsTab.tsx`).
- Verification scripts (`scripts/compile-contract.mjs`, `web/scripts/test-pqc-e2e.mjs`, `web/scripts/run-testnet-proofs.mjs`) and documentation drafts (`README.md`, `AI_USAGE.md`).

## 3. Human contribution

- Final track selection, architecture sign-off, and review of all audit findings before release.
- Security hardening of `BountyEscrow.sol` after the adversarial audit: binding contributor claims on-chain to `block.chainid`, `address(this)`, and per-contributor nonces to stop signature replay; requiring a distinct non-zero agent address (`authorizedAgent != owner`); enforcing `possessionProven == true` and `algorithmId == 1`; adding `nonReentrant` and `closeAndWithdrawBounty`.
- Static scanner and UI fixes: stripping Solidity comments before PQC rule checks in `auditEngine.ts`, enforcing both per-tx and daily `SpendingRule` caps, replacing low-contrast mockup elements with `#2845FF` hero cards and `#0F1014` buttons, fixing `/qorechain/pqc/v1/kem/{address}` JSON parsing and base64url `qorex://propose?d=...` encoding, and wiring `/lcd` proxy redirects in `vite.config.ts` and `netlify.toml`.
- Verification of `@qorechain/qoreseal` (`1,851`-byte hybrid envelopes) and `@qorechain/qoresign` (`2,592`-byte public keys, `4,627`-byte signatures) against live `qorechain-diana` endpoints.
