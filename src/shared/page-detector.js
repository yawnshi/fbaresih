(function (root) {
  'use strict';

  const QUICK_URLS = Object.freeze({
    profile: 'https://www.facebook.com/me',
    activityLogPosts:
      'https://www.facebook.com/me/allactivity?activity_history=false&category_key=MANAGEPOSTSPUBLISHED',
    activityLogTagged:
      'https://www.facebook.com/me/allactivity?activity_history=false&category_key=TAGGEDBYOTHERS',
    activityLogTrash:
      'https://www.facebook.com/me/allactivity?activity_history=false&category_key=TRASH',
    activityLogArchive:
      'https://www.facebook.com/me/allactivity?activity_history=false&category_key=ARCHIVE',
  });

  const ALLOWED_HOSTS = new Set(['www.facebook.com', 'web.facebook.com']);

  const NON_PROFILE_PREFIXES = [
    '/groups',
    '/watch',
    '/marketplace',
    '/reel',
    '/reels',
    '/gaming',
    '/messages',
    '/notifications',
    '/settings',
    '/friends',
    '/bookmarks',
    '/events',
    '/pages',
    '/ads',
    '/stories',
    '/saved',
    '/search',
    '/photo',
    '/photos',
    '/videos',
    '/memories',
    '/fundraisers',
    '/help',
    '/login',
    '/checkpoint',
  ];

  function detectPage(urlString, domHints = {}) {
    const hints = domHints && typeof domHints === 'object' ? domHints : {};

    let parsed;
    try {
      parsed = new URL(String(urlString || ''));
    } catch (_err) {
      return {
        isFacebook: false,
        pageType: 'non_fb',
        recommendedEngine: null,
        canRun: false,
        warning: 'Open Facebook to use FB Profile Cleaner.',
      };
    }

    const host = parsed.hostname.toLowerCase();
    if (!ALLOWED_HOSTS.has(host)) {
      return {
        isFacebook: false,
        pageType: 'non_fb',
        recommendedEngine: null,
        canRun: false,
        warning: 'Open www.facebook.com or web.facebook.com to use FB Profile Cleaner.',
      };
    }

    const pathname = parsed.pathname.toLowerCase().replace(/\/+$/, '') || '/';

    if (pathname.includes('/allactivity')) {
      const categoryKey = String(parsed.searchParams.get('category_key') || '').toUpperCase();
      const blockedCategories = ['COMMENT', 'REACTION', 'LIKE', 'INTERACTION', 'SEARCH', 'VIDEO'];
      if (blockedCategories.some((token) => categoryKey.includes(token))) {
        return {
          isFacebook: true,
          pageType: 'activity_log_comments',
          recommendedEngine: null,
          canRun: false,
          warning:
            'This Activity Log view shows comments or interactions, not posts. Open "Activity Log — Manage Posts" instead.',
        };
      }
      return {
        isFacebook: true,
        pageType: 'activity_log',
        recommendedEngine: 'activity_log_bulk',
        canRun: true,
        warning: null,
      };
    }

    if (pathname === '/') {
      return {
        isFacebook: true,
        pageType: 'other_fb',
        recommendedEngine: null,
        canRun: false,
        warning: 'You are on the Home Feed. Open your Profile or Activity Log first.',
      };
    }

    for (const prefix of NON_PROFILE_PREFIXES) {
      if (pathname === prefix || pathname.startsWith(`${prefix}/`)) {
        return {
          isFacebook: true,
          pageType: 'other_fb',
          recommendedEngine: null,
          canRun: false,
          warning: 'Navigate to your own Profile (Posts) or Activity Log to run cleanup.',
        };
      }
    }

    // Profile candidate (/me, /profile.php, or /<username>)
    if (hints.hasManagePostsModal) {
      return {
        isFacebook: true,
        pageType: 'manage_posts_modal',
        recommendedEngine: 'manage_posts_modal',
        canRun: true,
        warning: null,
      };
    }

    const isMePath = pathname === '/me' || pathname.startsWith('/me/');
    if (hints.isOwnProfile || isMePath) {
      return {
        isFacebook: true,
        pageType: 'profile_own',
        recommendedEngine: 'profile_timeline',
        canRun: true,
        warning: null,
      };
    }

    if (hints.allowOverride) {
      return {
        isFacebook: true,
        pageType: 'profile_override',
        recommendedEngine: 'profile_timeline',
        canRun: true,
        warning: 'Profile ownership could not be auto-verified. Ensure this is your own profile.',
      };
    }

    return {
      isFacebook: true,
      pageType: 'profile_unverified',
      recommendedEngine: 'profile_timeline',
      canRun: false,
      warning:
        'Could not verify this is your own profile. Open "My Profile" or "Activity Log", or enable profile override in Options.',
    };
  }

  const api = {
    QUICK_URLS,
    ALLOWED_HOSTS,
    NON_PROFILE_PREFIXES,
    detectPage,
  };

  root.FBCleaner = root.FBCleaner || {};
  root.FBCleaner.pageDetector = api;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : self);
