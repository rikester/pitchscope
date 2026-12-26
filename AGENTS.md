# PitchScope — Project Harness (`AGENTS.md`)

## Purpose & Stack
- **Product:** PitchScope — 1-click white-label Website, AI Search (GEO), Conversion (CRO), Performance, and WCAG 2.2 Accessibility Audit & Proposal Report Generator for agencies and freelance web/SEO consultants.
- **Stack:**
  - **Browser Extension (MV3):** Pure vanilla ESM/JS + CSS + HTML (`extension/`), zero build-step bundler needed, minimal permissions (`activeTab`, `scripting`, `storage`), zero `<all_urls>` host permissions. Builds clean Chrome/Edge and Firefox packages.
  - **Web App + Live API:** Cloudflare Worker (`worker/index.js`) serving static assets (`web/dist/`) + live server-side URL auditor (`/api/audit` with SSRF guard) + Pro license verification (`/api/verify-license`).
  - **Asset Generator:** Python + Pillow (`scripts/generate-assets.py`) for exact pixel-dimension store icons, CWS screenshots, promo tile, OG image, and Pinterest pin.
  - **Tests:** Node built-in test runner (`node --test`).

## Key Commands (PowerShell)
- Run unit tests: `npm test`
- Generate store & web visual assets: `python scripts/generate-assets.py`
- Build submission-ready extension ZIPs: `npm run build`
- Deploy Cloudflare Worker live: `npx --yes wrangler deploy`
- Wire Stripe Payment Link & redeploy: `.\wire-stripe.ps1 -CheckoutUrl "https://buy.stripe.com/..."`

## Workspace Layout
- `extension/` — MV3 extension source (`manifest.json`, `manifest.firefox.json`, `icons/`, `src/`)
- `worker/index.js` — Cloudflare Worker API (`/api/audit`, `/api/verify-license`) + static asset passthrough
- `web/dist/` — Public static web storefront (NEVER place Pro ZIPs or secrets here!)
- `dist-packages/` — Packaged Chrome/Edge & Firefox submission ZIPs (excluded from `web/dist/`)
- `store-assets/` — Chrome Web Store / Edge / Firefox screenshots, promo tile, and social visuals
- `test/` — Automated unit test suite (`audit-core.test.js`, `worker-audit.test.js`)
- `CHROMEWEBSTORE.md` — Single source of truth for store listing copy, permissions, and privacy disclosures
- `LAUNCH_PACK.md` — Ready-to-post launch threads and agency outreach drafts (never auto-send)

## Guardrails
- **Zero-overlap rule:** Completely independent of `../ai-venture-lab/` and other scratch tracks.
- **Security:** Never place paid/Pro packages or secrets inside `web/dist/`; never commit `.env` or signing secrets.
- **Self-serve only:** No phone calls or meetings in copy; never auto-send outreach emails.
- **CSP compliance:** No inline `<script>` or `on*` event handlers in extension HTML; use `textContent` / DOM builders rather than untrusted `innerHTML`.
- **Windows PowerShell:** Use `;` instead of `&&` when chaining shell commands.
- **Cloudflare Workers same-origin self-audit:** Never externally `fetch()` the Worker's own `*.workers.dev` origin from inside `/api/audit` (Cloudflare returns 404/blocks same-zone self-subrequests); route matching `check.origin === selfOrigin` directly through `env.ASSETS.fetch(...)`.
- **ZIP path separators:** Always package Chrome/Edge/Firefox ZIPs with forward-slash (`/`) paths via Python `zipfile` (never Windows backslashes).
- **Automated Stripe fulfillment:** `/api/claim-key?session_id=...` + `/claim` verifies paid Stripe Checkout sessions via `STRIPE_SECRET_KEY` and deterministically mints a valid signed `PSPRO-...` key via `deriveSessionLicenseKey()` with zero database required.
- **Public repo privacy:** Keep `prospects_*.csv` gitignored so prospect emails are never pushed to the public GitHub repository.
