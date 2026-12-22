(function (root) {
  'use strict';

  if (root.__FB_CLEANER_CONTENT_LOADED__) return;
  root.__FB_CLEANER_CONTENT_LOADED__ = true;

  const { labels, settings: settingsApi, matcher, pageDetector, domActions, engine: engineApi, hud: hudApi } =
    root.FBCleaner;

  let currentSettings = settingsApi.sanitizeSettings(settingsApi.DEFAULT_SETTINGS);
  let lastUrl = window.location.href;
  let hud = null;
  let cleaner = null;

  function computePageInfo() {
    const labelSet = labels.getLabels(currentSettings.language, currentSettings.customLabels);
    const hints = domActions.detectDomHints(labelSet, currentSettings.allowForeignProfileOverride);
    return pageDetector.detectPage(window.location.href, hints);
  }

  async function notifyBadge(snapshot) {
    try {
      await chrome.runtime.sendMessage({
        type: 'UPDATE_BADGE',
        state: snapshot.state,
        dryRun: snapshot.dryRun,
        count: snapshot.dryRun ? snapshot.counters.dryRunMatched : snapshot.counters.processed,
      });
    } catch (_err) {
      // Service worker may be waking up or tab closing
    }
  }

  async function exportLogsToFile() {
    try {
      const logs = await settingsApi.loadAuditLogs();
      const json = settingsApi.formatLogsAsJson(logs);
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fbaresih-log-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (_err) {
      // Ignore export error
    }
  }

  function syncExcludedUi() {
    domActions.syncKeepBadges(currentSettings.excludedPosts, (meta, list) =>
      settingsApi.isPostExcluded(meta, list)
    );
  }

  async function handleToggleExclude(meta) {
    try {
      const result = await settingsApi.toggleExcludedPost(meta);
      currentSettings = result.settings;
      if (cleaner) cleaner.updateSettings(currentSettings);
      if (hud) hud.updateSettings(currentSettings);
      syncExcludedUi();
    } catch (_err) {
      // Ignore toggle errors
    }
  }

  async function handleClearExcluded() {
    try {
      currentSettings = await settingsApi.clearExcludedPosts();
      if (cleaner) cleaner.updateSettings(currentSettings);
      if (hud) hud.updateSettings(currentSettings);
      syncExcludedUi();
    } catch (_err) {
      // Ignore clear errors
    }
  }

  async function resetAllLogs() {
    try {
      await settingsApi.clearAuditLogs();
      if (hud) hud.clearLogs();
      if (cleaner) {
        cleaner.resetCounters();
        await notifyBadge(cleaner.getSnapshot());
      }
    } catch (_err) {
      // Ignore reset errors
    }
  }

  function refreshPageDetection() {
    const info = computePageInfo();
    if (hud) hud.updatePageInfo(info);
    return info;
  }

  function handleUrlChange() {
    const now = window.location.href;
    if (now === lastUrl) return;
    lastUrl = now;
    if (cleaner) {
      const snap = cleaner.getSnapshot();
      if (snap.state === 'running') {
        cleaner.pause();
        if (hud) {
          hud.addLogEntry({
            timestamp: new Date().toISOString(),
            outcome: 'skipped',
            reason: 'Paused automatically because page URL changed',
          });
        }
      }
    }
    setTimeout(refreshPageDetection, 700);
  }

  async function init() {
    currentSettings = await settingsApi.loadSettings();

    cleaner = engineApi.createCleanerEngine({
      dom: domActions,
      matcher,
      labels,
      settings: currentSettings,
      onStateChange: (snapshot) => {
        if (hud) hud.updateState(snapshot);
        notifyBadge(snapshot);
      },
      onLog: (entry) => {
        if (hud) hud.addLogEntry(entry);
        settingsApi.appendAuditLog(entry);
      },
      onPostInspected: (postEl, meta) => {
        domActions.attachKeepToggle(postEl, meta, {
          isExcluded: settingsApi.isPostExcluded(meta, currentSettings.excludedPosts),
          onToggle: handleToggleExclude,
        });
      },
    });

    hud = hudApi.createHud({
      onStart: async () => {
        const info = refreshPageDetection();
        if (!info.canRun || !info.recommendedEngine) return;
        await cleaner.start(info.recommendedEngine);
      },
      onPause: () => cleaner.pause(),
      onResume: () => cleaner.resume(),
      onStop: () => cleaner.stop(),
      onSettingsChange: async (partial) => {
        currentSettings = await settingsApi.saveSettings(partial);
        cleaner.updateSettings(currentSettings);
        hud.updateSettings(currentSettings);
        refreshPageDetection();
      },
      onNavigate: async (urlKey) => {
        try {
          await chrome.runtime.sendMessage({ type: 'OPEN_FB_PAGE', urlKey });
        } catch (_err) {
          const target = pageDetector.QUICK_URLS[urlKey];
          if (target) window.location.href = target;
        }
      },
      onExport: () => {
        exportLogsToFile();
      },
      onResetLogs: () => {
        resetAllLogs();
      },
      onToggleExclude: (meta) => {
        handleToggleExclude(meta);
      },
      onClearExcluded: () => {
        handleClearExcluded();
      },
      onSelectLog: (entry) => {
        const labelSet = labels.getLabels(currentSettings.language, currentSettings.customLabels);
        const found = domActions.scrollToPost(entry, labelSet, {
          onFlashEnd: syncExcludedUi,
        });
        if (hud) {
          hud.setStatus(
            found ? 'Scrolled to post.' : 'Post is no longer in the page DOM.'
          );
        }
      },
      onOpenOptions: async () => {
        try {
          await chrome.runtime.sendMessage({ type: 'OPEN_OPTIONS' });
        } catch (_err) {
          // Ignore if background unavailable
        }
      },
    });

    hud.updateSettings(currentSettings);
    refreshPageDetection();

    window.addEventListener('popstate', handleUrlChange);
    // Lightweight SPA URL + Manage Posts modal watcher
    setInterval(() => {
      handleUrlChange();
      if (cleaner && cleaner.getSnapshot().state === 'idle') {
        refreshPageDetection();
      }
    }, 2000);
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || typeof message.type !== 'string') return false;

    if (message.type === 'PING' || message.type === 'GET_STATUS') {
      const pageInfo = refreshPageDetection();
      sendResponse({
        ok: true,
        pageInfo,
        settings: currentSettings,
        state: cleaner ? cleaner.getSnapshot() : null,
        hudVisible: hud ? hud.isVisible() : false,
      });
      return false;
    }

    if (message.type === 'TOGGLE_HUD') {
      if (hud) hud.toggle();
      sendResponse({ ok: true, hudVisible: hud ? hud.isVisible() : false });
      return false;
    }

    if (message.type === 'SHOW_HUD') {
      if (hud) hud.show(true);
      sendResponse({ ok: true, hudVisible: true });
      return false;
    }

    if (message.type === 'START') {
      (async () => {
        try {
          const info = refreshPageDetection();
          if (!info.canRun || !info.recommendedEngine) {
            sendResponse({ ok: false, error: info.warning || 'Cannot run on this page.' });
            return;
          }
          if (hud) hud.show(true);
          cleaner.start(info.recommendedEngine);
          sendResponse({ ok: true, state: cleaner.getSnapshot() });
        } catch (err) {
          sendResponse({ ok: false, error: err && err.message ? err.message : 'Start failed' });
        }
      })();
      return true;
    }

    if (message.type === 'PAUSE') {
      if (cleaner) cleaner.pause();
      sendResponse({ ok: true, state: cleaner ? cleaner.getSnapshot() : null });
      return false;
    }

    if (message.type === 'RESUME') {
      if (cleaner) cleaner.resume();
      sendResponse({ ok: true, state: cleaner ? cleaner.getSnapshot() : null });
      return false;
    }

    if (message.type === 'STOP') {
      if (cleaner) cleaner.stop();
      sendResponse({ ok: true, state: cleaner ? cleaner.getSnapshot() : null });
      return false;
    }

    if (message.type === 'RESET_LOGS') {
      (async () => {
        try {
          await resetAllLogs();
          sendResponse({ ok: true });
        } catch (err) {
          sendResponse({ ok: false, error: err && err.message ? err.message : 'Reset failed' });
        }
      })();
      return true;
    }

    if (message.type === 'SETTINGS_UPDATED') {
      (async () => {
        try {
          currentSettings = await settingsApi.loadSettings();
          if (cleaner) cleaner.updateSettings(currentSettings);
          if (hud) hud.updateSettings(currentSettings);
          syncExcludedUi();
          refreshPageDetection();
          sendResponse({ ok: true });
        } catch (err) {
          sendResponse({ ok: false, error: err && err.message ? err.message : 'Reload failed' });
        }
      })();
      return true;
    }

    return false;
  });

  init();
})(typeof globalThis !== 'undefined' ? globalThis : self);
