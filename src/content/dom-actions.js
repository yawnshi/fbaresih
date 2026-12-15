(function (root) {
  'use strict';

  const HUD_ROOT_ID = 'fb-cleaner-root';
  const CLEANER_UI_ATTR = 'data-fb-cleaner-ui';
  const KEEP_HOST_ATTR = 'data-fb-cleaner-keep-host';
  const postElementRegistry = new Map();
  const postMenuButtonCache = new WeakMap();

  function getLabelsApi() {
    if (root.FBCleaner && root.FBCleaner.labels) return root.FBCleaner.labels;
    if (typeof require === 'function') return require('../shared/labels.js');
    throw new Error('FBCleaner.labels must be loaded before dom-actions.js');
  }

  function getMatcherApi() {
    if (root.FBCleaner && root.FBCleaner.matcher) return root.FBCleaner.matcher;
    if (typeof require === 'function') return require('../shared/matcher.js');
    throw new Error('FBCleaner.matcher must be loaded before dom-actions.js');
  }

  function isInsideHud(el) {
    if (!el || typeof el.closest !== 'function') return false;
    return Boolean(el.closest(`#${HUD_ROOT_ID}, [${CLEANER_UI_ATTR}="true"]`));
  }

  function isVisible(el) {
    if (!el || !el.isConnected || isInsideHud(el)) return false;
    if (el.getAttribute && el.getAttribute('aria-hidden') === 'true') return false;
    try {
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
        return false;
      }
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    } catch (_err) {
      return false;
    }
  }

  function isDisabled(el) {
    if (!el) return true;
    if (el.disabled === true) return true;
    const ariaDisabled = el.getAttribute && el.getAttribute('aria-disabled');
    return ariaDisabled === 'true';
  }

  function fnv1aHash(str) {
    let hash = 0x811c9dc5;
    const input = String(str || '');
    for (let i = 0; i < input.length; i += 1) {
      hash ^= input.charCodeAt(i);
      hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0).toString(16).padStart(8, '0');
  }

  function getActiveMainContainer() {
    if (typeof document === 'undefined') return null;
    const mains = document.querySelectorAll('[role="main"]');
    let best = null;
    let bestHeight = -1;
    for (const el of mains) {
      if (!isVisible(el)) continue;
      let h = 0;
      try {
        h = el.getBoundingClientRect().height || 0;
      } catch (_err) {
        h = 0;
      }
      if (h > bestHeight) {
        bestHeight = h;
        best = el;
      }
    }
    return best || document.querySelector('[role="main"]') || document.body;
  }

  function getElementLabel(el) {
    if (!el) return '';
    const parts = [];
    if (el.getAttribute) {
      const aria = el.getAttribute('aria-label');
      if (aria) parts.push(aria);
      const labelledBy = el.getAttribute('aria-labelledby');
      if (labelledBy && typeof document !== 'undefined') {
        for (const id of labelledBy.split(/\s+/)) {
          const ref = id ? document.getElementById(id) : null;
          if (ref) {
            const refText = (ref.innerText || ref.textContent || '').trim();
            if (refText) parts.push(refText);
          }
        }
      }
      const title = el.getAttribute('title');
      if (title) parts.push(title);
    }
    if (parts.length === 0 && typeof el.querySelector === 'function') {
      const childLabeled = el.querySelector('[aria-label], [title], svg title');
      if (childLabeled) {
        const cAria = childLabeled.getAttribute && childLabeled.getAttribute('aria-label');
        const cTitle = childLabeled.getAttribute && childLabeled.getAttribute('title');
        const cText = (childLabeled.textContent || '').trim();
        if (cAria) parts.push(cAria);
        else if (cTitle) parts.push(cTitle);
        else if (cText) parts.push(cText);
      }
    }
    const text = (el.innerText || el.textContent || '').trim();
    if (text) parts.push(text);
    return getLabelsApi().normalizeText(parts.join(' '));
  }

  function getPrimaryElementText(el) {
    if (!el) return '';
    const aria = el.getAttribute ? el.getAttribute('aria-label') : '';
    const text = (el.innerText || el.textContent || '').trim();
    return (text || aria || '').replace(/\s+/g, ' ').trim();
  }

  function safeClick(el) {
    if (!el || !el.isConnected) return false;
    try {
      const rect = el.getBoundingClientRect();
      const inSafeBand = rect.top >= 72 && rect.bottom <= (window.innerHeight || 800) - 24;
      if (!inSafeBand && typeof el.scrollIntoView === 'function') {
        el.scrollIntoView({ behavior: 'auto', block: 'center' });
      }
      if (typeof el.focus === 'function') {
        el.focus({ preventScroll: true });
      }
      try {
        if (typeof PointerEvent === 'function') {
          el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
        }
        el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
        if (typeof PointerEvent === 'function') {
          el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true }));
        }
        el.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true }));
      } catch (_evErr) {
        // Fallback cleanly to el.click()
      }
      el.click();
      return true;
    } catch (_err) {
      return false;
    }
  }

  function highlightElement(el, color = '#f59e0b') {
    if (!el || !el.isConnected) return Promise.resolve();
    return new Promise((resolve) => {
      window.requestAnimationFrame(() => {
        try {
          el.dataset.fbCleanerPrevOutline = el.style.outline || '';
          el.dataset.fbCleanerPrevOutlineOffset = el.style.outlineOffset || '';
          el.style.outline = `2px solid ${color}`;
          el.style.outlineOffset = '2px';
        } catch (_err) {
          // Ignore detached element errors
        }
        resolve();
      });
    });
  }

  function clearHighlight(el) {
    if (!el || !el.isConnected) return Promise.resolve();
    return new Promise((resolve) => {
      window.requestAnimationFrame(() => {
        try {
          if ('fbCleanerPrevOutline' in el.dataset) {
            el.style.outline = el.dataset.fbCleanerPrevOutline;
            el.style.outlineOffset = el.dataset.fbCleanerPrevOutlineOffset || '';
            delete el.dataset.fbCleanerPrevOutline;
            delete el.dataset.fbCleanerPrevOutlineOffset;
          }
        } catch (_err) {
          // Ignore detached element errors
        }
        resolve();
      });
    });
  }

  function findVisible(selector, rootNode = document) {
    if (!rootNode || typeof rootNode.querySelectorAll !== 'function') return [];
    const nodes = rootNode.querySelectorAll(selector);
    const out = [];
    for (const el of nodes) {
      if (isVisible(el)) out.push(el);
    }
    return out;
  }

  function findManagePostsModal(labelSet) {
    const matcher = getMatcherApi();
    const dialogs = findVisible('[role="dialog"]', document);
    for (const dialog of dialogs) {
      const text = getElementLabel(dialog);
      const hasManageHeading = matcher.matchesAnyPhrase(text, labelSet.managePostsButtons) !== null;
      const checkboxes = findVisible('[role="checkbox"], input[type="checkbox"]', dialog);
      const buttons = findDialogButtons(dialog);
      const hasNext = buttons.some(
        (b) => matcher.classifyDialogButton(b.text, labelSet) === 'next'
      );
      const hasManageActions = buttons.some(
        (b) => matcher.classifyMenuAction(b.text, labelSet) !== null
      );
      if (hasManageHeading || (checkboxes.length > 0 && (hasNext || hasManageActions))) {
        return {
          dialog,
          checkboxes,
          buttons,
          nextButton:
            buttons.find((b) => !b.disabled && matcher.classifyDialogButton(b.text, labelSet) === 'next') ||
            null,
        };
      }
    }
    return null;
  }

  function detectDomHints(labelSet, allowOverride = false) {
    const matcher = getMatcherApi();
    const main = getActiveMainContainer();
    let isOwnProfile = false;

    const buttons = findVisible('a[role="button"], div[role="button"], button, a', main);
    for (const btn of buttons) {
      const label = getElementLabel(btn);
      if (matcher.matchesAnyPhrase(label, labelSet.ownProfileIndicators)) {
        isOwnProfile = true;
        break;
      }
    }

    const hasManagePostsModal = Boolean(findManagePostsModal(labelSet));
    return {
      isOwnProfile,
      hasManagePostsModal,
      allowOverride: Boolean(allowOverride),
    };
  }

  function isCommentElement(el, labelSet) {
    if (!el) return false;
    const matcher = getMatcherApi();
    const labelsApi = getLabelsApi();
    const activeLabels = labelSet || labelsApi.getLabels('auto');
    let cur = el;
    let depth = 0;

    while (cur && depth < 8) {
      if (cur.getAttribute) {
        const role = cur.getAttribute('role');
        if (role === 'main') break;
        const aria = labelsApi.normalizeText(cur.getAttribute('aria-label') || '');
        if (aria) {
          if (matcher.isCommentElementText(aria, activeLabels)) return true;
          if (
            aria.startsWith('comment') ||
            aria.startsWith('reply') ||
            aria.startsWith('komentar') ||
            aria.startsWith('balasan')
          ) {
            return true;
          }
        }
      }
      cur = cur.parentElement;
      depth += 1;
    }
    return false;
  }

  function countButtonsInside(container, buttons) {
    if (!container || !Array.isArray(buttons)) return 0;
    let count = 0;
    for (const b of buttons) {
      if (container.contains(b)) {
        count += 1;
        if (count > 1) return count;
      }
    }
    return count;
  }

  function resolvePostContainerFromMenuButton(btn, main, allTimelineButtons) {
    if (!btn) return null;
    const buttons = Array.isArray(allTimelineButtons) ? allTimelineButtons : [btn];

    const preferredSelectors = [
      '[aria-posinset]',
      '[data-pagelet^="ProfileTimelineFeedUnit"]',
      '[data-pagelet^="FeedUnit"]',
    ];
    for (const sel of preferredSelectors) {
      const match = btn.closest(sel);
      if (
        match &&
        !match.closest('[role="dialog"]') &&
        countButtonsInside(match, buttons) === 1
      ) {
        return match;
      }
    }

    const article = btn.closest('[role="article"]');
    if (
      article &&
      !article.closest('[role="dialog"]') &&
      countButtonsInside(article, buttons) === 1
    ) {
      const parentArticle = article.parentElement
        ? article.parentElement.closest('[role="article"]')
        : null;
      if (!parentArticle) return article;
    }

    // Walk up while ancestor exclusively owns THIS post's menu button (never merging 2+ posts)
    let cur = btn.parentElement;
    let best = cur;
    let steps = 0;
    while (cur && cur !== main && cur !== document.body && steps < 15) {
      if (cur.getAttribute && cur.getAttribute('data-pagelet') === 'ProfileTimeline') {
        break;
      }
      if (countButtonsInside(cur, buttons) > 1) {
        break;
      }
      best = cur;
      cur = cur.parentElement;
      steps += 1;
    }
    return best || btn.parentElement;
  }

  function hasContainerOverlap(el, seenSet) {
    for (const existing of seenSet) {
      if (existing === el || existing.contains(el) || el.contains(existing)) {
        return true;
      }
    }
    return false;
  }

  function findPostsViaFeedAnchors(main, activeLabels, seen) {
    const out = [];
    const likeSet = new Set(activeLabels.postLikeButtons || ['like', 'suka']);
    const labelsApi = getLabelsApi();
    const candidates = findVisible('[role="button"][aria-label], button[aria-label]', main);

    const postLikeButtons = [];
    for (const btn of candidates) {
      if (btn.closest('[role="dialog"]')) continue;
      if (isCommentElement(btn, activeLabels)) continue;
      const nearestArticle = btn.closest('[role="article"]');
      if (nearestArticle) {
        const parentArticle = nearestArticle.parentElement
          ? nearestArticle.parentElement.closest('[role="article"]')
          : null;
        if (parentArticle) continue;
      }
      const aria = labelsApi.normalizeText(btn.getAttribute('aria-label') || '');
      if (likeSet.has(aria)) {
        postLikeButtons.push(btn);
      }
    }

    for (const likeBtn of postLikeButtons) {
      if (hasContainerOverlap(likeBtn, seen)) continue;

      let cur = likeBtn.parentElement;
      let steps = 0;
      while (cur && cur !== main && cur !== document.body && steps < 14) {
        if (cur.getAttribute) {
          const pagelet = cur.getAttribute('data-pagelet') || '';
          const role = cur.getAttribute('role') || '';
          if (pagelet === 'ProfileTimeline' || role === 'feed') break;
        }
        if (countButtonsInside(cur, postLikeButtons) > 1) break;

        let rect = null;
        try {
          rect = cur.getBoundingClientRect();
        } catch (_err) {
          rect = null;
        }
        if (rect && rect.height >= 100 && rect.width >= 260 && !isCommentElement(cur, activeLabels)) {
          const menuBtn = findPostMenuButton(cur, activeLabels);
          if (menuBtn) {
            if (!hasContainerOverlap(cur, seen)) {
              seen.add(cur);
              postMenuButtonCache.set(cur, menuBtn);
              out.push(cur);
            }
            break;
          }
        }
        cur = cur.parentElement;
        steps += 1;
      }
    }

    return out;
  }

  function findTopLevelPosts(labelSet) {
    const activeLabels = labelSet || getLabelsApi().getLabels('auto');
    const matcher = getMatcherApi();
    const main = getActiveMainContainer();
    const out = [];
    const seen = new Set();

    // Primary: anchor on post-specific menu buttons
    const rawButtons = findVisible(
      '[role="button"][aria-haspopup="menu"], button[aria-haspopup="menu"], [role="button"][aria-label], button[aria-label]',
      main
    );
    const timelineButtons = [];
    for (const btn of rawButtons) {
      if (btn.closest('[role="dialog"]')) continue;
      if (isCommentElement(btn, activeLabels)) continue;
      const label = getElementLabel(btn);
      if (matcher.isPostMenuButtonLabel(label, activeLabels, 'timeline')) {
        timelineButtons.push(btn);
      }
    }

    for (const btn of timelineButtons) {
      const container = resolvePostContainerFromMenuButton(btn, main, timelineButtons);
      if (!container || hasContainerOverlap(container, seen) || isCommentElement(container, activeLabels)) {
        continue;
      }
      seen.add(container);
      postMenuButtonCache.set(container, btn);
      out.push(container);
    }

    // Secondary fallback: top-level non-comment post cards ([aria-posinset], feed units, [role="article"])
    const fallbackCards = findVisible(
      '[aria-posinset], [data-pagelet*="FeedUnit"], [role="article"]',
      main
    );
    for (const el of fallbackCards) {
      if (hasContainerOverlap(el, seen)) continue;
      if (el.closest('[role="dialog"]')) continue;
      if (isCommentElement(el, activeLabels)) continue;
      const parentArticle = el.parentElement ? el.parentElement.closest('[role="article"]') : null;
      if (parentArticle) continue;
      const menuBtn = findPostMenuButton(el, activeLabels);
      if (!menuBtn) continue;
      seen.add(el);
      postMenuButtonCache.set(el, menuBtn);
      out.push(el);
    }

    // Tier 3: feed-anchor discovery via post-level Like buttons (catches legacy cards without aria-posinset/article)
    const anchoredPosts = findPostsViaFeedAnchors(main, activeLabels, seen);
    for (const el of anchoredPosts) {
      out.push(el);
    }

    return out;
  }

  function isInsideNestedArticle(el, postEl) {
    if (!el || !postEl || typeof el.closest !== 'function') return false;
    const nearestArticle = el.closest('[role="article"]');
    if (!nearestArticle || nearestArticle === postEl) return false;
    // If postEl itself is an [role="article"], any inner [role="article"] is a nested comment
    if (postEl.getAttribute && postEl.getAttribute('role') === 'article') return true;
    // If postEl is an outer wrapper (e.g. [aria-posinset]), only treat as nested if there is
    // another ancestor [role="article"] inside postEl
    const parentArticle = nearestArticle.parentElement
      ? nearestArticle.parentElement.closest('[role="article"]')
      : null;
    return Boolean(parentArticle && typeof postEl.contains === 'function' && postEl.contains(parentArticle));
  }

  function findHeaderMenuButtonFallback(postEl, labelSet) {
    if (!postEl || !postEl.isConnected || isCommentElement(postEl, labelSet)) return null;
    const matcher = getMatcherApi();
    let postRect;
    try {
      postRect = postEl.getBoundingClientRect();
    } catch (_err) {
      return null;
    }
    if (!postRect || postRect.width < 120 || postRect.height < 60) return null;

    // Pass 1: icon-only [aria-haspopup="menu"] in top-right header
    const menuCandidates = findVisible(
      '[role="button"][aria-haspopup="menu"], button[aria-haspopup="menu"]',
      postEl
    );
    for (const btn of menuCandidates) {
      if (isInsideNestedArticle(btn, postEl)) continue;
      if (isCommentElement(btn, labelSet)) continue;
      const label = getElementLabel(btn);
      if (label && matcher.matchesAnyPhrase(label, labelSet.postMenuExclusions)) continue;
      if ((btn.innerText || '').trim().length > 0) continue;

      let btnRect;
      try {
        btnRect = btn.getBoundingClientRect();
      } catch (_err) {
        continue;
      }
      const relTop = btnRect.top - postRect.top;
      const onRightHalf = btnRect.left >= postRect.left + postRect.width * 0.5;
      const compactIcon = btnRect.width <= 64 && btnRect.height <= 64;
      if (relTop >= -10 && relTop <= 140 && onRightHalf && compactIcon) {
        return btn;
      }
    }

    // Pass 2: legacy cards whose top-right ••• button omits aria-haspopup="menu"
    const allButtons = findVisible('[role="button"], button', postEl);
    for (const btn of allButtons) {
      if (isInsideNestedArticle(btn, postEl)) continue;
      if (isCommentElement(btn, labelSet)) continue;
      const label = getElementLabel(btn);
      if (label && matcher.matchesAnyPhrase(label, labelSet.postMenuExclusions)) continue;
      if ((btn.innerText || '').trim().length > 0) continue;
      if (typeof btn.querySelector === 'function' && !btn.querySelector('svg, i')) continue;

      let btnRect;
      try {
        btnRect = btn.getBoundingClientRect();
      } catch (_err) {
        continue;
      }
      const relTop = btnRect.top - postRect.top;
      const atRightEdge = btnRect.right >= postRect.right - 96;
      const iconSized =
        btnRect.width >= 20 && btnRect.width <= 56 && btnRect.height >= 20 && btnRect.height <= 56;
      if (relTop >= -10 && relTop <= 120 && atRightEdge && iconSized) {
        return btn;
      }
    }

    return null;
  }

  function findPostMenuButton(postEl, labelSet) {
    if (!postEl || !postEl.isConnected) return null;
    const cached = postMenuButtonCache.get(postEl);
    if (cached && cached.isConnected && isVisible(cached)) {
      return cached;
    }

    const activeLabels = labelSet || getLabelsApi().getLabels('auto');
    const matcher = getMatcherApi();
    const candidates = findVisible(
      '[role="button"][aria-haspopup="menu"], button[aria-haspopup="menu"], [role="button"][aria-label], button[aria-label]',
      postEl
    );

    for (const btn of candidates) {
      if (isInsideNestedArticle(btn, postEl)) continue;
      if (isCommentElement(btn, activeLabels)) continue;

      const label = getElementLabel(btn);
      if (matcher.isPostMenuButtonLabel(label, activeLabels, 'timeline')) {
        postMenuButtonCache.set(postEl, btn);
        return btn;
      }
    }

    const fallback = findHeaderMenuButtonFallback(postEl, activeLabels);
    if (fallback) {
      postMenuButtonCache.set(postEl, fallback);
    }
    return fallback;
  }

  function extractPostId(postEl, labelSet) {
    if (!postEl || typeof postEl.querySelectorAll !== 'function') return '';
    const activeLabels = labelSet || getLabelsApi().getLabels('auto');
    const links = postEl.querySelectorAll('a[href]');
    for (const a of links) {
      if (isInsideHud(a)) continue;
      if (isInsideNestedArticle(a, postEl)) continue;
      if (isCommentElement(a, activeLabels)) continue;

      const rawHref = a.getAttribute('href') || '';
      if (!rawHref || rawHref.startsWith('#')) continue;
      let parsed;
      try {
        parsed = new URL(rawHref, window.location.origin);
      } catch (_err) {
        continue;
      }

      const path = parsed.pathname || '';
      const postsMatch = path.match(/\/posts\/([^/?#]+)/i);
      if (postsMatch) return `posts:${postsMatch[1]}`;

      const storyFbid = parsed.searchParams.get('story_fbid');
      if (storyFbid) return `story:${storyFbid}`;

      const multi = parsed.searchParams.get('multi_permalinks');
      if (multi) return `multi:${multi}`;

      const fbid = parsed.searchParams.get('fbid');
      if (fbid && /\/photo/i.test(path)) return `photo:${fbid}`;

      const videosMatch = path.match(/\/videos\/([^/?#]+)/i);
      if (videosMatch) return `video:${videosMatch[1]}`;
    }
    return '';
  }

  function extractPostMeta(postEl, labelSet) {
    const rawText = (postEl && (postEl.innerText || postEl.textContent) ? postEl.innerText || postEl.textContent : '')
      .replace(/\s+/g, ' ')
      .trim();
    const normalized = getLabelsApi().normalizeText(rawText);
    const matcher = getMatcherApi();
    const isPinned =
      matcher.matchesAnyPhrase(normalized.slice(0, 120), labelSet.pinnedIndicators) !== null;
    const snippet = rawText.slice(0, 140);
    const postId = extractPostId(postEl, labelSet);
    const fingerprint = normalized ? `${normalized.slice(0, 48)}#${fnv1aHash(normalized)}` : '';
    const postKey = postId || (fingerprint ? `fp:${fingerprint}` : '');
    return { text: rawText, snippet, postId, fingerprint, postKey, isPinned };
  }

  const KEEP_PILL_STYLES = `
    :host {
      all: initial;
      position: absolute;
      top: 8px;
      right: 52px;
      z-index: 20;
      font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .keep-pill {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 4px 9px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      line-height: 1.2;
      cursor: pointer;
      border: 1px solid rgba(148, 163, 184, 0.45);
      background: rgba(15, 23, 42, 0.9);
      color: #f8fafc;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35);
      transition: background 0.12s ease, border-color 0.12s ease;
    }
    .keep-pill:hover {
      border-color: #38bdf8;
    }
    .keep-pill.kept {
      background: #059669;
      border-color: #34d399;
      color: #ffffff;
    }
  `;

  function applyKeepVisual(host, postEl, isExcluded) {
    const btn = host.shadowRoot && host.shadowRoot.querySelector('.keep-pill');
    if (btn) {
      btn.classList.toggle('kept', Boolean(isExcluded));
      btn.textContent = isExcluded ? '✓ Kept' : 'Keep post';
      btn.title = isExcluded
        ? 'Protected from Live Cleanup (click to un-exclude)'
        : 'Click to keep this post during Live Cleanup';
    }
    if (postEl && postEl.isConnected) {
      window.requestAnimationFrame(() => {
        try {
          if (isExcluded) {
            postEl.style.outline = '2px solid #10b981';
            postEl.style.outlineOffset = '2px';
          } else if (postEl.style.outline === '2px solid rgb(16, 185, 129)' || postEl.style.outline === '2px solid #10b981') {
            postEl.style.outline = '';
            postEl.style.outlineOffset = '';
          }
        } catch (_err) {
          // Ignore detached element errors
        }
      });
    }
  }

  function attachKeepToggle(postEl, meta, options = {}) {
    if (!postEl || !postEl.isConnected || !meta || !meta.postKey) return null;
    const isExcluded = Boolean(options.isExcluded);
    const onToggle = options.onToggle;

    let host = null;
    for (const child of postEl.children || []) {
      if (child.getAttribute && child.getAttribute(KEEP_HOST_ATTR) === 'true') {
        host = child;
        break;
      }
    }

    if (!host) {
      try {
        if (window.getComputedStyle(postEl).position === 'static') {
          postEl.style.position = 'relative';
        }
      } catch (_err) {
        // Ignore style errors
      }

      host = document.createElement('span');
      host.setAttribute(CLEANER_UI_ATTR, 'true');
      host.setAttribute(KEEP_HOST_ATTR, 'true');
      const shadow = host.attachShadow({ mode: 'open' });

      const styleEl = document.createElement('style');
      styleEl.textContent = KEEP_PILL_STYLES;
      shadow.appendChild(styleEl);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'keep-pill';
      btn.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        if (typeof host.__fbCleanerOnToggle === 'function' && host.__fbCleanerMeta) {
          host.__fbCleanerOnToggle(host.__fbCleanerMeta);
        }
      });
      shadow.appendChild(btn);
      postEl.appendChild(host);
    }

    host.__fbCleanerMeta = meta;
    host.__fbCleanerPostEl = postEl;
    host.__fbCleanerOnToggle = onToggle;
    postElementRegistry.set(meta.postKey, postEl);
    applyKeepVisual(host, postEl, isExcluded);
    return host;
  }

  function metaMatchesTarget(candidate, target) {
    if (!candidate || !target) return false;
    const tKey = String(target.postKey || target.key || '').trim();
    const tId = String(target.postId || '').trim();
    const tFp = String(target.fingerprint || '').trim().toLowerCase();
    const cKey = String(candidate.postKey || candidate.key || '').trim();
    const cId = String(candidate.postId || '').trim();
    const cFp = String(candidate.fingerprint || '').trim().toLowerCase();
    return Boolean(
      (tKey && cKey && tKey === cKey) ||
      (tId && cId && tId === cId) ||
      (tFp && cFp && tFp === cFp)
    );
  }

  function findPostElementByMeta(meta, labelSet) {
    if (!meta) return null;
    const key = String(meta.postKey || meta.key || '').trim();
    if (key && postElementRegistry.has(key)) {
      const cached = postElementRegistry.get(key);
      if (cached && cached.isConnected) return cached;
      postElementRegistry.delete(key);
    }

    if (typeof document !== 'undefined') {
      const hosts = document.querySelectorAll(`[${KEEP_HOST_ATTR}="true"]`);
      for (const host of hosts) {
        const hostPost = host.__fbCleanerPostEl || host.parentElement;
        if (hostPost && hostPost.isConnected && metaMatchesTarget(host.__fbCleanerMeta, meta)) {
          if (key) postElementRegistry.set(key, hostPost);
          return hostPost;
        }
      }

      const activeLabels = labelSet || getLabelsApi().getLabels('auto');
      const posts = findTopLevelPosts(activeLabels);
      for (const postEl of posts) {
        const candidate = extractPostMeta(postEl, activeLabels);
        if (metaMatchesTarget(candidate, meta)) {
          if (key) postElementRegistry.set(key, postEl);
          return postEl;
        }
      }
    }

    return null;
  }

  function scrollToPost(meta, labelSet, options = {}) {
    const postEl = findPostElementByMeta(meta, labelSet);
    if (!postEl || !postEl.isConnected) return false;

    try {
      if (typeof postEl.scrollIntoView === 'function') {
        postEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      const prevOutline = postEl.style.outline || '';
      const prevOffset = postEl.style.outlineOffset || '';
      window.requestAnimationFrame(() => {
        try {
          postEl.style.outline = '3px solid #38bdf8';
          postEl.style.outlineOffset = '3px';
        } catch (_err) {
          // Ignore detached element errors
        }
      });
      setTimeout(() => {
        window.requestAnimationFrame(() => {
          try {
            if (postEl.isConnected) {
              postEl.style.outline = prevOutline;
              postEl.style.outlineOffset = prevOffset;
            }
          } catch (_err) {
            // Ignore detached element errors
          }
          if (options && typeof options.onFlashEnd === 'function') {
            try {
              options.onFlashEnd();
            } catch (_err) {
              // Ignore callback errors
            }
          }
        });
      }, 1800);
      return true;
    } catch (_err) {
      return false;
    }
  }

  function syncKeepBadges(excludedPosts, isExcludedFn) {
    if (typeof document === 'undefined' || typeof isExcludedFn !== 'function') return;
    const hosts = document.querySelectorAll(`[${KEEP_HOST_ATTR}="true"]`);
    for (const host of hosts) {
      const meta = host.__fbCleanerMeta;
      const postEl = host.__fbCleanerPostEl || host.parentElement;
      if (!meta) continue;
      const excluded = Boolean(isExcludedFn(meta, excludedPosts));
      applyKeepVisual(host, postEl, excluded);
    }
  }

  function findOpenMenuItems() {
    const menus = findVisible('[role="menu"]', document);
    const items = [];
    for (const menu of menus) {
      let nodes = findVisible('[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]', menu);
      if (nodes.length === 0) {
        nodes = findVisible('[role="button"], button, a[href]', menu);
      }
      for (const node of nodes) {
        items.push({
          text: getPrimaryElementText(node),
          disabled: isDisabled(node),
          item: node,
        });
      }
    }
    return items;
  }

  function isMenuLoading() {
    const menus = findVisible('[role="menu"]', document);
    for (const menu of menus) {
      if (findVisible('[role="progressbar"]', menu).length > 0) {
        return true;
      }
    }
    return false;
  }

  function dismissOpenMenu(toggleBtn = null) {
    try {
      const targets = new Set();
      if (document.activeElement) targets.add(document.activeElement);
      for (const menu of findVisible('[role="menu"]', document)) {
        targets.add(menu);
      }
      targets.add(document);
      targets.add(document.body);

      for (const target of targets) {
        if (!target || typeof target.dispatchEvent !== 'function') continue;
        target.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true })
        );
        target.dispatchEvent(
          new KeyboardEvent('keyup', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true })
        );
      }

      if (findVisible('[role="menu"]', document).length > 0 && toggleBtn && toggleBtn.isConnected) {
        try {
          toggleBtn.click();
        } catch (_err) {
          // Ignore click fallback error
        }
      }
    } catch (_err) {
      // Ignore keyboard event errors
    }
  }

  function findActivityLogSelectAllCheckbox(labelSet) {
    const matcher = getMatcherApi();
    const main = getActiveMainContainer();
    const checkboxes = findVisible('[role="checkbox"], input[type="checkbox"]', main);
    for (const box of checkboxes) {
      const ownLabel = getElementLabel(box);
      const parentLabel = box.parentElement ? getElementLabel(box.parentElement) : '';
      if (
        matcher.matchesAnyPhrase(ownLabel, labelSet.selectAllLabels) ||
        matcher.matchesAnyPhrase(parentLabel, labelSet.selectAllLabels)
      ) {
        return box;
      }
    }
    return null;
  }

  function isCheckboxChecked(el) {
    if (!el) return false;
    if (el.tagName === 'INPUT') return Boolean(el.checked);
    return el.getAttribute && el.getAttribute('aria-checked') === 'true';
  }

  function getActivityLogRowElement(el) {
    if (!el) return null;
    const main = document.querySelector('[role="main"]') || document.body;
    let cur = el.parentElement;
    let best = cur;
    let depth = 0;
    while (cur && cur !== main && cur !== document.body && depth < 7) {
      const text = (cur.innerText || cur.textContent || '').trim();
      if (text.length >= 15) {
        best = cur;
        if (text.length <= 500) break;
      }
      cur = cur.parentElement;
      depth += 1;
    }
    return best;
  }

  function isCommentActivityRow(el, labelSet) {
    const activeLabels = labelSet || getLabelsApi().getLabels('auto');
    if (isCommentElement(el, activeLabels)) return true;
    const row = getActivityLogRowElement(el);
    if (!row) return false;
    const text = (row.innerText || row.textContent || '').replace(/\s+/g, ' ').trim();
    return getMatcherApi().isCommentActivityText(text, activeLabels);
  }

  function findActivityLogRowCheckboxes(labelSet, limit = 25) {
    const selectAll = findActivityLogSelectAllCheckbox(labelSet);
    const main = getActiveMainContainer();
    const checkboxes = findVisible('[role="checkbox"], input[type="checkbox"]', main);
    const rows = [];
    for (const box of checkboxes) {
      if (box === selectAll) continue;
      if (box.closest('[role="dialog"]')) continue;
      if (isCommentActivityRow(box, labelSet)) continue;
      if (!isCheckboxChecked(box)) {
        rows.push(box);
        if (rows.length >= limit) break;
      }
    }
    return rows;
  }

  function findActivityLogCheckedRowCheckboxes(labelSet) {
    const selectAll = findActivityLogSelectAllCheckbox(labelSet);
    const main = getActiveMainContainer();
    const checkboxes = findVisible('[role="checkbox"], input[type="checkbox"]', main);
    return checkboxes.filter(
      (box) => box !== selectAll && !box.closest('[role="dialog"]') && isCheckboxChecked(box)
    );
  }

  function findActivityLogToolbarButtons(labelSet) {
    const matcher = getMatcherApi();
    const main = getActiveMainContainer();
    const buttons = findVisible('[role="button"], button', main);
    const matched = [];
    for (const btn of buttons) {
      if (btn.closest('[role="dialog"]')) continue;
      const text = getPrimaryElementText(btn);
      if (!text) continue;
      if (matcher.classifyMenuAction(text, labelSet)) {
        matched.push({
          text,
          disabled: isDisabled(btn),
          item: btn,
        });
      }
    }
    return matched;
  }

  function findActivityLogRowMenuButtons(labelSet) {
    const matcher = getMatcherApi();
    const main = getActiveMainContainer();
    const buttons = findVisible(
      '[role="button"][aria-haspopup="menu"], button[aria-haspopup="menu"], [role="button"][aria-label]',
      main
    );
    const out = [];
    for (const btn of buttons) {
      if (btn.closest('[role="dialog"]')) continue;
      if (isCommentActivityRow(btn, labelSet)) continue;
      const label = getElementLabel(btn);
      if (matcher.isPostMenuButtonLabel(label, labelSet, 'activity_log')) {
        out.push(btn);
      }
    }
    return out;
  }

  function getDialogText(dialogEl) {
    if (!dialogEl) return '';
    return (dialogEl.innerText || dialogEl.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function findVisibleDialogs() {
    return findVisible('[role="alertdialog"], [role="dialog"]', document);
  }

  function findActiveDialog(excludeDialogs = null) {
    const dialogs = findVisibleDialogs().filter((d) => {
      if (!excludeDialogs) return true;
      if (excludeDialogs instanceof Set) return !excludeDialogs.has(d);
      if (Array.isArray(excludeDialogs)) return !excludeDialogs.includes(d);
      return d !== excludeDialogs;
    });
    if (dialogs.length === 0) return null;
    return dialogs[dialogs.length - 1];
  }

  function findDialogButtons(dialogEl) {
    if (!dialogEl || !dialogEl.isConnected) return [];
    const nodes = findVisible('button, [role="button"], [role="radio"]', dialogEl);
    return nodes.map((el) => ({
      text: getPrimaryElementText(el),
      disabled: isDisabled(el),
      item: el,
      el,
    }));
  }

  function scanPageForRateLimit(labelSet) {
    const matcher = getMatcherApi();
    const regions = findVisible(
      '[role="alert"], [role="alertdialog"], [role="dialog"], [role="status"]',
      document
    );
    for (const el of regions) {
      const text = el.innerText || el.textContent || '';
      const hit = matcher.detectRateLimitMessage(text, labelSet);
      if (hit) {
        return { phrase: hit, text: text.replace(/\s+/g, ' ').trim().slice(0, 180) };
      }
    }
    return null;
  }

  function findScrollableMainContainer() {
    const main = getActiveMainContainer();
    if (!main || main === document.body) return null;
    const candidates = [main, ...main.querySelectorAll('div')];
    for (const el of candidates) {
      if (isInsideHud(el)) continue;
      if (el.scrollHeight > el.clientHeight + 80) {
        try {
          const ov = window.getComputedStyle(el).overflowY;
          if (ov === 'auto' || ov === 'scroll') return el;
        } catch (_err) {
          // Ignore style errors
        }
      }
    }
    return null;
  }

  function getScrollMetrics() {
    const docEl = document.documentElement || document.body;
    const inner = findScrollableMainContainer();
    const winScrollY = window.scrollY || window.pageYOffset || 0;
    const winHeight = docEl ? docEl.scrollHeight : 0;
    const winClient = window.innerHeight || 800;

    if (inner && inner.scrollHeight > winHeight) {
      return {
        scrollY: inner.scrollTop,
        scrollHeight: inner.scrollHeight,
        clientHeight: inner.clientHeight,
        atBottom: inner.scrollTop + inner.clientHeight >= inner.scrollHeight - 80,
      };
    }

    return {
      scrollY: winScrollY,
      scrollHeight: winHeight,
      clientHeight: winClient,
      atBottom: winScrollY + winClient >= winHeight - 80,
    };
  }

  function isLoadingMore() {
    const main = getActiveMainContainer();
    return findVisible('[role="progressbar"]', main).length > 0;
  }

  async function scrollDownForMore(options = {}) {
    const jumpToBottom = Boolean(options && options.jumpToBottom);
    const step = Math.min(750, Math.max(450, Math.round((window.innerHeight || 800) * 0.72)));
    const inner = findScrollableMainContainer();

    await new Promise((resolve) => {
      window.requestAnimationFrame(() => {
        if (inner) {
          if (jumpToBottom) {
            inner.scrollTop = inner.scrollHeight;
          } else {
            inner.scrollTop += step;
          }
        }
        if (jumpToBottom) {
          const maxY = (document.documentElement || document.body).scrollHeight;
          window.scrollTo({ top: maxY, behavior: 'auto' });
        } else {
          window.scrollBy({ top: step, behavior: 'auto' });
        }
        resolve();
      });
    });
    if (typeof scheduler !== 'undefined' && typeof scheduler.yield === 'function') {
      await scheduler.yield();
    }
  }

  const api = {
    HUD_ROOT_ID,
    fnv1aHash,
    getActiveMainContainer,
    isInsideHud,
    isVisible,
    isDisabled,
    getElementLabel,
    getPrimaryElementText,
    safeClick,
    highlightElement,
    clearHighlight,
    detectDomHints,
    isCommentElement,
    isCommentActivityRow,
    isInsideNestedArticle,
    findTopLevelPosts,
    findPostMenuButton,
    extractPostId,
    extractPostMeta,
    attachKeepToggle,
    syncKeepBadges,
    scrollToPost,
    findOpenMenuItems,
    isMenuLoading,
    dismissOpenMenu,
    findActivityLogSelectAllCheckbox,
    isCheckboxChecked,
    findActivityLogRowCheckboxes,
    findActivityLogCheckedRowCheckboxes,
    findActivityLogToolbarButtons,
    findActivityLogRowMenuButtons,
    findManagePostsModal,
    findVisibleDialogs,
    findActiveDialog,
    getDialogText,
    findDialogButtons,
    scanPageForRateLimit,
    getScrollMetrics,
    isLoadingMore,
    scrollDownForMore,
  };

  root.FBCleaner = root.FBCleaner || {};
  root.FBCleaner.domActions = api;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : self);
