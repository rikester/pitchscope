import { evaluateAudit, buildMarkdownSummary, generateAgencyPitch } from './audit-core.js';
import { collectPageTelemetry } from './collector.js';

const MAX_FREE_AUDITS = 5;
const MAX_PRO_AUDITS = 150;

let latestReport = null;
let cachedBrand = {};
let cachedPro = { active: false };

const els = {
  planBadge: document.getElementById('plan-badge'),
  targetDomain: document.getElementById('target-domain'),
  rescanBtn: document.getElementById('rescan-btn'),
  statusRegion: document.getElementById('status-region'),
  loadingView: document.getElementById('loading-view'),
  errorView: document.getElementById('error-view'),
  errorMessage: document.getElementById('error-message'),
  resultsView: document.getElementById('results-view'),
  overallScore: document.getElementById('overall-score'),
  overallGrade: document.getElementById('overall-grade'),
  countPass: document.getElementById('count-pass'),
  countWarn: document.getElementById('count-warn'),
  countFail: document.getElementById('count-fail'),
  scoreCaption: document.getElementById('score-caption'),
  pillarList: document.getElementById('pillar-list'),
  quickwinsList: document.getElementById('quickwins-list'),
  qwCount: document.getElementById('qw-count'),
  openStudioBtn: document.getElementById('open-studio-btn'),
  openStudioFooter: document.getElementById('open-studio-footer'),
  openHistoryFromErr: document.getElementById('open-history-from-err'),
  copyPitchBtn: document.getElementById('copy-pitch-btn'),
  copyMdBtn: document.getElementById('copy-md-btn'),
  savedCount: document.getElementById('saved-count'),
  upgradeLink: document.getElementById('upgrade-link')
};

function flashStatus(msg) {
  els.statusRegion.textContent = msg;
  els.statusRegion.hidden = false;
  clearTimeout(flashStatus._t);
  flashStatus._t = setTimeout(() => {
    els.statusRegion.hidden = true;
  }, 2600);
}

function showError(msg) {
  els.loadingView.hidden = true;
  els.resultsView.hidden = true;
  els.errorMessage.textContent = msg;
  els.errorView.hidden = false;
}

function renderReport(report) {
  els.loadingView.hidden = true;
  els.errorView.hidden = true;
  els.resultsView.hidden = false;

  els.targetDomain.textContent = report.domain;
  els.overallScore.textContent = String(report.overallScore);
  els.overallGrade.textContent = `GRADE ${report.overallGrade}`;
  els.countPass.textContent = `${report.counts.pass} PASS`;
  els.countWarn.textContent = `${report.counts.warn} WARN`;
  els.countFail.textContent = `${report.counts.fail} FAIL`;

  const topFailCount = report.counts.fail + report.counts.warn;
  els.scoreCaption.textContent = topFailCount > 0
    ? `${topFailCount} actionable improvement(s) found across 42 checks.`
    : 'All 42 automated checks passed cleanly.';

  // Pillars
  els.pillarList.replaceChildren();
  for (const pillar of Object.values(report.pillars)) {
    const row = document.createElement('div');
    row.className = 'pillar-row';

    const left = document.createElement('div');
    const lbl = document.createElement('div');
    lbl.className = 'pillar-label';
    lbl.textContent = pillar.label;

    const track = document.createElement('div');
    track.className = 'bar-track';
    const fill = document.createElement('div');
    fill.className = `bar-fill ${pillar.score >= 82 ? 'high' : pillar.score >= 62 ? 'mid' : 'low'}`;
    fill.style.width = `${pillar.score}%`;
    track.appendChild(fill);

    left.append(lbl, track);

    const val = document.createElement('div');
    val.className = 'pillar-val';
    val.textContent = `${pillar.score}`;

    row.append(left, val);
    els.pillarList.appendChild(row);
  }

  // Top 3 Quick Wins
  els.quickwinsList.replaceChildren();
  const top3 = (report.quickWins || []).slice(0, 3);
  els.qwCount.textContent = top3.length ? `TOP ${top3.length}` : 'CLEAN';
  if (!top3.length) {
    const li = document.createElement('li');
    li.className = 'qw-row';
    li.textContent = 'No failing checks — ready for executive report export.';
    els.quickwinsList.appendChild(li);
  } else {
    for (const q of top3) {
      const li = document.createElement('li');
      li.className = 'qw-row';

      const top = document.createElement('div');
      top.className = 'qw-top';

      const chip = document.createElement('span');
      chip.className = `chip chip-${q.status}`;
      chip.textContent = q.status.toUpperCase();

      const title = document.createElement('span');
      title.className = 'qw-title';
      title.textContent = q.title;

      top.append(chip, title);

      const obs = document.createElement('div');
      obs.className = 'qw-obs';
      obs.textContent = q.observed;

      li.append(top, obs);
      els.quickwinsList.appendChild(li);
    }
  }
}

async function saveAudit(report) {
  const { pitchscopeAudits = [] } = await chrome.storage.local.get('pitchscopeAudits');
  const limit = cachedPro.active ? MAX_PRO_AUDITS : MAX_FREE_AUDITS;
  const updated = [report, ...pitchscopeAudits].slice(0, limit);
  await chrome.storage.local.set({ pitchscopeAudits: updated, pitchscopeLastId: report.id });
  els.savedCount.textContent = String(updated.length);
}

async function runActiveTabAudit() {
  els.loadingView.hidden = false;
  els.errorView.hidden = true;
  els.resultsView.hidden = true;
  els.targetDomain.textContent = 'Scanning active tab...';

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.id) {
      showError('No active browser tab detected.');
      return;
    }

    if (tab.url && !/^https?:\/\//i.test(tab.url)) {
      els.targetDomain.textContent = 'Restricted browser page';
      showError('Chrome restricts extensions from auditing internal browser pages (chrome://, edge://, store pages). Switch to any http:// or https:// website tab and re-scan.');
      return;
    }

    const injected = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: collectPageTelemetry
    });

    const telemetry = injected?.[0]?.result;
    if (!telemetry) {
      showError('Could not inspect this tab. Make sure it is a loaded http:// or https:// webpage.');
      return;
    }

    const report = evaluateAudit(telemetry);
    latestReport = report;
    await saveAudit(report);
    renderReport(report);
  } catch (err) {
    els.targetDomain.textContent = 'Page cannot be scripted';
    showError(err?.message || 'Switch to any standard website tab and click Re-scan.');
  }
}

async function openStudio(auditId) {
  await chrome.runtime.sendMessage({
    type: 'OPEN_REPORT_STUDIO',
    auditId: auditId || latestReport?.id || ''
  });
}

async function init() {
  const stored = await chrome.storage.local.get(['pitchscopeBrand', 'pitchscopePro', 'pitchscopeAudits']);
  cachedBrand = stored.pitchscopeBrand || {};
  cachedPro = stored.pitchscopePro || { active: false };
  const audits = Array.isArray(stored.pitchscopeAudits) ? stored.pitchscopeAudits : [];
  els.savedCount.textContent = String(audits.length);

  if (cachedPro.active) {
    els.planBadge.textContent = 'PRO';
    els.planBadge.classList.add('is-pro');
    els.upgradeLink.textContent = 'Pro Active';
  }

  els.rescanBtn.addEventListener('click', () => { runActiveTabAudit(); });
  els.openStudioBtn.addEventListener('click', () => { openStudio(latestReport?.id); });
  els.openStudioFooter.addEventListener('click', () => { openStudio(latestReport?.id); });
  els.openHistoryFromErr.addEventListener('click', () => { openStudio(''); });

  els.copyPitchBtn.addEventListener('click', async () => {
    if (!latestReport) return;
    const pitch = generateAgencyPitch(latestReport, cachedBrand);
    await navigator.clipboard.writeText(`Subject: ${pitch.subject}\n\n${pitch.body}`);
    flashStatus('Personalized pitch email copied to clipboard.');
  });

  els.copyMdBtn.addEventListener('click', async () => {
    if (!latestReport) return;
    const md = buildMarkdownSummary(latestReport, { ...cachedBrand, isPro: cachedPro.active });
    await navigator.clipboard.writeText(md);
    flashStatus('Markdown audit summary copied to clipboard.');
  });

  await runActiveTabAudit();
}

init();
