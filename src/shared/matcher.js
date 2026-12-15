(function (root) {
  'use strict';

  function getLabelsApi() {
    if (root.FBCleaner && root.FBCleaner.labels) {
      return root.FBCleaner.labels;
    }
    if (typeof require === 'function') {
      return require('./labels.js');
    }
    throw new Error('FBCleaner.labels must be loaded before matcher.js');
  }

  function normalizeText(value) {
    return getLabelsApi().normalizeText(value);
  }

  function getActionPriority(strategy, fallbackToArchive = false) {
    if (strategy === 'archive') {
      return ['archive', 'hide', 'untag'];
    }
    if (strategy === 'hide_untag') {
      return ['hide', 'untag'];
    }
    const base = ['trash', 'delete', 'hide', 'untag'];
    if (fallbackToArchive) {
      base.push('archive');
    }
    return base;
  }

  function matchesPhrase(text, phrase) {
    if (!text || !phrase) return 0;
    if (text === phrase) return 100;
    // Match whole-phrase boundary or clean prefix/line match
    if (text.startsWith(`${phrase} `) || text.startsWith(`${phrase}\n`)) return 80;
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const boundaryRe = new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`, 'i');
    if (boundaryRe.test(text)) return 65;
    if (phrase.length >= 4 && text.includes(phrase)) return 40;
    return 0;
  }

  function matchesAnyPhrase(text, phrases) {
    for (const phrase of phrases || []) {
      if (matchesPhrase(text, phrase) > 0) {
        return phrase;
      }
    }
    return null;
  }

  function classifyMenuAction(rawText, labelSet) {
    const text = normalizeText(rawText);
    if (!text || !labelSet || !labelSet.actions) return null;

    const categories = ['trash', 'delete', 'hide', 'untag', 'archive'];
    let best = null;

    for (const category of categories) {
      if (category === 'delete' && matchesAnyPhrase(text, labelSet.deleteExclusions)) {
        continue;
      }
      if (category === 'hide' && matchesAnyPhrase(text, labelSet.hideExclusions)) {
        continue;
      }

      const candidates = labelSet.actions[category] || [];
      for (const phrase of candidates) {
        const score = matchesPhrase(text, phrase);
        if (score > 0) {
          // Prefer higher score, then longer more-specific phrase
          if (
            !best ||
            score > best.score ||
            (score === best.score && phrase.length > best.matchedLabel.length)
          ) {
            best = { category, matchedLabel: phrase, score };
          }
        }
      }
    }

    return best;
  }

  function isCommentElementText(rawText, labelSet) {
    const text = normalizeText(rawText);
    if (!text || !labelSet) return false;
    return matchesAnyPhrase(text, labelSet.commentElementIndicators) !== null;
  }

  function isCommentActivityText(rawText, labelSet) {
    const text = normalizeText(rawText);
    if (!text || !labelSet) return false;
    return matchesAnyPhrase(text, labelSet.commentActivityIndicators) !== null;
  }

  function isCommentDialog(dialogText, labelSet) {
    const text = normalizeText(dialogText);
    if (!text || !labelSet) return false;
    return matchesAnyPhrase(text, labelSet.commentDialogIndicators) !== null;
  }

  function isCommentMenu(items, labelSet, options = {}) {
    if (!Array.isArray(items) || items.length === 0 || !labelSet) return false;
    const context = options.context || 'timeline';

    let hasPostOnlySignal = false;
    let hasBareEdit = false;
    let hasBareDelete = false;

    for (const entry of items) {
      const text = normalizeText(entry && entry.text);
      if (!text) continue;

      if (matchesAnyPhrase(text, labelSet.commentMenuIndicators)) {
        return true;
      }
      if (matchesAnyPhrase(text, labelSet.postOnlyMenuIndicators)) {
        hasPostOnlySignal = true;
      }
      if ((labelSet.bareEditLabels || []).includes(text)) {
        hasBareEdit = true;
      }
      if (text === 'delete' || text === 'hapus') {
        hasBareDelete = true;
      }
    }

    if (context === 'timeline' && !hasPostOnlySignal && items.length <= 3) {
      if (hasBareDelete || hasBareEdit) {
        return true;
      }
    }

    return false;
  }

  function pickBestMenuItem(items, options = {}) {
    const {
      strategy = 'trash_delete',
      fallbackToArchive = false,
      labelSet,
      context = 'timeline',
    } = options;
    if (!Array.isArray(items) || !labelSet) return null;

    if (isCommentMenu(items, labelSet, { context })) {
      return null;
    }

    const priority = getActionPriority(strategy, fallbackToArchive);
    const priorityIndex = new Map(priority.map((cat, idx) => [cat, idx]));

    let bestMatch = null;
    for (const entry of items) {
      if (!entry || entry.disabled) continue;
      const classification = classifyMenuAction(entry.text, labelSet);
      if (!classification) continue;
      if (!priorityIndex.has(classification.category)) continue;

      const rank = priorityIndex.get(classification.category);
      if (
        !bestMatch ||
        rank < bestMatch.rank ||
        (rank === bestMatch.rank && classification.score > bestMatch.score) ||
        (rank === bestMatch.rank &&
          classification.score === bestMatch.score &&
          classification.matchedLabel.length > bestMatch.matchedLabel.length)
      ) {
        bestMatch = {
          ...classification,
          rank,
          text: entry.text,
          item: entry.item !== undefined ? entry.item : entry,
        };
      }
    }

    return bestMatch;
  }

  function classifyDialogButton(rawText, labelSet) {
    const text = normalizeText(rawText);
    if (!text || !labelSet) return 'unknown';

    // Always evaluate cancel/dismiss exclusions FIRST
    if (matchesAnyPhrase(text, labelSet.cancelButtons)) {
      return 'cancel';
    }
    if (matchesAnyPhrase(text, labelSet.nextButtons)) {
      return 'next';
    }
    if (matchesAnyPhrase(text, labelSet.confirmButtons)) {
      return 'confirm';
    }
    return 'unknown';
  }

  function pickConfirmButton(buttons, labelSet, options = {}) {
    if (!Array.isArray(buttons) || !labelSet) return null;
    const actionCategory = options && options.actionCategory ? options.actionCategory : '';
    const avoidArchive =
      actionCategory === 'trash' ||
      actionCategory === 'delete' ||
      actionCategory === 'hide' ||
      actionCategory === 'untag';

    let best = null;
    for (const btn of buttons) {
      if (!btn || btn.disabled) continue;
      const text = normalizeText(btn.text);
      if (!text) continue;
      if (classifyDialogButton(text, labelSet) !== 'confirm') continue;
      if (
        avoidArchive &&
        labelSet.actions &&
        matchesAnyPhrase(text, labelSet.actions.archive)
      ) {
        continue;
      }

      let bestScore = 0;
      let matchedLabel = '';
      for (const phrase of labelSet.confirmButtons || []) {
        const score = matchesPhrase(text, phrase);
        if (score > bestScore || (score === bestScore && phrase.length > matchedLabel.length)) {
          bestScore = score;
          matchedLabel = phrase;
        }
      }

      if (
        bestScore > 0 &&
        (!best ||
          bestScore > best.score ||
          (bestScore === best.score && matchedLabel.length > best.matchedLabel.length))
      ) {
        best = {
          text: btn.text,
          matchedLabel,
          score: bestScore,
          item: btn.item !== undefined ? btn.item : btn.el !== undefined ? btn.el : btn,
        };
      }
    }

    return best;
  }

  function shouldSkipPost(postMeta, settings) {
    const meta = postMeta || {};
    const cfg = settings || {};

    const excludedPosts = Array.isArray(cfg.excludedPosts) ? cfg.excludedPosts : [];
    if (excludedPosts.length > 0) {
      const metaKey = String(meta.postKey || meta.key || '').trim();
      const metaId = String(meta.postId || '').trim();
      const metaFp = String(meta.fingerprint || '').trim().toLowerCase();
      for (const entry of excludedPosts) {
        if (!entry || typeof entry !== 'object') continue;
        if (
          (metaKey && entry.key && entry.key === metaKey) ||
          (metaId && entry.postId && entry.postId === metaId) ||
          (metaFp && entry.fingerprint && entry.fingerprint === metaFp)
        ) {
          return { skip: true, reason: 'excluded_post' };
        }
      }
    }

    if (cfg.skipPinned && meta.isPinned) {
      return { skip: true, reason: 'pinned_post' };
    }

    const keywords = Array.isArray(cfg.excludeKeywords) ? cfg.excludeKeywords : [];
    if (keywords.length > 0 && meta.text) {
      const normalizedPost = normalizeText(meta.text);
      for (const kw of keywords) {
        const cleanKw = normalizeText(kw);
        if (cleanKw && normalizedPost.includes(cleanKw)) {
          return { skip: true, reason: `excluded_keyword:${cleanKw}` };
        }
      }
    }

    return { skip: false, reason: null };
  }

  function detectRateLimitMessage(rawText, labelSet) {
    const text = normalizeText(rawText);
    if (!text || !labelSet || !Array.isArray(labelSet.rateLimitPhrases)) {
      return null;
    }
    for (const phrase of labelSet.rateLimitPhrases) {
      if (phrase && text.includes(phrase)) {
        return phrase;
      }
    }
    return null;
  }

  function isPostMenuButtonLabel(rawText, labelSet, context = 'timeline') {
    const text = normalizeText(rawText);
    if (!text || !labelSet) return false;
    if (matchesAnyPhrase(text, labelSet.postMenuExclusions)) {
      return false;
    }
    const targetList =
      context === 'activity_log' ? labelSet.activityLogMenuButtons : labelSet.postMenuButtons;
    return matchesAnyPhrase(text, targetList) !== null;
  }

  const api = {
    getActionPriority,
    matchesPhrase,
    matchesAnyPhrase,
    classifyMenuAction,
    pickBestMenuItem,
    classifyDialogButton,
    pickConfirmButton,
    shouldSkipPost,
    detectRateLimitMessage,
    isPostMenuButtonLabel,
    isCommentElementText,
    isCommentActivityText,
    isCommentMenu,
    isCommentDialog,
  };

  root.FBCleaner = root.FBCleaner || {};
  root.FBCleaner.matcher = api;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : self);
