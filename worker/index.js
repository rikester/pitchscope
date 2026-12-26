import { evaluateAudit } from '../extension/src/audit-core.js';
import {
  validatePublicUrl,
  extractTelemetryFromHtml,
  verifySignedLicenseKey,
  deriveSessionLicenseKey
} from './audit-html.js';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...CORS_HEADERS
    }
  });
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 6000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      redirect: 'follow',
      ...options,
      signal: controller.signal,
      headers: {
        'User-Agent': 'PitchScopeAuditBot/1.0 (+https://pitchscope.louis-gilson.workers.dev)',
        Accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8',
        ...(options.headers || {})
      }
    });
  } finally {
    clearTimeout(timer);
  }
}

async function safeFetchAuxiliaryText(url, timeoutMs = 3000) {
  try {
    const res = await fetchWithTimeout(url, { method: 'GET' }, timeoutMs);
    if (!res.ok) return '';
    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (ct.includes('text/html')) return '';
    const text = await res.text();
    return text.slice(0, 60000);
  } catch {
    return '';
  }
}

async function safeCheckSitemap(url, timeoutMs = 2500) {
  try {
    const res = await fetchWithTimeout(url, { method: 'HEAD' }, timeoutMs);
    return res.ok;
  } catch {
    return false;
  }
}

async function handleAudit(request, env) {
  let rawUrl = '';
  if (request.method === 'GET') {
    rawUrl = new URL(request.url).searchParams.get('url') || '';
  } else if (request.method === 'POST') {
    try {
      const body = await request.json();
      rawUrl = body?.url || '';
    } catch {
      return jsonResponse({ ok: false, error: 'Invalid JSON request body.' }, 400);
    }
  } else {
    return jsonResponse({ ok: false, error: 'Method not allowed.' }, 405);
  }

  const check = validatePublicUrl(rawUrl);
  if (!check.ok) {
    return jsonResponse({ ok: false, error: check.error }, 400);
  }

  const selfOrigin = new URL(request.url).origin;
  const isSelfAudit = check.origin === selfOrigin;

  const startedAt = Date.now();
  let pageRes;
  try {
    pageRes = isSelfAudit
      ? await env.ASSETS.fetch(new Request(check.url, { method: 'GET' }))
      : await fetchWithTimeout(check.url, { method: 'GET' }, 8000);
  } catch {
    return jsonResponse({
      ok: false,
      error: 'Target website timed out or refused remote connection. Use the PitchScope browser extension to audit sites behind bot shields or logins.'
    }, 502);
  }

  const ttfbMs = Math.max(1, Date.now() - startedAt);
  if (!pageRes.ok) {
    return jsonResponse({
      ok: false,
      error: `Target website returned HTTP ${pageRes.status}. Use the PitchScope browser extension to audit protected pages directly in your browser.`
    }, 502);
  }

  const contentType = (pageRes.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
    return jsonResponse({ ok: false, error: 'Target URL did not return an HTML webpage.' }, 400);
  }

  const finalUrl = pageRes.url || check.url;
  const finalValidation = validatePublicUrl(finalUrl);
  if (!finalValidation.ok) {
    return jsonResponse({ ok: false, error: 'Redirect target is not a public website.' }, 400);
  }

  const rawHtml = (await pageRes.text()).slice(0, 1_500_000);
  const headersObj = {};
  pageRes.headers.forEach((v, k) => { headersObj[k.toLowerCase()] = v; });
  if (isSelfAudit) {
    headersObj['strict-transport-security'] = 'max-age=31536000';
    headersObj['x-content-type-options'] = 'nosniff';
    headersObj['x-frame-options'] = 'SAMEORIGIN';
    headersObj['referrer-policy'] = 'strict-origin-when-cross-origin';
  }

  const fetchAuxText = async (path) => {
    if (isSelfAudit) {
      const r = await env.ASSETS.fetch(new Request(`${selfOrigin}${path}`, { method: 'GET' }));
      return r.ok ? (await r.text()).slice(0, 60000) : '';
    }
    return safeFetchAuxiliaryText(`${finalValidation.origin}${path}`);
  };

  const checkSitemap = async () => {
    if (isSelfAudit) {
      const r = await env.ASSETS.fetch(new Request(`${selfOrigin}/sitemap.xml`, { method: 'HEAD' }));
      return r.ok;
    }
    return safeCheckSitemap(`${finalValidation.origin}/sitemap.xml`);
  };

  const [robotsTxt, llmsTxt, sitemapPresent] = await Promise.all([
    fetchAuxText('/robots.txt'),
    fetchAuxText('/llms.txt'),
    checkSitemap()
  ]);

  const telemetry = extractTelemetryFromHtml({
    url: finalUrl,
    html: rawHtml,
    headers: headersObj,
    ttfbMs,
    robotsTxt,
    llmsTxt,
    sitemapPresent
  });

  const report = evaluateAudit(telemetry);
  return jsonResponse({ ok: true, report }, 200);
}

async function handleVerifyLicense(request, env) {
  if (request.method !== 'POST') {
    return jsonResponse({ ok: false, valid: false, error: 'Use POST to verify license keys.' }, 405);
  }
  let key = '';
  try {
    const body = await request.json();
    key = String(body?.key || '').trim().toUpperCase();
  } catch {
    return jsonResponse({ ok: false, valid: false, error: 'Invalid JSON body.' }, 400);
  }

  if (!key) {
    return jsonResponse({ ok: true, valid: false, error: 'License key is required.' }, 200);
  }

  // Optional Cloudflare KV lookup if bound later
  if (env.LICENSES) {
    const kvVal = await env.LICENSES.get(`lic:${key}`);
    if (kvVal) {
      return jsonResponse({ ok: true, valid: true, plan: 'founder-pro' }, 200);
    }
  }

  // Cryptographic HMAC-SHA256 verification using Wrangler secret
  if (env.LICENSE_SIGNING_SECRET) {
    const valid = await verifySignedLicenseKey(key, env.LICENSE_SIGNING_SECRET);
    if (valid) {
      return jsonResponse({ ok: true, valid: true, plan: 'founder-pro' }, 200);
    }
  }

  return jsonResponse({
    ok: true,
    valid: false,
    error: 'License key not recognized. Double-check your receipt email or grab a Pro Founder Pass.'
  }, 200);
}

async function handleClaimKey(request, env) {
  if (request.method !== 'GET') {
    return jsonResponse({ ok: false, error: 'Use GET with ?session_id=...' }, 405);
  }
  const sessionId = (new URL(request.url).searchParams.get('session_id') || '').trim();
  if (!/^cs_(live|test)_[A-Za-z0-9_]{10,120}$/.test(sessionId)) {
    return jsonResponse({ ok: false, error: 'Missing or invalid Stripe Checkout session_id.' }, 400);
  }
  if (!env.LICENSE_SIGNING_SECRET || !env.STRIPE_SECRET_KEY) {
    return jsonResponse({
      ok: false,
      manualFallback: true,
      error: 'Automatic instant key claim is finalizing setup. Forward your Stripe receipt to louis.gilson@gmail.com to receive your Pro Founder Pass key promptly.'
    }, 503);
  }

  let stripeRes;
  try {
    stripeRes = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`, {
      headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}` }
    });
  } catch {
    return jsonResponse({ ok: false, error: 'Could not reach Stripe to confirm payment. Refresh in a few seconds.' }, 502);
  }

  if (!stripeRes.ok) {
    return jsonResponse({ ok: false, error: 'Checkout session not found or expired.' }, 404);
  }

  const session = await stripeRes.json();
  if (session.payment_status !== 'paid') {
    return jsonResponse({ ok: false, error: `Payment is currently "${session.payment_status || 'pending'}". Refresh once payment settles.` }, 402);
  }

  const licenseKey = await deriveSessionLicenseKey(session.id, env.LICENSE_SIGNING_SECRET);
  return jsonResponse({
    ok: true,
    key: licenseKey,
    plan: 'founder-pro',
    email: session.customer_details?.email || ''
  }, 200);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS' && url.pathname.startsWith('/api/')) {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (url.pathname === '/api/audit') {
      return handleAudit(request, env);
    }

    if (url.pathname === '/api/verify-license') {
      return handleVerifyLicense(request, env);
    }

    if (url.pathname === '/api/claim-key') {
      return handleClaimKey(request, env);
    }

    if (url.pathname === '/api/health') {
      return jsonResponse({ ok: true, service: 'pitchscope', version: '1.0.0' }, 200);
    }

    const assetResponse = await env.ASSETS.fetch(request);
    const headers = new Headers(assetResponse.headers);
    headers.set('X-Content-Type-Options', 'nosniff');
    headers.set('X-Frame-Options', 'SAMEORIGIN');
    headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    return new Response(assetResponse.body, {
      status: assetResponse.status,
      statusText: assetResponse.statusText,
      headers
    });
  }
};
