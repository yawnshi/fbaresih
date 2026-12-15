import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const labels = require('../src/shared/labels.js');
const matcher = require('../src/shared/matcher.js');
const { createCleanerEngine } = require('../src/content/cleaner-engine.js');

function createBaseSettings(overrides = {}) {
  return {
    strategy: 'trash_delete',
    fallbackToArchive: false,
    dryRun: false,
    dryRunInspectMenus: true,
    language: 'auto',
    minDelayMs: 0,
    maxDelayMs: 0,
    cooldownEvery: 0,
    cooldownSeconds: 1,
    maxActions: 0,
    maxEmptyScrolls: 2,
    maxConsecutiveErrors: 3,
    batchSize: 25,
    skipPinned: false,
    excludeKeywords: [],
    customLabels: {},
    ...overrides,
  };
}

test('Profile Timeline Dry Run inspects menus and never clicks destructive actions or dialogs', async () => {
  const posts = [
    { id: 'p1', text: 'First post', menu: ['Move to trash', 'Edit post'] },
    { id: 'p2', text: 'Friend wall post', menu: ['Hide from profile', 'Save post'] },
  ];
  let openMenu = [];
  const clicked = [];

  const dom = {
    scanPageForRateLimit: () => null,
    findTopLevelPosts: () => posts,
    extractPostMeta: (p) => ({ text: p.text, snippet: p.text, fingerprint: p.id, isPinned: false }),
    findPostMenuButton: (p) => ({ kind: 'menuBtn', post: p }),
    highlightElement: async () => {},
    clearHighlight: async () => {},
    safeClick: (target) => {
      clicked.push(target);
      if (target.kind === 'menuBtn') {
        openMenu = target.post.menu.map((text) => ({
          text,
          disabled: false,
          item: { kind: 'menuItem', text },
        }));
      }
      return true;
    },
    findOpenMenuItems: () => openMenu,
    dismissOpenMenu: () => {
      openMenu = [];
    },
    findActiveDialog: () => null,
    findDialogButtons: () => [],
    scrollDownForMore: async () => {},
  };

  const logs = [];
  const engine = createCleanerEngine({
    dom,
    matcher,
    labels,
    settings: createBaseSettings({ dryRun: true }),
    onLog: (entry) => logs.push(entry),
  });

  const snap = await engine.start('profile_timeline');
  assert.equal(snap.state, 'completed');
  assert.equal(snap.counters.dryRunMatched, 2);
  assert.equal(snap.counters.processed, 0);
  // Only menu buttons should have been clicked, never menu items!
  assert.equal(clicked.every((c) => c.kind === 'menuBtn'), true);
  assert.equal(logs[0].category, 'trash');
  assert.equal(logs[1].category, 'hide');
});

test('Profile Timeline Live mode handles Trash+Confirm, Hide without dialog, Untag+Confirm, and Keyword Skip', async () => {
  const posts = [
    { id: 'p1', text: 'Old status update', menu: ['Move to trash'], needsConfirm: 'Move' },
    { id: 'p2', text: 'Friend wrote on wall', menu: ['Hide from profile'], needsConfirm: null },
    { id: 'p3', text: 'Tagged photo', menu: ['Hapus tanda'], needsConfirm: 'Hapus' },
    { id: 'p4', text: 'My Wedding Day keep this', menu: ['Move to trash'], needsConfirm: 'Move' },
  ];
  let openMenu = [];
  let activeDialog = null;

  const dom = {
    scanPageForRateLimit: () => null,
    findTopLevelPosts: () => posts,
    extractPostMeta: (p) => ({ text: p.text, snippet: p.text, fingerprint: p.id, isPinned: false }),
    findPostMenuButton: (p) => ({ kind: 'menuBtn', post: p }),
    highlightElement: async () => {},
    clearHighlight: async () => {},
    safeClick: (target) => {
      if (target.kind === 'menuBtn') {
        openMenu = target.post.menu.map((text) => ({
          text,
          disabled: false,
          item: { kind: 'menuItem', text, post: target.post },
        }));
      } else if (target.kind === 'menuItem') {
        openMenu = [];
        if (target.post.needsConfirm) {
          activeDialog = {
            buttons: [
              { text: 'Cancel', disabled: false, item: { kind: 'cancel' } },
              { text: target.post.needsConfirm, disabled: false, item: { kind: 'confirm' } },
            ],
          };
        }
      } else if (target.kind === 'confirm') {
        activeDialog = null;
      }
      return true;
    },
    findOpenMenuItems: () => openMenu,
    dismissOpenMenu: () => {
      openMenu = [];
      activeDialog = null;
    },
    findActiveDialog: () => activeDialog,
    findDialogButtons: (d) => d.buttons,
    scrollDownForMore: async () => {},
  };

  const engine = createCleanerEngine({
    dom,
    matcher,
    labels,
    settings: createBaseSettings({ dryRun: false, excludeKeywords: ['wedding'] }),
  });

  const snap = await engine.start('profile_timeline');
  assert.equal(snap.state, 'completed');
  assert.equal(snap.counters.trashed, 1);
  assert.equal(snap.counters.hidden, 1);
  assert.equal(snap.counters.untagged, 1);
  assert.equal(snap.counters.skipped, 1);
  assert.equal(snap.counters.processed, 3);
  assert.equal(snap.counters.errors, 0);
});

test('Activity Log Bulk mode cleans batch and falls back to per-row menu when bulk Trash is disabled', async () => {
  let rows = [
    { id: 'r1', checked: false, menu: ['Move to trash'] },
    { id: 'r2', checked: false, menu: ['Hide from profile'] },
  ];
  let bulkTrashDisabled = true;
  let openMenu = [];
  let activeDialog = null;

  const dom = {
    scanPageForRateLimit: () => null,
    findActivityLogRowCheckboxes: (_labelSet, limit) =>
      rows.filter((r) => !r.checked).slice(0, limit),
    findActivityLogCheckedRowCheckboxes: () => rows.filter((r) => r.checked),
    findActivityLogToolbarButtons: () => [
      { text: 'Trash', disabled: bulkTrashDisabled, item: { kind: 'bulkTrash' } },
    ],
    findActivityLogRowMenuButtons: () => rows.map((r) => ({ kind: 'rowMenu', row: r })),
    safeClick: (target) => {
      if (target && typeof target.checked === 'boolean') {
        target.checked = !target.checked;
      } else if (target.kind === 'rowMenu') {
        openMenu = target.row.menu.map((text) => ({
          text,
          disabled: false,
          item: { kind: 'rowAction', text, row: target.row },
        }));
      } else if (target.kind === 'rowAction') {
        openMenu = [];
        rows = rows.filter((r) => r !== target.row);
        activeDialog = {
          buttons: [{ text: 'Confirm', disabled: false, item: { kind: 'confirm' } }],
        };
      } else if (target.kind === 'confirm') {
        activeDialog = null;
      }
      return true;
    },
    findOpenMenuItems: () => openMenu,
    dismissOpenMenu: () => {
      openMenu = [];
    },
    findActiveDialog: () => activeDialog,
    findDialogButtons: (d) => d.buttons,
    scrollDownForMore: async () => {},
  };

  const engine = createCleanerEngine({
    dom,
    matcher,
    labels,
    settings: createBaseSettings({ dryRun: false }),
  });

  const snap = await engine.start('activity_log_bulk');
  assert.equal(snap.state, 'completed');
  assert.equal(snap.counters.trashed, 1);
  assert.equal(snap.counters.hidden, 1);
  assert.equal(snap.counters.processed, 2);
});

test('Rate-limit detection immediately auto-pauses and reports rate_limited', async () => {
  const dom = {
    scanPageForRateLimit: () => ({
      phrase: 'temporarily blocked',
      text: "You're temporarily blocked from this action.",
    }),
    findTopLevelPosts: () => [{ id: 'p1' }],
  };

  const engine = createCleanerEngine({
    dom,
    matcher,
    labels,
    settings: createBaseSettings({ dryRun: false }),
  });

  const snap = await engine.start('profile_timeline');
  assert.equal(snap.state, 'rate_limited');
  assert.equal(snap.counters.processed, 0);
});

test('Consecutive errors trigger auto-pause cleanly', async () => {
  const posts = [
    { id: 'p1', text: 'Post 1' },
    { id: 'p2', text: 'Post 2' },
    { id: 'p3', text: 'Post 3' },
    { id: 'p4', text: 'Post 4' },
  ];

  const dom = {
    scanPageForRateLimit: () => null,
    findTopLevelPosts: () => posts,
    extractPostMeta: (p) => ({ text: p.text, snippet: p.text, fingerprint: p.id, isPinned: false }),
    findPostMenuButton: (p) => ({ kind: 'menuBtn', post: p }),
    highlightElement: async () => {},
    clearHighlight: async () => {},
    safeClick: () => true,
    findOpenMenuItems: () => [], // menu never opens -> error
    dismissOpenMenu: () => {},
    findActiveDialog: () => null,
    findDialogButtons: () => [],
    scrollDownForMore: async () => {},
  };

  const engine = createCleanerEngine({
    dom,
    matcher,
    labels,
    settings: createBaseSettings({ dryRun: false, maxConsecutiveErrors: 2 }),
  });

  // Override waitFor timeout indirectly via tiny maxConsecutiveErrors=2 (2 * 2s = ~4s max)
  const snap = await engine.start('profile_timeline');
  assert.equal(snap.state, 'error');
  assert.equal(snap.counters.errors, 2);
});

test('Profile Timeline never deletes comment menus (["Edit", "Delete"]) and blocks comment delete dialogs', async () => {
  const posts = [
    { id: 'c1', text: 'A comment that slipped into feed', menu: ['Edit', 'Delete'] },
    {
      id: 'c2',
      text: 'Sneaky dialog item',
      menu: ['Delete post'],
      dialogText: 'Delete comment? Are you sure you want to delete this comment?',
    },
    {
      id: 'p1',
      text: 'Real profile post',
      menu: ['Move to trash', 'Edit post'],
      dialogText: 'Move to your trash? Items are deleted after 30 days.',
    },
  ];
  let openMenu = [];
  let activeDialog = null;
  const confirmedDialogs = [];
  const canceledDialogs = [];

  const dom = {
    scanPageForRateLimit: () => null,
    findTopLevelPosts: () => posts,
    extractPostMeta: (p) => ({ text: p.text, snippet: p.text, fingerprint: p.id, isPinned: false }),
    findPostMenuButton: (p) => ({ kind: 'menuBtn', post: p }),
    highlightElement: async () => {},
    clearHighlight: async () => {},
    safeClick: (target) => {
      if (target.kind === 'menuBtn') {
        openMenu = target.post.menu.map((text) => ({
          text,
          disabled: false,
          item: { kind: 'menuItem', text, post: target.post },
        }));
      } else if (target.kind === 'menuItem') {
        openMenu = [];
        if (target.post.dialogText) {
          activeDialog = {
            text: target.post.dialogText,
            buttons: [
              { text: 'Cancel', disabled: false, item: { kind: 'cancel', post: target.post } },
              { text: 'Delete', disabled: false, item: { kind: 'confirm', post: target.post } },
            ],
          };
        }
      } else if (target.kind === 'confirm') {
        confirmedDialogs.push(target.post.id);
        activeDialog = null;
      } else if (target.kind === 'cancel') {
        canceledDialogs.push(target.post.id);
        activeDialog = null;
      }
      return true;
    },
    findOpenMenuItems: () => openMenu,
    dismissOpenMenu: () => {
      openMenu = [];
      activeDialog = null;
    },
    findActiveDialog: () => activeDialog,
    getDialogText: (d) => (d ? d.text : ''),
    findDialogButtons: (d) => (d ? d.buttons : []),
    scrollDownForMore: async () => {},
  };

  const logs = [];
  const engine = createCleanerEngine({
    dom,
    matcher,
    labels,
    settings: createBaseSettings({ dryRun: false }),
    onLog: (entry) => logs.push(entry),
  });

  const snap = await engine.start('profile_timeline');
  assert.equal(snap.state, 'completed');
  assert.equal(snap.counters.trashed, 1);
  assert.equal(snap.counters.processed, 1);
  assert.equal(snap.counters.skipped, 2);
  assert.deepEqual(confirmedDialogs, ['p1']);
  assert.deepEqual(canceledDialogs, ['c2']);
  assert.ok(logs.some((l) => l.reason === 'comment_protected'));
  assert.ok(logs.some((l) => l.reason === 'comment_dialog_blocked'));

  engine.resetCounters();
  const resetSnap = engine.getSnapshot();
  assert.equal(resetSnap.state, 'idle');
  assert.equal(resetSnap.counters.processed, 0);
  assert.equal(resetSnap.counters.trashed, 0);
  assert.equal(resetSnap.counters.skipped, 0);
});

test('Dry Run -> user excludes a wall post -> Live Cleanup skips kept post and deletes the rest', async () => {
  const posts = [
    { id: 'posts:1', text: 'Delete me 1', menu: ['Move to trash', 'Edit post'] },
    { id: 'posts:2', text: 'Keep this memory!', menu: ['Move to trash', 'Edit post'] },
    { id: 'posts:3', text: 'Delete me 3', menu: ['Move to trash', 'Edit post'] },
  ];
  let openMenu = [];
  let activeDialog = null;
  const inspectedIds = [];
  const deletedIds = [];

  const dom = {
    scanPageForRateLimit: () => null,
    findTopLevelPosts: () => posts,
    extractPostMeta: (p) => ({
      text: p.text,
      snippet: p.text,
      postId: p.id,
      postKey: p.id,
      fingerprint: p.text.toLowerCase(),
      isPinned: false,
    }),
    findPostMenuButton: (p) => ({ kind: 'menuBtn', post: p }),
    highlightElement: async () => {},
    clearHighlight: async () => {},
    safeClick: (target) => {
      if (target.kind === 'menuBtn') {
        openMenu = target.post.menu.map((text) => ({
          text,
          disabled: false,
          item: { kind: 'menuItem', text, post: target.post },
        }));
      } else if (target.kind === 'menuItem') {
        openMenu = [];
        activeDialog = {
          text: 'Move to your trash?',
          buttons: [
            { text: 'Cancel', disabled: false, item: { kind: 'cancel' } },
            { text: 'Move', disabled: false, item: { kind: 'confirm', post: target.post } },
          ],
        };
      } else if (target.kind === 'confirm') {
        deletedIds.push(target.post.id);
        activeDialog = null;
      }
      return true;
    },
    findOpenMenuItems: () => openMenu,
    dismissOpenMenu: () => {
      openMenu = [];
      activeDialog = null;
    },
    findActiveDialog: () => activeDialog,
    getDialogText: (d) => (d ? d.text : ''),
    findDialogButtons: (d) => (d ? d.buttons : []),
    scrollDownForMore: async () => {},
  };

  const dryLogs = [];
  const engine = createCleanerEngine({
    dom,
    matcher,
    labels,
    settings: createBaseSettings({ dryRun: true }),
    onLog: (entry) => dryLogs.push(entry),
    onPostInspected: (_el, meta) => inspectedIds.push(meta.postKey),
  });

  // 1. Run Dry Run
  const drySnap = await engine.start('profile_timeline');
  assert.equal(drySnap.counters.dryRunMatched, 3);
  assert.equal(deletedIds.length, 0);
  assert.ok(inspectedIds.includes('posts:2'));
  assert.equal(dryLogs.find((l) => l.postKey === 'posts:2').outcome, 'dry_run');

  // 2. User clicks "Keep" on posts:2 and switches to Live mode
  engine.updateSettings({
    dryRun: false,
    excludedPosts: [
      { key: 'posts:2', postId: 'posts:2', fingerprint: 'keep this memory!', snippet: 'Keep this memory!' },
    ],
  });

  // 3. Run Live Cleanup
  const liveSnap = await engine.start('profile_timeline');
  assert.equal(liveSnap.state, 'completed');
  assert.equal(liveSnap.counters.trashed, 2);
  assert.equal(liveSnap.counters.skipped, 1);
  assert.deepEqual(deletedIds, ['posts:1', 'posts:3']);
});

test('Multi-batch infinite scroll loads past initial 5 posts and does not drop same-prefix posts with distinct postIds', async () => {
  const batch1 = [
    { id: 'posts:101', text: 'Syamsul Bahtiar shared a photo', menu: ['Move to trash', 'Edit post'] },
    { id: 'posts:102', text: 'Syamsul Bahtiar shared a photo', menu: ['Move to trash', 'Edit post'] },
    { id: 'posts:103', text: 'Syamsul Bahtiar shared a photo', menu: ['Move to trash', 'Edit post'] },
    { id: 'posts:104', text: 'Syamsul Bahtiar shared a photo', menu: ['Move to trash', 'Edit post'] },
    { id: 'posts:105', text: 'Syamsul Bahtiar shared a photo', menu: ['Move to trash', 'Edit post'] },
  ];
  const batch2 = [
    { id: 'posts:106', text: 'Older post 6', menu: ['Move to trash', 'Edit post'] },
    { id: 'posts:107', text: 'Older post 7', menu: ['Move to trash', 'Edit post'] },
    { id: 'posts:108', text: 'Older post 8', menu: ['Move to trash', 'Edit post'] },
    { id: 'posts:109', text: 'Older post 9', menu: ['Move to trash', 'Edit post'] },
  ];

  let posts = [...batch1];
  let scrollHeight = 3000;
  let scrollCalls = 0;
  let loading = false;
  let openMenu = [];

  const dom = {
    scanPageForRateLimit: () => null,
    findTopLevelPosts: () => posts,
    extractPostMeta: (p) => ({
      text: p.text,
      snippet: p.text,
      postId: p.id,
      postKey: p.id,
      fingerprint: p.text.toLowerCase(),
      isPinned: false,
    }),
    findPostMenuButton: (p) => ({ kind: 'menuBtn', post: p }),
    highlightElement: async () => {},
    clearHighlight: async () => {},
    safeClick: (target) => {
      if (target.kind === 'menuBtn') {
        openMenu = target.post.menu.map((text) => ({
          text,
          disabled: false,
          item: { kind: 'menuItem', text, post: target.post },
        }));
      }
      return true;
    },
    findOpenMenuItems: () => openMenu,
    dismissOpenMenu: () => {
      openMenu = [];
    },
    findActiveDialog: () => null,
    findDialogButtons: () => [],
    getScrollMetrics: () => ({ scrollY: scrollHeight - 800, scrollHeight, clientHeight: 800, atBottom: true }),
    isLoadingMore: () => loading,
    scrollDownForMore: async () => {
      scrollCalls += 1;
      if (scrollCalls === 1) {
        // Simulate Facebook loading spinner & appending batch 2
        loading = true;
        setTimeout(() => {
          posts = [...batch1, ...batch2];
          scrollHeight = 6200;
          loading = false;
        }, 120);
      }
    },
  };

  const engine = createCleanerEngine({
    dom,
    matcher,
    labels,
    settings: createBaseSettings({ dryRun: true, maxEmptyScrolls: 2 }),
  });

  const snap = await engine.start('profile_timeline');
  assert.equal(snap.state, 'completed');
  assert.equal(snap.counters.scanned, 9);
  assert.equal(snap.counters.dryRunMatched, 9);
});

test('Slow confirm dialog (~1500ms) with pre-existing Messenger dialog still confirms cleanly, and no_matching_action logs menu labels', async () => {
  const messengerDialog = { id: 'messenger_chat', text: 'Chat with Budi', buttons: [] };
  let dialogs = [messengerDialog];
  let openMenu = [];
  let confirmedSlow = false;

  const posts = [
    { id: 'posts:slow', text: 'Slow modal post', menu: ['Move to trash', 'Edit post'] },
    { id: 'posts:unmatched', text: 'Unremovable widget', menu: ['Save post', 'Copy link'] },
  ];

  const dom = {
    scanPageForRateLimit: () => null,
    findTopLevelPosts: () => posts,
    extractPostMeta: (p) => ({
      text: p.text,
      snippet: p.text,
      postId: p.id,
      postKey: p.id,
      fingerprint: p.text.toLowerCase(),
      isPinned: false,
    }),
    findPostMenuButton: (p) => ({ kind: 'menuBtn', post: p }),
    highlightElement: async () => {},
    clearHighlight: async () => {},
    findVisibleDialogs: () => [...dialogs],
    findActiveDialog: (excludeDialogs) => {
      const filtered = dialogs.filter((d) => {
        if (!excludeDialogs) return true;
        if (excludeDialogs instanceof Set) return !excludeDialogs.has(d);
        if (Array.isArray(excludeDialogs)) return !excludeDialogs.includes(d);
        return d !== excludeDialogs;
      });
      return filtered.length > 0 ? filtered[filtered.length - 1] : null;
    },
    getDialogText: (d) => (d ? d.text : ''),
    findDialogButtons: (d) => (d ? d.buttons : []),
    safeClick: (target) => {
      if (target.kind === 'menuBtn') {
        openMenu = target.post.menu.map((text) => ({
          text,
          disabled: false,
          item: { kind: 'menuItem', text, post: target.post },
        }));
      } else if (target.kind === 'menuItem') {
        openMenu = [];
        // Simulate slow 1450ms Facebook modal appearing while Messenger chat dialog already exists
        setTimeout(() => {
          dialogs.push({
            id: 'trash_confirm',
            text: 'Move to your trash?',
            buttons: [
              { text: 'Cancel', disabled: false, item: { kind: 'cancel' } },
              { text: 'Move', disabled: false, item: { kind: 'confirm' } },
            ],
          });
        }, 1450);
      } else if (target.kind === 'confirm') {
        confirmedSlow = true;
        dialogs = [messengerDialog];
      }
      return true;
    },
    findOpenMenuItems: () => openMenu,
    dismissOpenMenu: () => {
      openMenu = [];
    },
    scrollDownForMore: async () => {},
  };

  const logs = [];
  const engine = createCleanerEngine({
    dom,
    matcher,
    labels,
    settings: createBaseSettings({ dryRun: false, maxEmptyScrolls: 1 }),
    onLog: (entry) => logs.push(entry),
  });

  const snap = await engine.start('profile_timeline');
  assert.equal(snap.state, 'completed');
  assert.equal(confirmedSlow, true, 'Must wait for slow 1450ms confirm dialog while ignoring pre-existing Messenger dialog');
  assert.equal(snap.counters.trashed, 1);
  assert.equal(snap.counters.skipped, 1);
  const skipLog = logs.find((l) => l.outcome === 'skipped');
  assert.ok(skipLog && skipLog.reason.includes('Save post, Copy link'));
});

test('isInsideNestedArticle allows post button inside [aria-posinset] > [role="article"] and rejects nested comment article', () => {
  const domActions = require('../src/content/dom-actions.js');

  const wrapper = {
    getAttribute: (k) => (k === 'aria-posinset' ? '3' : null),
    contains: (node) => node === postArticle || node === commentArticle || node === postBtn || node === commentBtn,
  };
  const postArticle = {
    parentElement: wrapper,
    getAttribute: (k) => (k === 'role' ? 'article' : null),
    closest: (sel) => (sel === '[role="article"]' ? postArticle : null),
  };
  const commentArticle = {
    parentElement: postArticle,
    getAttribute: (k) => (k === 'role' ? 'article' : null),
    closest: (sel) => (sel === '[role="article"]' ? commentArticle : null),
  };
  wrapper.closest = () => null;
  const postBtn = {
    closest: (sel) => (sel === '[role="article"]' ? postArticle : null),
  };
  const commentBtn = {
    closest: (sel) => (sel === '[role="article"]' ? commentArticle : null),
  };

  assert.equal(domActions.isInsideNestedArticle(postBtn, wrapper), false);
  assert.equal(domActions.isInsideNestedArticle(commentBtn, wrapper), true);
  assert.equal(domActions.isInsideNestedArticle(commentBtn, postArticle), true);
  assert.equal(domActions.isInsideNestedArticle(postBtn, postArticle), false);
});

test('Lazy-loaded status menu waits for streamed Move to trash instead of skipping on initial Save/Edit items', async () => {
  const posts = [{ id: 'posts:status1', text: 'Old plain text status' }];
  let openMenu = [];
  let menuLoading = false;
  let activeDialog = null;
  let confirmed = false;

  const dom = {
    scanPageForRateLimit: () => null,
    findTopLevelPosts: () => posts,
    extractPostMeta: (p) => ({
      text: p.text,
      snippet: p.text,
      postId: p.id,
      postKey: p.id,
      fingerprint: p.text.toLowerCase(),
      isPinned: false,
    }),
    findPostMenuButton: (p) => ({ kind: 'menuBtn', post: p }),
    highlightElement: async () => {},
    clearHighlight: async () => {},
    isMenuLoading: () => menuLoading,
    findVisibleDialogs: () => (activeDialog ? [activeDialog] : []),
    findActiveDialog: () => activeDialog,
    getDialogText: (d) => (d ? d.text : ''),
    findDialogButtons: (d) => (d ? d.buttons : []),
    safeClick: (target) => {
      if (target.kind === 'menuBtn') {
        // Initial partial menu without Move to trash yet
        menuLoading = true;
        openMenu = [
          { text: 'Save post', disabled: false, item: { kind: 'save' } },
          { text: 'Edit post', disabled: false, item: { kind: 'edit' } },
        ];
        setTimeout(() => {
          openMenu = [
            ...openMenu,
            { text: 'Move to trash', disabled: false, item: { kind: 'trash' } },
          ];
          menuLoading = false;
        }, 300);
      } else if (target.kind === 'trash') {
        openMenu = [];
        activeDialog = {
          text: 'Move to your trash?',
          buttons: [
            { text: 'Cancel', disabled: false, item: { kind: 'cancel' } },
            { text: 'Move to archive', disabled: false, item: { kind: 'archive' } },
            { text: 'Move', disabled: false, item: { kind: 'confirm' } },
          ],
        };
      } else if (target.kind === 'confirm') {
        confirmed = true;
        activeDialog = null;
      }
      return true;
    },
    findOpenMenuItems: () => openMenu,
    dismissOpenMenu: () => {
      openMenu = [];
      menuLoading = false;
    },
    scrollDownForMore: async () => {},
  };

  const engine = createCleanerEngine({
    dom,
    matcher,
    labels,
    settings: createBaseSettings({ dryRun: false, maxEmptyScrolls: 1 }),
  });

  const snap = await engine.start('profile_timeline');
  assert.equal(snap.state, 'completed');
  assert.equal(confirmed, true);
  assert.equal(snap.counters.trashed, 1);
  assert.equal(snap.counters.skipped, 0);
});

test('Plain-text statuses with identical header/footer and empty postId get distinct full-body hashes and are all cleaned', async () => {
  const domActions = require('../src/content/dom-actions.js');
  const header = 'Syamsul Bahtiar ' + 'o d s p r t e n '.repeat(5);
  const footer = ' 7 0 Comment as Syamsul Bahtiar';
  const posts = [
    { text: `${header}Jangan masuk.. Berhentilah membuat orang bodoh terkenal${footer}` },
    { text: `${header}Status kedua dari tahun 2016 yang berbeda isinya${footer}` },
    { text: `${header}Status ketiga tanpa link permalink sama sekali${footer}` },
  ];

  // Confirm hashes are distinct despite identical first 64 chars and last 32 chars
  const hashes = new Set(posts.map((p) => domActions.fnv1aHash(p.text.toLowerCase())));
  assert.equal(hashes.size, 3);

  let openMenu = [];
  let activeDialog = null;
  let cleanedCount = 0;

  const dom = {
    scanPageForRateLimit: () => null,
    findTopLevelPosts: () => posts,
    extractPostMeta: (p) => {
      const norm = labels.normalizeText(p.text);
      const fp = `${norm.slice(0, 48)}#${domActions.fnv1aHash(norm)}`;
      return {
        text: p.text,
        snippet: p.text.slice(0, 140),
        postId: '',
        fingerprint: fp,
        postKey: `fp:${fp}`,
        isPinned: false,
      };
    },
    findPostMenuButton: (p) => ({ kind: 'menuBtn', post: p }),
    highlightElement: async () => {},
    clearHighlight: async () => {},
    findVisibleDialogs: () => (activeDialog ? [activeDialog] : []),
    findActiveDialog: () => activeDialog,
    getDialogText: (d) => (d ? d.text : ''),
    findDialogButtons: (d) => (d ? d.buttons : []),
    safeClick: (target) => {
      if (target.kind === 'menuBtn') {
        openMenu = [{ text: 'Move to trash', disabled: false, item: { kind: 'trash' } }];
      } else if (target.kind === 'trash') {
        openMenu = [];
        activeDialog = {
          text: 'Move to your trash?',
          buttons: [{ text: 'Move', disabled: false, item: { kind: 'confirm' } }],
        };
      } else if (target.kind === 'confirm') {
        cleanedCount += 1;
        activeDialog = null;
      }
      return true;
    },
    findOpenMenuItems: () => openMenu,
    dismissOpenMenu: () => {
      openMenu = [];
    },
    scrollDownForMore: async () => {},
  };

  const engine = createCleanerEngine({
    dom,
    matcher,
    labels,
    settings: createBaseSettings({ dryRun: false, maxEmptyScrolls: 1 }),
  });

  const snap = await engine.start('profile_timeline');
  assert.equal(snap.state, 'completed');
  assert.equal(cleanedCount, 3);
  assert.equal(snap.counters.trashed, 3);
});

test('Overlapping scroll advances down tall wall without burning emptyScrolls before reaching bottom', async () => {
  let scrollY = 0;
  const scrollHeight = 2400;
  const clientHeight = 800;
  let visiblePosts = [];
  let openMenu = [];

  const dom = {
    scanPageForRateLimit: () => null,
    findTopLevelPosts: () => visiblePosts,
    extractPostMeta: (p) => ({
      text: p.text,
      snippet: p.text,
      postId: p.id,
      postKey: p.id,
      fingerprint: p.id,
      isPinned: false,
    }),
    findPostMenuButton: (p) => ({ kind: 'menuBtn', post: p }),
    highlightElement: async () => {},
    clearHighlight: async () => {},
    findOpenMenuItems: () => openMenu,
    dismissOpenMenu: () => {
      openMenu = [];
    },
    safeClick: (target) => {
      if (target.kind === 'menuBtn') {
        openMenu = [{ text: 'Move to trash', disabled: false, item: { kind: 'trash' } }];
      }
      return true;
    },
    findActiveDialog: () => null,
    findDialogButtons: () => [],
    getScrollMetrics: () => ({
      scrollY,
      scrollHeight,
      clientHeight,
      atBottom: scrollY + clientHeight >= scrollHeight - 80,
    }),
    scrollDownForMore: async () => {
      scrollY = Math.min(scrollHeight - clientHeight, scrollY + 550);
      // Reveal a short status post halfway down the wall
      if (scrollY >= 1100 && visiblePosts.length === 0) {
        visiblePosts = [{ id: 'posts:midwall', text: '2016 short text status' }];
      }
    },
  };

  const engine = createCleanerEngine({
    dom,
    matcher,
    labels,
    settings: createBaseSettings({ dryRun: true, maxEmptyScrolls: 1 }),
  });

  const snap = await engine.start('profile_timeline');
  assert.equal(snap.state, 'completed');
  assert.equal(snap.counters.dryRunMatched, 1);
});
