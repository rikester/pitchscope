/**
 * PitchScope Page Collector — Executes in the active webpage context via chrome.scripting.executeScript.
 * Read-only inspection of live DOM, Performance APIs, computed WCAG contrast, and same-origin
 * /robots.txt, /llms.txt, and /sitemap.xml. Leaves zero side effects on the inspected page.
 */

export async function collectPageTelemetry() {
  const safeFetchText = async (path, timeoutMs = 2500) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(path, { credentials: 'omit', signal: controller.signal });
      if (!res.ok) return { ok: false, text: '' };
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (ct.includes('text/html')) return { ok: false, text: '' };
      const text = await res.text();
      return { ok: true, text: text.slice(0, 60000) };
    } catch {
      return { ok: false, text: '' };
    } finally {
      clearTimeout(timer);
    }
  };

  const safeCheckSitemap = async (timeoutMs = 2000) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch('/sitemap.xml', { method: 'HEAD', credentials: 'omit', signal: controller.signal });
      return res.ok;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  };

  const parseRgb = (colorStr) => {
    const m = String(colorStr || '').match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
    if (!m) return null;
    const a = m[4] !== undefined ? parseFloat(m[4]) : 1;
    return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a };
  };

  const relLuminance = ({ r, g, b }) => {
    const toLin = (c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
  };

  const contrastRatio = (c1, c2) => {
    const l1 = relLuminance(c1);
    const l2 = relLuminance(c2);
    const hi = Math.max(l1, l2);
    const lo = Math.min(l1, l2);
    return (hi + 0.05) / (lo + 0.05);
  };

  const getEffectiveBg = (el) => {
    let curr = el;
    while (curr && curr !== document.documentElement) {
      const bg = parseRgb(getComputedStyle(curr).backgroundColor);
      if (bg && bg.a > 0.2) return bg;
      curr = curr.parentElement;
    }
    const htmlBg = parseRgb(getComputedStyle(document.documentElement).backgroundColor);
    if (htmlBg && htmlBg.a > 0.2) return htmlBg;
    return { r: 255, g: 255, b: 255, a: 1 };
  };

  const doc = document;
  const origin = window.location.origin;
  const isHttp = window.location.protocol === 'http:' || window.location.protocol === 'https:';

  // Same-origin AI/GEO files in parallel
  const [robotsRes, llmsRes, sitemapPresent] = isHttp
    ? await Promise.all([
        safeFetchText('/robots.txt'),
        safeFetchText('/llms.txt'),
        safeCheckSitemap()
      ])
    : [{ ok: false, text: '' }, { ok: false, text: '' }, false];

  // Meta & SEO basics
  const getMeta = (selector) => doc.querySelector(selector)?.getAttribute('content')?.trim() || '';
  const h1s = Array.from(doc.querySelectorAll('h1'));
  const headings = Array.from(doc.querySelectorAll('h1,h2,h3,h4,h5,h6'));
  let skippedHeadingLevels = 0;
  let prevLevel = 0;
  for (const h of headings) {
    const lvl = Number(h.tagName.slice(1));
    if (prevLevel > 0 && lvl - prevLevel > 1) skippedHeadingLevels += 1;
    prevLevel = lvl;
  }

  // Images
  const imgs = Array.from(doc.querySelectorAll('img'));
  const vh = window.innerHeight || 800;
  let imagesMissingAlt = 0;
  let unsizedImages = 0;
  let lazyAboveFoldImages = 0;
  let unlazyOffscreenImages = 0;
  let mixedContentCount = 0;

  for (const img of imgs) {
    if (!img.hasAttribute('alt')) imagesMissingAlt += 1;
    const hasExplicitDims = (img.hasAttribute('width') && img.hasAttribute('height')) ||
      (img.style?.aspectRatio && img.style.aspectRatio !== 'auto');
    if (!hasExplicitDims) unsizedImages += 1;
    const rect = img.getBoundingClientRect();
    const isVisible = rect.width > 20 && rect.height > 20;
    const loadingAttr = (img.getAttribute('loading') || '').toLowerCase();
    if (isVisible && rect.top >= 0 && rect.top < vh * 0.85 && loadingAttr === 'lazy') {
      lazyAboveFoldImages += 1;
    }
    if (isVisible && rect.top > vh * 1.4 && loadingAttr !== 'lazy') {
      unlazyOffscreenImages += 1;
    }
    const src = img.getAttribute('src') || '';
    if (window.location.protocol === 'https:' && src.startsWith('http://')) {
      mixedContentCount += 1;
    }
  }

  // Links
  const links = Array.from(doc.querySelectorAll('a'));
  let internalLinks = 0;
  let externalLinks = 0;
  let emptyOrDeadLinks = 0;
  let unsafeTargetBlankLinks = 0;
  let hasTelLink = false;
  let hasMailtoLink = false;
  let hasBookingOrContactLink = false;
  let hasPrivacyPolicyLink = false;
  let hasSkipLink = false;
  let hasAboutOrContactLink = false;
  let hasSocialLink = false;

  for (const a of links) {
    const rawHref = (a.getAttribute('href') || '').trim();
    const text = (a.textContent || a.getAttribute('aria-label') || '').trim().toLowerCase();
    if (!rawHref || rawHref === '#' || rawHref.toLowerCase().startsWith('javascript:')) {
      emptyOrDeadLinks += 1;
      continue;
    }
    if (rawHref.startsWith('tel:')) hasTelLink = true;
    if (rawHref.startsWith('mailto:')) hasMailtoLink = true;
    if (rawHref.startsWith('#') && /skip|main|content/.test(text + ' ' + rawHref)) hasSkipLink = true;
    if (/privacy/.test(text + ' ' + rawHref.toLowerCase())) hasPrivacyPolicyLink = true;
    if (/about|contact|team/.test(text + ' ' + rawHref.toLowerCase())) hasAboutOrContactLink = true;
    if (/contact|book|demo|pricing|get started|start free|sign up|checkout|buy|schedule|calendly|cal\.com/.test(text + ' ' + rawHref.toLowerCase())) {
      hasBookingOrContactLink = true;
    }
    if (/(linkedin\.com|x\.com|twitter\.com|github\.com|youtube\.com|instagram\.com)/i.test(rawHref)) {
      hasSocialLink = true;
    }
    try {
      const resolved = new URL(rawHref, origin);
      if (resolved.origin === origin) {
        internalLinks += 1;
      } else {
        externalLinks += 1;
        if (a.getAttribute('target') === '_blank') {
          const rel = (a.getAttribute('rel') || '').toLowerCase();
          if (!rel.includes('noopener')) unsafeTargetBlankLinks += 1;
        }
      }
    } catch {
      emptyOrDeadLinks += 1;
    }
  }

  // JSON-LD structured data
  const schemaScripts = Array.from(doc.querySelectorAll('script[type="application/ld+json"]'));
  const schemaTypes = new Set();
  let invalidSchemaCount = 0;
  const collectTypes = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      node.forEach(collectTypes);
      return;
    }
    if (node['@type']) {
      const t = Array.isArray(node['@type']) ? node['@type'] : [node['@type']];
      t.forEach((v) => schemaTypes.add(String(v)));
    }
    if (node['@graph']) collectTypes(node['@graph']);
  };
  for (const s of schemaScripts) {
    try {
      const parsed = JSON.parse(s.textContent || '');
      collectTypes(parsed);
    } catch {
      invalidSchemaCount += 1;
    }
  }

  // Performance metrics
  const navEntry = performance.getEntriesByType('navigation')[0];
  const paintEntries = performance.getEntriesByType('paint');
  const fcpEntry = paintEntries.find((e) => e.name === 'first-contentful-paint');
  const resources = performance.getEntriesByType('resource');

  const ttfbMs = navEntry && navEntry.responseStart > 0
    ? Math.max(0, navEntry.responseStart - navEntry.requestStart)
    : null;
  const fcpMs = fcpEntry ? fcpEntry.startTime : null;
  const domReadyMs = navEntry && navEntry.domContentLoadedEventEnd > 0
    ? navEntry.domContentLoadedEventEnd
    : null;

  let totalTransferBytes = 0;
  for (const r of resources) {
    if (r.transferSize > 0) totalTransferBytes += r.transferSize;
  }

  const headScripts = Array.from(doc.querySelectorAll('head script[src]'));
  const renderBlockingScripts = headScripts.filter((s) =>
    !s.defer && !s.async && (s.getAttribute('type') || '').toLowerCase() !== 'module'
  ).length;

  const allScripts = Array.from(doc.querySelectorAll('script[src]'));
  let thirdPartyScripts = 0;
  const scriptSrcs = [];
  for (const s of allScripts) {
    const src = s.getAttribute('src') || '';
    scriptSrcs.push(src);
    if (window.location.protocol === 'https:' && src.startsWith('http://')) {
      mixedContentCount += 1;
    }
    try {
      const u = new URL(src, origin);
      if (u.origin !== origin) thirdPartyScripts += 1;
    } catch {
      // ignore invalid script src
    }
  }

  // Analytics detection
  const joinedScripts = scriptSrcs.join(' ') + ' ' + Array.from(doc.querySelectorAll('script:not([src])')).map((s) => s.textContent?.slice(0, 600) || '').join(' ');
  const analyticsDetected = [];
  const analyticsPatterns = [
    ['GA4 / Google Tag', /googletagmanager\.com|gtag\(/i],
    ['Plausible', /plausible\.io/i],
    ['PostHog', /posthog/i],
    ['Fathom', /usefathom\.com/i],
    ['Cloudflare Web Analytics', /cloudflareinsights\.com/i],
    ['Meta Pixel', /connect\.facebook\.net|fbq\(/i],
    ['HubSpot', /js\.hs-scripts\.com/i],
    ['Mixpanel / Segment', /mixpanel|cdn\.segment\.com/i]
  ];
  for (const [label, regex] of analyticsPatterns) {
    if (regex.test(joinedScripts)) analyticsDetected.push(label);
  }

  // Above-the-fold CTA check
  const ctaCandidates = Array.from(doc.querySelectorAll('a, button, input[type="submit"]'));
  const ctaActionRegex = /\b(start|get|try|book|buy|join|sign\s?up|demo|quote|audit|schedule|download|install|pricing|free|contact|request|order|subscribe|upgrade)\b/i;
  let aboveFoldCtaFound = false;
  let primaryCtaText = '';
  for (const el of ctaCandidates) {
    const rect = el.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 22) continue;
    if (rect.top < 0 || rect.top > vh * 0.95) continue;
    const text = (el.textContent || el.getAttribute('value') || el.getAttribute('aria-label') || '').trim();
    if (text && ctaActionRegex.test(text)) {
      aboveFoldCtaFound = true;
      primaryCtaText = text.replace(/\s+/g, ' ').slice(0, 60);
      break;
    }
  }

  // Forms & accessibility
  const forms = Array.from(doc.querySelectorAll('form'));
  let maxFormFields = 0;
  for (const f of forms) {
    const visibleFields = f.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"]), textarea, select').length;
    if (visibleFields > maxFormFields) maxFormFields = visibleFields;
  }

  const inputs = Array.from(doc.querySelectorAll('input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"]), textarea, select'));
  let unlabeledFormInputs = 0;
  for (const inp of inputs) {
    const hasForLabel = inp.id && Boolean(doc.querySelector(`label[for="${CSS.escape(inp.id)}"]`));
    const hasWrapLabel = Boolean(inp.closest('label'));
    const hasAria = Boolean(inp.getAttribute('aria-label') || inp.getAttribute('aria-labelledby'));
    if (!hasForLabel && !hasWrapLabel && !hasAria) unlabeledFormInputs += 1;
  }

  const interactiveControls = Array.from(doc.querySelectorAll('a[href], button'));
  let unnamedInteractiveElements = 0;
  for (const el of interactiveControls) {
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) continue;
    const text = (el.textContent || '').trim();
    const aria = (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || '').trim();
    const imgAlt = el.querySelector('img[alt]:not([alt=""])');
    const svgTitle = el.querySelector('svg title, svg[aria-label]');
    if (!text && !aria && !imgAlt && !svgTitle) unnamedInteractiveElements += 1;
  }

  const untitledIframes = Array.from(doc.querySelectorAll('iframe')).filter(
    (f) => !(f.getAttribute('title') || '').trim()
  ).length;

  // Text & trust signals
  const bodyText = (doc.body?.innerText || '').trim();
  const wordCount = bodyText ? bodyText.split(/\s+/).filter(Boolean).length : 0;

  let socialProofSignals = 0;
  if (/testimonial|what our (clients|customers) say|case stud(y|ies)/i.test(bodyText)) socialProofSignals += 1;
  if (/(\d(\.\d)?\s?\/\s?5|★|stars|trusted by|reviews?\b)/i.test(bodyText)) socialProofSignals += 1;
  if (/money[- ]back|guarantee|cancel anytime|no credit card|free trial/i.test(bodyText)) socialProofSignals += 1;

  let entityTrustSignals = 0;
  if (hasAboutOrContactLink) entityTrustSignals += 1;
  if (hasTelLink || hasMailtoLink || /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(bodyText)) entityTrustSignals += 1;
  if (hasSocialLink || schemaTypes.has('Organization') || schemaTypes.has('LocalBusiness')) entityTrustSignals += 1;
  if (/©|\bcopyright\b|\ball rights reserved\b/i.test(bodyText)) entityTrustSignals += 1;

  // Typography & computed WCAG contrast sample
  const samplePara = Array.from(doc.querySelectorAll('main p, article p, p')).find((p) => {
    const r = p.getBoundingClientRect();
    return r.width > 80 && r.height > 12 && (p.textContent || '').trim().length > 25;
  }) || doc.body;
  let bodyFontSizePx = null;
  let bodyContrastRatio = null;
  if (samplePara) {
    const cs = getComputedStyle(samplePara);
    bodyFontSizePx = parseFloat(cs.fontSize) || null;
    const fg = parseRgb(cs.color);
    const bg = getEffectiveBg(samplePara);
    if (fg && bg) {
      bodyContrastRatio = contrastRatio(fg, bg);
    }
  }

  const overflowPx = Math.max(0, Math.round(doc.documentElement.scrollWidth - window.innerWidth));

  return {
    source: 'extension',
    auditedAt: new Date().toISOString(),
    url: window.location.href,
    title: doc.title || '',
    metaDescription: getMeta('meta[name="description"]'),
    canonical: doc.querySelector('link[rel="canonical"]')?.getAttribute('href') || '',
    robotsMeta: getMeta('meta[name="robots"]'),
    ogTitle: getMeta('meta[property="og:title"]'),
    ogDescription: getMeta('meta[property="og:description"]'),
    ogImage: getMeta('meta[property="og:image"]'),
    viewportMeta: getMeta('meta[name="viewport"]'),
    htmlLang: (doc.documentElement.getAttribute('lang') || '').trim(),
    hasFavicon: Boolean(doc.querySelector('link[rel~="icon"], link[rel="shortcut icon"]')),
    h1Count: h1s.length,
    h1Text: (h1s[0]?.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 140),
    h2h3Count: doc.querySelectorAll('h2, h3').length,
    skippedHeadingLevels,
    totalImages: imgs.length,
    imagesMissingAlt,
    unsizedImages,
    lazyAboveFoldImages,
    unlazyOffscreenImages,
    internalLinks,
    externalLinks,
    emptyOrDeadLinks,
    unsafeTargetBlankLinks,
    hasTelLink,
    hasMailtoLink,
    hasBookingOrContactLink,
    hasPrivacyPolicyLink,
    hasSkipLink,
    robotsTxt: robotsRes.ok ? robotsRes.text : '',
    llmsTxtPresent: llmsRes.ok && llmsRes.text.trim().length > 20,
    llmsTxtLength: llmsRes.ok ? llmsRes.text.trim().length : 0,
    sitemapPresent,
    schemaTypes: Array.from(schemaTypes),
    invalidSchemaCount,
    landmarks: {
      header: Boolean(doc.querySelector('header')),
      nav: Boolean(doc.querySelector('nav')),
      main: Boolean(doc.querySelector('main')),
      article: Boolean(doc.querySelector('article')),
      footer: Boolean(doc.querySelector('footer'))
    },
    wordCount,
    entityTrustSignals,
    socialProofSignals,
    domNodes: doc.querySelectorAll('*').length,
    ttfbMs,
    fcpMs,
    domReadyMs,
    renderBlockingScripts,
    thirdPartyScripts,
    totalTransferKb: totalTransferBytes > 0 ? totalTransferBytes / 1024 : null,
    analyticsDetected,
    aboveFoldCtaFound,
    primaryCtaText,
    formCount: forms.length,
    maxFormFields,
    unlabeledFormInputs,
    unnamedInteractiveElements,
    untitledIframes,
    mixedContentCount,
    horizontalOverflow: overflowPx > 6,
    overflowPx,
    bodyFontSizePx,
    bodyContrastRatio
  };
}
