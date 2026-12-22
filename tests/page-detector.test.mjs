import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const pageDetector = require('../src/shared/page-detector.js');

test('detects non-Facebook URLs safely', () => {
  const res = pageDetector.detectPage('https://example.com/me');
  assert.equal(res.isFacebook, false);
  assert.equal(res.pageType, 'non_fb');
  assert.equal(res.canRun, false);
});

test('detects Activity Log URLs on www and web.facebook.com', () => {
  const res1 = pageDetector.detectPage(
    'https://www.facebook.com/me/allactivity?activity_history=false&category_key=MANAGEPOSTSPUBLISHED'
  );
  assert.equal(res1.isFacebook, true);
  assert.equal(res1.pageType, 'activity_log');
  assert.equal(res1.recommendedEngine, 'activity_log_bulk');
  assert.equal(res1.canRun, true);

  const res2 = pageDetector.detectPage('https://web.facebook.com/john.doe/allactivity');
  assert.equal(res2.pageType, 'activity_log');
  assert.equal(res2.canRun, true);
});

test('blocks Home Feed, Groups, Watch, Marketplace, and Messages', () => {
  const blockedUrls = [
    'https://www.facebook.com/',
    'https://www.facebook.com/groups/123456',
    'https://www.facebook.com/watch/',
    'https://www.facebook.com/marketplace/item/999',
    'https://www.facebook.com/messages/t/123',
  ];
  for (const url of blockedUrls) {
    const res = pageDetector.detectPage(url, { isOwnProfile: false });
    assert.equal(res.isFacebook, true);
    assert.equal(res.pageType, 'other_fb');
    assert.equal(res.canRun, false);
  }
});

test('detects own profile via /me or DOM ownership hint, and blocks unverified foreign profiles', () => {
  const me = pageDetector.detectPage('https://www.facebook.com/me');
  assert.equal(me.pageType, 'profile_own');
  assert.equal(me.recommendedEngine, 'profile_timeline');
  assert.equal(me.canRun, true);

  const ownSlug = pageDetector.detectPage('https://www.facebook.com/alex.rivera', {
    isOwnProfile: true,
  });
  assert.equal(ownSlug.pageType, 'profile_own');
  assert.equal(ownSlug.canRun, true);

  const foreign = pageDetector.detectPage('https://www.facebook.com/someone.else', {
    isOwnProfile: false,
  });
  assert.equal(foreign.pageType, 'profile_unverified');
  assert.equal(foreign.canRun, false);

  const overridden = pageDetector.detectPage('https://www.facebook.com/someone.else', {
    isOwnProfile: false,
    allowOverride: true,
  });
  assert.equal(overridden.pageType, 'profile_override');
  assert.equal(overridden.canRun, true);
});

test('blocks Activity Log comment and reaction categories so comments are never touched', () => {
  const blockedUrls = [
    'https://www.facebook.com/me/allactivity?category_key=COMMENTSCLUSTER',
    'https://www.facebook.com/me/allactivity?category_key=COMMENTS',
    'https://www.facebook.com/me/allactivity?category_key=LIKESANDREACTIONS',
    'https://web.facebook.com/john/allactivity?category_key=INTERACTIONS',
  ];
  for (const url of blockedUrls) {
    const res = pageDetector.detectPage(url);
    assert.equal(res.isFacebook, true);
    assert.equal(res.pageType, 'activity_log_comments');
    assert.equal(res.canRun, false);
  }
});

test('detects Manage Posts modal when open on profile', () => {
  const modal = pageDetector.detectPage('https://www.facebook.com/profile.php?id=10001', {
    isOwnProfile: true,
    hasManagePostsModal: true,
  });
  assert.equal(modal.pageType, 'manage_posts_modal');
  assert.equal(modal.recommendedEngine, 'manage_posts_modal');
  assert.equal(modal.canRun, true);
});
