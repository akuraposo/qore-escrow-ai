# QoreEscrow AI — Design System (`design.md`)

Extracted from our anti-slop light-mode editorial security & treasury reference (*FinGuard* by Outcrowd) and tailored for **QoreEscrow AI — Autonomous Post-Quantum Code-Audit & Bounty Settlement Agent** on QoreChain (`qorechain-diana` testnet).

---

## 1. Aesthetic Direction & Anti-Slop Guardrails
- **Tone:** Architectural Swiss precision meets institutional cryptographic security. Calm, legible, high-trust light mode.
- **Anti-Slop Rules (Strict):**
  - **Zero** dark-purple/cyan neon gradients, glassmorphism blur fog, or muddy drop shadows.
  - **Max 1** saturated Electric Cobalt (`#2845FF`) hero card per screen (featuring ultra-thin `1px` concentric geometric arc rings at `rgba(255,255,255,0.22)`).
  - **Zero** left sidebar — use a clean full-width top navigation bar with centered floating pill tabs and obsidian (`#0F1014`) active state.
  - **Flat-first contrast:** Pure white cards (`#FFFFFF`) floating over a cool mist canvas (`#F5F6FA`) separated by crisp `1px` hairlines (`#EAECEF`).

---

## 2. Color System (Exact Hex Tokens)

| Token | Hex | Usage |
|---|---|---|
| `--canvas` | `#F5F6FA` | Main application background canvas |
| `--surface` | `#FFFFFF` | Bento cards, topbar pills, ledger container |
| `--surface-subtle` | `#EEF0F6` | Inactive chart pillars, segmented bar empty tracks, pill badges |
| `--surface-chart-muted` | `#E6E9F2` | Secondary chart bar fills & diagonal hatch base |
| `--border-hairline` | `#EAECEF` | Primary `1px` card & row dividers |
| `--border-pill` | `#E2E4EA` | Action buttons, outline pills, search/filter chips |
| `--ink-primary` | `#111216` | Wordmark, headings, hero KPI numerals, primary table values |
| `--ink-obsidian` | `#0F1014` | Active topbar navigation pill, chart callout tooltip pill |
| `--ink-secondary` | `#6E7280` | Card subtitles, metadata, timestamps, descriptions |
| `--ink-muted` | `#9A9EAB` | Axis labels (`Mon–Sun`), disabled states, micro-labels |
| `--accent-cobalt` | `#2845FF` | Single hero card fill, primary segmented bar, leading hatched spending bar |
| `--accent-cobalt-deep` | `#1D35D8` | Hover/active state for cobalt primary actions |
| `--status-emerald` | `#22B573` | `Settled` / `Verified` / `possessionProven` dot & positive confirmation |
| `--status-orange` | `#FF6D28` | `Escalated` / `Over-Cap` / `qorex://propose` highlight bar & dot |
| `--status-crimson` | `#E53935` | `Rejected` / `Revoked` / `SpendingRule Blocked` indicator |

---

## 3. Typography & Numeric Discipline
- **Primary Font Family:** `Plus Jakarta Sans` (display/headings/UI) paired with `JetBrains Mono` (only for `qor1...` addresses, `0x...` hashes, precompile addresses `0x...0a01`, and `ML-DSA-87` / `ML-KEM-1024` digests).
- **Weight Discipline:**
  - Large KPI Numerals (`36px–44px`): **Regular (`400`) to Medium (`500`)**, tight tracking (`-0.03em`), **never heavy bold**.
  - Card Titles (`16px–18px`): **Medium (`500`)** to **SemiBold (`600`)**, tracking `-0.015em`.
  - Hero Card Headline (`22px–26px`): **Regular (`400`)**, line-height `1.28`, crisp white on `#2845FF`.
  - Body / Ledger Rows (`13px–14px`): **Regular (`400`)** / **Medium (`500`)**.
  - Micro-labels & Axes (`11px–12px`): **Medium (`500`)**, `--ink-muted`.
- **Tabular Numerals:** `font-variant-numeric: tabular-nums;` mandatory on all KPIs, percentages, `QOR`/`fUSD` amounts, block heights, and gas/limit counters.

---

## 4. Layout, Spacing & Grid System
- **Base Unit:** `4px` (spacing tokens: `8px`, `12px`, `16px`, `20px`, `24px`, `32px`).
- **Max Container Width:** `1320px` centered with `24px` horizontal padding.
- **Topbar:** Height `72px`, 3-zone flex (`QoreEscrow AI` bold wordmark left, 4–5 centered rounded-full pill nav items in white `#FFFFFF` with `#0F1014` active pill, right-aligned QoreX Testnet status pill + wallet connect/account chip).
- **Bento Grid (Primary Overview):**
  - **Row 1:** 3 equal columns (`grid-cols-1 lg:grid-cols-3`, `gap-5` / `20px`).
    - Col 1: Electric Cobalt Hero Insight Card (concentric rings + top-left outline pill + top-right icon button + bottom editorial headline).
    - Col 2: PQC Readiness & On-Chain Proof Completion (`87%` / `5/5 Proofs` KPI + status pill + 3-segment colored progress bar + 2–3 compact outline action pills).
    - Col 3: Autonomous Audit & Settlement Rate (KPI + 7-column stacked pill bar chart with diagonal-hatched base + 1 Signal Orange peak bar with Obsidian `#0F1014` floating pill tooltip).
  - **Row 2:** Asymmetric 2:1 split (`grid-cols-1 lg:grid-cols-3`, `gap-5` / `20px`).
    - Col 1–2 (`lg:col-span-2`): Live Bounty & Audit Settlement Ledger (header + date range subtitle + right search/filter icon buttons + clean horizontal rows with avatar icon, title, timestamp, status pill with colored dot, track/method pill, tabular `QOR`/`fUSD` amount, and inspect action).
    - Col 3 (`lg:col-span-1`): SpendingRule Budget Allocation (header + timeframe dropdown pill + 4-column stepped rounded vertical bars where col 1 is Cobalt `#2845FF` with diagonal white hatch and a horizontal dashed cap line with Obsidian `#0F1014` label pill).

---

## 5. Radii, Borders & Elevation
- **Bento Card Radius:** `24px` (`rounded-3xl`)
- **Hero Accent Card Radius:** `24px` (`rounded-3xl`)
- **Sub-Card / Chart Pillar Radius:** `12px` (`rounded-xl`)
- **Action Chip / Status Pill / Nav Pill:** `9999px` (`rounded-full`)
- **Borders:** `1px solid #EAECEF` on all white cards; `1px solid #E2E4EA` on interactive outline pills.
- **Elevation:** Flat-first (`box-shadow: none` by default; subtle `0 1px 2px rgba(17,18,22,0.03)` max on floating nav pills).
