# Chrome Web Store Listing — PitchScope — White-Label Website, AI Search & WCAG Audit

> Last Updated: 2026-12-23

## Store Listing

**Extension Name** [REQUIRED]
PitchScope — White-Label Website, AI Search & WCAG Audit

**Short Description** [REQUIRED]
1-click 42-point SEO, AI Search (GEO), speed, CRO & WCAG audit with white-label client PDF/HTML reports and pitch emails.

**Detailed Description** [REQUIRED]
Audit any live website across 42 technical SEO, AI Search (GEO), speed, conversion (CRO), and WCAG 2.2 accessibility checks in 10 seconds, then export a clean client-ready PDF or standalone HTML report.

Built for independent web designers, SEO consultants, CRO freelancers, and digital agencies who want to turn website reviews into paying client engagements without $79/month reporting subscriptions.

What PitchScope audits in one click:
SEO & Discoverability (10 checks): Page title length, meta description, single H1 structure, heading hierarchy, canonical tags, accidental noindex detection, Open Graph social preview cards, image alt text coverage, dead/placeholder link hygiene, and viewport/language basics.
AI Search & GEO Readiness (8 checks): Inspects /llms.txt presence, checks whether /robots.txt blocks major AI search crawlers (GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot, Google-Extended), validates JSON-LD structured data entities, and scores semantic landmarks, content depth, E-E-A-T trust signals, and XML sitemap discovery.
Speed & Core Web Vitals (8 checks): Server response speed (TTFB), first paint timing, hero image lazy-loading traps, DOM complexity, render-blocking head scripts, unsized CLS images, offscreen image lazy loading, and third-party script weight.
Conversion & UX (8 checks): Above-the-fold primary call-to-action visibility, value proposition headline clarity, lead-capture form friction, click-to-call and contact links, social proof and guarantee cues, mobile horizontal overflow, body typography legibility, and analytics tracking detection.
WCAG 2.2 Accessibility & Trust (8 checks): Live computed body text contrast ratio, unlabeled buttons and links, unlabeled form inputs, skip-to-content navigation, untitled iframes, HTTPS mixed content, external link security, and privacy policy presence.

How to use PitchScope:
1. Visit any public, staging, or password-protected website in your browser.
2. Click the PitchScope icon to run a live 42-point audit immediately.
3. Review the 0–100 weighted scorecard and top priority quick wins in the popup, or copy a personalized 4-sentence cold pitch email citing the top 3 real issues found.
4. Click "Open White-Label Report" to customize your agency name, logo, brand color, and call-to-action link, compare before-and-after client progress, export a bulk CRM prospect CSV, or print/save a client-ready PDF or single-file HTML report.

Free vs. Pro:
Free forever includes unlimited 42-point live browser audits, full scorecards, personalized pitch email drafts, Markdown summaries, and PitchScope-branded preview exports.
PitchScope Pro ($39 one-time Founder Pass) removes the PitchScope watermark for 100% white-label PDF and HTML exports, unlocks Before vs. After progress comparisons, expands local history to 150 saved audits, and enables bulk CRM prospect CSV exports.

Privacy and minimal permissions:
PitchScope runs strictly on your device and inspects the active webpage only when you click the toolbar icon. Saved audits and custom agency logos remain in local browser storage and are never uploaded or shared.

Support: louis.gilson@gmail.com | Web scanner & docs: https://pitchscope.louis-gilson.workers.dev

**Category** [REQUIRED]
Productivity

**Single Purpose** [REQUIRED]
Audits the active webpage for SEO, AI Search (GEO), performance, conversion, and WCAG accessibility issues and exports formatted client audit reports.

**Primary Language** [REQUIRED]
English

---

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
|-------|-----------|--------|----------|
| Store Icon [REQUIRED] | 128×128 PNG | ✅ Ready | `extension/icons/icon-128.png` |
| Screenshot 1 [REQUIRED] | 1280×800 PNG | ✅ Ready | `store-assets/screenshot-1-popup-1280x800.png` |
| Screenshot 2 [RECOMMENDED] | 1280×800 PNG | ✅ Ready | `store-assets/screenshot-2-whitelabel-report-1280x800.png` |
| Screenshot 3 [RECOMMENDED] | 1280×800 PNG | ✅ Ready | `store-assets/screenshot-3-ai-geo-pitch-1280x800.png` |
| Small Promo Tile [RECOMMENDED] | 440×280 PNG | ✅ Ready | `store-assets/promo-tile-440x280.png` |

### Screenshot Notes
- Screenshot 1: Live popup scorecard showing 5 weighted pillars and top failing quick wins on an audited prospect site.
- Screenshot 2: Full-tab White-Label Report Studio with custom agency branding controls, Before vs. After progress lift card, and branded executive dossier.
- Screenshot 3: Auto-generated cold pitch email workflow alongside 2026 AI Search / GEO checks and bulk CRM CSV export.

---

## Permissions Justification

| Permission | Type | Justification |
|------------|------|---------------|
| `activeTab` | permissions | Grants temporary read access to the currently active webpage only when the user explicitly clicks the PitchScope toolbar icon to run an on-demand website audit. |
| `scripting` | permissions | Executes the read-only audit collector on the active tab upon user click to inspect page metadata, headings, links, performance timings, computed WCAG text contrast, and same-origin /robots.txt and /llms.txt files. |
| `storage` | permissions | Saves the user's audit history, optional Pro activation state, and white-label agency brand profile (agency name, color, CTA URL, and uploaded logo) locally on the user's device via local storage. |

*(Zero `host_permissions` requested — no broad site access, no background page scanning, no remote code execution.)*

---

## Privacy & Data Use

### Data Collection

**Does the extension collect user data?** No

*(All audit results, agency logos, and brand settings remain strictly in local browser storage on the user's device. Optional Pro license activation transmits only the entered license key string to `https://pitchscope.louis-gilson.workers.dev/api/verify-license` for validation and does not collect or store personally identifiable data or browsing history.)*

### Data Use Certification
- [x] Data is NOT sold to third parties
- [x] Data is NOT used for purposes unrelated to the extension's core functionality
- [x] Data is NOT used for creditworthiness or lending purposes

---

## Privacy Policy

**Privacy Policy URL** [REQUIRED]
https://pitchscope.louis-gilson.workers.dev/privacy

---

## Distribution

**Visibility**: Public
**Regions**: All regions

## Developer Info

**Publisher Name** [REQUIRED]
Louis Gilson

**Contact Email** [REQUIRED]
louis.gilson@gmail.com

**Support URL / Email** [RECOMMENDED]
https://github.com/rikester/pitchscope/issues

**Homepage URL** [RECOMMENDED]
https://pitchscope.louis-gilson.workers.dev

---

## Version History

| Version | Date | Changes | Status |
|---------|------|---------|--------|
| 1.0.0 | 2026-12-23 | Initial public release: 42-point SEO, AI Search (GEO), Speed, CRO & WCAG audit engine, White-Label Report Studio, Before/After comparison, Cold Pitch generator, and CRM CSV export. | Ready to Submit |

---

## Review Notes

### Known Issues / Limitations
- Chrome restricts extensions from running on internal browser pages (`chrome://`, `edge://`, Chrome Web Store); PitchScope detects these gracefully and shows a clear prompt to switch to any `http://` or `https://` website tab.
- All JavaScript is bundled cleanly inside the ZIP package (zero remote code, zero obfuscation, zero inline scripts).
- Upload ZIP package: `dist-packages/pitchscope-chrome-v1.0.0.zip` (Chrome & Edge) and `dist-packages/pitchscope-firefox-v1.0.0.zip` (Firefox AMO).
