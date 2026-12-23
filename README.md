# PitchScope — White-Label Website, AI Search (GEO) & WCAG Audit Toolkit

**Live Web Scanner & Storefront:** https://pitchscope.louis-gilson.workers.dev  
**Interactive White-Label Sample PDF:** https://pitchscope.louis-gilson.workers.dev/sample-report  
**Privacy Policy:** https://pitchscope.louis-gilson.workers.dev/privacy

Turn any live webpage into a **42-point technical SEO, AI Search (GEO), speed, conversion (CRO), and WCAG 2.2 accessibility audit dossier** plus a personalized 4-sentence cold pitch email in 10 seconds.

## What's Included
1. **Manifest V3 Browser Extension (`extension/`)** — Works on Chrome, Microsoft Edge, and Firefox with minimal permissions (`activeTab`, `scripting`, `storage` only — zero `<all_urls>` host permissions).
2. **White-Label Report Studio (`extension/src/report.html`)** — Customize agency logo, brand color, custom CTA booking/contact URL, Before vs. After progress diff comparison, print-ready PDF, standalone single-file HTML export, Markdown summary, and bulk CRM CSV export.
3. **Cloudflare Worker Live URL Scanner & License API (`worker/index.js`)** — Public live URL auditor with SSRF protection, HTTP security header analysis, `/robots.txt` AI crawler parsing (`GPTBot`, `OAI-SearchBot`, `ClaudeBot`, `PerplexityBot`, `Google-Extended`), `/llms.txt` inspection, and HMAC-SHA256 Pro license verification.

## Quick Local Commands
```powershell
npm test                              # Run unit test suite (node --test)
python scripts/generate-assets.py     # Regenerate icons, OG image, screenshots & promo tile
npm run build                         # Build Chrome/Edge & Firefox MV3 submission ZIPs
npx --yes wrangler deploy             # Deploy live web scanner & storefront
```

## License
MIT (extension core & public scanner). Commercial white-label Pro Founder Pass available at https://pitchscope.louis-gilson.workers.dev/#pricing.
