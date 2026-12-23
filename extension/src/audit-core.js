/**
 * PitchScope Audit Engine — Pure 42-check website, AI Search (GEO),
 * Performance, Conversion (CRO), and WCAG 2.2 Accessibility & Security engine.
 * Works identically in Chrome/Edge/Firefox extensions, Node unit tests, and Web Workers.
 */

export const PILLAR_META = {
  seo: { id: 'seo', label: 'SEO & Discoverability', weight: 0.22 },
  aiGeo: { id: 'aiGeo', label: 'AI Search & GEO Readiness', weight: 0.22 },
  performance: { id: 'performance', label: 'Speed & Core Web Vitals', weight: 0.18 },
  conversion: { id: 'conversion', label: 'Conversion & UX (CRO)', weight: 0.20 },
  a11ySecurity: { id: 'a11ySecurity', label: 'WCAG Accessibility & Trust', weight: 0.18 }
};

export const AI_BOTS = [
  'GPTBot',
  'OAI-SearchBot',
  'ClaudeBot',
  'PerplexityBot',
  'Google-Extended',
  'Applebot-Extended'
];

export const CHECKOUT_CONFIG = {
  apiBase: 'https://pitchscope.louis-gilson.workers.dev',
  checkoutUrl: 'https://pitchscope.louis-gilson.workers.dev/#pricing',
  proPriceLabel: '$39 one-time Founder Pass'
};

/**
 * Parse robots.txt to see which AI crawlers are blocked and if Sitemap is declared.
 */
export function parseRobotsTxt(robotsText) {
  if (!robotsText || typeof robotsText !== 'string') {
    return { present: false, blockedAiBots: [], hasSitemap: false, disallowAll: false };
  }
  const lines = robotsText.split(/\r?\n/).map((l) => l.replace(/#.*$/, '').trim()).filter(Boolean);
  let currentAgents = [];
  const rulesByAgent = new Map();
  let hasSitemap = false;

  for (const line of lines) {
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const key = line.slice(0, colonIdx).trim().toLowerCase();
    const value = line.slice(colonIdx + 1).trim();

    if (key === 'sitemap' && value) {
      hasSitemap = true;
    } else if (key === 'user-agent') {
      currentAgents = [value.toLowerCase()];
      if (!rulesByAgent.has(value.toLowerCase())) {
        rulesByAgent.set(value.toLowerCase(), []);
      }
    } else if (key === 'disallow' || key === 'allow') {
      for (const agent of currentAgents) {
        const list = rulesByAgent.get(agent) || [];
        list.push({ type: key, path: value });
        rulesByAgent.set(agent, list);
      }
    }
  }

  const isRootBlocked = (rules) => {
    if (!rules || !rules.length) return false;
    let blocked = false;
    for (const r of rules) {
      if (r.type === 'disallow' && r.path === '/') blocked = true;
      if (r.type === 'allow' && r.path === '/') blocked = false;
    }
    return blocked;
  };

  const wildcardBlocked = isRootBlocked(rulesByAgent.get('*'));
  const blockedAiBots = [];

  for (const bot of AI_BOTS) {
    const botRules = rulesByAgent.get(bot.toLowerCase());
    if (botRules) {
      if (isRootBlocked(botRules)) blockedAiBots.push(bot);
    } else if (wildcardBlocked) {
      blockedAiBots.push(bot);
    }
  }

  return {
    present: true,
    blockedAiBots,
    hasSitemap,
    disallowAll: wildcardBlocked
  };
}

function makeCheck({
  id,
  pillar,
  title,
  status, // 'pass' | 'warn' | 'fail'
  severity, // 'critical' | 'high' | 'medium' | 'low'
  observed,
  recommendation,
  businessImpact,
  points
}) {
  const earned = status === 'pass' ? points : status === 'warn' ? Math.round(points * 0.5) : 0;
  return {
    id,
    pillar,
    title,
    status,
    severity,
    observed,
    recommendation,
    businessImpact,
    maxPoints: points,
    earnedPoints: earned
  };
}

/**
 * Evaluate raw collected page telemetry into a scored 42-check PitchScope audit report.
 */
export function evaluateAudit(raw) {
  const safe = raw || {};
  const url = safe.url || 'https://example.com';
  let domain = 'unknown';
  let protocol = 'https:';
  let pathname = '/';
  try {
    const parsed = new URL(url);
    domain = parsed.hostname;
    protocol = parsed.protocol;
    pathname = parsed.pathname || '/';
  } catch {
    domain = String(url);
  }

  const robots = parseRobotsTxt(safe.robotsTxt || '');
  const checks = [];

  // =========================================================================
  // PILLAR 1: SEO & DISCOVERABILITY (10 checks)
  // =========================================================================
  const titleText = (safe.title || '').trim();
  checks.push(makeCheck({
    id: 'seo-title',
    pillar: 'seo',
    title: 'Page Title Tag Length & Presence',
    status: !titleText ? 'fail' : (titleText.length >= 30 && titleText.length <= 65 ? 'pass' : 'warn'),
    severity: 'high',
    observed: titleText ? `"${titleText.slice(0, 75)}" (${titleText.length} chars)` : 'Missing <title> tag',
    recommendation: 'Write a unique 45–60 character <title> leading with the primary service/keyword and brand name.',
    businessImpact: 'Direct ranking signal and primary headline shown in Google and AI search results.',
    points: 12
  }));

  const metaDesc = (safe.metaDescription || '').trim();
  checks.push(makeCheck({
    id: 'seo-meta-desc',
    pillar: 'seo',
    title: 'Meta Description Coverage',
    status: !metaDesc ? 'fail' : (metaDesc.length >= 110 && metaDesc.length <= 165 ? 'pass' : 'warn'),
    severity: 'medium',
    observed: metaDesc ? `${metaDesc.length} characters` : 'Missing meta description',
    recommendation: 'Add a benefit-driven 130–155 character meta description with a clear value proposition.',
    businessImpact: 'Improves organic click-through rate (CTR) from search results by 15–30%.',
    points: 10
  }));

  const h1Count = Number(safe.h1Count ?? 0);
  checks.push(makeCheck({
    id: 'seo-h1',
    pillar: 'seo',
    title: 'Single Primary H1 Headline',
    status: h1Count === 1 ? 'pass' : (h1Count > 1 ? 'warn' : 'fail'),
    severity: 'high',
    observed: h1Count === 0 ? 'No <h1> element found' : `${h1Count} <h1> tag(s)${safe.h1Text ? `: "${String(safe.h1Text).slice(0, 60)}"` : ''}`,
    recommendation: 'Use exactly one descriptive <h1> above the fold stating what the business offers and for whom.',
    businessImpact: 'Clarifies primary page topic for both search engines and visitors within 3 seconds.',
    points: 12
  }));

  const skippedHeadings = Number(safe.skippedHeadingLevels ?? 0);
  checks.push(makeCheck({
    id: 'seo-heading-hierarchy',
    pillar: 'seo',
    title: 'Sequential Heading Hierarchy (H1–H6)',
    status: skippedHeadings === 0 ? 'pass' : (skippedHeadings <= 2 ? 'warn' : 'fail'),
    severity: 'low',
    observed: skippedHeadings === 0 ? 'No skipped heading levels' : `${skippedHeadings} heading level jump(s) detected`,
    recommendation: 'Keep heading levels sequential (H1 -> H2 -> H3) without skipping levels for styling.',
    businessImpact: 'Helps search bots, AI summarizers, and screen readers parse section hierarchy.',
    points: 8
  }));

  const canonical = (safe.canonical || '').trim();
  checks.push(makeCheck({
    id: 'seo-canonical',
    pillar: 'seo',
    title: 'Canonical URL Tag',
    status: canonical ? 'pass' : 'warn',
    severity: 'medium',
    observed: canonical || 'Missing <link rel="canonical">',
    recommendation: 'Add a self-referencing canonical link tag to consolidate duplicate/UTM URLs.',
    businessImpact: 'Prevents search engines from splitting link equity across tracking URL parameters.',
    points: 10
  }));

  const robotsMeta = (safe.robotsMeta || '').toLowerCase();
  const hasNoindex = robotsMeta.includes('noindex');
  checks.push(makeCheck({
    id: 'seo-indexable',
    pillar: 'seo',
    title: 'Indexability (No Accidental Noindex)',
    status: hasNoindex ? 'fail' : 'pass',
    severity: 'critical',
    observed: hasNoindex ? `Blocked by meta robots: "${safe.robotsMeta}"` : 'Indexable (no noindex directive)',
    recommendation: 'Remove "noindex" from meta robots unless this page is intentionally excluded from search.',
    businessImpact: 'An accidental noindex completely removes the page from Google organic traffic.',
    points: 14
  }));

  const ogComplete = Boolean(safe.ogTitle && safe.ogDescription && safe.ogImage);
  const ogPartial = Boolean(safe.ogTitle || safe.ogDescription || safe.ogImage);
  checks.push(makeCheck({
    id: 'seo-open-graph',
    pillar: 'seo',
    title: 'Open Graph & Social Preview Cards',
    status: ogComplete ? 'pass' : (ogPartial ? 'warn' : 'fail'),
    severity: 'medium',
    observed: ogComplete
      ? 'og:title, og:description & og:image present'
      : `Missing: ${[!safe.ogTitle && 'og:title', !safe.ogDescription && 'og:description', !safe.ogImage && 'og:image'].filter(Boolean).join(', ')}`,
    recommendation: 'Add og:title, og:description, og:image (1200×630), and twitter:card meta tags.',
    businessImpact: 'Prevents blank or ugly previews when prospects share links in Slack, LinkedIn, or X.',
    points: 8
  }));

  const totalImgs = Number(safe.totalImages ?? 0);
  const imgsMissingAlt = Number(safe.imagesMissingAlt ?? 0);
  const altRatio = totalImgs > 0 ? Math.round(((totalImgs - imgsMissingAlt) / totalImgs) * 100) : 100;
  checks.push(makeCheck({
    id: 'seo-image-alt',
    pillar: 'seo',
    title: 'Image Alt Attribute Coverage',
    status: imgsMissingAlt === 0 ? 'pass' : (altRatio >= 75 ? 'warn' : 'fail'),
    severity: 'medium',
    observed: totalImgs === 0 ? 'No <img> elements found' : `${totalImgs - imgsMissingAlt}/${totalImgs} images have alt text (${altRatio}%)`,
    recommendation: 'Add concise descriptive alt text to informative images and alt="" to purely decorative visuals.',
    businessImpact: 'Unlocks Google Image traffic and resolves WCAG Level A accessibility violations.',
    points: 10
  }));

  const deadLinks = Number(safe.emptyOrDeadLinks ?? 0);
  checks.push(makeCheck({
    id: 'seo-link-hygiene',
    pillar: 'seo',
    title: 'Internal Link Hygiene (No Dead/Placeholder Hrefs)',
    status: deadLinks === 0 ? 'pass' : (deadLinks <= 3 ? 'warn' : 'fail'),
    severity: 'medium',
    observed: `${safe.internalLinks ?? 0} internal, ${safe.externalLinks ?? 0} external, ${deadLinks} empty/placeholder link(s)`,
    recommendation: 'Replace placeholder href="#" or javascript: links with real URLs or native <button> elements.',
    businessImpact: 'Broken or placeholder links frustrate buyers and waste crawl budget.',
    points: 8
  }));

  const hasLangAndViewport = Boolean(safe.htmlLang) && Boolean(safe.viewportMeta);
  checks.push(makeCheck({
    id: 'seo-lang-viewport',
    pillar: 'seo',
    title: 'HTML Lang, Viewport & Favicon Basics',
    status: hasLangAndViewport && safe.hasFavicon ? 'pass' : (hasLangAndViewport ? 'warn' : 'fail'),
    severity: 'medium',
    observed: `lang="${safe.htmlLang || 'missing'}", viewport=${safe.viewportMeta ? 'set' : 'missing'}, favicon=${safe.hasFavicon ? 'yes' : 'missing'}`,
    recommendation: 'Declare <html lang="en">, mobile viewport meta, and a crisp favicon.',
    businessImpact: 'Required for mobile-first indexing, browser tab trust, and screen reader language detection.',
    points: 8
  }));

  // =========================================================================
  // PILLAR 2: AI SEARCH & GEO READINESS (8 checks)
  // =========================================================================
  const hasLlmsTxt = Boolean(safe.llmsTxtPresent);
  checks.push(makeCheck({
    id: 'geo-llms-txt',
    pillar: 'aiGeo',
    title: 'AI Discovery File (/llms.txt)',
    status: hasLlmsTxt ? 'pass' : 'warn',
    severity: 'medium',
    observed: hasLlmsTxt ? `/llms.txt found (${safe.llmsTxtLength ?? 0} chars)` : 'No /llms.txt file found at site root',
    recommendation: 'Publish a concise /llms.txt file at the root summarizing services, pricing, key pages, and authoritative facts.',
    businessImpact: 'Makes it effortless for LLM agents and AI search crawlers to cite accurate company info.',
    points: 14
  }));

  checks.push(makeCheck({
    id: 'geo-robots-ai',
    pillar: 'aiGeo',
    title: 'AI Search Crawler Access (robots.txt)',
    status: !robots.present
      ? 'warn'
      : (robots.blockedAiBots.length === 0 ? 'pass' : (robots.disallowAll ? 'fail' : 'warn')),
    severity: 'high',
    observed: !robots.present
      ? 'No /robots.txt found'
      : (robots.blockedAiBots.length === 0
        ? 'All major AI search bots allowed'
        : `Blocking: ${robots.blockedAiBots.join(', ')}`),
    recommendation: 'Review robots.txt rules for OAI-SearchBot, PerplexityBot, ClaudeBot, and GPTBot so search citations are not accidentally blocked.',
    businessImpact: 'Blocking AI search crawlers makes the brand invisible in ChatGPT Search, Perplexity, and AI Overviews.',
    points: 16
  }));

  const schemaTypes = Array.isArray(safe.schemaTypes) ? safe.schemaTypes : [];
  const invalidSchemas = Number(safe.invalidSchemaCount ?? 0);
  checks.push(makeCheck({
    id: 'geo-jsonld',
    pillar: 'aiGeo',
    title: 'Structured Data (JSON-LD Schema)',
    status: schemaTypes.length > 0 && invalidSchemas === 0 ? 'pass' : (schemaTypes.length > 0 ? 'warn' : 'fail'),
    severity: 'high',
    observed: schemaTypes.length > 0
      ? `Found: ${schemaTypes.slice(0, 6).join(', ')}${invalidSchemas > 0 ? ` (${invalidSchemas} invalid JSON block)` : ''}`
      : 'No JSON-LD structured data detected',
    recommendation: 'Add valid JSON-LD markup (Organization / LocalBusiness, Service/Product, and FAQPage schema).',
    businessImpact: 'Structured entities anchor brand knowledge graphs and power rich snippets and AI citations.',
    points: 18
  }));

  const landmarks = safe.landmarks || {};
  const landmarkCount = ['main', 'header', 'nav', 'footer'].filter((k) => Boolean(landmarks[k])).length;
  checks.push(makeCheck({
    id: 'geo-landmarks',
    pillar: 'aiGeo',
    title: 'Semantic HTML5 Document Landmarks',
    status: landmarkCount >= 3 && landmarks.main ? 'pass' : (landmarkCount >= 2 ? 'warn' : 'fail'),
    severity: 'medium',
    observed: `Present: ${['header', 'nav', 'main', 'article', 'footer'].filter((k) => landmarks[k]).join(', ') || 'none'}`,
    recommendation: 'Wrap core page content in <main> and use semantic <header>, <nav>, <article>, and <footer> tags.',
    businessImpact: 'Helps AI scrapers separate primary content from boilerplate navigation and improves screen reader navigation.',
    points: 10
  }));

  const wordCount = Number(safe.wordCount ?? 0);
  const subheadingCount = Number(safe.h2h3Count ?? 0);
  checks.push(makeCheck({
    id: 'geo-citation-depth',
    pillar: 'aiGeo',
    title: 'Direct-Answer Content Depth & Scannability',
    status: wordCount >= 350 && subheadingCount >= 3 ? 'pass' : (wordCount >= 150 ? 'warn' : 'fail'),
    severity: 'high',
    observed: `${wordCount} words, ${subheadingCount} H2/H3 section headings`,
    recommendation: 'Expand core landing pages to 400+ clear words organized under explicit H2/H3 question-and-answer headings.',
    businessImpact: 'Thin pages rarely get cited by AI answer engines or rank for commercial buyer queries.',
    points: 14
  }));

  const entitySignals = Number(safe.entityTrustSignals ?? 0);
  checks.push(makeCheck({
    id: 'geo-entity-trust',
    pillar: 'aiGeo',
    title: 'Brand Entity & E-E-A-T Trust Footprint',
    status: entitySignals >= 3 ? 'pass' : (entitySignals >= 1 ? 'warn' : 'fail'),
    severity: 'medium',
    observed: `${entitySignals}/4 trust signals found (About/Contact link, physical/email contact, social/sameAs, copyright/brand)`,
    recommendation: 'Surface clear About, Contact, author/company credentials, and sameAs social profiles in HTML and schema.',
    businessImpact: 'Strong E-E-A-T signals lift both search rankings and prospect confidence before booking.',
    points: 10
  }));

  const hasSitemap = Boolean(robots.hasSitemap || safe.sitemapPresent);
  checks.push(makeCheck({
    id: 'geo-sitemap',
    pillar: 'aiGeo',
    title: 'XML Sitemap Discovery',
    status: hasSitemap ? 'pass' : 'warn',
    severity: 'low',
    observed: hasSitemap ? 'Sitemap declared or reachable at /sitemap.xml' : 'No sitemap reference detected',
    recommendation: 'Publish /sitemap.xml and declare its URL inside /robots.txt.',
    businessImpact: 'Ensures new service pages and blog articles get discovered and indexed rapidly.',
    points: 10
  }));

  const cleanSlug = pathname.length <= 85 && !/[?&](id|page_id|p)=/i.test(url) && !/\.php|\.aspx/i.test(pathname);
  checks.push(makeCheck({
    id: 'geo-url-hygiene',
    pillar: 'aiGeo',
    title: 'Clean Semantic URL Structure',
    status: cleanSlug ? 'pass' : 'warn',
    severity: 'low',
    observed: pathname === '/' ? 'Root homepage URL' : pathname.slice(0, 80),
    recommendation: 'Use short, lowercase, hyphen-separated URLs without legacy query IDs or file extensions.',
    businessImpact: 'Readable URLs improve link click-through rate and semantic keyword clarity.',
    points: 8
  }));

  // =========================================================================
  // PILLAR 3: SPEED & CORE WEB VITALS (8 checks)
  // =========================================================================
  const ttfbMs = safe.ttfbMs != null ? Number(safe.ttfbMs) : null;
  checks.push(makeCheck({
    id: 'perf-ttfb',
    pillar: 'performance',
    title: 'Server Response Speed (TTFB)',
    status: ttfbMs == null ? 'warn' : (ttfbMs <= 600 ? 'pass' : (ttfbMs <= 1200 ? 'warn' : 'fail')),
    severity: 'high',
    observed: ttfbMs != null ? `${Math.round(ttfbMs)} ms` : 'Unavailable on static scan',
    recommendation: 'Enable full-page CDN caching (Cloudflare/edge caching) and optimize slow server queries to keep TTFB under 500 ms.',
    businessImpact: 'Slow TTFB delays every downstream paint metric and lifts bounce rate on mobile.',
    points: 16
  }));

  const fcpMs = safe.fcpMs != null ? Number(safe.fcpMs) : (safe.domReadyMs != null ? Number(safe.domReadyMs) : null);
  checks.push(makeCheck({
    id: 'perf-paint',
    pillar: 'performance',
    title: 'First Paint / DOM Ready Speed',
    status: fcpMs == null ? 'warn' : (fcpMs <= 1800 ? 'pass' : (fcpMs <= 3000 ? 'warn' : 'fail')),
    severity: 'high',
    observed: fcpMs != null ? `${Math.round(fcpMs)} ms` : 'Run browser extension for live paint timing',
    recommendation: 'Inline critical CSS, compress hero media to WebP/AVIF, and defer non-essential scripts.',
    businessImpact: 'Pages rendering under 1.8s convert significantly higher on paid and organic traffic.',
    points: 16
  }));

  const lazyAboveFold = Number(safe.lazyAboveFoldImages ?? 0);
  checks.push(makeCheck({
    id: 'perf-lcp-priority',
    pillar: 'performance',
    title: 'Hero Media Priority (No Lazy-Loaded LCP)',
    status: lazyAboveFold === 0 ? 'pass' : 'fail',
    severity: 'high',
    observed: lazyAboveFold === 0
      ? 'No above-the-fold images mistakenly marked loading="lazy"'
      : `${lazyAboveFold} above-the-fold image(s) use loading="lazy"`,
    recommendation: 'Remove loading="lazy" from hero/above-the-fold images and add fetchpriority="high" to the main hero image.',
    businessImpact: 'Lazy-loading the hero image directly hurts Largest Contentful Paint (LCP) by 300–900 ms.',
    points: 14
  }));

  const domNodes = Number(safe.domNodes ?? 0);
  checks.push(makeCheck({
    id: 'perf-dom-size',
    pillar: 'performance',
    title: 'DOM Complexity & Weight',
    status: domNodes <= 1200 ? 'pass' : (domNodes <= 2200 ? 'warn' : 'fail'),
    severity: 'medium',
    observed: `${domNodes.toLocaleString('en-US')} DOM nodes`,
    recommendation: 'Trim redundant page-builder wrapper divs and hidden modals to keep DOM size under 1,200 nodes.',
    businessImpact: 'Bloated DOMs degrade Interaction to Next Paint (INP) and make mobile scrolling sluggish.',
    points: 10
  }));

  const blockingScripts = Number(safe.renderBlockingScripts ?? 0);
  checks.push(makeCheck({
    id: 'perf-blocking-scripts',
    pillar: 'performance',
    title: 'Render-Blocking Scripts in <head>',
    status: blockingScripts === 0 ? 'pass' : (blockingScripts <= 2 ? 'warn' : 'fail'),
    severity: 'high',
    observed: `${blockingScripts} synchronous <script> tag(s) in <head>`,
    recommendation: 'Add defer, async, or type="module" to non-critical <head> scripts so HTML renders immediately.',
    businessImpact: 'Each blocking script halts page rendering and adds visible white-screen delay.',
    points: 14
  }));

  const unsizedImages = Number(safe.unsizedImages ?? 0);
  checks.push(makeCheck({
    id: 'perf-image-cls',
    pillar: 'performance',
    title: 'Explicit Image Dimensions (CLS Prevention)',
    status: unsizedImages === 0 ? 'pass' : (unsizedImages <= 3 ? 'warn' : 'fail'),
    severity: 'medium',
    observed: totalImgs === 0 ? 'No images found' : `${unsizedImages} of ${totalImgs} image(s) missing explicit width/height`,
    recommendation: 'Declare width and height attributes (or CSS aspect-ratio) on every <img> to prevent layout jumping.',
    businessImpact: 'Eliminates Cumulative Layout Shift (CLS) mis-clicks and passes Google Core Web Vitals.',
    points: 10
  }));

  const unlazyOffscreen = Number(safe.unlazyOffscreenImages ?? 0);
  checks.push(makeCheck({
    id: 'perf-offscreen-lazy',
    pillar: 'performance',
    title: 'Offscreen Image Lazy Loading',
    status: unlazyOffscreen <= 2 ? 'pass' : (unlazyOffscreen <= 6 ? 'warn' : 'fail'),
    severity: 'low',
    observed: `${unlazyOffscreen} below-the-fold image(s) without loading="lazy"`,
    recommendation: 'Add loading="lazy" to below-the-fold images so initial page load prioritizes visible content.',
    businessImpact: 'Cuts initial mobile bandwidth usage and speeds up time-to-interactive.',
    points: 10
  }));

  const thirdPartyScripts = Number(safe.thirdPartyScripts ?? 0);
  const transferKb = safe.totalTransferKb != null ? Number(safe.totalTransferKb) : null;
  checks.push(makeCheck({
    id: 'perf-third-party',
    pillar: 'performance',
    title: 'Third-Party Script & Payload Discipline',
    status: thirdPartyScripts <= 8 && (transferKb == null || transferKb <= 2500)
      ? 'pass'
      : (thirdPartyScripts <= 16 ? 'warn' : 'fail'),
    severity: 'medium',
    observed: `${thirdPartyScripts} third-party script(s)${transferKb != null ? `, ~${Math.round(transferKb)} KB transferred` : ''}`,
    recommendation: 'Audit and remove unused marketing tags, chat widgets, and duplicate tracking pixels.',
    businessImpact: 'Excessive third-party JS is the #1 cause of slow mobile checkouts and poor INP scores.',
    points: 10
  }));

  // =========================================================================
  // PILLAR 4: CONVERSION & UX (CRO) (8 checks)
  // =========================================================================
  const hasFoldCta = Boolean(safe.aboveFoldCtaFound);
  checks.push(makeCheck({
    id: 'cro-fold-cta',
    pillar: 'conversion',
    title: 'Above-the-Fold Primary Call-to-Action',
    status: hasFoldCta ? 'pass' : 'fail',
    severity: 'critical',
    observed: hasFoldCta
      ? `Visible primary CTA detected${safe.primaryCtaText ? `: "${String(safe.primaryCtaText).slice(0, 45)}"` : ''}`
      : 'No clear action-oriented CTA button detected above the fold',
    recommendation: 'Place one high-contrast primary CTA ("Get a Quote", "Start Free Trial", "Book Audit") visible without scrolling.',
    businessImpact: 'First-screen CTA clarity is one of the highest-leverage conversion lifts on any landing page.',
    points: 18
  }));

  const hasHeroHeadline = Boolean(safe.h1Text && String(safe.h1Text).trim().length >= 12);
  checks.push(makeCheck({
    id: 'cro-value-prop',
    pillar: 'conversion',
    title: 'Clear Above-the-Fold Value Proposition',
    status: hasHeroHeadline ? 'pass' : 'fail',
    severity: 'high',
    observed: hasHeroHeadline ? `"${String(safe.h1Text).trim().slice(0, 70)}"` : 'Weak or missing main headline',
    recommendation: 'Lead with a specific outcome-driven H1 that states who you help and the tangible result.',
    businessImpact: 'Visitors decide within 5 seconds whether to stay or bounce back to competitors.',
    points: 14
  }));

  const formCount = Number(safe.formCount ?? 0);
  const maxFormFields = Number(safe.maxFormFields ?? 0);
  checks.push(makeCheck({
    id: 'cro-lead-capture',
    pillar: 'conversion',
    title: 'Lead Capture & Form Friction',
    status: formCount === 0
      ? (safe.hasBookingOrContactLink ? 'warn' : 'fail')
      : (maxFormFields <= 6 ? 'pass' : 'warn'),
    severity: 'high',
    observed: formCount === 0
      ? (safe.hasBookingOrContactLink ? 'No inline form (contact/booking link present)' : 'No lead form or clear booking/contact action found')
      : `${formCount} form(s) found (largest has ${maxFormFields} visible fields)`,
    recommendation: formCount === 0
      ? 'Add a low-friction 3-field inquiry form or clear self-serve signup/checkout CTA on key service pages.'
      : 'Keep lead-capture forms to 3–5 essential fields to maximize completion rates.',
    businessImpact: 'Every extra unnecessary form field reduces lead submissions by roughly 5–10%.',
    points: 14
  }));

  const hasDirectContact = Boolean(safe.hasTelLink || safe.hasMailtoLink || safe.hasBookingOrContactLink);
  checks.push(makeCheck({
    id: 'cro-direct-contact',
    pillar: 'conversion',
    title: 'Direct Contact / Action Pathways',
    status: hasDirectContact ? 'pass' : 'warn',
    severity: 'medium',
    observed: [
      safe.hasTelLink && 'click-to-call (tel:)',
      safe.hasMailtoLink && 'mailto: link',
      safe.hasBookingOrContactLink && 'contact/pricing/signup link'
    ].filter(Boolean).join(', ') || 'No direct contact or conversion link detected',
    recommendation: 'Make contact, pricing, or instant self-serve checkout accessible in the top header and footer.',
    businessImpact: 'Eliminates dead-end browsing for high-intent prospects ready to buy immediately.',
    points: 10
  }));

  const socialProofCount = Number(safe.socialProofSignals ?? 0);
  checks.push(makeCheck({
    id: 'cro-social-proof',
    pillar: 'conversion',
    title: 'Social Proof & Risk-Reversal Signals',
    status: socialProofCount >= 2 ? 'pass' : (socialProofCount === 1 ? 'warn' : 'fail'),
    severity: 'high',
    observed: socialProofCount > 0 ? `${socialProofCount} proof category signal(s) found (reviews, testimonials, logos, or guarantee)` : 'No visible testimonials, ratings, client logos, or guarantee cues detected',
    recommendation: 'Add 2–3 concrete client outcome quotes, verified star ratings, or risk-reversal guarantees near primary CTAs.',
    businessImpact: 'Social proof next to CTAs consistently boosts landing page conversion rates by 15–40%.',
    points: 14
  }));

  const hasOverflow = Boolean(safe.horizontalOverflow);
  checks.push(makeCheck({
    id: 'cro-mobile-overflow',
    pillar: 'conversion',
    title: 'Layout Integrity (No Horizontal Overflow)',
    status: hasOverflow ? 'fail' : 'pass',
    severity: 'high',
    observed: hasOverflow ? `Horizontal scroll overflow detected (${safe.overflowPx ?? 0}px)` : 'No horizontal layout overflow',
    recommendation: 'Fix fixed-width containers or overflowing tables so mobile and narrow viewports never scroll sideways.',
    businessImpact: 'Horizontal scrolling makes mobile sites feel broken and drives immediate abandonment.',
    points: 10
  }));

  const bodyFontPx = safe.bodyFontSizePx != null ? Number(safe.bodyFontSizePx) : null;
  checks.push(makeCheck({
    id: 'cro-typography',
    pillar: 'conversion',
    title: 'Readable Body Typography (>= 15px)',
    status: bodyFontPx == null ? 'pass' : (bodyFontPx >= 15 ? 'pass' : (bodyFontPx >= 13 ? 'warn' : 'fail')),
    severity: 'low',
    observed: bodyFontPx != null ? `Computed body font: ${bodyFontPx.toFixed(1)}px` : 'Standard CSS typography check (run extension for computed px)',
    recommendation: 'Use at least 16px body text with 1.5+ line-height for effortless mobile and desktop scanning.',
    businessImpact: 'Undersized body copy increases eye fatigue and drops time-on-page.',
    points: 8
  }));

  const analyticsTools = Array.isArray(safe.analyticsDetected) ? safe.analyticsDetected : [];
  checks.push(makeCheck({
    id: 'cro-analytics',
    pillar: 'conversion',
    title: 'Analytics & Conversion Measurement',
    status: analyticsTools.length > 0 ? 'pass' : 'warn',
    severity: 'medium',
    observed: analyticsTools.length > 0 ? `Detected: ${analyticsTools.join(', ')}` : 'No standard analytics or conversion tracking detected',
    recommendation: 'Install privacy-friendly analytics (Plausible/Cloudflare/GA4) with explicit lead and checkout conversion events.',
    businessImpact: 'Without conversion tracking, ad spend and SEO ROI cannot be measured or optimized.',
    points: 12
  }));

  // =========================================================================
  // PILLAR 5: WCAG 2.2 ACCESSIBILITY & TRUST/SECURITY (8 checks)
  // =========================================================================
  const isHttps = protocol === 'https:';
  const mixedContent = Number(safe.mixedContentCount ?? 0);
  checks.push(makeCheck({
    id: 'sec-https-mixed',
    pillar: 'a11ySecurity',
    title: 'HTTPS Encryption & Mixed-Content Safety',
    status: isHttps && mixedContent === 0 ? 'pass' : (isHttps ? 'warn' : 'fail'),
    severity: 'critical',
    observed: !isHttps ? 'Page served over insecure HTTP' : (mixedContent > 0 ? `HTTPS with ${mixedContent} insecure http:// asset(s)` : 'Full HTTPS with zero mixed content'),
    recommendation: 'Enforce HTTPS with HSTS and upgrade all embedded images/scripts to https:// URLs.',
    businessImpact: 'Browsers mark HTTP or mixed-content pages as "Not Secure", killing buyer trust immediately.',
    points: 16
  }));

  const unsafeBlankLinks = Number(safe.unsafeTargetBlankLinks ?? 0);
  checks.push(makeCheck({
    id: 'sec-noopener',
    pillar: 'a11ySecurity',
    title: 'External Link Security (rel="noopener")',
    status: unsafeBlankLinks === 0 ? 'pass' : 'warn',
    severity: 'low',
    observed: unsafeBlankLinks === 0 ? 'All external target="_blank" links secured' : `${unsafeBlankLinks} external target="_blank" link(s) missing rel="noopener"`,
    recommendation: 'Add rel="noopener noreferrer" to external links opening in new tabs.',
    businessImpact: 'Hardens cross-origin tab security and aligns with standard security audit baselines.',
    points: 8
  }));

  const contrastRatio = safe.bodyContrastRatio != null ? Number(safe.bodyContrastRatio) : null;
  checks.push(makeCheck({
    id: 'a11y-contrast',
    pillar: 'a11ySecurity',
    title: 'WCAG AA Text Color Contrast (>= 4.5:1)',
    status: contrastRatio == null ? 'warn' : (contrastRatio >= 4.5 ? 'pass' : (contrastRatio >= 3.0 ? 'warn' : 'fail')),
    severity: 'high',
    observed: contrastRatio != null ? `Sampled primary text contrast: ${contrastRatio.toFixed(2)}:1` : 'Run browser extension for live computed contrast',
    recommendation: 'Ensure body text maintains at least a 4.5:1 contrast ratio (3:1 for large headings) against its background.',
    businessImpact: 'Low contrast is the #1 automated WCAG/ADA lawsuit trigger and hurts readability on mobile.',
    points: 16
  }));

  const unnamedControls = Number(safe.unnamedInteractiveElements ?? 0);
  checks.push(makeCheck({
    id: 'a11y-accessible-names',
    pillar: 'a11ySecurity',
    title: 'Accessible Names on Buttons & Links',
    status: unnamedControls === 0 ? 'pass' : (unnamedControls <= 2 ? 'warn' : 'fail'),
    severity: 'high',
    observed: unnamedControls === 0 ? 'All inspected buttons & links have accessible names' : `${unnamedControls} button(s) or link(s) missing text/aria-label`,
    recommendation: 'Add visible text or descriptive aria-label attributes to every icon-only button and social link.',
    businessImpact: 'Unlabeled buttons make checkout and navigation unusable for screen reader and voice-control users.',
    points: 14
  }));

  const unlabeledInputs = Number(safe.unlabeledFormInputs ?? 0);
  checks.push(makeCheck({
    id: 'a11y-form-labels',
    pillar: 'a11ySecurity',
    title: 'Programmatic Form Input Labels',
    status: unlabeledInputs === 0 ? 'pass' : (unlabeledInputs <= 2 ? 'warn' : 'fail'),
    severity: 'high',
    observed: unlabeledInputs === 0 ? 'All inspected form inputs properly labeled' : `${unlabeledInputs} input(s) missing associated <label> or aria-label`,
    recommendation: 'Bind every input to a visible <label for="id"> instead of relying only on placeholder text.',
    businessImpact: 'Increases clickable label area on mobile and satisfies WCAG 3.3.2 & 4.1.2 compliance.',
    points: 14
  }));

  const hasSkipLink = Boolean(safe.hasSkipLink);
  checks.push(makeCheck({
    id: 'a11y-keyboard-skip',
    pillar: 'a11ySecurity',
    title: 'Keyboard Navigation & Skip-to-Content Link',
    status: hasSkipLink ? 'pass' : 'warn',
    severity: 'low',
    observed: hasSkipLink ? 'Skip-to-content link present' : 'No skip-to-main-content link found',
    recommendation: 'Add a visually hidden skip link pointing to #main-content and keep clear :focus-visible outlines.',
    businessImpact: 'Required for WCAG 2.4.1 Level A keyboard compliance across US ADA and EU EAA standards.',
    points: 10
  }));

  const untitledIframes = Number(safe.untitledIframes ?? 0);
  checks.push(makeCheck({
    id: 'a11y-iframes',
    pillar: 'a11ySecurity',
    title: 'Embedded Iframe Accessibility Titles',
    status: untitledIframes === 0 ? 'pass' : 'fail',
    severity: 'medium',
    observed: untitledIframes === 0 ? 'All iframes titled (or no iframes present)' : `${untitledIframes} <iframe> element(s) missing title attribute`,
    recommendation: 'Add a clear title attribute (e.g., title="Location map" or title="Product demo video") to every iframe.',
    businessImpact: 'Prevents assistive tech users from encountering unlabeled embedded frames.',
    points: 10
  }));

  const hasPrivacyLink = Boolean(safe.hasPrivacyPolicyLink);
  const secHeaderScore = safe.securityHeadersScore != null ? Number(safe.securityHeadersScore) : null;
  checks.push(makeCheck({
    id: 'sec-trust-headers',
    pillar: 'a11ySecurity',
    title: 'Privacy Policy & HTTP Security Posture',
    status: hasPrivacyLink && (secHeaderScore == null || secHeaderScore >= 3)
      ? 'pass'
      : (hasPrivacyLink ? 'warn' : 'fail'),
    severity: 'medium',
    observed: `Privacy policy link: ${hasPrivacyLink ? 'found' : 'missing'}${secHeaderScore != null ? ` | Security headers: ${secHeaderScore}/5` : ''}`,
    recommendation: 'Link a clear Privacy Policy in the site footer and set HSTS, X-Content-Type-Options, X-Frame-Options, and Referrer-Policy headers.',
    businessImpact: 'Required for ad platform compliance (Google/Meta Ads), GDPR/CCPA trust, and enterprise procurement.',
    points: 12
  }));

  // =========================================================================
  // SCORING & SUMMARIZATION
  // =========================================================================
  const pillarScores = {};
  let weightedSum = 0;

  for (const [key, meta] of Object.entries(PILLAR_META)) {
    const pChecks = checks.filter((c) => c.pillar === key);
    const maxPts = pChecks.reduce((acc, c) => acc + c.maxPoints, 0) || 1;
    const earnedPts = pChecks.reduce((acc, c) => acc + c.earnedPoints, 0);
    const score = Math.round((earnedPts / maxPts) * 100);
    pillarScores[key] = {
      id: key,
      label: meta.label,
      score,
      grade: scoreToGrade(score),
      passed: pChecks.filter((c) => c.status === 'pass').length,
      warned: pChecks.filter((c) => c.status === 'warn').length,
      failed: pChecks.filter((c) => c.status === 'fail').length,
      total: pChecks.length
    };
    weightedSum += score * meta.weight;
  }

  const overallScore = Math.round(weightedSum);
  const overallGrade = scoreToGrade(overallScore);

  const severityRank = { critical: 0, high: 1, medium: 2, low: 3 };
  const statusRank = { fail: 0, warn: 1, pass: 2 };

  const quickWins = checks
    .filter((c) => c.status !== 'pass')
    .sort((a, b) => {
      if (statusRank[a.status] !== statusRank[b.status]) {
        return statusRank[a.status] - statusRank[b.status];
      }
      if (severityRank[a.severity] !== severityRank[b.severity]) {
        return severityRank[a.severity] - severityRank[b.severity];
      }
      return b.maxPoints - a.maxPoints;
    })
    .slice(0, 6);

  const counts = {
    total: checks.length,
    pass: checks.filter((c) => c.status === 'pass').length,
    warn: checks.filter((c) => c.status === 'warn').length,
    fail: checks.filter((c) => c.status === 'fail').length
  };

  const report = {
    id: `${domain.replace(/[^a-z0-9.-]/gi, '_')}-${Date.now()}`,
    auditedAt: safe.auditedAt || new Date().toISOString(),
    source: safe.source || 'extension',
    url,
    domain,
    pageTitle: titleText || domain,
    overallScore,
    overallGrade,
    counts,
    pillars: pillarScores,
    quickWins,
    checks,
    meta: {
      wordCount,
      domNodes,
      ttfbMs,
      fcpMs,
      schemaTypes,
      analyticsDetected: analyticsTools,
      blockedAiBots: robots.blockedAiBots,
      llmsTxtPresent: hasLlmsTxt,
      securityHeaders: safe.securityHeaders || null
    }
  };

  report.pitch = generateAgencyPitch(report);
  return report;
}

export function scoreToGrade(score) {
  if (score >= 93) return 'A+';
  if (score >= 86) return 'A';
  if (score >= 78) return 'B+';
  if (score >= 70) return 'B';
  if (score >= 60) return 'C';
  if (score >= 48) return 'D';
  return 'F';
}

/**
 * Generate a concise, non-spammy 4-sentence agency pitch email grounded in the top 3 real issues.
 */
export function generateAgencyPitch(report, agency = {}) {
  const agencyName = (agency.name || 'Your Agency').trim();
  const senderName = (agency.senderName || 'Your Name').trim();
  const ctaUrl = (agency.ctaUrl || '').trim();
  const top3 = (report.quickWins || []).slice(0, 3);

  const issueBullets = top3.length
    ? top3.map((item, idx) => `${idx + 1}. ${item.title} — ${item.observed}. (${item.businessImpact})`).join('\n')
    : '1. Strong baseline across technical checks — ready for advanced conversion & AI citation scaling.';

  const subject = `Quick ${report.domain} website + AI search audit (${report.overallScore}/100)`;

  const closingLine = ctaUrl
    ? `Happy to send over the full 42-point breakdown or knock these out in a 48-hour sprint — details here: ${ctaUrl}`
    : 'Happy to send over the full 42-point PDF report — reply "send it" if you want a copy.';

  const body = [
    `Hi ${report.domain} team,`,
    '',
    `I ran a quick 42-point technical, AI search (GEO), and conversion audit on ${report.url}. Your page scored ${report.overallScore}/100 (${report.overallGrade}), and ${top3.length || 'several'} fast fixes stood out immediately:`,
    '',
    issueBullets,
    '',
    closingLine,
    '',
    `Best,`,
    `${senderName}${agencyName && agencyName !== 'Your Agency' ? ` — ${agencyName}` : ''}`
  ].join('\n');

  return { subject, body, topIssueCount: top3.length };
}

/**
 * Compare a baseline (before) audit and follow-up (after) audit to prove client ROI.
 */
export function compareAudits(beforeReport, afterReport) {
  const scoreDelta = afterReport.overallScore - beforeReport.overallScore;
  const pillarDeltas = {};
  for (const key of Object.keys(PILLAR_META)) {
    const prev = beforeReport.pillars?.[key]?.score ?? 0;
    const next = afterReport.pillars?.[key]?.score ?? 0;
    pillarDeltas[key] = {
      label: PILLAR_META[key].label,
      before: prev,
      after: next,
      delta: next - prev
    };
  }

  const prevMap = new Map((beforeReport.checks || []).map((c) => [c.id, c]));
  const resolved = [];
  const regressed = [];

  for (const curr of afterReport.checks || []) {
    const prev = prevMap.get(curr.id);
    if (!prev) continue;
    if (prev.status !== 'pass' && curr.status === 'pass') {
      resolved.push({ id: curr.id, title: curr.title, from: prev.status, to: curr.status });
    } else if (prev.status === 'pass' && curr.status !== 'pass') {
      regressed.push({ id: curr.id, title: curr.title, from: prev.status, to: curr.status });
    }
  }

  return {
    domain: afterReport.domain,
    beforeDate: beforeReport.auditedAt,
    afterDate: afterReport.auditedAt,
    beforeScore: beforeReport.overallScore,
    afterScore: afterReport.overallScore,
    scoreDelta,
    pillarDeltas,
    resolved,
    regressed
  };
}

/**
 * Generate clean Markdown summary for pasting into Notion, Linear, Slack, or proposals.
 */
export function buildMarkdownSummary(report, brand = {}) {
  const headerBrand = brand.isPro && brand.name ? brand.name : 'PitchScope';
  const lines = [
    `# Website & AI Search Audit: ${report.domain}`,
    `**Prepared by:** ${headerBrand} | **Date:** ${new Date(report.auditedAt).toLocaleDateString('en-US')} | **Overall Score:** ${report.overallScore}/100 (${report.overallGrade})`,
    `**URL:** ${report.url}`,
    '',
    '## Pillar Scorecard',
    '| Pillar | Score | Grade | Pass / Warn / Fail |',
    '| :--- | :---: | :---: | :---: |'
  ];

  for (const p of Object.values(report.pillars)) {
    lines.push(`| ${p.label} | ${p.score}/100 | ${p.grade} | ${p.passed} / ${p.warned} / ${p.failed} |`);
  }

  lines.push('', '## Top Priority Quick Wins');
  if (!report.quickWins.length) {
    lines.push('- All 42 automated checks passed.');
  } else {
    for (const q of report.quickWins) {
      lines.push(`- **[${q.status.toUpperCase()} · ${q.severity.toUpperCase()}] ${q.title}** — *Observed:* ${q.observed}. *Fix:* ${q.recommendation}`);
    }
  }

  lines.push('', '## Ready-to-Send Pitch Email', `**Subject:** ${report.pitch.subject}`, '', '```text', report.pitch.body, '```');
  return lines.join('\n');
}

/**
 * Safely escape CSV values and neutralize spreadsheet formula injection (=, +, -, @).
 */
export function escapeCsvCell(value) {
  let str = value == null ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildProspectCsv(reports, agency = {}) {
  const headers = [
    'Audited At',
    'Domain',
    'URL',
    'Overall Score',
    'Grade',
    'SEO',
    'AI Search / GEO',
    'Speed / CWV',
    'Conversion / CRO',
    'WCAG & Trust',
    'Fail Count',
    'Top Issue 1',
    'Top Issue 2',
    'Top Issue 3',
    'Pitch Subject',
    'Pitch Body'
  ];

  const rows = [headers.map(escapeCsvCell).join(',')];
  for (const r of reports || []) {
    const pitch = generateAgencyPitch(r, agency);
    const qw = r.quickWins || [];
    const cols = [
      r.auditedAt,
      r.domain,
      r.url,
      r.overallScore,
      r.overallGrade,
      r.pillars?.seo?.score ?? '',
      r.pillars?.aiGeo?.score ?? '',
      r.pillars?.performance?.score ?? '',
      r.pillars?.conversion?.score ?? '',
      r.pillars?.a11ySecurity?.score ?? '',
      r.counts?.fail ?? 0,
      qw[0] ? `${qw[0].title}: ${qw[0].observed}` : '',
      qw[1] ? `${qw[1].title}: ${qw[1].observed}` : '',
      qw[2] ? `${qw[2].title}: ${qw[2].observed}` : '',
      pitch.subject,
      pitch.body
    ];
    rows.push(cols.map(escapeCsvCell).join(','));
  }
  return rows.join('\r\n');
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHexColor(input, fallback = '#D9480F') {
  return /^#[0-9A-Fa-f]{6}$/.test(String(input || '').trim()) ? String(input).trim() : fallback;
}

function sanitizeSafeUrl(input) {
  const raw = String(input || '').trim();
  if (!raw) return '';
  try {
    const u = new URL(raw);
    if (u.protocol === 'https:' || u.protocol === 'http:' || u.protocol === 'mailto:') {
      return u.href;
    }
  } catch {
    return '';
  }
  return '';
}

/**
 * Generate a self-contained, single-file, print-to-PDF ready executive HTML audit report.
 * White-label branding strips PitchScope watermark when brand.isPro === true.
 */
export function buildStandaloneHtmlReport(report, brand = {}, diff = null) {
  const isPro = Boolean(brand.isPro);
  const accent = sanitizeHexColor(isPro ? brand.accentColor : '#D9480F', '#D9480F');
  const agencyName = isPro && brand.name ? brand.name : 'PitchScope';
  const agencyTagline = isPro && brand.tagline ? brand.tagline : 'Website, AI Search (GEO) & WCAG Audit Report';
  const executiveNote = isPro && brand.executiveNote
    ? brand.executiveNote
    : `Automated 42-point technical, AI search discovery, speed, conversion, and accessibility diagnostic for ${report.domain}. Prioritized quick wins below are ordered by revenue and search impact.`;
  const ctaLabel = isPro && brand.ctaLabel ? brand.ctaLabel : 'Review Findings & Remediation Plan';
  const ctaUrl = isPro ? sanitizeSafeUrl(brand.ctaUrl) : 'https://pitchscope.louis-gilson.workers.dev';
  const logoDataUrl = isPro && typeof brand.logoDataUrl === 'string' && brand.logoDataUrl.startsWith('data:image/')
    ? brand.logoDataUrl
    : '';

  const pillarCards = Object.values(report.pillars).map((p) => `
    <div class="pillar-card">
      <div class="pillar-top">
        <span class="pillar-name">${escapeHtml(p.label)}</span>
        <span class="pillar-grade">${escapeHtml(p.grade)}</span>
      </div>
      <div class="pillar-score">${p.score}<span class="out-of">/100</span></div>
      <div class="bar-track"><div class="bar-fill" style="width:${p.score}%"></div></div>
      <div class="pillar-meta">${p.passed} pass · ${p.warned} warn · ${p.failed} fail</div>
    </div>`).join('');

  const quickWinRows = (report.quickWins || []).map((q, i) => `
    <div class="qw-item">
      <div class="qw-head">
        <span class="qw-num">0${i + 1}</span>
        <span class="badge badge-${escapeHtml(q.status)}">${escapeHtml(q.status.toUpperCase())}</span>
        <span class="sev-tag">${escapeHtml(q.severity.toUpperCase())} PRIORITY</span>
        <h3>${escapeHtml(q.title)}</h3>
      </div>
      <p class="qw-obs"><strong>Observed:</strong> ${escapeHtml(q.observed)}</p>
      <p class="qw-fix"><strong>Action:</strong> ${escapeHtml(q.recommendation)}</p>
      <p class="qw-imp"><strong>Business Impact:</strong> ${escapeHtml(q.businessImpact)}</p>
    </div>`).join('');

  const diffSection = diff ? `
    <section class="section diff-box">
      <h2>Before vs. After Progress Summary</h2>
      <p class="muted">Baseline (${escapeHtml(new Date(diff.beforeDate).toLocaleDateString('en-US'))}): <strong>${diff.beforeScore}/100</strong> → Current (${escapeHtml(new Date(diff.afterDate).toLocaleDateString('en-US'))}): <strong>${diff.afterScore}/100</strong> (<strong class="delta">${diff.scoreDelta >= 0 ? '+' : ''}${diff.scoreDelta} pts</strong>)</p>
      <p><strong>Resolved Checks (${diff.resolved.length}):</strong> ${diff.resolved.length ? diff.resolved.map((r) => escapeHtml(r.title)).join(' · ') : 'None yet'}</p>
    </section>` : '';

  const checkRows = (report.checks || []).map((c) => `
    <tr>
      <td><span class="badge badge-${escapeHtml(c.status)}">${escapeHtml(c.status.toUpperCase())}</span></td>
      <td><strong>${escapeHtml(c.title)}</strong><div class="sub">${escapeHtml(PILLAR_META[c.pillar]?.label || c.pillar)}</div></td>
      <td>${escapeHtml(c.observed)}</td>
      <td>${escapeHtml(c.recommendation)}</td>
    </tr>`).join('');

  const footerBrand = isPro
    ? `Prepared exclusively by ${escapeHtml(agencyName)}${brand.contactEmail ? ` · ${escapeHtml(brand.contactEmail)}` : ''}`
    : `Generated by PitchScope — Upgrade to Pro at pitchscope.louis-gilson.workers.dev for 100% white-label client exports`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(report.domain)} — Website & AI Search Audit Report</title>
  <style>
    :root { --accent: ${accent}; --ink: #111315; --muted: #525866; --paper: #F8F7F4; --card: #FFFFFF; --line: #E2E0D8; --pass: #0F766E; --warn: #B45309; --fail: #B91C1C; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif; color: var(--ink); background: var(--paper); line-height: 1.55; }
    .wrap { max-width: 980px; margin: 0 auto; padding: 36px 24px 56px; }
    .masthead { display: flex; justify-content: space-between; align-items: flex-start; gap: 24px; padding-bottom: 24px; border-bottom: 2px solid var(--ink); }
    .brand-row { display: flex; align-items: center; gap: 12px; margin-bottom: 10px; }
    .brand-logo { max-height: 38px; max-width: 160px; object-fit: contain; }
    .brand-name { font-weight: 800; font-size: 1.15rem; letter-spacing: -0.02em; }
    .eyebrow { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 0.78rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--accent); font-weight: 700; }
    h1 { margin: 6px 0 6px; font-size: 2rem; letter-spacing: -0.03em; line-height: 1.15; }
    .url-line { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 0.85rem; color: var(--muted); word-break: break-all; }
    .score-box { min-width: 170px; text-align: center; background: var(--card); border: 1.5px solid var(--ink); padding: 16px 20px; border-radius: 10px; }
    .score-num { font-size: 2.8rem; font-weight: 800; font-variant-numeric: tabular-nums; line-height: 1; color: var(--accent); }
    .score-grade { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; font-size: 0.9rem; font-weight: 700; margin-top: 6px; }
    .exec-note { background: var(--card); border-left: 4px solid var(--accent); padding: 16px 20px; margin: 24px 0; border-radius: 0 8px 8px 0; }
    .pillars { display: grid; grid-template-columns: repeat(auto-fit, minmax(175px, 1fr)); gap: 14px; margin: 24px 0 32px; }
    .pillar-card { background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 16px; }
    .pillar-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; font-size: 0.82rem; font-weight: 700; color: var(--muted); }
    .pillar-grade { font-family: ui-monospace, monospace; color: var(--ink); background: var(--paper); padding: 2px 7px; border-radius: 4px; }
    .pillar-score { font-size: 1.85rem; font-weight: 800; margin: 8px 0; font-variant-numeric: tabular-nums; }
    .out-of { font-size: 0.9rem; color: var(--muted); font-weight: 500; }
    .bar-track { height: 7px; background: #EAE8E1; border-radius: 99px; overflow: hidden; }
    .bar-fill { height: 100%; background: var(--accent); }
    .pillar-meta { margin-top: 8px; font-size: 0.78rem; color: var(--muted); font-family: ui-monospace, monospace; }
    .section { margin-top: 32px; }
    h2 { font-size: 1.25rem; letter-spacing: -0.02em; margin: 0 0 14px; padding-bottom: 8px; border-bottom: 1px solid var(--line); }
    .qw-item { background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 16px 18px; margin-bottom: 12px; page-break-inside: avoid; }
    .qw-head { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin-bottom: 8px; }
    .qw-head h3 { margin: 0; font-size: 1rem; }
    .qw-num { font-family: ui-monospace, monospace; font-weight: 800; color: var(--muted); }
    .qw-obs, .qw-fix, .qw-imp { margin: 4px 0; font-size: 0.9rem; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 0.72rem; font-weight: 800; font-family: ui-monospace, monospace; letter-spacing: 0.04em; }
    .badge-pass { background: #CCFBF1; color: var(--pass); }
    .badge-warn { background: #FEF3C7; color: var(--warn); }
    .badge-fail { background: #FEE2E2; color: var(--fail); }
    .sev-tag { font-size: 0.72rem; font-family: ui-monospace, monospace; color: var(--muted); font-weight: 700; }
    table { width: 100%; border-collapse: collapse; background: var(--card); border: 1px solid var(--line); font-size: 0.86rem; }
    th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid var(--line); vertical-align: top; }
    th { background: #F2F0E9; font-size: 0.78rem; text-transform: uppercase; letter-spacing: 0.04em; }
    .sub { font-size: 0.76rem; color: var(--muted); margin-top: 2px; }
    .diff-box { background: var(--card); border: 1.5px solid var(--pass); border-radius: 10px; padding: 18px 20px; }
    .delta { color: var(--pass); }
    .cta-box { margin-top: 32px; background: var(--ink); color: #fff; border-radius: 12px; padding: 24px 28px; display: flex; justify-content: space-between; align-items: center; gap: 18px; flex-wrap: wrap; page-break-inside: avoid; }
    .cta-btn { display: inline-block; background: var(--accent); color: #fff; text-decoration: none; font-weight: 700; padding: 12px 20px; border-radius: 8px; }
    .footer { margin-top: 28px; padding-top: 14px; border-top: 1px solid var(--line); font-size: 0.8rem; color: var(--muted); display: flex; justify-content: space-between; flex-wrap: wrap; gap: 8px; }
    @media print { body { background: #fff; } .wrap { padding: 0; max-width: none; } .cta-box { background: #F2F0E9; color: var(--ink); border: 1.5px solid var(--ink); } }
  </style>
</head>
<body>
  <div class="wrap">
    <header class="masthead">
      <div>
        <div class="brand-row">
          ${logoDataUrl ? `<img class="brand-logo" src="${escapeHtml(logoDataUrl)}" alt="${escapeHtml(agencyName)} logo">` : ''}
          <span class="brand-name">${escapeHtml(agencyName)}</span>
        </div>
        <div class="eyebrow">${escapeHtml(agencyTagline)}</div>
        <h1>${escapeHtml(report.domain)}</h1>
        <div class="url-line">${escapeHtml(report.url)} · Audited ${escapeHtml(new Date(report.auditedAt).toLocaleString('en-US'))}</div>
      </div>
      <div class="score-box">
        <div class="score-num">${report.overallScore}</div>
        <div class="score-grade">GRADE ${escapeHtml(report.overallGrade)} · ${report.counts.pass}/${report.counts.total} PASS</div>
      </div>
    </header>

    <div class="exec-note">${escapeHtml(executiveNote)}</div>

    <section class="pillars" aria-label="Pillar scores">${pillarCards}</section>

    ${diffSection}

    <section class="section">
      <h2>Top Priority Quick Wins (${report.quickWins.length})</h2>
      ${quickWinRows || '<p>No critical issues detected — all automated checks passed.</p>'}
    </section>

    <section class="section">
      <h2>Complete 42-Point Diagnostic Ledger</h2>
      <table>
        <thead>
          <tr><th>Status</th><th>Check</th><th>Observed</th><th>Recommended Fix</th></tr>
        </thead>
        <tbody>${checkRows}</tbody>
      </table>
    </section>

    <section class="cta-box">
      <div>
        <strong style="font-size:1.1rem;display:block;margin-bottom:4px;">Ready to resolve these findings?</strong>
        <span style="opacity:0.86;font-size:0.92rem;">Fix the top ${report.quickWins.length} priority issues to improve search visibility, AI citations, and conversion rate.</span>
      </div>
      ${ctaUrl ? `<a class="cta-btn" href="${escapeHtml(ctaUrl)}">${escapeHtml(ctaLabel)}</a>` : ''}
    </section>

    <footer class="footer">
      <span>${footerBrand}</span>
      <span>Audit ID: ${escapeHtml(report.id)}</span>
    </footer>
  </div>
</body>
</html>`;
}
