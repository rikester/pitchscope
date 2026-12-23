# PitchScope — Launch & Distribution Copy Pack

> **Constraint Reminder:** Never auto-send cold outreach emails. Review and send manually (or save as drafts only). Self-serve checkout only — zero phone calls or meetings.

**Live URL:** `https://pitchscope.louis-gilson.workers.dev`  
**Sample White-Label Report:** `https://pitchscope.louis-gilson.workers.dev/sample-report`  
**GitHub Repo & Free Extension Releases:** `https://github.com/rikester/pitchscope`

---

## 1. Show HN (`news.ycombinator.com/submit`)

**Title:**
`Show HN: PitchScope – Local-first 42-point SEO, AI Search (GEO) & WCAG audit extension`

**Text:**
I built PitchScope (https://pitchscope.louis-gilson.workers.dev) for freelance web devs and small SEO/CRO studios who send quick prospect audits to win client work, without paying $79/mo for heavy cloud audit suites.

A few technical choices behind it:
- Minimal MV3 permissions (`activeTab`, `scripting`, `storage` only — zero `<all_urls>` host permissions, zero background listeners).
- Runs 42 checks directly against the live rendered DOM (so it works on staging URLs, SPAs, and password-protected pages) plus checks same-origin `/robots.txt` for accidental AI search crawler blocks (`GPTBot`, `OAI-SearchBot`, `ClaudeBot`, `PerplexityBot`) and `/llms.txt`.
- Also runs a live SSRF-hardened Cloudflare Worker scanner on the homepage if you want to test any public URL without installing anything first.
- Exports clean single-file HTML / print-to-PDF reports, a 4-line summary email citing the top 3 real issues found, before/after score diffs, and CSV lead exports.

Source is up at https://github.com/rikester/pitchscope — happy to hear which checks you'd add or drop for real client audits.

---

## 2. Reddit (`r/web_design`, `r/SEO`, `r/freelance`, `r/SideProject`)

**Title:**
`I built a free browser extension + live web tool that runs a 42-point SEO, AI Search (GEO) & WCAG audit and outputs a client-ready PDF report`

**Body:**
Most free audit extensions give raw developer metrics (or Lighthouse dumps) that local business owners and marketing directors don't understand, while white-label agency audit suites charge $49–$139/month.

So I built **PitchScope**: https://pitchscope.louis-gilson.workers.dev

What it does in 1 click on any live site (including staging / password-protected client sites):
- Runs 42 checks across 5 pillars: Technical SEO, AI Search / GEO (`robots.txt` AI crawler blocks like GPTBot/PerplexityBot, `/llms.txt`, JSON-LD entities), Speed/CWV, Conversion/CRO (above-the-fold CTA, form friction, tracking), and WCAG 2.2 accessibility (computed text contrast, unlabeled inputs/buttons).
- Outputs a 0–100 executive scorecard, prioritized Quick Wins with plain-English business impact, and a pre-written 4-line email citing the top 3 real issues found.
- Core extension + live homepage URL scanner are completely free forever; optional $39 one-time Founder Pass unlocks watermark-free white-label branding (your agency logo, color, custom CTA), Before/After progress reports, and CRM CSV export.

You can test the live scanner on any public URL right on the homepage without creating an account, or check the sample client PDF at https://pitchscope.louis-gilson.workers.dev/sample-report. Would love blunt feedback from anyone who sends website audits to prospects.

---

## 3. X / Twitter Launch Thread (3 Posts)

**Post 1:**
Most web agencies pay $79/mo just to generate clean website audit PDFs for prospects.

I built PitchScope — a 1-click browser extension + live URL scanner that runs 42 SEO, AI Search (GEO), Speed, CRO & WCAG checks in 10 seconds and drafts your client pitch email automatically.

Try it free (no signup): https://pitchscope.louis-gilson.workers.dev

**Post 2:**
The easiest agency upsell right now isn't "redesign your site" — it's showing prospects 3 real technical leaks they didn't know existed:
• robots.txt silently blocking GPTBot / PerplexityBot
• Missing /llms.txt & JSON-LD LocalBusiness schema
• Zero above-the-fold CTA or <4.5:1 WCAG contrast

PitchScope flags all 42 in one click + works on staging sites.

**Post 3:**
Free forever for unlimited live scans & Markdown/preview exports.
Optional $39 one-time Founder Pass unlocks 100% watermark-free white-label PDFs (your logo + brand color + custom CTA), Before/After progress diffs, and CRM CSV export.

Sample client PDF: https://pitchscope.louis-gilson.workers.dev/sample-report

---

## 4. Product Hunt Submission Spec

- **Name:** PitchScope
- **Tagline (60 chars max):** `10-second white-label SEO, AI Search & WCAG client audits` (57 chars)
- **Pricing:** Free / Paid ($39 one-time Founder Pass)
- **Topics:** Productivity, Marketing, SEO Tools, Developer Tools, Chrome Extensions
- **Gallery Images:** Upload `store-assets/screenshot-1-popup-1280x800.png`, `screenshot-2-whitelabel-report-1280x800.png`, `screenshot-3-ai-geo-pitch-1280x800.png`, and `web/dist/og-image.png`.

---

## 5. Pinterest Pin Copy (`store-assets/pinterest-pin-1000x1500.png`)

- **Board:** `free-ai-tools-and-creator-hub` or `ai-solo-business-stacks` *(NEVER touch `service-business-templates` or `small-business-spreadsheets`)*
- **Title:** `Free 10-Second Website, AI Search (GEO) & WCAG Audit Tool for Web Agencies`
- **Description:** `Turn any prospect website into a 42-point technical SEO, AI search (/llms.txt & GPTBot), Core Web Vitals, CRO & WCAG accessibility report with white-label PDF export and auto-written cold pitch emails. Try the free live URL scanner today.`
- **Destination Link:** `https://pitchscope.louis-gilson.workers.dev`

---

## 6. Agency Buyer Outreach Draft Template (Save as Drafts Only — Never Auto-Send)

**Subject:** `Quick tool for your client site audits (checks AI search / llms.txt too)`

```text
Hi [First Name],

Saw your agency offers web design / SEO audits for clients. I just released a lightweight browser extension + live scanner called PitchScope that runs 42 checks (technical SEO, AI crawler blocks in robots.txt, /llms.txt, speed, CRO, and WCAG contrast) and exports a white-label client PDF + 4-line pitch summary in ~10 seconds.

You can test it on any client domain right on the homepage without signing up:
https://pitchscope.louis-gilson.workers.dev

Free forever for unlimited scans, or $39 one-time (no monthly fee) if you want watermark-free white-label reports with your agency logo. Happy to send over a Founder Pass key if you want to test it on your next proposal.

Best,
Louis
```
