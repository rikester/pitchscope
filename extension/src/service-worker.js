import { CHECKOUT_CONFIG } from './audit-core.js';

/**
 * PitchScope MV3 Service Worker
 * Ephemeral, stateless: all persisted data lives in chrome.storage.local.
 */

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason === 'install') {
    const existing = await chrome.storage.local.get(['pitchscopeBrand', 'pitchscopeAudits', 'pitchscopePro']);
    if (!existing.pitchscopeBrand) {
      await chrome.storage.local.set({
        pitchscopeBrand: {
          name: '',
          senderName: '',
          tagline: 'Website, AI Search (GEO) & WCAG Audit Report',
          accentColor: '#D9480F',
          ctaLabel: 'Book a 15-Minute Fix Sprint',
          ctaUrl: '',
          contactEmail: '',
          executiveNote: '',
          logoDataUrl: ''
        }
      });
    }
    if (!Array.isArray(existing.pitchscopeAudits)) {
      await chrome.storage.local.set({ pitchscopeAudits: [] });
    }
    if (!existing.pitchscopePro) {
      await chrome.storage.local.set({
        pitchscopePro: { active: false, key: '', plan: 'free', verifiedAt: null }
      });
    }
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || typeof message.type !== 'string') return false;

  if (message.type === 'OPEN_REPORT_STUDIO') {
    (async () => {
      try {
        const auditId = message.auditId ? `?id=${encodeURIComponent(message.auditId)}` : '';
        const url = chrome.runtime.getURL(`src/report.html${auditId}`);
        await chrome.tabs.create({ url });
        sendResponse({ ok: true });
      } catch (err) {
        sendResponse({ ok: false, error: err?.message || 'Unable to open report studio' });
      }
    })();
    return true;
  }

  if (message.type === 'VERIFY_LICENSE') {
    (async () => {
      const rawKey = String(message.key || '').trim().toUpperCase();
      if (!rawKey) {
        sendResponse({ ok: false, valid: false, error: 'Please enter a license key.' });
        return;
      }
      try {
        const res = await fetch(`${CHECKOUT_CONFIG.apiBase}/api/verify-license`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key: rawKey })
        });
        const data = await res.json();
        if (res.ok && data.valid) {
          const proState = {
            active: true,
            key: rawKey,
            plan: data.plan || 'pro',
            verifiedAt: new Date().toISOString()
          };
          await chrome.storage.local.set({ pitchscopePro: proState });
          sendResponse({ ok: true, valid: true, pro: proState });
        } else {
          sendResponse({ ok: true, valid: false, error: data.error || 'License key not recognized.' });
        }
      } catch {
        sendResponse({
          ok: false,
          valid: false,
          error: 'Could not reach license server. Check your internet connection and retry.'
        });
      }
    })();
    return true;
  }

  return false;
});
