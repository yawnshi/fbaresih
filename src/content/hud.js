(function (root) {
  'use strict';

  const HUD_ROOT_ID = 'fb-cleaner-root';

  const HUD_STYLES = `
    :host {
      all: initial;
      position: fixed;
      right: 16px;
      bottom: 16px;
      z-index: 2147483647;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #f1f5f9;
      font-size: 13px;
      line-height: 1.4;
    }
    * { box-sizing: border-box; }
    .hidden { display: none !important; }
    .pill {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      background: #0f172a;
      color: #f8fafc;
      border: 1px solid rgba(148, 163, 184, 0.25);
      border-radius: 999px;
      padding: 8px 14px;
      cursor: pointer;
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45);
      font-weight: 600;
      font-size: 12px;
    }
    .pill:hover { border-color: rgba(56, 189, 248, 0.6); }
    .dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #64748b;
      flex-shrink: 0;
    }
    .dot.running { background: #22c55e; }
    .dot.paused { background: #f59e0b; }
    .dot.error, .dot.rate_limited { background: #ef4444; }
    .dot.completed { background: #38bdf8; }

    .panel {
      width: 340px;
      max-height: 82vh;
      display: flex;
      flex-direction: column;
      background: #0f172a;
      border: 1px solid rgba(148, 163, 184, 0.22);
      border-radius: 14px;
      box-shadow: 0 18px 48px rgba(0, 0, 0, 0.55);
      overflow: hidden;
    }
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 10px 12px;
      background: linear-gradient(135deg, #1d4ed8 0%, #0d9488 100%);
      color: #fff;
    }
    .header-title {
      display: flex;
      align-items: center;
      gap: 8px;
      font-weight: 700;
      font-size: 13px;
    }
    .header-actions {
      display: flex;
      gap: 4px;
    }
    .icon-btn {
      background: rgba(15, 23, 42, 0.28);
      color: #fff;
      border: 1px solid rgba(255, 255, 255, 0.18);
      border-radius: 6px;
      padding: 3px 7px;
      cursor: pointer;
      font-size: 12px;
      line-height: 1.2;
    }
    .icon-btn:hover { background: rgba(15, 23, 42, 0.5); }

    .body {
      padding: 12px;
      display: flex;
      flex-direction: column;
      gap: 10px;
      overflow-y: auto;
    }
    .row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 3px 8px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 600;
      background: rgba(148, 163, 184, 0.16);
      color: #e2e8f0;
    }
    .badge.ok { background: rgba(16, 185, 129, 0.18); color: #6ee7b7; }
    .badge.warn { background: rgba(245, 158, 11, 0.18); color: #fcd34d; }
    .badge.danger { background: rgba(239, 68, 68, 0.2); color: #fca5a5; }

    .warning-box {
      background: rgba(245, 158, 11, 0.12);
      border: 1px solid rgba(245, 158, 11, 0.35);
      color: #fde68a;
      border-radius: 8px;
      padding: 8px 10px;
      font-size: 12px;
    }
    .quick-links {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      margin-top: 6px;
    }
    .field {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .field label {
      font-size: 11px;
      color: #94a3b8;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    select {
      width: 100%;
      background: #1e293b;
      color: #f8fafc;
      border: 1px solid rgba(148, 163, 184, 0.25);
      border-radius: 8px;
      padding: 7px 9px;
      font-size: 12px;
    }
    .mode-toggle {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 10px;
      border-radius: 8px;
      background: #1e293b;
      border: 1px solid rgba(148, 163, 184, 0.2);
      cursor: pointer;
    }
    .mode-toggle.live {
      border-color: rgba(239, 68, 68, 0.55);
      background: rgba(127, 29, 29, 0.28);
    }
    .mode-toggle.dry {
      border-color: rgba(245, 158, 11, 0.45);
      background: rgba(120, 53, 15, 0.22);
    }
    .controls {
      display: flex;
      gap: 6px;
    }
    .btn {
      flex: 1;
      border: 1px solid transparent;
      border-radius: 8px;
      padding: 8px 10px;
      font-weight: 600;
      font-size: 12px;
      cursor: pointer;
      color: #fff;
      background: #2563eb;
    }
    .btn:hover:not(:disabled) { filter: brightness(1.08); }
    .btn:disabled { opacity: 0.45; cursor: not-allowed; }
    .btn.secondary {
      background: #1e293b;
      border-color: rgba(148, 163, 184, 0.28);
      color: #e2e8f0;
    }
    .btn.danger { background: #dc2626; }
    .btn.warn { background: #d97706; }
    .btn.small {
      flex: 0 0 auto;
      padding: 5px 8px;
      font-size: 11px;
    }

    .stats {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 6px;
    }
    .stat {
      background: #1e293b;
      border: 1px solid rgba(148, 163, 184, 0.16);
      border-radius: 8px;
      padding: 6px 8px;
      text-align: center;
    }
    .stat-val {
      font-size: 16px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      color: #f8fafc;
    }
    .stat-lbl {
      font-size: 10px;
      color: #94a3b8;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }

    .status-line {
      font-size: 12px;
      color: #cbd5e1;
      background: rgba(30, 41, 59, 0.7);
      border-radius: 8px;
      padding: 7px 9px;
      word-break: break-word;
    }

    .kept-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      padding: 6px 9px;
      border-radius: 8px;
      background: rgba(16, 185, 129, 0.14);
      border: 1px solid rgba(52, 211, 153, 0.35);
      color: #a7f3d0;
      font-size: 11px;
      font-weight: 600;
    }

    .log-list {
      max-height: 170px;
      overflow-y: auto;
      background: #020617;
      border: 1px solid rgba(148, 163, 184, 0.18);
      border-radius: 8px;
      padding: 6px;
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 11px;
    }
    .log-entry {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 6px;
      padding: 4px 5px;
      border-radius: 4px;
      background: rgba(30, 41, 59, 0.65);
      color: #cbd5e1;
      word-break: break-word;
    }
    .log-entry.clickable {
      cursor: pointer;
    }
    .log-entry.clickable:hover {
      background: rgba(51, 65, 85, 0.9);
    }
    .log-text {
      flex: 1;
      min-width: 0;
    }
    .keep-btn {
      flex-shrink: 0;
      border: 1px solid rgba(148, 163, 184, 0.35);
      border-radius: 999px;
      padding: 2px 7px;
      font-size: 10px;
      font-weight: 700;
      font-family: system-ui, -apple-system, sans-serif;
      cursor: pointer;
      background: #0f172a;
      color: #e2e8f0;
    }
    .keep-btn:hover {
      border-color: #38bdf8;
    }
    .keep-btn.kept {
      background: #059669;
      border-color: #34d399;
      color: #ffffff;
    }
    .log-entry.cleaned { border-left: 3px solid #22c55e; }
    .log-entry.dry_run { border-left: 3px solid #f59e0b; }
    .log-entry.skipped { border-left: 3px solid #64748b; }
    .log-entry.error, .log-entry.rate_limited { border-left: 3px solid #ef4444; color: #fecaca; }

    .footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 8px 12px;
      border-top: 1px solid rgba(148, 163, 184, 0.16);
      background: #0b1220;
    }
  `;

  function createHud(callbacks) {
    let hostEl = document.getElementById(HUD_ROOT_ID);
    if (hostEl) hostEl.remove();

    hostEl = document.createElement('div');
    hostEl.id = HUD_ROOT_ID;
    const shadow = hostEl.attachShadow({ mode: 'open' });

    const styleEl = document.createElement('style');
    styleEl.textContent = HUD_STYLES;
    shadow.appendChild(styleEl);

    const container = document.createElement('div');
    container.innerHTML = `
      <button type="button" class="pill hidden" id="fbc-pill" aria-label="Expand FBaresih">
        <span class="dot" id="fbc-pill-dot"></span>
        <span id="fbc-pill-text">FBaresih</span>
      </button>
      <div class="panel" id="fbc-panel">
        <div class="header">
          <div class="header-title">
            <span class="dot" id="fbc-head-dot"></span>
            <span>FBaresih</span>
          </div>
          <div class="header-actions">
            <button type="button" class="icon-btn" id="fbc-collapse" title="Collapse">_</button>
            <button type="button" class="icon-btn" id="fbc-hide" title="Hide panel">x</button>
          </div>
        </div>
        <div class="body">
          <div class="row">
            <span class="badge" id="fbc-page-badge">Detecting page...</span>
            <span class="badge" id="fbc-mode-badge">DRY RUN</span>
          </div>
          <div class="warning-box hidden" id="fbc-warning">
            <div id="fbc-warning-text"></div>
            <div class="quick-links">
              <button type="button" class="btn secondary small" id="fbc-go-activity">Activity Log (Bulk)</button>
              <button type="button" class="btn secondary small" id="fbc-go-profile">My Profile</button>
            </div>
          </div>
          <div class="field">
            <label for="fbc-strategy">Cleanup Strategy</label>
            <select id="fbc-strategy">
              <option value="trash_delete">Move to Trash / Delete (+ Hide/Untag fallback)</option>
              <option value="archive">Move to Archive (+ Hide/Untag fallback)</option>
              <option value="hide_untag">Hide from Profile / Remove Tag only</option>
            </select>
          </div>
          <label class="mode-toggle dry" id="fbc-dry-wrap">
            <span>
              <strong id="fbc-dry-title">Dry Run Mode (Safe)</strong><br />
              <span style="font-size:11px;color:#cbd5e1;" id="fbc-dry-sub">Scans posts without deleting</span>
            </span>
            <input type="checkbox" id="fbc-dry-toggle" checked />
          </label>
          <div class="controls">
            <button type="button" class="btn" id="fbc-start">Start Dry Run</button>
            <button type="button" class="btn warn hidden" id="fbc-pause">Pause</button>
            <button type="button" class="btn danger hidden" id="fbc-stop">Stop</button>
          </div>
          <div class="stats">
            <div class="stat">
              <div class="stat-val" id="fbc-stat-cleaned">0</div>
              <div class="stat-lbl" id="fbc-stat-cleaned-lbl">Matched</div>
            </div>
            <div class="stat">
              <div class="stat-val" id="fbc-stat-skipped">0</div>
              <div class="stat-lbl">Skipped</div>
            </div>
            <div class="stat">
              <div class="stat-val" id="fbc-stat-errors">0</div>
              <div class="stat-lbl">Errors</div>
            </div>
          </div>
          <div class="status-line" id="fbc-status">Ready.</div>
          <div class="kept-bar hidden" id="fbc-kept-bar">
            <span id="fbc-kept-count">Kept on wall: 0</span>
            <button type="button" class="btn secondary small" id="fbc-clear-kept">Clear</button>
          </div>
          <div class="log-list" id="fbc-logs">
            <div class="log-entry">No actions yet.</div>
          </div>
        </div>
        <div class="footer">
          <button type="button" class="btn secondary small" id="fbc-export">Export JSON</button>
          <button type="button" class="btn secondary small" id="fbc-reset-logs">Reset Logs</button>
          <button type="button" class="btn secondary small" id="fbc-options">Options</button>
        </div>
      </div>
    `;
    shadow.appendChild(container);
    document.documentElement.appendChild(hostEl);

    const el = {
      pill: shadow.getElementById('fbc-pill'),
      pillDot: shadow.getElementById('fbc-pill-dot'),
      pillText: shadow.getElementById('fbc-pill-text'),
      panel: shadow.getElementById('fbc-panel'),
      headDot: shadow.getElementById('fbc-head-dot'),
      collapse: shadow.getElementById('fbc-collapse'),
      hide: shadow.getElementById('fbc-hide'),
      pageBadge: shadow.getElementById('fbc-page-badge'),
      modeBadge: shadow.getElementById('fbc-mode-badge'),
      warning: shadow.getElementById('fbc-warning'),
      warningText: shadow.getElementById('fbc-warning-text'),
      goActivity: shadow.getElementById('fbc-go-activity'),
      goProfile: shadow.getElementById('fbc-go-profile'),
      strategy: shadow.getElementById('fbc-strategy'),
      dryWrap: shadow.getElementById('fbc-dry-wrap'),
      dryTitle: shadow.getElementById('fbc-dry-title'),
      drySub: shadow.getElementById('fbc-dry-sub'),
      dryToggle: shadow.getElementById('fbc-dry-toggle'),
      start: shadow.getElementById('fbc-start'),
      pause: shadow.getElementById('fbc-pause'),
      stop: shadow.getElementById('fbc-stop'),
      statCleaned: shadow.getElementById('fbc-stat-cleaned'),
      statCleanedLbl: shadow.getElementById('fbc-stat-cleaned-lbl'),
      statSkipped: shadow.getElementById('fbc-stat-skipped'),
      statErrors: shadow.getElementById('fbc-stat-errors'),
      status: shadow.getElementById('fbc-status'),
      keptBar: shadow.getElementById('fbc-kept-bar'),
      keptCount: shadow.getElementById('fbc-kept-count'),
      clearKeptBtn: shadow.getElementById('fbc-clear-kept'),
      logs: shadow.getElementById('fbc-logs'),
      exportBtn: shadow.getElementById('fbc-export'),
      resetLogsBtn: shadow.getElementById('fbc-reset-logs'),
      optionsBtn: shadow.getElementById('fbc-options'),
    };

    let visible = true;
    let collapsed = true; // Start compact as a floating pill so it doesn't obscure Facebook UI
    let liveConfirmPending = false;
    let currentSettings = { strategy: 'trash_delete', dryRun: true, excludedPosts: [] };
    let currentPageInfo = { canRun: false, pageType: 'other_fb', warning: '' };
    let currentSnapshot = {
      state: 'idle',
      statusMessage: 'Ready',
      counters: { processed: 0, dryRunMatched: 0, skipped: 0, errors: 0 },
    };
    const recentLogs = [];

    function syncVisibility() {
      if (!visible) {
        hostEl.style.display = 'none';
        return;
      }
      hostEl.style.display = 'block';
      el.pill.classList.toggle('hidden', !collapsed);
      el.panel.classList.toggle('hidden', collapsed);
    }

    function pageLabel(pageType) {
      if (pageType === 'activity_log') return 'Activity Log (Bulk)';
      if (pageType === 'activity_log_comments') return 'Activity Log (Comments — Blocked)';
      if (pageType === 'manage_posts_modal') return 'Manage Posts Modal';
      if (pageType === 'profile_own') return 'My Profile Posts';
      if (pageType === 'profile_override') return 'Profile (Override)';
      if (pageType === 'profile_unverified') return 'Unverified Profile';
      return 'Not on Profile / Activity Log';
    }

    function render() {
      syncVisibility();

      const state = currentSnapshot.state || 'idle';
      const isRunning = state === 'running';
      const isPaused = state === 'paused';
      const isBusy = isRunning || isPaused || state === 'stopping';
      const isDry = Boolean(currentSettings.dryRun);

      el.pillDot.className = `dot ${state}`;
      el.headDot.className = `dot ${state}`;

      const countVal = isDry
        ? currentSnapshot.counters.dryRunMatched || 0
        : currentSnapshot.counters.processed || 0;
      el.pillText.textContent = isBusy
        ? `FBaresih · ${state.toUpperCase()} (${countVal})`
        : 'FBaresih';

      el.pageBadge.textContent = pageLabel(currentPageInfo.pageType);
      el.pageBadge.className = `badge ${currentPageInfo.canRun ? 'ok' : 'warn'}`;

      el.modeBadge.textContent = isDry ? 'DRY RUN' : 'LIVE MODE';
      el.modeBadge.className = `badge ${isDry ? 'warn' : 'danger'}`;

      if (!currentPageInfo.canRun || currentPageInfo.warning) {
        el.warning.classList.remove('hidden');
        el.warningText.textContent =
          currentPageInfo.warning || 'Open your Profile or Activity Log to start.';
      } else {
        el.warning.classList.add('hidden');
      }

      el.strategy.value = currentSettings.strategy || 'trash_delete';
      el.strategy.disabled = isBusy;
      el.dryToggle.checked = isDry;
      el.dryToggle.disabled = isBusy;
      el.dryWrap.className = `mode-toggle ${isDry ? 'dry' : 'live'}`;
      el.dryTitle.textContent = isDry ? 'Dry Run Mode (Safe)' : 'Live Cleanup Mode';
      el.drySub.textContent = isDry
        ? 'Scans posts without deleting'
        : 'Will actually remove/hide posts';

      if (isBusy) {
        el.start.classList.add('hidden');
        el.pause.classList.remove('hidden');
        el.stop.classList.remove('hidden');
        el.pause.textContent = isPaused ? 'Resume' : 'Pause';
      } else {
        el.start.classList.remove('hidden');
        el.pause.classList.add('hidden');
        el.stop.classList.add('hidden');
        el.start.disabled = !currentPageInfo.canRun;
        if (isDry) {
          el.start.className = 'btn';
          el.start.textContent = 'Start Dry Run';
        } else if (liveConfirmPending) {
          el.start.className = 'btn danger';
          el.start.textContent = 'Click Again to Confirm Live Delete';
        } else {
          el.start.className = 'btn danger';
          el.start.textContent = 'Start Live Cleanup';
        }
      }

      el.statCleaned.textContent = String(countVal);
      el.statCleanedLbl.textContent = isDry ? 'Dry Match' : 'Cleaned';
      el.statSkipped.textContent = String(currentSnapshot.counters.skipped || 0);
      el.statErrors.textContent = String(currentSnapshot.counters.errors || 0);
      el.status.textContent = currentSnapshot.statusMessage || 'Ready.';

      const keptList = Array.isArray(currentSettings.excludedPosts)
        ? currentSettings.excludedPosts
        : [];
      if (keptList.length > 0) {
        el.keptBar.classList.remove('hidden');
        el.keptCount.textContent = `Kept on wall: ${keptList.length} post${keptList.length === 1 ? '' : 's'}`;
      } else {
        el.keptBar.classList.add('hidden');
      }
      renderLogs();
    }

    function isEntryExcluded(entry) {
      const list = Array.isArray(currentSettings.excludedPosts)
        ? currentSettings.excludedPosts
        : [];
      if (!entry || list.length === 0) return false;
      for (const saved of list) {
        if (!saved) continue;
        if (entry.postKey && saved.key && entry.postKey === saved.key) return true;
        if (entry.postId && saved.postId && entry.postId === saved.postId) return true;
        if (entry.fingerprint && saved.fingerprint && entry.fingerprint === saved.fingerprint) return true;
      }
      return false;
    }

    function renderLogs() {
      el.logs.innerHTML = '';
      if (recentLogs.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'log-entry';
        empty.textContent = 'No actions yet.';
        el.logs.appendChild(empty);
        return;
      }

      for (const item of recentLogs) {
        const div = document.createElement('div');
        div.className = `log-entry ${item.outcome || ''}${item.postKey ? ' clickable' : ''}`;
        if (item.postKey) {
          div.title = 'Click to scroll to this post';
          div.addEventListener('click', () => {
            if (callbacks.onSelectLog) callbacks.onSelectLog(item);
          });
        }

        const textSpan = document.createElement('span');
        textSpan.className = 'log-text';
        const time = item.timestamp ? item.timestamp.slice(11, 19) : '';
        const countPart = item.count > 1 ? ` x${item.count}` : '';
        const detail = item.label || item.reason || item.category || '';
        const snippet = item.snippet ? ` — ${item.snippet.slice(0, 60)}` : '';
        textSpan.textContent = `[${time}] ${item.outcome}${countPart}: ${detail}${snippet}`;
        div.appendChild(textSpan);

        if (item.postKey && item.outcome !== 'cleaned') {
          const excluded = isEntryExcluded(item);
          const keepBtn = document.createElement('button');
          keepBtn.type = 'button';
          keepBtn.className = excluded ? 'keep-btn kept' : 'keep-btn';
          keepBtn.textContent = excluded ? 'Kept ✓' : 'Keep';
          keepBtn.title = excluded
            ? 'Protected from Live Cleanup (click to un-exclude)'
            : 'Exclude this post from Live Cleanup';
          keepBtn.addEventListener('click', (event) => {
            event.stopPropagation();
            if (callbacks.onToggleExclude) {
              callbacks.onToggleExclude({
                postKey: item.postKey,
                postId: item.postId || '',
                fingerprint: item.fingerprint || '',
                snippet: item.snippet || '',
              });
            }
          });
          div.appendChild(keepBtn);
        }

        el.logs.appendChild(div);
      }
    }

    function addLogEntry(entry) {
      recentLogs.unshift(entry);
      if (recentLogs.length > 100) recentLogs.pop();
      renderLogs();
    }

    el.pill.addEventListener('click', () => {
      collapsed = false;
      render();
    });
    el.collapse.addEventListener('click', () => {
      collapsed = true;
      render();
    });
    el.hide.addEventListener('click', () => {
      visible = false;
      render();
    });
    el.goActivity.addEventListener('click', () => {
      if (callbacks.onNavigate) callbacks.onNavigate('activityLogPosts');
    });
    el.goProfile.addEventListener('click', () => {
      if (callbacks.onNavigate) callbacks.onNavigate('profile');
    });
    el.strategy.addEventListener('change', () => {
      liveConfirmPending = false;
      if (callbacks.onSettingsChange) {
        callbacks.onSettingsChange({ strategy: el.strategy.value });
      }
    });
    el.dryToggle.addEventListener('change', () => {
      liveConfirmPending = false;
      if (callbacks.onSettingsChange) {
        callbacks.onSettingsChange({ dryRun: el.dryToggle.checked });
      }
    });
    el.start.addEventListener('click', () => {
      if (!currentPageInfo.canRun) return;
      if (!currentSettings.dryRun && !liveConfirmPending) {
        liveConfirmPending = true;
        render();
        return;
      }
      liveConfirmPending = false;
      if (callbacks.onStart) callbacks.onStart();
    });
    el.pause.addEventListener('click', () => {
      if (currentSnapshot.state === 'paused') {
        if (callbacks.onResume) callbacks.onResume();
      } else {
        if (callbacks.onPause) callbacks.onPause();
      }
    });
    el.stop.addEventListener('click', () => {
      liveConfirmPending = false;
      if (callbacks.onStop) callbacks.onStop();
    });
    el.clearKeptBtn.addEventListener('click', () => {
      if (callbacks.onClearExcluded) callbacks.onClearExcluded();
    });
    el.exportBtn.addEventListener('click', () => {
      if (callbacks.onExport) callbacks.onExport();
    });
    el.resetLogsBtn.addEventListener('click', () => {
      if (callbacks.onResetLogs) callbacks.onResetLogs();
    });
    el.optionsBtn.addEventListener('click', () => {
      if (callbacks.onOpenOptions) callbacks.onOpenOptions();
    });

    render();

    function clearLogs() {
      recentLogs.length = 0;
      el.logs.innerHTML = '<div class="log-entry">No actions yet.</div>';
      el.status.textContent = 'Logs cleared.';
    }

    return {
      updatePageInfo(info) {
        currentPageInfo = info || currentPageInfo;
        render();
      },
      updateSettings(next) {
        currentSettings = { ...currentSettings, ...(next || {}) };
        liveConfirmPending = false;
        render();
      },
      updateState(snapshot) {
        currentSnapshot = snapshot || currentSnapshot;
        render();
      },
      addLogEntry,
      clearLogs,
      setStatus(message) {
        el.status.textContent = message || 'Ready.';
      },
      show(expand = true) {
        visible = true;
        if (expand) collapsed = false;
        render();
      },
      toggle() {
        if (!visible) {
          visible = true;
          collapsed = false;
        } else if (collapsed) {
          collapsed = false;
        } else {
          visible = false;
        }
        render();
      },
      isVisible() {
        return visible;
      },
    };
  }

  const api = {
    HUD_ROOT_ID,
    createHud,
  };

  root.FBCleaner = root.FBCleaner || {};
  root.FBCleaner.hud = api;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : self);
