import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const settingsApi = require('../src/shared/settings.js');

function createMemoryStorage() {
  const store = {};
  return {
    async get(key) {
      if (typeof key === 'string') return { [key]: store[key] };
      return { ...store };
    },
    async set(obj) {
      Object.assign(store, obj);
    },
  };
}

test('sanitizeSettings clamps out-of-range values and normalizes lists', () => {
  const clean = settingsApi.sanitizeSettings({
    strategy: 'invalid_strategy',
    language: 'jp',
    minDelayMs: 50,
    maxDelayMs: 100,
    batchSize: 999,
    cooldownEvery: -5,
    excludeKeywords: ' Wedding, graduation\nWEDDING ',
    customLabels: {
      trash: 'Drop it, DROP IT',
    },
  });

  assert.equal(clean.strategy, 'trash_delete');
  assert.equal(clean.language, 'auto');
  assert.equal(clean.minDelayMs, 300);
  assert.equal(clean.maxDelayMs, 300);
  assert.equal(clean.batchSize, 50);
  assert.equal(clean.cooldownEvery, 0);
  assert.deepEqual(clean.excludeKeywords, ['wedding', 'graduation']);
  assert.deepEqual(clean.customLabels.trash, ['drop it']);
});

test('loadSettings and saveSettings persist to storage area', async () => {
  const storage = createMemoryStorage();
  const initial = await settingsApi.loadSettings(storage);
  assert.equal(initial.dryRun, true);

  const updated = await settingsApi.saveSettings(
    { dryRun: false, strategy: 'archive', minDelayMs: 1200, maxDelayMs: 2400 },
    storage
  );
  assert.equal(updated.dryRun, false);
  assert.equal(updated.strategy, 'archive');

  const reloaded = await settingsApi.loadSettings(storage);
  assert.equal(reloaded.dryRun, false);
  assert.equal(reloaded.strategy, 'archive');
  assert.equal(reloaded.minDelayMs, 1200);
});

test('audit log append, clear, CSV escaping, JSON export, and stats work', async () => {
  const storage = createMemoryStorage();
  await settingsApi.appendAuditLog(
    {
      timestamp: '2026-12-11T10:00:00.000Z',
      mode: 'profile_timeline',
      dryRun: false,
      outcome: 'cleaned',
      category: 'trash',
      label: 'Move to trash',
      count: 1,
      snippet: 'Hello, "world"\nline2',
    },
    storage
  );
  await settingsApi.appendAuditLog(
    {
      timestamp: '2026-12-11T10:01:00.000Z',
      mode: 'activity_log_bulk',
      dryRun: false,
      outcome: 'cleaned',
      category: 'hide',
      label: 'Hide from profile',
      count: 5,
      snippet: 'Friend post',
    },
    storage
  );

  const logs = await settingsApi.loadAuditLogs(storage);
  assert.equal(logs.length, 2);

  const stats = settingsApi.computeSessionStats(logs);
  assert.equal(stats.trashed, 1);
  assert.equal(stats.hidden, 5);
  assert.equal(stats.totalEntries, 2);

  const csv = settingsApi.formatLogsAsCsv(logs);
  assert.ok(csv.includes('"Hello, ""world""\nline2"'), 'CSV must properly escape quotes, commas, and newlines');

  const json = settingsApi.formatLogsAsJson(logs);
  assert.equal(JSON.parse(json).length, 2);

  await settingsApi.clearAuditLogs(storage);
  assert.deepEqual(await settingsApi.loadAuditLogs(storage), []);
});

test('excludedPosts toggle, match, remove, and clear persist cleanly', async () => {
  const storage = createMemoryStorage();
  const meta = {
    postKey: 'posts:pfbid02abc',
    postId: 'posts:pfbid02abc',
    fingerprint: 'my favorite memory',
    snippet: 'My favorite memory from 2023',
  };

  const added = await settingsApi.toggleExcludedPost(meta, storage);
  assert.equal(added.excluded, true);
  assert.equal(added.settings.excludedPosts.length, 1);
  assert.equal(settingsApi.isPostExcluded(meta, added.settings.excludedPosts), true);
  assert.equal(
    settingsApi.isPostExcluded({ fingerprint: 'my favorite memory' }, added.settings.excludedPosts),
    true
  );

  // Toggling again removes it
  const removed = await settingsApi.toggleExcludedPost(meta, storage);
  assert.equal(removed.excluded, false);
  assert.equal(removed.settings.excludedPosts.length, 0);

  // Re-add and test removeExcludedPost + clearExcludedPosts
  await settingsApi.toggleExcludedPost(meta, storage);
  await settingsApi.toggleExcludedPost(
    { postKey: 'fp:second', fingerprint: 'second', snippet: 'Second kept post' },
    storage
  );
  const afterRemove = await settingsApi.removeExcludedPost('posts:pfbid02abc', storage);
  assert.equal(afterRemove.excludedPosts.length, 1);
  assert.equal(afterRemove.excludedPosts[0].key, 'fp:second');

  const afterClear = await settingsApi.clearExcludedPosts(storage);
  assert.deepEqual(afterClear.excludedPosts, []);
});
