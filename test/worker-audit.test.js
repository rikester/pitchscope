import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validatePublicUrl,
  extractTelemetryFromHtml,
  computeLicenseSignature,
  verifySignedLicenseKey,
  deriveSessionLicenseKey
} from '../worker/audit-html.js';
import { evaluateAudit } from '../extension/src/audit-core.js';

test('validatePublicUrl blocks SSRF private/loopback hosts and normalizes public URLs', () => {
  assert.equal(validatePublicUrl('http://localhost:8080').ok, false);
  assert.equal(validatePublicUrl('http://127.0.0.1/admin').ok, false);
  assert.equal(validatePublicUrl('http://169.254.169.254/latest/meta-data').ok, false);
  assert.equal(validatePublicUrl('http://192.168.1.1').ok, false);
  assert.equal(validatePublicUrl('http://10.0.0.1').ok, false);
  assert.equal(validatePublicUrl('http://[::1]/').ok, false);
  assert.equal(validatePublicUrl('file:///etc/passwd').ok, false);
  assert.equal(validatePublicUrl('https://user:pass@example.com').ok, false);

  const ok = validatePublicUrl('example.com/pricing');
  assert.equal(ok.ok, true);
  assert.equal(ok.url, 'https://example.com/pricing');
});

test('extractTelemetryFromHtml parses real HTML, JSON-LD, security headers, and scores cleanly', () => {
  const html = `<!DOCTYPE html>
  <html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Northwind SEO Studio — Technical Audits for Agencies</title>
    <meta name="description" content="Fast white-label technical SEO, AI search readiness, and conversion audits for independent agencies and freelancers.">
    <link rel="canonical" href="https://northwind.example/">
    <link rel="icon" href="/favicon.ico">
    <meta property="og:title" content="Northwind">
    <meta property="og:description" content="Technical Audits">
    <meta property="og:image" content="https://northwind.example/og.png">
    <script type="application/ld+json">{"@context":"https://schema.org","@type":"Organization","name":"Northwind"}</script>
  </head>
  <body>
    <a href="#main" class="skip-link">Skip to main content</a>
    <header><nav><a href="/about">About</a><a href="/contact">Contact</a></nav></header>
    <main id="main">
      <h1>White-label website audits in ten seconds</h1>
      <button type="button">Get Started Free</button>
      <h2>Why agencies use structured audits</h2>
      <p>${'Structured website diagnostics uncover high-value client work. '.repeat(55)}</p>
      <h3>Verified reviews and 30-day guarantee</h3>
      <p>Trusted by 120+ studios with a 4.9/5 rating and money-back guarantee. Contact hello@northwind.example.</p>
      <img src="/hero.png" alt="Audit preview" width="800" height="500">
    </main>
    <footer><a href="/privacy">Privacy Policy</a> © 2026 Northwind</footer>
  </body></html>`;

  const telemetry = extractTelemetryFromHtml({
    url: 'https://northwind.example/',
    html,
    headers: {
      'strict-transport-security': 'max-age=31536000',
      'content-security-policy': "default-src 'self'",
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'SAMEORIGIN',
      'referrer-policy': 'strict-origin-when-cross-origin'
    },
    ttfbMs: 210,
    robotsTxt: 'User-agent: *\nAllow: /\nSitemap: https://northwind.example/sitemap.xml',
    llmsTxt: '# Northwind\nTechnical SEO & GEO audits for agencies.',
    sitemapPresent: true
  });

  const report = evaluateAudit(telemetry);
  assert.equal(report.checks.length, 42);
  assert.ok(report.overallScore >= 85, `Expected high score, got ${report.overallScore}`);
  assert.ok(report.meta.schemaTypes.includes('Organization'));
  assert.equal(report.meta.llmsTxtPresent, true);
});

test('HMAC-SHA256 license key signing and verification round-trip', async () => {
  const secret = 'test-signing-secret-123';
  const sig = await computeLicenseSignature('ABC234', secret);
  const key = `PSPRO-ABC234-${sig}`;

  assert.equal(await verifySignedLicenseKey(key, secret), true);
  assert.equal(await verifySignedLicenseKey(key.toLowerCase(), secret), true);
  assert.equal(await verifySignedLicenseKey('PSPRO-ABC234-00000000', secret), false);
  assert.equal(await verifySignedLicenseKey(key, 'wrong-secret'), false);
  assert.equal(await verifySignedLicenseKey('NOT-A-KEY', secret), false);
});

test('deriveSessionLicenseKey produces deterministic, valid signed keys per Stripe session', async () => {
  const secret = 'test-signing-secret-123';
  const k1 = await deriveSessionLicenseKey('cs_live_a1B2c3D4e5F6g7H8', secret);
  const k2 = await deriveSessionLicenseKey('cs_live_a1B2c3D4e5F6g7H8', secret);
  const k3 = await deriveSessionLicenseKey('cs_live_OTHER_SESSION_99', secret);

  assert.equal(k1, k2);
  assert.notEqual(k1, k3);
  assert.match(k1, /^PSPRO-[A-Z0-9]{6}-[A-F0-9]{8}$/);
  assert.equal(await verifySignedLicenseKey(k1, secret), true);
});
