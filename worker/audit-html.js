/**
 * Pure URL safety guard (SSRF protection), lightweight HTML telemetry extractor,
 * and HMAC-SHA256 license verification helpers for PitchScope Worker.
 */

const PRIVATE_IPV4_PATTERNS = [
  /^127\./,
  /^10\./,
  /^0\./,
  /^169\.254\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./
];

export function validatePublicUrl(rawInput) {
  let candidate = String(rawInput || '').trim();
  if (!candidate) {
    return { ok: false, error: 'Please enter a website URL (e.g. https://example.com).' };
  }
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }
  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, error: 'Invalid URL format. Example: https://example.com' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only http:// and https:// websites can be audited.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'URLs containing embedded credentials are not allowed.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    !host.includes('.')
  ) {
    return { ok: false, error: 'Private or local hostnames cannot be audited remotely. Use the PitchScope Chrome extension for localhost or staging sites.' };
  }

  if (host.startsWith('[') || host.includes(':')) {
    return { ok: false, error: 'Direct IPv6 literals are blocked. Enter a public domain name.' };
  }

  for (const pat of PRIVATE_IPV4_PATTERNS) {
    if (pat.test(host)) {
      return { ok: false, error: 'Private IP addresses cannot be audited remotely.' };
    }
  }

  return { ok: true, url: parsed.href, origin: parsed.origin, hostname: host };
}

function decodeEntities(str) {
  return String(str || '')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getAttr(tagHtml, attrName) {
  const re = new RegExp(`\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const m = tagHtml.match(re);
  return m ? decodeEntities(m[1] ?? m[2] ?? m[3] ?? '') : '';
}

function stripTags(html) {
  return decodeEntities(String(html || '').replace(/<[^>]+>/g, ' '));
}

export function extractTelemetryFromHtml({
  url,
  html,
  headers = {},
  ttfbMs = null,
  robotsTxt = '',
  llmsTxt = '',
  sitemapPresent = false
}) {
  const src = String(html || '');
  const origin = new URL(url).origin;
  const isHttps = url.startsWith('https://');

  const headMatch = src.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i);
  const headHtml = headMatch ? headMatch[1] : src.slice(0, 15000);

  const htmlTag = (src.match(/<html\b[^>]*>/i) || [''])[0];
  const htmlLang = getAttr(htmlTag, 'lang');

  const titleMatch = src.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? stripTags(titleMatch[1]) : '';

  const metaTags = src.match(/<meta\b[^>]*>/gi) || [];
  let metaDescription = '';
  let robotsMeta = '';
  let viewportMeta = '';
  let ogTitle = '';
  let ogDescription = '';
  let ogImage = '';

  for (const tag of metaTags) {
    const name = getAttr(tag, 'name').toLowerCase();
    const prop = getAttr(tag, 'property').toLowerCase();
    const content = getAttr(tag, 'content');
    if (name === 'description' && !metaDescription) metaDescription = content;
    if (name === 'robots' && !robotsMeta) robotsMeta = content;
    if (name === 'viewport' && !viewportMeta) viewportMeta = content;
    if (prop === 'og:title' && !ogTitle) ogTitle = content;
    if (prop === 'og:description' && !ogDescription) ogDescription = content;
    if (prop === 'og:image' && !ogImage) ogImage = content;
  }

  const linkTags = src.match(/<link\b[^>]*>/gi) || [];
  let canonical = '';
  let hasFavicon = false;
  for (const tag of linkTags) {
    const rel = getAttr(tag, 'rel').toLowerCase();
    const href = getAttr(tag, 'href');
    if (rel === 'canonical' && href && !canonical) canonical = href;
    if (/\bicon\b/.test(rel) && href) hasFavicon = true;
  }

  // Headings
  const headingMatches = [...src.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi)];
  let h1Count = 0;
  let h1Text = '';
  let h2h3Count = 0;
  let skippedHeadingLevels = 0;
  let prevLvl = 0;
  for (const m of headingMatches) {
    const lvl = Number(m[1]);
    if (lvl === 1) {
      h1Count += 1;
      if (!h1Text) h1Text = stripTags(m[2]).slice(0, 140);
    }
    if (lvl === 2 || lvl === 3) h2h3Count += 1;
    if (prevLvl > 0 && lvl - prevLvl > 1) skippedHeadingLevels += 1;
    prevLvl = lvl;
  }

  // Images
  const imgTags = src.match(/<img\b[^>]*>/gi) || [];
  let imagesMissingAlt = 0;
  let unsizedImages = 0;
  let lazyAboveFoldImages = 0;
  let unlazyOffscreenImages = 0;
  let mixedContentCount = 0;

  imgTags.forEach((tag, idx) => {
    if (!/\balt\s*=/i.test(tag)) imagesMissingAlt += 1;
    if (!(/\bwidth\s*=/i.test(tag) && /\bheight\s*=/i.test(tag))) unsizedImages += 1;
    const loading = getAttr(tag, 'loading').toLowerCase();
    if (idx === 0 && loading === 'lazy') lazyAboveFoldImages += 1;
    if (idx >= 3 && loading !== 'lazy') unlazyOffscreenImages += 1;
    const imgSrc = getAttr(tag, 'src');
    if (isHttps && imgSrc.startsWith('http://')) mixedContentCount += 1;
  });

  // Links
  const aMatches = [...src.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)];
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
  let unnamedInteractiveElements = 0;

  for (const m of aMatches) {
    const attrs = m[1];
    const inner = m[2];
    const href = getAttr(`<a ${attrs}>`, 'href');
    const aria = getAttr(`<a ${attrs}>`, 'aria-label');
    const text = stripTags(inner).toLowerCase();
    const combined = `${text} ${href.toLowerCase()} ${aria.toLowerCase()}`;

    if (!text && !aria && !/<img\b[^>]*alt=["'][^"']+["']/i.test(inner) && !/<title>/i.test(inner)) {
      unnamedInteractiveElements += 1;
    }

    if (!href || href === '#' || href.toLowerCase().startsWith('javascript:')) {
      emptyOrDeadLinks += 1;
      continue;
    }
    if (href.startsWith('tel:')) hasTelLink = true;
    if (href.startsWith('mailto:')) hasMailtoLink = true;
    if (href.startsWith('#') && /skip|main|content/.test(combined)) hasSkipLink = true;
    if (/privacy/.test(combined)) hasPrivacyPolicyLink = true;
    if (/about|contact|team/.test(combined)) hasAboutOrContactLink = true;
    if (/contact|book|demo|pricing|get started|start free|sign up|checkout|buy|schedule|calendly|cal\.com/.test(combined)) {
      hasBookingOrContactLink = true;
    }
    if (/(linkedin\.com|x\.com|twitter\.com|github\.com|youtube\.com|instagram\.com)/i.test(href)) {
      hasSocialLink = true;
    }
    try {
      const resolved = new URL(href, origin);
      if (resolved.origin === origin) {
        internalLinks += 1;
      } else {
        externalLinks += 1;
        if (getAttr(`<a ${attrs}>`, 'target') === '_blank') {
          const rel = getAttr(`<a ${attrs}>`, 'rel').toLowerCase();
          if (!rel.includes('noopener')) unsafeTargetBlankLinks += 1;
        }
      }
    } catch {
      emptyOrDeadLinks += 1;
    }
  }

  // Buttons accessible names & CTA check
  const btnMatches = [...src.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi)];
  const ctaRegex = /\b(start|get|try|book|buy|join|sign\s?up|demo|quote|audit|schedule|download|install|pricing|free|contact|request|order|subscribe|upgrade)\b/i;
  let aboveFoldCtaFound = false;
  let primaryCtaText = '';

  for (const m of btnMatches) {
    const attrs = m[1];
    const inner = m[2];
    const text = stripTags(inner);
    const aria = getAttr(`<button ${attrs}>`, 'aria-label');
    if (!text && !aria && !/<title>/i.test(inner)) unnamedInteractiveElements += 1;
    const label = text || aria;
    if (!aboveFoldCtaFound && label && ctaRegex.test(label)) {
      aboveFoldCtaFound = true;
      primaryCtaText = label.slice(0, 60);
    }
  }
  if (!aboveFoldCtaFound) {
    for (const m of aMatches.slice(0, 25)) {
      const label = stripTags(m[2]);
      if (label && label.length <= 45 && ctaRegex.test(label)) {
        aboveFoldCtaFound = true;
        primaryCtaText = label;
        break;
      }
    }
  }

  // JSON-LD
  const schemaMatches = [...src.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
  const schemaTypes = new Set();
  let invalidSchemaCount = 0;
  const walkTypes = (node) => {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { node.forEach(walkTypes); return; }
    if (node['@type']) {
      (Array.isArray(node['@type']) ? node['@type'] : [node['@type']]).forEach((t) => schemaTypes.add(String(t)));
    }
    if (node['@graph']) walkTypes(node['@graph']);
  };
  for (const m of schemaMatches) {
    try {
      walkTypes(JSON.parse(m[1]));
    } catch {
      invalidSchemaCount += 1;
    }
  }

  // Scripts & analytics
  const headScripts = headHtml.match(/<script\b[^>]*\bsrc\s*=[^>]*>/gi) || [];
  const renderBlockingScripts = headScripts.filter((s) =>
    !/\bdefer\b/i.test(s) && !/\basync\b/i.test(s) && !/type=["']module["']/i.test(s)
  ).length;

  const allSrcScripts = src.match(/<script\b[^>]*\bsrc\s*=[^>]*>/gi) || [];
  let thirdPartyScripts = 0;
  for (const s of allSrcScripts) {
    const scSrc = getAttr(s, 'src');
    if (isHttps && scSrc.startsWith('http://')) mixedContentCount += 1;
    try {
      const u = new URL(scSrc, origin);
      if (u.origin !== origin) thirdPartyScripts += 1;
    } catch {
      // ignore
    }
  }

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
    if (regex.test(src)) analyticsDetected.push(label);
  }

  // Forms & labels
  const formMatches = [...src.matchAll(/<form\b[^>]*>([\s\S]*?)<\/form>/gi)];
  let maxFormFields = 0;
  for (const fm of formMatches) {
    const fields = (fm[1].match(/<(input|textarea|select)\b(?![^>]*type=["'](hidden|submit|button|reset)["'])[^>]*>/gi) || []).length;
    if (fields > maxFormFields) maxFormFields = fields;
  }

  const labelFors = new Set([...src.matchAll(/<label\b[^>]*\bfor=["']([^"']+)["']/gi)].map((m) => m[1]));
  const allInputs = src.match(/<(input|textarea|select)\b(?![^>]*type=["'](hidden|submit|button|reset)["'])[^>]*>/gi) || [];
  let unlabeledFormInputs = 0;
  for (const inp of allInputs) {
    const id = getAttr(inp, 'id');
    const aria = getAttr(inp, 'aria-label') || getAttr(inp, 'aria-labelledby');
    if (!aria && (!id || !labelFors.has(id))) unlabeledFormInputs += 1;
  }

  const iframes = src.match(/<iframe\b[^>]*>/gi) || [];
  const untitledIframes = iframes.filter((tag) => !getAttr(tag, 'title')).length;

  // Body text & trust signals
  const bodyHtml = (src.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i) || ['', src])[1]
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ');
  const bodyText = stripTags(bodyHtml);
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

  // Security headers
  const normalizedHeaders = {};
  for (const [k, v] of Object.entries(headers || {})) {
    normalizedHeaders[k.toLowerCase()] = v;
  }
  const securityHeaders = {
    hsts: Boolean(normalizedHeaders['strict-transport-security']),
    csp: Boolean(normalizedHeaders['content-security-policy']),
    xContentTypeOptions: Boolean(normalizedHeaders['x-content-type-options']),
    xFrameOptions: Boolean(normalizedHeaders['x-frame-options'] || /frame-ancestors/i.test(normalizedHeaders['content-security-policy'] || '')),
    referrerPolicy: Boolean(normalizedHeaders['referrer-policy'])
  };
  const securityHeadersScore = Object.values(securityHeaders).filter(Boolean).length;

  const domNodes = (src.match(/<[a-z][a-z0-9-]*\b/gi) || []).length;

  return {
    source: 'web-api',
    auditedAt: new Date().toISOString(),
    url,
    title,
    metaDescription,
    canonical,
    robotsMeta,
    ogTitle,
    ogDescription,
    ogImage,
    viewportMeta,
    htmlLang,
    hasFavicon,
    h1Count,
    h1Text,
    h2h3Count,
    skippedHeadingLevels,
    totalImages: imgTags.length,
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
    robotsTxt,
    llmsTxtPresent: Boolean(llmsTxt && llmsTxt.trim().length > 20),
    llmsTxtLength: llmsTxt ? llmsTxt.trim().length : 0,
    sitemapPresent,
    schemaTypes: Array.from(schemaTypes),
    invalidSchemaCount,
    landmarks: {
      header: /<header\b/i.test(src),
      nav: /<nav\b/i.test(src),
      main: /<main\b/i.test(src),
      article: /<article\b/i.test(src),
      footer: /<footer\b/i.test(src)
    },
    wordCount,
    entityTrustSignals,
    socialProofSignals,
    domNodes,
    ttfbMs,
    fcpMs: null,
    domReadyMs: null,
    renderBlockingScripts,
    thirdPartyScripts,
    totalTransferKb: Math.round((src.length / 1024) * 10) / 10,
    analyticsDetected,
    aboveFoldCtaFound,
    primaryCtaText,
    formCount: formMatches.length,
    maxFormFields,
    unlabeledFormInputs,
    unnamedInteractiveElements,
    untitledIframes,
    mixedContentCount,
    horizontalOverflow: false,
    overflowPx: 0,
    bodyFontSizePx: null,
    bodyContrastRatio: null,
    securityHeaders,
    securityHeadersScore
  };
}

/**
 * Generate & verify HMAC-SHA256 signed Pro keys: PSPRO-<6-ALNUM>-<8-HEX>
 */
export async function computeLicenseSignature(codeSegment, secret) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(String(secret)),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign('HMAC', key, enc.encode(`PSPRO:${codeSegment.toUpperCase()}`));
  const hex = Array.from(new Uint8Array(sigBuf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  return hex.slice(0, 8).toUpperCase();
}

export async function verifySignedLicenseKey(rawKey, secret) {
  const cleaned = String(rawKey || '').trim().toUpperCase();
  const match = cleaned.match(/^PSPRO-([A-Z0-9]{6})-([A-F0-9]{8})$/);
  if (!match || !secret) return false;
  const expected = await computeLicenseSignature(match[1], secret);
  // Constant-time string comparison
  if (expected.length !== match[2].length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i += 1) {
    diff |= expected.charCodeAt(i) ^ match[2].charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Deterministically derive a valid signed Pro license key from a paid Stripe Checkout Session ID.
 * Enables stateless, instant self-serve fulfillment at /claim?session_id={CHECKOUT_SESSION_ID}.
 */
export async function deriveSessionLicenseKey(sessionId, secret) {
  const cleanedId = String(sessionId || '').trim();
  if (!cleanedId || !secret) {
    throw new Error('Both sessionId and secret are required');
  }
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(String(secret)),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const digest = new Uint8Array(
    await crypto.subtle.sign('HMAC', key, enc.encode(`SESSION:${cleanedId}`))
  );
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let segment = '';
  for (let i = 0; i < 6; i += 1) {
    segment += alphabet[digest[i] % alphabet.length];
  }
  const sig = await computeLicenseSignature(segment, secret);
  return `PSPRO-${segment}-${sig}`;
}
