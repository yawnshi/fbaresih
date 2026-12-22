(function () {
  'use strict';

  const { settings: settingsApi, pageDetector } = globalThis.FBCleaner;

  const el = {
    modeBadge: document.getElementById('popup-mode-badge'),
    pageBadge: document.getElementById('popup-page-badge'),
    warning: document.getElementById('popup-warning'),
    stats: document.getElementById('popup-stats'),
    statCleaned: document.getElementById('stat-cleaned'),
    statCleanedLbl: document.getElementById('stat-cleaned-lbl'),
    statSkipped: document.getElementById('stat-skipped'),
    statErrors: document.getElementById('stat-errors'),
    fbControls: document.getElementById('popup-fb-controls'),
    runControls: document.getElementById('popup-run-controls'),
    btnToggleHud: document.getElementById('btn-toggle-hud'),
    btnPause: document.getElementById('btn-pause'),
    btnStop: document.getElementById('btn-stop'),
    navActivityPosts: document.getElementById('nav-activity-posts'),
    navProfile: document.getElementById('nav-profile'),
    navTagged: document.getElementById('nav-tagged'),
    navTrash: document.getElementById('nav-trash'),
    btnOptions: document.getElementById('btn-options'),
  };

  let activeTabId = null;
  let lastState = 'idle';

  function pageLabel(pageType) {
    if (pageType === 'activity_log') return 'Activity Log';
    if (pageType === 'activity_log_comments') return 'Comments Log (Blocked)';
    if (pageType === 'manage_posts_modal') return 'Manage Posts';
    if (pageType === 'profile_own') return 'My Profile';
    if (pageType === 'profile_override') return 'Profile (Override)';
    if (pageType === 'profile_unverified') return 'Unverified Profile';
    if (pageType === 'other_fb') return 'Facebook (Other)';
    return 'Not on Facebook';
  }

  async function sendToActiveTab(message) {
    if (activeTabId === null) return null;
    try {
      return await chrome.tabs.sendMessage(activeTabId, message);
    } catch (_err) {
      return null;
    }
  }

  async function navigateTo(urlKey) {
    try {
      await chrome.runtime.sendMessage({ type: 'OPEN_FB_PAGE', urlKey });
      window.close();
    } catch (_err) {
      // Ignore errors
    }
  }

  async function refreshStatus() {
    const saved = await settingsApi.loadSettings();
    el.modeBadge.textContent = saved.dryRun ? 'DRY RUN' : 'LIVE MODE';
    el.modeBadge.className = `badge ${saved.dryRun ? 'warn' : 'danger'}`;

    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    const tab = tabs[0] || null;
    activeTabId = tab && tab.id !== undefined ? tab.id : null;

    const urlInfo = pageDetector.detectPage(tab && tab.url ? tab.url : '');
    if (!urlInfo.isFacebook) {
      el.pageBadge.textContent = 'Not on Facebook';
      el.pageBadge.className = 'badge warn';
      el.warning.textContent =
        'Open Activity Log (recommended for fast bulk cleanup) or your Facebook Profile to begin.';
      el.warning.classList.remove('hidden');
      el.stats.classList.add('hidden');
      el.fbControls.classList.add('hidden');
      el.runControls.classList.add('hidden');
      return;
    }

    const response = await sendToActiveTab({ type: 'GET_STATUS' });
    if (!response || !response.ok) {
      el.pageBadge.textContent = pageLabel(urlInfo.pageType);
      el.pageBadge.className = 'badge warn';
      el.warning.textContent =
        'Reload this Facebook tab once after installing the extension so the floating panel activates.';
      el.warning.classList.remove('hidden');
      el.fbControls.classList.add('hidden');
      el.runControls.classList.add('hidden');
      return;
    }

    const pageInfo = response.pageInfo || urlInfo;
    const stateObj = response.state || { state: 'idle', counters: {} };
    const isDry = Boolean(response.settings ? response.settings.dryRun : saved.dryRun);
    lastState = stateObj.state || 'idle';

    el.modeBadge.textContent = isDry ? 'DRY RUN' : 'LIVE MODE';
    el.modeBadge.className = `badge ${isDry ? 'warn' : 'danger'}`;

    el.pageBadge.textContent = pageLabel(pageInfo.pageType);
    el.pageBadge.className = `badge ${pageInfo.canRun ? 'ok' : 'warn'}`;

    if (pageInfo.warning) {
      el.warning.textContent = pageInfo.warning;
      el.warning.classList.remove('hidden');
    } else {
      el.warning.classList.add('hidden');
    }

    const c = stateObj.counters || {};
    el.statCleaned.textContent = String(isDry ? c.dryRunMatched || 0 : c.processed || 0);
    el.statCleanedLbl.textContent = isDry ? 'Dry Match' : 'Cleaned';
    el.statSkipped.textContent = String(c.skipped || 0);
    el.statErrors.textContent = String(c.errors || 0);

    el.stats.classList.remove('hidden');
    el.fbControls.classList.remove('hidden');

    const busy = lastState === 'running' || lastState === 'paused';
    el.runControls.classList.toggle('hidden', !busy);
    el.btnPause.textContent = lastState === 'paused' ? 'Resume' : 'Pause';
  }

  el.btnToggleHud.addEventListener('click', async () => {
    await sendToActiveTab({ type: 'TOGGLE_HUD' });
    window.close();
  });

  el.btnPause.addEventListener('click', async () => {
    await sendToActiveTab({ type: lastState === 'paused' ? 'RESUME' : 'PAUSE' });
    await refreshStatus();
  });

  el.btnStop.addEventListener('click', async () => {
    await sendToActiveTab({ type: 'STOP' });
    await refreshStatus();
  });

  el.navActivityPosts.addEventListener('click', () => navigateTo('activityLogPosts'));
  el.navProfile.addEventListener('click', () => navigateTo('profile'));
  el.navTagged.addEventListener('click', () => navigateTo('activityLogTagged'));
  el.navTrash.addEventListener('click', () => navigateTo('activityLogTrash'));
  el.btnOptions.addEventListener('click', async () => {
    await chrome.runtime.openOptionsPage();
  });

  refreshStatus();
})();
