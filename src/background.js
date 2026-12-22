'use strict';

importScripts('shared/labels.js', 'shared/settings.js', 'shared/page-detector.js');

const { settings: settingsApi, pageDetector } = self.FBCleaner;

chrome.runtime.onInstalled.addListener(async () => {
  try {
    const existing = await chrome.storage.local.get(settingsApi.STORAGE_KEYS.SETTINGS);
    if (!existing[settingsApi.STORAGE_KEYS.SETTINGS]) {
      await settingsApi.saveSettings(settingsApi.DEFAULT_SETTINGS);
    }
  } catch (err) {
    console.error('FBaresih init failed:', err);
  }
});

async function handleUpdateBadge(message, sender) {
  const tabId = sender && sender.tab ? sender.tab.id : undefined;
  const state = message.state || 'idle';
  const count = Number(message.count) || 0;

  let text = '';
  let color = '#64748b';

  if (state === 'running') {
    text = count > 0 ? String(Math.min(count, 9999)) : message.dryRun ? 'DRY' : 'RUN';
    color = message.dryRun ? '#d97706' : '#dc2626';
  } else if (state === 'paused') {
    text = 'II';
    color = '#d97706';
  } else if (state === 'completed') {
    text = count > 0 ? String(Math.min(count, 9999)) : 'OK';
    color = '#059669';
  } else if (state === 'rate_limited' || state === 'error') {
    text = '!';
    color = '#dc2626';
  }

  const badgeTarget = tabId !== undefined ? { tabId, text } : { text };
  const colorTarget = tabId !== undefined ? { tabId, color } : { color };
  await chrome.action.setBadgeText(badgeTarget);
  if (text) {
    await chrome.action.setBadgeBackgroundColor(colorTarget);
  }
}

async function handleOpenFbPage(message, sender) {
  const targetUrl = pageDetector.QUICK_URLS[message.urlKey];
  if (!targetUrl) {
    return { ok: false, error: 'Unknown target URL key' };
  }

  let activeTab = sender && sender.tab ? sender.tab : null;
  if (!activeTab) {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    activeTab = tabs[0] || null;
  }

  if (activeTab && activeTab.id !== undefined && activeTab.url) {
    const pageInfo = pageDetector.detectPage(activeTab.url);
    if (pageInfo.isFacebook) {
      await chrome.tabs.update(activeTab.id, { url: targetUrl });
      return { ok: true, tabId: activeTab.id, reused: true };
    }
  }

  const created = await chrome.tabs.create({ url: targetUrl });
  return { ok: true, tabId: created.id, reused: false };
}

async function handleBroadcastToFbTabs(type) {
  const tabs = await chrome.tabs.query({
    url: ['https://www.facebook.com/*', 'https://web.facebook.com/*'],
  });
  for (const tab of tabs) {
    if (tab.id === undefined) continue;
    try {
      await chrome.tabs.sendMessage(tab.id, { type });
    } catch (_err) {
      // Tab may not have content script loaded yet
    }
  }
  return { ok: true, notified: tabs.length };
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message.type !== 'string') return false;

  if (message.type === 'UPDATE_BADGE') {
    (async () => {
      try {
        await handleUpdateBadge(message, sender);
        sendResponse({ ok: true });
      } catch (err) {
        sendResponse({ ok: false, error: err && err.message ? err.message : 'Badge update failed' });
      }
    })();
    return true;
  }

  if (message.type === 'OPEN_FB_PAGE') {
    (async () => {
      try {
        const result = await handleOpenFbPage(message, sender);
        sendResponse(result);
      } catch (err) {
        sendResponse({ ok: false, error: err && err.message ? err.message : 'Navigation failed' });
      }
    })();
    return true;
  }

  if (message.type === 'OPEN_OPTIONS') {
    (async () => {
      try {
        await chrome.runtime.openOptionsPage();
        sendResponse({ ok: true });
      } catch (err) {
        sendResponse({ ok: false, error: err && err.message ? err.message : 'Open options failed' });
      }
    })();
    return true;
  }

  if (message.type === 'BROADCAST_SETTINGS') {
    (async () => {
      try {
        const result = await handleBroadcastToFbTabs('SETTINGS_UPDATED');
        sendResponse(result);
      } catch (err) {
        sendResponse({ ok: false, error: err && err.message ? err.message : 'Broadcast failed' });
      }
    })();
    return true;
  }

  if (message.type === 'BROADCAST_RESET_LOGS') {
    (async () => {
      try {
        const result = await handleBroadcastToFbTabs('RESET_LOGS');
        sendResponse(result);
      } catch (err) {
        sendResponse({ ok: false, error: err && err.message ? err.message : 'Broadcast failed' });
      }
    })();
    return true;
  }

  return false;
});
