(function () {
  'use strict';

  const { settings: settingsApi } = globalThis.FBCleaner;

  const form = document.getElementById('settings-form');
  const toastEl = document.getElementById('toast');

  const fields = {
    strategy: document.getElementById('strategy'),
    language: document.getElementById('language'),
    dryRun: document.getElementById('dryRun'),
    dryRunInspectMenus: document.getElementById('dryRunInspectMenus'),
    fallbackToArchive: document.getElementById('fallbackToArchive'),
    skipPinned: document.getElementById('skipPinned'),
    allowForeignProfileOverride: document.getElementById('allowForeignProfileOverride'),
    minDelayMs: document.getElementById('minDelayMs'),
    maxDelayMs: document.getElementById('maxDelayMs'),
    batchSize: document.getElementById('batchSize'),
    cooldownEvery: document.getElementById('cooldownEvery'),
    cooldownSeconds: document.getElementById('cooldownSeconds'),
    maxActions: document.getElementById('maxActions'),
    maxEmptyScrolls: document.getElementById('maxEmptyScrolls'),
    maxConsecutiveErrors: document.getElementById('maxConsecutiveErrors'),
    excludeKeywords: document.getElementById('excludeKeywords'),
    customTrash: document.getElementById('customTrash'),
    customDelete: document.getElementById('customDelete'),
    customHide: document.getElementById('customHide'),
    customUntag: document.getElementById('customUntag'),
    customArchive: document.getElementById('customArchive'),
    customConfirm: document.getElementById('customConfirm'),
  };

  const logEls = {
    cleaned: document.getElementById('log-stat-cleaned'),
    dry: document.getElementById('log-stat-dry'),
    skipped: document.getElementById('log-stat-skipped'),
    tbody: document.getElementById('logs-tbody'),
    exportJson: document.getElementById('btn-export-json'),
    exportCsv: document.getElementById('btn-export-csv'),
    clearLogs: document.getElementById('btn-clear-logs'),
    resetBtn: document.getElementById('btn-reset'),
  };

  const keptEls = {
    countBadge: document.getElementById('kept-count-badge'),
    clearBtn: document.getElementById('btn-clear-kept'),
    tbody: document.getElementById('kept-tbody'),
  };

  let toastTimer = null;

  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.add('hidden');
    }, 2600);
  }

  function populateForm(cfg) {
    fields.strategy.value = cfg.strategy;
    fields.language.value = cfg.language;
    fields.dryRun.checked = cfg.dryRun;
    fields.dryRunInspectMenus.checked = cfg.dryRunInspectMenus;
    fields.fallbackToArchive.checked = cfg.fallbackToArchive;
    fields.skipPinned.checked = cfg.skipPinned;
    fields.allowForeignProfileOverride.checked = cfg.allowForeignProfileOverride;
    fields.minDelayMs.value = String(cfg.minDelayMs);
    fields.maxDelayMs.value = String(cfg.maxDelayMs);
    fields.batchSize.value = String(cfg.batchSize);
    fields.cooldownEvery.value = String(cfg.cooldownEvery);
    fields.cooldownSeconds.value = String(cfg.cooldownSeconds);
    fields.maxActions.value = String(cfg.maxActions);
    fields.maxEmptyScrolls.value = String(cfg.maxEmptyScrolls);
    fields.maxConsecutiveErrors.value = String(cfg.maxConsecutiveErrors);
    fields.excludeKeywords.value = (cfg.excludeKeywords || []).join(', ');
    fields.customTrash.value = (cfg.customLabels.trash || []).join(', ');
    fields.customDelete.value = (cfg.customLabels.delete || []).join(', ');
    fields.customHide.value = (cfg.customLabels.hide || []).join(', ');
    fields.customUntag.value = (cfg.customLabels.untag || []).join(', ');
    fields.customArchive.value = (cfg.customLabels.archive || []).join(', ');
    fields.customConfirm.value = (cfg.customLabels.confirm || []).join(', ');
  }

  function readForm() {
    return {
      strategy: fields.strategy.value,
      language: fields.language.value,
      dryRun: fields.dryRun.checked,
      dryRunInspectMenus: fields.dryRunInspectMenus.checked,
      fallbackToArchive: fields.fallbackToArchive.checked,
      skipPinned: fields.skipPinned.checked,
      allowForeignProfileOverride: fields.allowForeignProfileOverride.checked,
      minDelayMs: Number(fields.minDelayMs.value),
      maxDelayMs: Number(fields.maxDelayMs.value),
      batchSize: Number(fields.batchSize.value),
      cooldownEvery: Number(fields.cooldownEvery.value),
      cooldownSeconds: Number(fields.cooldownSeconds.value),
      maxActions: Number(fields.maxActions.value),
      maxEmptyScrolls: Number(fields.maxEmptyScrolls.value),
      maxConsecutiveErrors: Number(fields.maxConsecutiveErrors.value),
      excludeKeywords: settingsApi.normalizeStringList(fields.excludeKeywords.value),
      customLabels: {
        trash: settingsApi.normalizeStringList(fields.customTrash.value),
        delete: settingsApi.normalizeStringList(fields.customDelete.value),
        hide: settingsApi.normalizeStringList(fields.customHide.value),
        untag: settingsApi.normalizeStringList(fields.customUntag.value),
        archive: settingsApi.normalizeStringList(fields.customArchive.value),
        confirm: settingsApi.normalizeStringList(fields.customConfirm.value),
      },
    };
  }

  function downloadText(filename, content, mimeType) {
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

  function renderKeptPosts(excludedPosts) {
    const list = Array.isArray(excludedPosts) ? excludedPosts : [];
    keptEls.countBadge.textContent = `${list.length} kept`;
    keptEls.tbody.innerHTML = '';

    if (list.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 4;
      td.textContent = 'No excluded posts yet. Mark posts with "Keep" during Dry Run.';
      tr.appendChild(td);
      keptEls.tbody.appendChild(tr);
      return;
    }

    for (const item of [...list].reverse()) {
      const tr = document.createElement('tr');

      const tdTime = document.createElement('td');
      tdTime.textContent = (item.savedAt || '').replace('T', ' ').slice(0, 19);
      tr.appendChild(tdTime);

      const tdSnippet = document.createElement('td');
      tdSnippet.textContent = item.snippet || '(no text snippet)';
      tr.appendChild(tdSnippet);

      const tdKey = document.createElement('td');
      tdKey.textContent = (item.key || '').slice(0, 48);
      tr.appendChild(tdKey);

      const tdAction = document.createElement('td');
      const rmBtn = document.createElement('button');
      rmBtn.type = 'button';
      rmBtn.className = 'btn secondary';
      rmBtn.textContent = 'Remove';
      rmBtn.addEventListener('click', async () => {
        const updated = await settingsApi.removeExcludedPost(item.key);
        renderKeptPosts(updated.excludedPosts);
        try {
          await chrome.runtime.sendMessage({ type: 'BROADCAST_SETTINGS' });
        } catch (_err) {
          // Ignore broadcast errors
        }
        showToast('Removed from kept posts.');
      });
      tdAction.appendChild(rmBtn);
      tr.appendChild(tdAction);

      keptEls.tbody.appendChild(tr);
    }
  }

  async function renderLogs() {
    const logs = await settingsApi.loadAuditLogs();
    const stats = settingsApi.computeSessionStats(logs);
    const totalCleaned =
      stats.trashed + stats.deleted + stats.archived + stats.hidden + stats.untagged;

    logEls.cleaned.textContent = String(totalCleaned);
    logEls.dry.textContent = String(stats.dryRunMatched);
    logEls.skipped.textContent = `${stats.skipped} / ${stats.errors}`;

    logEls.tbody.innerHTML = '';
    if (logs.length === 0) {
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 6;
      td.textContent = 'No audit entries yet.';
      tr.appendChild(td);
      logEls.tbody.appendChild(tr);
      return;
    }

    const latest = logs.slice(-200).reverse();
    for (const row of latest) {
      const tr = document.createElement('tr');
      const cells = [
        (row.timestamp || '').replace('T', ' ').slice(0, 19),
        row.mode || '',
        row.outcome || '',
        [row.category, row.label, row.reason].filter(Boolean).join(' · '),
        String(row.count || 1),
        row.snippet || '',
      ];
      for (const value of cells) {
        const td = document.createElement('td');
        td.textContent = value;
        tr.appendChild(td);
      }
      logEls.tbody.appendChild(tr);
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const saved = await settingsApi.saveSettings(readForm());
    populateForm(saved);
    try {
      await chrome.runtime.sendMessage({ type: 'BROADCAST_SETTINGS' });
    } catch (_err) {
      // Ignore broadcast errors
    }
    showToast('Settings saved.');
  });

  logEls.resetBtn.addEventListener('click', async () => {
    const saved = await settingsApi.saveSettings(settingsApi.DEFAULT_SETTINGS);
    populateForm(saved);
    renderKeptPosts(saved.excludedPosts);
    try {
      await chrome.runtime.sendMessage({ type: 'BROADCAST_SETTINGS' });
    } catch (_err) {
      // Ignore broadcast errors
    }
    showToast('Settings reset to defaults.');
  });

  keptEls.clearBtn.addEventListener('click', async () => {
    const saved = await settingsApi.clearExcludedPosts();
    renderKeptPosts(saved.excludedPosts);
    try {
      await chrome.runtime.sendMessage({ type: 'BROADCAST_SETTINGS' });
    } catch (_err) {
      // Ignore broadcast errors
    }
    showToast('Cleared all kept posts.');
  });

  logEls.exportJson.addEventListener('click', async () => {
    const logs = await settingsApi.loadAuditLogs();
    downloadText(
      `fbaresih-audit-${new Date().toISOString().slice(0, 10)}.json`,
      settingsApi.formatLogsAsJson(logs),
      'application/json'
    );
  });

  logEls.exportCsv.addEventListener('click', async () => {
    const logs = await settingsApi.loadAuditLogs();
    downloadText(
      `fbaresih-audit-${new Date().toISOString().slice(0, 10)}.csv`,
      settingsApi.formatLogsAsCsv(logs),
      'text/csv;charset=utf-8'
    );
  });

  logEls.clearLogs.addEventListener('click', async () => {
    await settingsApi.clearAuditLogs();
    try {
      await chrome.runtime.sendMessage({ type: 'BROADCAST_RESET_LOGS' });
    } catch (_err) {
      // Ignore broadcast errors
    }
    await renderLogs();
    showToast('Logs reset.');
  });

  async function init() {
    const cfg = await settingsApi.loadSettings();
    populateForm(cfg);
    renderKeptPosts(cfg.excludedPosts);
    await renderLogs();
  }

  init();
})();
