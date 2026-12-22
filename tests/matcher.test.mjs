import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const labels = require('../src/shared/labels.js');
const matcher = require('../src/shared/matcher.js');

const autoLabels = labels.getLabels('auto');

test('trash_delete strategy prioritizes Move to trash over Hide from profile (EN & ID)', () => {
  const enItems = [
    { text: 'Save post', disabled: false, item: 'save' },
    { text: 'Hide from profile', disabled: false, item: 'hide' },
    { text: 'Move to trash', disabled: false, item: 'trash' },
    { text: 'Move to archive', disabled: false, item: 'archive' },
  ];
  const enPick = matcher.pickBestMenuItem(enItems, {
    strategy: 'trash_delete',
    labelSet: autoLabels,
  });
  assert.equal(enPick.category, 'trash');
  assert.equal(enPick.item, 'trash');

  const idItems = [
    { text: 'Simpan postingan', disabled: false, item: 'save' },
    { text: 'Sembunyikan dari profil', disabled: false, item: 'hide' },
    { text: 'Pindahkan ke sampah', disabled: false, item: 'trash_id' },
  ];
  const idPick = matcher.pickBestMenuItem(idItems, {
    strategy: 'trash_delete',
    labelSet: autoLabels,
  });
  assert.equal(idPick.category, 'trash');
  assert.equal(idPick.item, 'trash_id');
});

test('trash_delete falls back to Hide from profile / Remove tag when Trash/Delete unavailable', () => {
  const friendPostItems = [
    { text: 'Save post', disabled: false, item: 'save' },
    { text: 'Remove tag', disabled: false, item: 'untag' },
    { text: 'Hide from profile', disabled: false, item: 'hide' },
  ];
  const pick = matcher.pickBestMenuItem(friendPostItems, {
    strategy: 'trash_delete',
    labelSet: autoLabels,
  });
  assert.equal(pick.category, 'hide');
  assert.equal(pick.item, 'hide');

  const taggedOnly = [
    { text: 'Hapus tanda', disabled: false, item: 'untag_id' },
  ];
  const pickTag = matcher.pickBestMenuItem(taggedOnly, {
    strategy: 'trash_delete',
    labelSet: autoLabels,
  });
  assert.equal(pickTag.category, 'untag');
  assert.equal(pickTag.item, 'untag_id');
});

test('archive and hide_untag strategies respect their priority lists', () => {
  const items = [
    { text: 'Move to trash', disabled: false, item: 'trash' },
    { text: 'Move to archive', disabled: false, item: 'archive' },
    { text: 'Hide from profile', disabled: false, item: 'hide' },
  ];

  const archPick = matcher.pickBestMenuItem(items, {
    strategy: 'archive',
    labelSet: autoLabels,
  });
  assert.equal(archPick.category, 'archive');

  const hidePick = matcher.pickBestMenuItem(items, {
    strategy: 'hide_untag',
    labelSet: autoLabels,
  });
  assert.equal(hidePick.category, 'hide');
});

test('hard exclusions prevent matching Delete comment or Hide all from user', () => {
  assert.equal(matcher.classifyMenuAction('Delete comment', autoLabels), null);
  assert.equal(matcher.classifyMenuAction('Hapus komentar', autoLabels), null);
  assert.equal(matcher.classifyMenuAction('Hide all from John Doe', autoLabels), null);
  assert.equal(matcher.classifyMenuAction('Sembunyikan semua dari Budi', autoLabels), null);
});

test('disabled menu items are ignored', () => {
  const items = [
    { text: 'Move to trash', disabled: true, item: 'trash_disabled' },
    { text: 'Remove tags', disabled: false, item: 'untag_enabled' },
  ];
  const pick = matcher.pickBestMenuItem(items, {
    strategy: 'trash_delete',
    labelSet: autoLabels,
  });
  assert.equal(pick.category, 'untag');
  assert.equal(pick.item, 'untag_enabled');
});

test('dialog button classification always prioritizes Cancel/Batal exclusions over Confirm', () => {
  assert.equal(matcher.classifyDialogButton('Cancel', autoLabels), 'cancel');
  assert.equal(matcher.classifyDialogButton('Batal', autoLabels), 'cancel');
  assert.equal(matcher.classifyDialogButton('Close', autoLabels), 'cancel');
  assert.equal(matcher.classifyDialogButton('Move to trash', autoLabels), 'confirm');
  assert.equal(matcher.classifyDialogButton('Pindahkan ke sampah', autoLabels), 'confirm');
  assert.equal(matcher.classifyDialogButton('Next', autoLabels), 'next');
  assert.equal(matcher.classifyDialogButton('Berikutnya', autoLabels), 'next');

  const buttons = [
    { text: 'Cancel', disabled: false, item: 'cancel_btn' },
    { text: 'Move', disabled: false, item: 'confirm_btn' },
  ];
  const picked = matcher.pickConfirmButton(buttons, autoLabels);
  assert.equal(picked.item, 'confirm_btn');
});

test('custom label overrides merge cleanly into matching', () => {
  const customSet = labels.getLabels('en', {
    trash: ['nuke this post'],
    confirm: ['yes nuke it'],
  });
  const menuPick = matcher.pickBestMenuItem(
    [{ text: 'Nuke this post', disabled: false, item: 'nuke' }],
    { strategy: 'trash_delete', labelSet: customSet }
  );
  assert.equal(menuPick.category, 'trash');
  assert.equal(menuPick.item, 'nuke');

  const confirmPick = matcher.pickConfirmButton(
    [
      { text: 'Cancel', disabled: false, item: 'c' },
      { text: 'Yes nuke it', disabled: false, item: 'y' },
    ],
    customSet
  );
  assert.equal(confirmPick.item, 'y');
});

test('shouldSkipPost respects skipPinned and excludeKeywords', () => {
  assert.deepEqual(
    matcher.shouldSkipPost({ text: 'Hello world', isPinned: true }, { skipPinned: true }),
    { skip: true, reason: 'pinned_post' }
  );
  assert.deepEqual(
    matcher.shouldSkipPost({ text: 'Hello world', isPinned: true }, { skipPinned: false }),
    { skip: false, reason: null }
  );
  assert.deepEqual(
    matcher.shouldSkipPost(
      { text: 'My Graduation Day 2024!', isPinned: false },
      { excludeKeywords: ['wedding', 'graduation'] }
    ),
    { skip: true, reason: 'excluded_keyword:graduation' }
  );

  assert.deepEqual(
    matcher.shouldSkipPost(
      { postKey: 'posts:123', postId: 'posts:123', fingerprint: 'hello', text: 'Hello' },
      { excludedPosts: [{ key: 'posts:123', postId: 'posts:123', fingerprint: 'hello' }] }
    ),
    { skip: true, reason: 'excluded_post' }
  );

  assert.deepEqual(
    matcher.shouldSkipPost(
      { postKey: 'fp:keep this one', postId: '', fingerprint: 'keep this one', text: 'Keep this one' },
      { excludedPosts: [{ key: 'fp:keep this one', postId: '', fingerprint: 'keep this one' }] }
    ),
    { skip: true, reason: 'excluded_post' }
  );
});

test('detectRateLimitMessage catches EN and ID Facebook rate-limit alerts', () => {
  assert.equal(
    matcher.detectRateLimitMessage("You're Temporarily Blocked from using this feature.", autoLabels),
    'temporarily blocked'
  );
  assert.equal(
    matcher.detectRateLimitMessage('Maaf, Anda diblokir sementara. Coba lagi nanti.', autoLabels),
    'diblokir sementara'
  );
  assert.equal(matcher.detectRateLimitMessage('Post moved to trash.', autoLabels), null);
});

test('timeline post menu button matching accepts post options and rejects comment buttons', () => {
  assert.equal(matcher.isPostMenuButtonLabel('Actions for this post', autoLabels, 'timeline'), true);
  assert.equal(matcher.isPostMenuButtonLabel('Actions for this story', autoLabels, 'timeline'), true);
  assert.equal(
    matcher.isPostMenuButtonLabel('Tindakan untuk postingan ini', autoLabels, 'timeline'),
    true
  );
  assert.equal(
    matcher.isPostMenuButtonLabel('Tindakan untuk cerita ini', autoLabels, 'timeline'),
    true
  );
  assert.equal(matcher.isPostMenuButtonLabel('More options', autoLabels, 'timeline'), true);
  assert.equal(matcher.isPostMenuButtonLabel('Action options', autoLabels, 'timeline'), true);
  assert.equal(matcher.isPostMenuButtonLabel('Post options', autoLabels, 'timeline'), true);
  assert.equal(matcher.isPostMenuButtonLabel('Opsi lainnya', autoLabels, 'timeline'), true);
  assert.equal(matcher.isPostMenuButtonLabel('Opsi tindakan', autoLabels, 'timeline'), true);

  // Comment & non-post buttons MUST still be rejected
  assert.equal(matcher.isPostMenuButtonLabel('Edit or delete this', autoLabels, 'timeline'), false);
  assert.equal(matcher.isPostMenuButtonLabel('Edit atau hapus ini', autoLabels, 'timeline'), false);
  assert.equal(matcher.isPostMenuButtonLabel('Hide or report this', autoLabels, 'timeline'), false);
  assert.equal(matcher.isPostMenuButtonLabel('Add to story', autoLabels, 'timeline'), false);
  assert.equal(matcher.isPostMenuButtonLabel('Close', autoLabels, 'timeline'), false);
  assert.equal(matcher.isPostMenuButtonLabel('Tutup', autoLabels, 'timeline'), false);
  assert.equal(matcher.isPostMenuButtonLabel('More', autoLabels, 'timeline'), false);
  assert.equal(matcher.isPostMenuButtonLabel('Lainnya', autoLabels, 'timeline'), false);
  assert.equal(
    matcher.isPostMenuButtonLabel('Actions for this comment', autoLabels, 'timeline'),
    false
  );

  // Activity Log row menus accept Action options / More options but still reject Edit or delete
  assert.equal(matcher.isPostMenuButtonLabel('Action options', autoLabels, 'activity_log'), true);
  assert.equal(matcher.isPostMenuButtonLabel('Opsi tindakan', autoLabels, 'activity_log'), true);
  assert.equal(
    matcher.isPostMenuButtonLabel('Edit or delete this', autoLabels, 'activity_log'),
    false
  );
});

test('special post actions (life event, remove post, hide from your profile, move to your trash) classify cleanly', () => {
  assert.equal(matcher.classifyMenuAction('Delete life event', autoLabels).category, 'delete');
  assert.equal(matcher.classifyMenuAction('Hapus peristiwa penting', autoLabels).category, 'delete');
  assert.equal(matcher.classifyMenuAction('Delete status', autoLabels).category, 'delete');
  assert.equal(matcher.classifyMenuAction('Remove post', autoLabels).category, 'delete');
  assert.equal(matcher.classifyMenuAction('Hide from your profile', autoLabels).category, 'hide');
  assert.equal(matcher.classifyMenuAction('Remove from timeline', autoLabels).category, 'hide');
  assert.equal(matcher.classifyMenuAction('Move to your trash', autoLabels).category, 'trash');
});

test('short words (no, ok, ya) require word boundaries and Trash confirm ignores secondary Archive button', () => {
  assert.equal(matcher.matchesPhrase('notifications', 'no'), 0);
  assert.equal(matcher.matchesPhrase('blokir', 'ok'), 0);
  assert.equal(matcher.matchesPhrase('no', 'no'), 100);

  const trashDialogButtons = [
    { text: 'Cancel', disabled: false, item: 'cancel' },
    { text: 'Move to archive', disabled: false, item: 'archive' },
    { text: 'Move', disabled: false, item: 'move' },
  ];
  const picked = matcher.pickConfirmButton(trashDialogButtons, autoLabels, {
    actionCategory: 'trash',
  });
  assert.equal(picked.item, 'move');
});

test('isCommentMenu blocks comment menus while allowing real post menus', () => {
  const enCommentMenu = [
    { text: 'Edit', disabled: false, item: 'edit' },
    { text: 'Delete', disabled: false, item: 'del' },
  ];
  assert.equal(matcher.isCommentMenu(enCommentMenu, autoLabels, { context: 'timeline' }), true);
  assert.equal(
    matcher.pickBestMenuItem(enCommentMenu, {
      strategy: 'trash_delete',
      labelSet: autoLabels,
      context: 'timeline',
    }),
    null
  );

  const idCommentMenu = [
    { text: 'Edit', disabled: false, item: 'edit' },
    { text: 'Hapus', disabled: false, item: 'del' },
  ];
  assert.equal(matcher.isCommentMenu(idCommentMenu, autoLabels, { context: 'timeline' }), true);

  const hideCommentMenu = [
    { text: 'Hide comment', disabled: false, item: 'hc' },
    { text: 'Delete', disabled: false, item: 'del' },
  ];
  assert.equal(matcher.isCommentMenu(hideCommentMenu, autoLabels, { context: 'timeline' }), true);
  assert.equal(
    matcher.isCommentMenu(hideCommentMenu, autoLabels, { context: 'activity_log' }),
    true
  );

  const realPostMenu = [
    { text: 'Save post', disabled: false, item: 'save' },
    { text: 'Edit post', disabled: false, item: 'edit' },
    { text: 'Move to trash', disabled: false, item: 'trash' },
  ];
  assert.equal(matcher.isCommentMenu(realPostMenu, autoLabels, { context: 'timeline' }), false);

  const activityBulkToolbar = [
    { text: 'Archive', disabled: false, item: 'arch' },
    { text: 'Trash', disabled: false, item: 'trash' },
  ];
  assert.equal(
    matcher.isCommentMenu(activityBulkToolbar, autoLabels, { context: 'activity_log' }),
    false
  );
});

test('isCommentActivityText and isCommentDialog detect EN & ID comments accurately', () => {
  assert.equal(matcher.isCommentActivityText("You commented on Budi's post.", autoLabels), true);
  assert.equal(matcher.isCommentActivityText('Anda mengomentari foto Rani.', autoLabels), true);
  assert.equal(matcher.isCommentActivityText('You replied to a comment.', autoLabels), true);
  assert.equal(matcher.isCommentActivityText('Anda membalas komentar.', autoLabels), true);
  assert.equal(matcher.isCommentActivityText('You shared a post on your timeline.', autoLabels), false);
  assert.equal(matcher.isCommentActivityText('Anda membagikan postingan.', autoLabels), false);

  assert.equal(
    matcher.isCommentDialog('Delete comment? Are you sure you want to delete this comment?', autoLabels),
    true
  );
  assert.equal(
    matcher.isCommentDialog('Hapus komentar ini? Komentar Anda akan dihapus secara permanen.', autoLabels),
    true
  );
  assert.equal(
    matcher.isCommentDialog('Move to your trash? Items in your trash are deleted after 30 days.', autoLabels),
    false
  );
});
