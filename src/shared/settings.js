(function (root) {
  'use strict';

  const STORAGE_KEYS = {
    SETTINGS: 'fbCleanerSettings',
    LOGS: 'fbCleanerLogs',
    SESSION: 'fbCleanerSession',
  };

  const MAX_AUDIT_LOGS = 5000;
  const MAX_EXCLUDED_POSTS = 2000;

  const VALID_STRATEGIES = new Set(['trash_delete', 'archive', 'hide_untag']);
  const VALID_LANGUAGES = new Set(['auto', 'en', 'id']);
  const CUSTOM_LABEL_KEYS = ['trash', 'delete', 'hide', 'untag', 'archive', 'confirm'];

  const DEFAULT_SETTINGS = Object.freeze({
    strategy: 'trash_delete',
    fallbackToArchive: true,
    dryRun: true,
    dryRunInspectMenus: true,
    language: 'auto',
    minDelayMs: 1800,
    maxDelayMs: 3500,
    cooldownEvery: 25,
    cooldownSeconds: 15,
    maxActions: 0,
    maxEmptyScrolls: 8,
    maxConsecutiveErrors: 5,
    batchSize: 25,
    skipPinned: false,
    excludeKeywords: [],
    excludedPosts: [],
    allowForeignProfileOverride: false,
    customLabels: {
      trash: [],
      delete: [],
      hide: [],
      untag: [],
      archive: [],
      confirm: [],
    },
  });

  function clampInt(value, fallback, min, max) {
    const num = Number(value);
    if (!Number.isFinite(num)) return fallback;
    return Math.min(max, Math.max(min, Math.round(num)));
  }

  function normalizeStringList(value) {
    const rawList = Array.isArray(value)
      ? value
      : typeof value === 'string'
        ? value.split(/[\n,]/)
        : [];
    const seen = new Set();
    const out = [];
    for (const entry of rawList) {
      const cleaned = String(entry || '').trim().toLowerCase();
      if (cleaned && !seen.has(cleaned)) {
        seen.add(cleaned);
        out.push(cleaned);
      }
    }
    return out;
  }

  function normalizeExcludedPosts(rawList) {
    if (!Array.isArray(rawList)) return [];
    const seen = new Set();
    const out = [];
    for (const item of rawList) {
      if (!item || typeof item !== 'object') continue;
      const postId = String(item.postId || '').trim();
      const fingerprint = String(item.fingerprint || '').trim().toLowerCase().slice(0, 96);
      const key =
        String(item.key || item.postKey || '').trim() ||
        postId ||
        (fingerprint ? `fp:${fingerprint}` : '');
      if (!key || seen.has(key)) continue;
      seen.add(key);
      out.push({
        key,
        postId,
        fingerprint,
        snippet: String(item.snippet || '').replace(/\s+/g, ' ').trim().slice(0, 140),
        savedAt: item.savedAt ? String(item.savedAt) : new Date().toISOString(),
      });
    }
    return out.length > MAX_EXCLUDED_POSTS ? out.slice(out.length - MAX_EXCLUDED_POSTS) : out;
  }

  function isPostExcluded(postMeta, excludedPosts) {
    if (!postMeta || !Array.isArray(excludedPosts) || excludedPosts.length === 0) return false;
    const metaKey = String(postMeta.postKey || postMeta.key || '').trim();
    const metaId = String(postMeta.postId || '').trim();
    const metaFp = String(postMeta.fingerprint || '').trim().toLowerCase();

    for (const entry of excludedPosts) {
      if (!entry || typeof entry !== 'object') continue;
      if (metaKey && entry.key && entry.key === metaKey) return true;
      if (metaId && entry.postId && entry.postId === metaId) return true;
      if (metaFp && entry.fingerprint && entry.fingerprint === metaFp) return true;
    }
    return false;
  }

  function sanitizeSettings(raw) {
    const src = raw && typeof raw === 'object' ? raw : {};
    const strategy = VALID_STRATEGIES.has(src.strategy) ? src.strategy : DEFAULT_SETTINGS.strategy;
    const language = VALID_LANGUAGES.has(src.language) ? src.language : DEFAULT_SETTINGS.language;

    const minDelayMs = clampInt(src.minDelayMs, DEFAULT_SETTINGS.minDelayMs, 300, 30000);
    const maxDelayMs = clampInt(
      src.maxDelayMs,
      Math.max(DEFAULT_SETTINGS.maxDelayMs, minDelayMs),
      minDelayMs,
      60000
    );

    const rawCustom = src.customLabels && typeof src.customLabels === 'object' ? src.customLabels : {};
    const customLabels = {};
    for (const key of CUSTOM_LABEL_KEYS) {
      customLabels[key] = normalizeStringList(rawCustom[key]);
    }

    return {
      strategy,
      fallbackToArchive:
        src.fallbackToArchive === undefined
          ? DEFAULT_SETTINGS.fallbackToArchive
          : Boolean(src.fallbackToArchive),
      dryRun: src.dryRun === undefined ? DEFAULT_SETTINGS.dryRun : Boolean(src.dryRun),
      dryRunInspectMenus:
        src.dryRunInspectMenus === undefined
          ? DEFAULT_SETTINGS.dryRunInspectMenus
          : Boolean(src.dryRunInspectMenus),
      language,
      minDelayMs,
      maxDelayMs,
      cooldownEvery: clampInt(src.cooldownEvery, DEFAULT_SETTINGS.cooldownEvery, 0, 500),
      cooldownSeconds: clampInt(src.cooldownSeconds, DEFAULT_SETTINGS.cooldownSeconds, 1, 300),
      maxActions: clampInt(src.maxActions, DEFAULT_SETTINGS.maxActions, 0, 100000),
      maxEmptyScrolls: clampInt(src.maxEmptyScrolls, DEFAULT_SETTINGS.maxEmptyScrolls, 1, 50),
      maxConsecutiveErrors: clampInt(
        src.maxConsecutiveErrors,
        DEFAULT_SETTINGS.maxConsecutiveErrors,
        1,
        50
      ),
      batchSize: clampInt(src.batchSize, DEFAULT_SETTINGS.batchSize, 1, 50),
      skipPinned: Boolean(src.skipPinned),
      excludeKeywords: normalizeStringList(src.excludeKeywords),
      excludedPosts: normalizeExcludedPosts(src.excludedPosts),
      allowForeignProfileOverride: Boolean(src.allowForeignProfileOverride),
      customLabels,
    };
  }

  function getStorageArea(storageOverride) {
    if (storageOverride) return storageOverride;
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      return chrome.storage.local;
    }
    return null;
  }

  async function loadSettings(storageOverride) {
    const area = getStorageArea(storageOverride);
    if (!area) return sanitizeSettings(DEFAULT_SETTINGS);
    try {
      const data = await area.get(STORAGE_KEYS.SETTINGS);
      return sanitizeSettings(data[STORAGE_KEYS.SETTINGS]);
    } catch (_err) {
      return sanitizeSettings(DEFAULT_SETTINGS);
    }
  }

  async function saveSettings(partial, storageOverride) {
    const area = getStorageArea(storageOverride);
    const current = await loadSettings(area);
    const merged = sanitizeSettings({
      ...current,
      ...(partial && typeof partial === 'object' ? partial : {}),
      customLabels: {
        ...current.customLabels,
        ...(partial && partial.customLabels && typeof partial.customLabels === 'object'
          ? partial.customLabels
          : {}),
      },
    });
    if (area) {
      await area.set({ [STORAGE_KEYS.SETTINGS]: merged });
    }
    return merged;
  }

  async function toggleExcludedPost(postMeta, storageOverride) {
    const current = await loadSettings(storageOverride);
    const already = isPostExcluded(postMeta, current.excludedPosts);
    let nextList;

    if (already) {
      nextList = current.excludedPosts.filter((entry) => !isPostExcluded(postMeta, [entry]));
    } else {
      const postId = String((postMeta && postMeta.postId) || '').trim();
      const fingerprint = String((postMeta && postMeta.fingerprint) || '')
        .trim()
        .toLowerCase()
        .slice(0, 96);
      const key =
        String((postMeta && (postMeta.postKey || postMeta.key)) || '').trim() ||
        postId ||
        (fingerprint ? `fp:${fingerprint}` : '');
      if (!key) {
        return { excluded: false, settings: current };
      }
      nextList = [
        ...current.excludedPosts,
        {
          key,
          postId,
          fingerprint,
          snippet: String((postMeta && postMeta.snippet) || '').replace(/\s+/g, ' ').trim().slice(0, 140),
          savedAt: new Date().toISOString(),
        },
      ];
    }

    const updated = await saveSettings({ excludedPosts: nextList }, storageOverride);
    return { excluded: !already, settings: updated };
  }

  async function removeExcludedPost(key, storageOverride) {
    const target = String(key || '').trim();
    const current = await loadSettings(storageOverride);
    const nextList = current.excludedPosts.filter((entry) => entry.key !== target);
    return saveSettings({ excludedPosts: nextList }, storageOverride);
  }

  async function clearExcludedPosts(storageOverride) {
    return saveSettings({ excludedPosts: [] }, storageOverride);
  }

  async function loadAuditLogs(storageOverride) {
    const area = getStorageArea(storageOverride);
    if (!area) return [];
    try {
      const data = await area.get(STORAGE_KEYS.LOGS);
      return Array.isArray(data[STORAGE_KEYS.LOGS]) ? data[STORAGE_KEYS.LOGS] : [];
    } catch (_err) {
      return [];
    }
  }

  async function appendAuditLog(entry, storageOverride) {
    const area = getStorageArea(storageOverride);
    const normalized = {
      timestamp: entry && entry.timestamp ? String(entry.timestamp) : new Date().toISOString(),
      mode: entry && entry.mode ? String(entry.mode) : 'profile_timeline',
      dryRun: Boolean(entry && entry.dryRun),
      outcome: entry && entry.outcome ? String(entry.outcome) : 'info',
      category: entry && entry.category ? String(entry.category) : '',
      label: entry && entry.label ? String(entry.label) : '',
      count: clampInt(entry && entry.count, 1, 0, 10000),
      reason: entry && entry.reason ? String(entry.reason) : '',
      snippet: entry && entry.snippet ? String(entry.snippet).slice(0, 160) : '',
    };

    if (!area) return [normalized];
    try {
      const existing = await loadAuditLogs(area);
      const next = [...existing, normalized];
      const capped = next.length > MAX_AUDIT_LOGS ? next.slice(next.length - MAX_AUDIT_LOGS) : next;
      await area.set({ [STORAGE_KEYS.LOGS]: capped });
      return capped;
    } catch (_err) {
      return [normalized];
    }
  }

  async function clearAuditLogs(storageOverride) {
    const area = getStorageArea(storageOverride);
    if (!area) return;
    await area.set({ [STORAGE_KEYS.LOGS]: [] });
  }

  function escapeCsvCell(value) {
    const str = String(value === undefined || value === null ? '' : value);
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  function formatLogsAsCsv(logs) {
    const headers = [
      'timestamp',
      'mode',
      'dryRun',
      'outcome',
      'category',
      'label',
      'count',
      'reason',
      'snippet',
    ];
    const lines = [headers.join(',')];
    for (const row of logs || []) {
      lines.push(headers.map((h) => escapeCsvCell(row && row[h])).join(','));
    }
    return lines.join('\r\n');
  }

  function formatLogsAsJson(logs) {
    return JSON.stringify(Array.isArray(logs) ? logs : [], null, 2);
  }

  function computeSessionStats(logs) {
    const stats = {
      totalEntries: 0,
      trashed: 0,
      deleted: 0,
      archived: 0,
      hidden: 0,
      untagged: 0,
      dryRunMatched: 0,
      skipped: 0,
      errors: 0,
    };

    for (const row of logs || []) {
      if (!row || typeof row !== 'object') continue;
      stats.totalEntries += 1;
      const count = clampInt(row.count, 1, 1, 10000);
      if (row.outcome === 'dry_run') {
        stats.dryRunMatched += count;
      } else if (row.outcome === 'skipped') {
        stats.skipped += count;
      } else if (row.outcome === 'error' || row.outcome === 'rate_limited') {
        stats.errors += 1;
      } else if (row.outcome === 'cleaned') {
        if (row.category === 'trash') stats.trashed += count;
        else if (row.category === 'delete') stats.deleted += count;
        else if (row.category === 'archive') stats.archived += count;
        else if (row.category === 'hide') stats.hidden += count;
        else if (row.category === 'untag') stats.untagged += count;
      }
    }

    return stats;
  }

  const api = {
    STORAGE_KEYS,
    MAX_AUDIT_LOGS,
    MAX_EXCLUDED_POSTS,
    DEFAULT_SETTINGS,
    sanitizeSettings,
    normalizeStringList,
    normalizeExcludedPosts,
    isPostExcluded,
    loadSettings,
    saveSettings,
    toggleExcludedPost,
    removeExcludedPost,
    clearExcludedPosts,
    loadAuditLogs,
    appendAuditLog,
    clearAuditLogs,
    escapeCsvCell,
    formatLogsAsCsv,
    formatLogsAsJson,
    computeSessionStats,
  };

  root.FBCleaner = root.FBCleaner || {};
  root.FBCleaner.settings = api;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : self);
