import {
  PILLAR_META,
  evaluateAudit,
  generateAgencyPitch,
  compareAudits,
  buildMarkdownSummary,
  buildProspectCsv,
  buildStandaloneHtmlReport
} from './audit-core.js';

let audits = [];
let activeAudit = null;
let compareAudit = null;
let activeFilter = 'all';
let brandProfile = {
  name: '',
  senderName: '',
  tagline: 'Website, AI Search (GEO) & WCAG Audit Report',
  accentColor: '#D9480F',
  ctaLabel: 'Book a 48-Hour Fix Sprint',
  ctaUrl: '',
  contactEmail: '',
  executiveNote: '',
  logoDataUrl: ''
};
let proState = { active: false, key: '', plan: 'free' };

const $ = (id) => document.getElementById(id);

function showToast(msg) {
  const el = $('toast-region');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => { el.hidden = true; }, 3000);
}

function downloadBlob(content, filename, mimeType) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function getSampleTelemetry() {
  return {
    source: 'sample',
    auditedAt: new Date().toISOString(),
    url: 'https://acme-roofing-demo.example/',
    title: 'Home',
    metaDescription: '',
    canonical: '',
    robotsMeta: '',
    ogTitle: 'Acme Roofing',
    ogDescription: '',
    ogImage: '',
    viewportMeta: 'width=device-width, initial-scale=1',
    htmlLang: 'en',
    hasFavicon: true,
    h1Count: 1,
    h1Text: 'Welcome to Acme Roofing & Exterior Solutions',
    h2h3Count: 4,
    skippedHeadingLevels: 2,
    totalImages: 14,
    imagesMissingAlt: 6,
    unsizedImages: 9,
    lazyAboveFoldImages: 1,
    unlazyOffscreenImages: 7,
    internalLinks: 18,
    externalLinks: 4,
    emptyOrDeadLinks: 2,
    unsafeTargetBlankLinks: 2,
    hasTelLink: true,
    hasMailtoLink: false,
    hasBookingOrContactLink: true,
    hasPrivacyPolicyLink: false,
    hasSkipLink: false,
    robotsTxt: 'User-agent: GPTBot\nDisallow: /\nUser-agent: PerplexityBot\nDisallow: /\nUser-agent: *\nAllow: /',
    llmsTxtPresent: false,
    llmsTxtLength: 0,
    sitemapPresent: false,
    schemaTypes: [],
    invalidSchemaCount: 0,
    landmarks: { header: true, nav: true, main: false, article: false, footer: true },
    wordCount: 285,
    entityTrustSignals: 2,
    socialProofSignals: 1,
    domNodes: 1640,
    ttfbMs: 890,
    fcpMs: 2450,
    domReadyMs: 2600,
    renderBlockingScripts: 3,
    thirdPartyScripts: 11,
    totalTransferKb: 3120,
    analyticsDetected: [],
    aboveFoldCtaFound: false,
    primaryCtaText: '',
    formCount: 1,
    maxFormFields: 8,
    unlabeledFormInputs: 4,
    unnamedInteractiveElements: 3,
    untitledIframes: 1,
    mixedContentCount: 0,
    horizontalOverflow: false,
    overflowPx: 0,
    bodyFontSizePx: 14,
    bodyContrastRatio: 3.4
  };
}

function populateBrandForm() {
  $('brand-name').value = brandProfile.name || '';
  $('brand-sender').value = brandProfile.senderName || '';
  $('brand-tagline').value = brandProfile.tagline || 'Website, AI Search (GEO) & WCAG Audit Report';
  $('brand-color').value = /^#[0-9A-Fa-f]{6}$/.test(brandProfile.accentColor || '') ? brandProfile.accentColor : '#D9480F';
  $('brand-email').value = brandProfile.contactEmail || '';
  $('brand-cta-label').value = brandProfile.ctaLabel || 'Book a 48-Hour Fix Sprint';
  $('brand-cta-url').value = brandProfile.ctaUrl || '';
  $('brand-note').value = brandProfile.executiveNote || '';
  $('clear-logo-btn').hidden = !brandProfile.logoDataUrl;
}

function populateSelectors() {
  const auditSel = $('audit-selector');
  const compSel = $('compare-selector');
  auditSel.replaceChildren();
  compSel.replaceChildren();

  const noneOpt = document.createElement('option');
  noneOpt.value = '';
  noneOpt.textContent = 'None (Single Report)';
  compSel.appendChild(noneOpt);

  for (const r of audits) {
    const label = `${r.domain} · ${r.overallScore}/100 (${new Date(r.auditedAt).toLocaleDateString('en-US')})`;
    const opt = document.createElement('option');
    opt.value = r.id;
    opt.textContent = label;
    auditSel.appendChild(opt);

    if (!activeAudit || r.id !== activeAudit.id) {
      const cOpt = document.createElement('option');
      cOpt.value = r.id;
      cOpt.textContent = `Baseline: ${label}`;
      compSel.appendChild(cOpt);
    }
  }

  if (activeAudit) auditSel.value = activeAudit.id;
  if (compareAudit) compSel.value = compareAudit.id;
}

function renderDossier() {
  if (!activeAudit) {
    $('empty-state').hidden = false;
    $('dossier').hidden = true;
    return;
  }

  $('empty-state').hidden = true;
  $('dossier').hidden = false;

  const isPro = Boolean(proState.active);
  const accent = /^#[0-9A-Fa-f]{6}$/.test(brandProfile.accentColor || '') ? brandProfile.accentColor : '#D9480F';
  document.documentElement.style.setProperty('--accent', accent);

  $('studio-plan-pill').textContent = isPro ? 'PRO ACTIVE' : 'FREE TIER';
  $('studio-plan-pill').classList.toggle('is-pro', isPro);
  $('open-pro-dialog-btn').textContent = isPro ? 'Pro License' : 'Unlock Pro';
  $('watermark-badge').hidden = isPro;

  const displayBrand = brandProfile.name?.trim() || 'PitchScope';
  $('doc-brand-name').textContent = displayBrand;
  $('doc-tagline').textContent = brandProfile.tagline?.trim() || 'Website, AI Search (GEO) & WCAG Audit Report';
  if (brandProfile.logoDataUrl) {
    $('doc-logo').src = brandProfile.logoDataUrl;
    $('doc-logo').hidden = false;
  } else {
    $('doc-logo').hidden = true;
  }

  $('doc-domain').textContent = activeAudit.domain;
  $('doc-meta-line').textContent = `${activeAudit.url} · Audited ${new Date(activeAudit.auditedAt).toLocaleString('en-US')}`;
  $('doc-score').textContent = String(activeAudit.overallScore);
  $('doc-grade').textContent = `GRADE ${activeAudit.overallGrade}`;
  $('doc-counts').textContent = `${activeAudit.counts.pass}/${activeAudit.counts.total} PASS`;

  $('doc-exec-note').textContent = brandProfile.executiveNote?.trim()
    || `Automated 42-point technical SEO, AI search (GEO), performance, conversion, and WCAG 2.2 accessibility diagnostic for ${activeAudit.domain}. Findings below are prioritized by search visibility and lead-conversion impact.`;

  // Diff panel
  if (compareAudit && compareAudit.id !== activeAudit.id) {
    const diff = compareAudits(compareAudit, activeAudit);
    $('diff-section').hidden = false;
    const sign = diff.scoreDelta >= 0 ? '+' : '';
    $('diff-summary').textContent = `Baseline (${new Date(diff.beforeDate).toLocaleDateString('en-US')}): ${diff.beforeScore}/100 → Current (${new Date(diff.afterDate).toLocaleDateString('en-US')}): ${diff.afterScore}/100 (${sign}${diff.scoreDelta} pts)`;

    const dp = $('diff-pillars');
    dp.replaceChildren();
    for (const p of Object.values(diff.pillarDeltas)) {
      const tag = document.createElement('span');
      tag.className = 'diff-pill';
      const pSign = p.delta >= 0 ? '+' : '';
      tag.textContent = `${p.label}: ${p.before} → ${p.after} (${pSign}${p.delta})`;
      dp.appendChild(tag);
    }

    $('diff-resolved').textContent = `Resolved checks (${diff.resolved.length}): ${diff.resolved.length ? diff.resolved.map((r) => r.title).join(' · ') : 'None yet'}`;
  } else {
    $('diff-section').hidden = true;
  }

  // Pillar cards
  const pGrid = $('doc-pillars');
  pGrid.replaceChildren();
  for (const p of Object.values(activeAudit.pillars)) {
    const card = document.createElement('div');
    card.className = 'pillar-card';

    const top = document.createElement('div');
    top.className = 'pillar-top';
    const name = document.createElement('span');
    name.textContent = p.label;
    const grade = document.createElement('span');
    grade.className = 'pillar-grade';
    grade.textContent = p.grade;
    top.append(name, grade);

    const score = document.createElement('div');
    score.className = 'pillar-score';
    score.textContent = `${p.score}/100`;

    const track = document.createElement('div');
    track.className = 'bar-track';
    const fill = document.createElement('div');
    fill.className = 'bar-fill';
    fill.style.width = `${p.score}%`;
    track.appendChild(fill);

    const meta = document.createElement('div');
    meta.className = 'pillar-meta';
    meta.textContent = `${p.passed} pass · ${p.warned} warn · ${p.failed} fail`;

    card.append(top, score, track, meta);
    pGrid.appendChild(card);
  }

  // Quick Wins
  const qwGrid = $('doc-quickwins');
  qwGrid.replaceChildren();
  const qws = activeAudit.quickWins || [];
  $('doc-qw-count').textContent = `${qws.length} PRIORITY ITEM(S)`;
  if (!qws.length) {
    const p = document.createElement('p');
    p.textContent = 'All 42 automated checks passed.';
    qwGrid.appendChild(p);
  } else {
    qws.forEach((q, idx) => {
      const card = document.createElement('div');
      card.className = 'qw-card';

      const head = document.createElement('div');
      head.className = 'qw-head';

      const num = document.createElement('span');
      num.className = 'label-mono';
      num.textContent = `0${idx + 1}`;

      const badge = document.createElement('span');
      badge.className = `badge badge-${q.status}`;
      badge.textContent = q.status.toUpperCase();

      const sev = document.createElement('span');
      sev.className = 'label-mono';
      sev.textContent = `${q.severity.toUpperCase()} PRIORITY`;

      const h3 = document.createElement('h3');
      h3.textContent = q.title;

      head.append(num, badge, sev, h3);

      const p1 = document.createElement('p');
      const s1 = document.createElement('strong');
      s1.textContent = 'Observed: ';
      p1.append(s1, document.createTextNode(q.observed));

      const p2 = document.createElement('p');
      const s2 = document.createElement('strong');
      s2.textContent = 'Recommended Fix: ';
      p2.append(s2, document.createTextNode(q.recommendation));

      const p3 = document.createElement('p');
      const s3 = document.createElement('strong');
      s3.textContent = 'Business Impact: ';
      p3.append(s3, document.createTextNode(q.businessImpact));

      card.append(head, p1, p2, p3);
      qwGrid.appendChild(card);
    });
  }

  // Full 42-check ledger
  renderChecksTable();

  // CTA & Footer
  const ctaBtn = $('doc-cta-btn');
  ctaBtn.textContent = (isPro && brandProfile.ctaLabel?.trim()) ? brandProfile.ctaLabel.trim() : 'Review Findings & Remediation Plan';
  const safeCtaHref = (isPro && /^https?:|^mailto:/i.test(brandProfile.ctaUrl || ''))
    ? brandProfile.ctaUrl.trim()
    : 'https://pitchscope.louis-gilson.workers.dev';
  ctaBtn.href = safeCtaHref;

  $('doc-footer-left').textContent = isPro
    ? `Prepared exclusively by ${displayBrand}${brandProfile.contactEmail ? ` · ${brandProfile.contactEmail}` : ''}`
    : 'Generated by PitchScope (Free Preview) — Upgrade to Pro for watermark-free white-label client exports';
  $('doc-footer-right').textContent = `Audit ID: ${activeAudit.id}`;

  // Pitch email
  const pitch = generateAgencyPitch(activeAudit, brandProfile);
  $('pitch-subject').value = pitch.subject;
  $('pitch-body').value = pitch.body;
}

function renderChecksTable() {
  const tbody = $('doc-checks-body');
  tbody.replaceChildren();
  const list = (activeAudit?.checks || []).filter((c) => activeFilter === 'all' || c.status === activeFilter);
  for (const c of list) {
    const tr = document.createElement('tr');

    const tdStatus = document.createElement('td');
    const badge = document.createElement('span');
    badge.className = `badge badge-${c.status}`;
    badge.textContent = c.status.toUpperCase();
    tdStatus.appendChild(badge);

    const tdTitle = document.createElement('td');
    const strong = document.createElement('strong');
    strong.textContent = c.title;
    const sub = document.createElement('div');
    sub.className = 'sub-pillar';
    sub.textContent = PILLAR_META[c.pillar]?.label || c.pillar;
    tdTitle.append(strong, sub);

    const tdObs = document.createElement('td');
    tdObs.textContent = c.observed;

    const tdRec = document.createElement('td');
    tdRec.textContent = c.recommendation;

    tr.append(tdStatus, tdTitle, tdObs, tdRec);
    tbody.appendChild(tr);
  }
}

async function init() {
  const stored = await chrome.storage.local.get(['pitchscopeAudits', 'pitchscopeBrand', 'pitchscopePro', 'pitchscopeLastId']);
  audits = Array.isArray(stored.pitchscopeAudits) ? stored.pitchscopeAudits : [];
  if (stored.pitchscopeBrand) brandProfile = { ...brandProfile, ...stored.pitchscopeBrand };
  if (stored.pitchscopePro) proState = stored.pitchscopePro;

  const params = new URLSearchParams(window.location.search);
  const requestedId = params.get('id') || stored.pitchscopeLastId;
  activeAudit = audits.find((a) => a.id === requestedId) || audits[0] || null;

  populateBrandForm();
  populateSelectors();
  renderDossier();

  // Event listeners
  $('audit-selector').addEventListener('change', (e) => {
    activeAudit = audits.find((a) => a.id === e.target.value) || null;
    if (compareAudit && activeAudit && compareAudit.id === activeAudit.id) compareAudit = null;
    populateSelectors();
    renderDossier();
  });

  $('compare-selector').addEventListener('change', (e) => {
    if (e.target.value && !proState.active) {
      e.target.value = '';
      $('pro-dialog').showModal();
      showToast('Before/After Progress Comparison is a Pro feature.');
      return;
    }
    compareAudit = audits.find((a) => a.id === e.target.value) || null;
    renderDossier();
  });

  $('brand-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    brandProfile = {
      ...brandProfile,
      name: $('brand-name').value.trim(),
      senderName: $('brand-sender').value.trim(),
      tagline: $('brand-tagline').value.trim() || 'Website, AI Search (GEO) & WCAG Audit Report',
      accentColor: $('brand-color').value,
      contactEmail: $('brand-email').value.trim(),
      ctaLabel: $('brand-cta-label').value.trim(),
      ctaUrl: $('brand-cta-url').value.trim(),
      executiveNote: $('brand-note').value.trim()
    };
    await chrome.storage.local.set({ pitchscopeBrand: brandProfile });
    renderDossier();
    showToast('Agency brand profile saved locally.');
  });

  $('brand-logo').addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 512 * 1024) {
      showToast('Please pick a logo image under 512 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      brandProfile.logoDataUrl = String(reader.result || '');
      $('clear-logo-btn').hidden = false;
      await chrome.storage.local.set({ pitchscopeBrand: brandProfile });
      renderDossier();
      showToast('Agency logo updated.');
    };
    reader.readAsDataURL(file);
  });

  $('clear-logo-btn').addEventListener('click', async () => {
    brandProfile.logoDataUrl = '';
    $('brand-logo').value = '';
    $('clear-logo-btn').hidden = true;
    await chrome.storage.local.set({ pitchscopeBrand: brandProfile });
    renderDossier();
    showToast('Agency logo removed.');
  });

  document.querySelectorAll('.filter-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-chip').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      activeFilter = btn.dataset.filter || 'all';
      renderChecksTable();
    });
  });

  $('print-pdf-btn').addEventListener('click', () => {
    if (!activeAudit) return;
    window.print();
  });

  $('download-html-btn').addEventListener('click', () => {
    if (!activeAudit) return;
    const diff = (compareAudit && proState.active) ? compareAudits(compareAudit, activeAudit) : null;
    const html = buildStandaloneHtmlReport(activeAudit, { ...brandProfile, isPro: proState.active }, diff);
    const slug = activeAudit.domain.replace(/[^a-z0-9.-]/gi, '-');
    downloadBlob(html, `${slug}-audit-report.html`, 'text/html;charset=utf-8');
    showToast(proState.active ? 'White-label HTML report downloaded.' : 'Standalone HTML report downloaded.');
  });

  $('export-csv-btn').addEventListener('click', () => {
    if (!audits.length) return;
    if (!proState.active) {
      $('pro-dialog').showModal();
      showToast('Bulk CRM Prospect CSV export unlocks with PitchScope Pro.');
      return;
    }
    const csv = buildProspectCsv(audits, brandProfile);
    downloadBlob(csv, `pitchscope-prospects-${new Date().toISOString().slice(0, 10)}.csv`, 'text/csv;charset=utf-8');
    showToast(`Exported ${audits.length} audited prospect(s) to CSV.`);
  });

  $('copy-pitch-full').addEventListener('click', async () => {
    const full = `Subject: ${$('pitch-subject').value}\n\n${$('pitch-body').value}`;
    await navigator.clipboard.writeText(full);
    showToast('Full cold pitch email copied to clipboard.');
  });

  $('copy-md-full').addEventListener('click', async () => {
    if (!activeAudit) return;
    const md = buildMarkdownSummary(activeAudit, { ...brandProfile, isPro: proState.active });
    await navigator.clipboard.writeText(md);
    showToast('Markdown audit summary copied.');
  });

  $('load-sample-btn').addEventListener('click', async () => {
    const sample = evaluateAudit(getSampleTelemetry());
    audits = [sample, ...audits];
    activeAudit = sample;
    await chrome.storage.local.set({ pitchscopeAudits: audits, pitchscopeLastId: sample.id });
    populateSelectors();
    renderDossier();
    showToast('Sample agency audit loaded.');
  });

  $('clear-all-btn').addEventListener('click', async () => {
    await chrome.storage.local.set({ pitchscopeAudits: [], pitchscopeLastId: '' });
    audits = [];
    activeAudit = null;
    compareAudit = null;
    populateSelectors();
    renderDossier();
    showToast('All local saved audits cleared.');
  });

  $('open-pro-dialog-btn').addEventListener('click', () => {
    $('pro-dialog').showModal();
  });

  $('close-pro-dialog').addEventListener('click', () => {
    $('pro-dialog').close();
  });

  $('license-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const key = $('license-key-input').value.trim();
    const fb = $('license-feedback');
    fb.textContent = 'Verifying license key...';
    const res = await chrome.runtime.sendMessage({ type: 'VERIFY_LICENSE', key });
    if (res?.valid) {
      proState = res.pro;
      fb.textContent = 'Pro activated! White-label exports and CRM CSV are now unlocked.';
      renderDossier();
      showToast('PitchScope Pro unlocked!');
      setTimeout(() => $('pro-dialog').close(), 900);
    } else {
      fb.textContent = res?.error || 'Invalid license key.';
    }
  });
}

init();
