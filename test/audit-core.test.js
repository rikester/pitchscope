import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateAudit,
  parseRobotsTxt,
  compareAudits,
  buildProspectCsv,
  escapeCsvCell,
  buildStandaloneHtmlReport,
  buildMarkdownSummary
} from '../extension/src/audit-core.js';

test('parseRobotsTxt detects blocked AI bots and sitemap declaration', () => {
  const txt = `
    # Test robots
    User-agent: GPTBot
    Disallow: /

    User-agent: PerplexityBot
    Disallow: /

    User-agent: *
    Allow: /

    Sitemap: https://example.com/sitemap.xml
  `;
  const res = parseRobotsTxt(txt);
  assert.equal(res.present, true);
  assert.equal(res.hasSitemap, true);
  assert.equal(res.disallowAll, false);
  assert.deepEqual(res.blockedAiBots, ['GPTBot', 'PerplexityBot']);
});

test('evaluateAudit produces 42 checks, valid scores, and pitch email', () => {
  const strongTelemetry = {
    url: 'https://goodagency.example/',
    title: 'Good Agency — B2B Web Design & Conversion Experts',
    metaDescription: 'We design high-converting B2B SaaS websites with technical SEO, AI search readiness, and sub-second page loads. Get a clear scope in 48 hours.',
    canonical: 'https://goodagency.example/',
    robotsMeta: 'index, follow',
    ogTitle: 'Good Agency',
    ogDescription: 'High-converting B2B web design',
    ogImage: 'https://goodagency.example/og.png',
    viewportMeta: 'width=device-width, initial-scale=1.0',
    htmlLang: 'en',
    hasFavicon: true,
    h1Count: 1,
    h1Text: 'High-converting B2B websites built in 14 days',
    h2h3Count: 6,
    skippedHeadingLevels: 0,
    totalImages: 4,
    imagesMissingAlt: 0,
    unsizedImages: 0,
    lazyAboveFoldImages: 0,
    unlazyOffscreenImages: 0,
    internalLinks: 12,
    externalLinks: 3,
    emptyOrDeadLinks: 0,
    unsafeTargetBlankLinks: 0,
    hasTelLink: true,
    hasMailtoLink: true,
    hasBookingOrContactLink: true,
    hasPrivacyPolicyLink: true,
    hasSkipLink: true,
    robotsTxt: 'User-agent: *\nAllow: /\nSitemap: https://goodagency.example/sitemap.xml',
    llmsTxtPresent: true,
    llmsTxtLength: 420,
    sitemapPresent: true,
    schemaTypes: ['Organization', 'FAQPage'],
    invalidSchemaCount: 0,
    landmarks: { header: true, nav: true, main: true, article: true, footer: true },
    wordCount: 650,
    entityTrustSignals: 4,
    socialProofSignals: 3,
    domNodes: 420,
    ttfbMs: 180,
    fcpMs: 740,
    renderBlockingScripts: 0,
    thirdPartyScripts: 2,
    totalTransferKb: 420,
    analyticsDetected: ['Plausible'],
    aboveFoldCtaFound: true,
    primaryCtaText: 'Get a Quote',
    formCount: 1,
    maxFormFields: 4,
    unlabeledFormInputs: 0,
    unnamedInteractiveElements: 0,
    untitledIframes: 0,
    mixedContentCount: 0,
    horizontalOverflow: false,
    bodyFontSizePx: 16,
    bodyContrastRatio: 11.4,
    securityHeadersScore: 5
  };

  const report = evaluateAudit(strongTelemetry);
  assert.equal(report.checks.length, 42);
  assert.equal(report.overallScore, 100);
  assert.equal(report.overallGrade, 'A+');
  assert.equal(report.counts.fail, 0);
  assert.match(report.pitch.subject, /goodagency\.example/);
});

test('evaluateAudit catches critical failures and ranks quickWins', () => {
  const broken = evaluateAudit({
    url: 'http://broken-site.example/',
    title: '',
    robotsMeta: 'noindex, nofollow',
    h1Count: 0,
    aboveFoldCtaFound: false,
    robotsTxt: 'User-agent: *\nDisallow: /',
    bodyContrastRatio: 2.1,
    unlabeledFormInputs: 5,
    domNodes: 3500
  });

  assert.equal(broken.checks.length, 42);
  assert.ok(broken.overallScore < 45);
  assert.equal(broken.overallGrade, 'F');
  assert.ok(broken.quickWins.length > 0);
  assert.equal(broken.quickWins[0].status, 'fail');
  assert.equal(broken.quickWins[0].severity, 'critical');
});

test('compareAudits tracks score delta and resolved checks', () => {
  const before = evaluateAudit({ url: 'https://client.example/', title: '', h1Count: 0, llmsTxtPresent: false });
  const after = evaluateAudit({
    url: 'https://client.example/',
    title: 'Client Plumbing — 24/7 Emergency Repairs & Service',
    h1Count: 1,
    h1Text: '24/7 Emergency Plumbing in Austin',
    llmsTxtPresent: true,
    llmsTxtLength: 300
  });
  const diff = compareAudits(before, after);
  assert.ok(diff.scoreDelta > 0);
  assert.ok(diff.resolved.some((r) => r.id === 'seo-title'));
  assert.ok(diff.resolved.some((r) => r.id === 'seo-h1'));
});

test('CSV export neutralizes formula injection and escapes quotes', () => {
  assert.equal(escapeCsvCell('=CMD()'), "'=CMD()");
  assert.equal(escapeCsvCell('+SUM(A1)'), "'+SUM(A1)");
  assert.equal(escapeCsvCell('Hello, "World"'), '"Hello, ""World"""');

  const rep = evaluateAudit({ url: 'https://demo.example/', title: '=MALICIOUS' });
  const csv = buildProspectCsv([rep], { name: 'Northwind' });
  assert.ok(csv.includes('Domain,URL,Overall Score'));
  assert.ok(csv.includes('demo.example'));
});

test('standalone HTML report escapes XSS and honors Pro white-label mode', () => {
  const rep = evaluateAudit({
    url: 'https://target.example/',
    title: '<script>alert(1)</script>'
  });
  const freeHtml = buildStandaloneHtmlReport(rep, { isPro: false, name: 'My Agency' });
  assert.ok(!freeHtml.includes('<script>alert(1)</script>'));
  assert.ok(freeHtml.includes('Generated by PitchScope'));

  const proHtml = buildStandaloneHtmlReport(rep, {
    isPro: true,
    name: 'Northwind Digital',
    accentColor: '#0F766E',
    ctaUrl: 'https://northwind.example/sprint'
  });
  assert.ok(proHtml.includes('Prepared exclusively by Northwind Digital'));
  assert.ok(!proHtml.includes('Upgrade to Pro at pitchscope'));

  const md = buildMarkdownSummary(rep, { isPro: true, name: 'Northwind Digital' });
  assert.ok(md.includes('Prepared by:** Northwind Digital'));
});
