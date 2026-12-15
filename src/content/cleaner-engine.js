(function (root) {
  'use strict';

  function createEmptyCounters() {
    return {
      scanned: 0,
      processed: 0,
      trashed: 0,
      deleted: 0,
      archived: 0,
      hidden: 0,
      untagged: 0,
      skipped: 0,
      errors: 0,
      dryRunMatched: 0,
    };
  }

  function createCleanerEngine(deps) {
    const { dom, matcher, labels, onStateChange, onLog, onPostInspected } = deps;
    let settings = { ...(deps.settings || {}) };

    let state = 'idle';
    let activeEngineMode = null;
    let statusMessage = 'Ready';
    let counters = createEmptyCounters();
    let stopRequested = false;
    let pauseRequested = false;
    let consecutiveErrors = 0;
    let actionsSinceCooldown = 0;
    let runPromise = null;

    let pauseResolvers = [];
    let activeTimers = new Set();

    function getLabelSet() {
      return labels.getLabels(settings.language || 'auto', settings.customLabels || {});
    }

    function getSnapshot() {
      return {
        state,
        engineMode: activeEngineMode,
        statusMessage,
        dryRun: Boolean(settings.dryRun),
        strategy: settings.strategy || 'trash_delete',
        counters: { ...counters },
      };
    }

    function emitState(nextState, message) {
      if (nextState) state = nextState;
      if (message !== undefined) statusMessage = message;
      if (typeof onStateChange === 'function') {
        try {
          onStateChange(getSnapshot());
        } catch (_err) {
          // Ignore callback errors
        }
      }
    }

    function emitLog(entry) {
      const payload = {
        timestamp: new Date().toISOString(),
        mode: activeEngineMode || 'profile_timeline',
        dryRun: Boolean(settings.dryRun),
        outcome: 'info',
        category: '',
        label: '',
        count: 1,
        reason: '',
        snippet: '',
        ...entry,
      };
      if (typeof onLog === 'function') {
        try {
          onLog(payload);
        } catch (_err) {
          // Ignore callback errors
        }
      }
    }

    function wakeAllWaiters() {
      for (const timer of activeTimers) {
        clearTimeout(timer.id);
        timer.resolve();
      }
      activeTimers.clear();

      const resolvers = pauseResolvers;
      pauseResolvers = [];
      for (const fn of resolvers) fn();
    }

    async function sleep(ms) {
      const duration = Math.max(0, Number(ms) || 0);
      if (duration === 0 || stopRequested) return;
      await new Promise((resolve) => {
        const entry = { id: null, resolve };
        entry.id = setTimeout(() => {
          activeTimers.delete(entry);
          resolve();
        }, duration);
        activeTimers.add(entry);
      });
    }

    async function waitIfPaused() {
      while (pauseRequested && !stopRequested) {
        if (state !== 'paused') {
          emitState('paused', 'Paused by user');
        }
        await new Promise((resolve) => {
          pauseResolvers.push(resolve);
        });
      }
      if (!stopRequested && state === 'paused') {
        emitState('running', 'Resumed');
      }
    }

    async function waitFor(predicate, timeoutMs = 3000, intervalMs = 80) {
      const deadline = Date.now() + timeoutMs;
      while (!stopRequested) {
        const value = predicate();
        if (value) return value;
        if (Date.now() >= deadline) return null;
        await sleep(intervalMs);
      }
      return null;
    }

    function getRandomDelay() {
      const min = Math.max(0, Number(settings.minDelayMs) || 0);
      const max = Math.max(min, Number(settings.maxDelayMs) || min);
      if (max === min) return min;
      return min + Math.floor(Math.random() * (max - min + 1));
    }

    function incrementCategoryCounter(category, count = 1) {
      counters.processed += count;
      if (category === 'trash') counters.trashed += count;
      else if (category === 'delete') counters.deleted += count;
      else if (category === 'archive') counters.archived += count;
      else if (category === 'hide') counters.hidden += count;
      else if (category === 'untag') counters.untagged += count;
    }

    function hasReachedMaxActions() {
      const max = Number(settings.maxActions) || 0;
      if (max <= 0) return false;
      const effective = settings.dryRun ? counters.dryRunMatched : counters.processed;
      return effective >= max;
    }

    async function checkRateLimitOrAbort(labelSet) {
      const hit = dom.scanPageForRateLimit(labelSet);
      if (hit) {
        emitLog({
          outcome: 'rate_limited',
          reason: hit.phrase,
          snippet: hit.text,
        });
        emitState('rate_limited', `Paused: Facebook rate limit/error detected ("${hit.phrase}")`);
        stopRequested = true;
        return true;
      }
      return false;
    }

    function recordError(reason, snippet = '') {
      counters.errors += 1;
      consecutiveErrors += 1;
      emitLog({
        outcome: 'error',
        reason,
        snippet,
      });
      const maxErr = Number(settings.maxConsecutiveErrors) || 5;
      if (consecutiveErrors >= maxErr) {
        emitState('error', `Auto-paused after ${consecutiveErrors} consecutive errors (${reason})`);
        stopRequested = true;
        return true;
      }
      return false;
    }

    async function paceAndCooldown() {
      if (stopRequested) return;
      const delay = getRandomDelay();
      if (delay > 0) {
        await sleep(delay);
      }
      if (stopRequested) return;
      await waitIfPaused();

      const every = Number(settings.cooldownEvery) || 0;
      if (every > 0 && !settings.dryRun) {
        actionsSinceCooldown += 1;
        if (actionsSinceCooldown >= every) {
          actionsSinceCooldown = 0;
          const secs = Number(settings.cooldownSeconds) || 15;
          emitState('running', `Cooldown pause (${secs}s) to avoid rate limits...`);
          await sleep(secs * 1000);
          if (!stopRequested) {
            emitState('running', 'Continuing cleanup...');
          }
        }
      }
    }

    async function confirmSingleDialog(dialog, labelSet, excludeDialogs, actionCategory = '') {
      const dialogText = typeof dom.getDialogText === 'function' ? dom.getDialogText(dialog) : '';
      if (dialogText && matcher.isCommentDialog(dialogText, labelSet)) {
        const buttons = dom.findDialogButtons(dialog);
        const cancelBtn = buttons.find(
          (b) => !b.disabled && matcher.classifyDialogButton(b.text, labelSet) === 'cancel'
        );
        if (cancelBtn) {
          dom.safeClick(cancelBtn.item);
        } else {
          dom.dismissOpenMenu();
        }
        emitLog({
          outcome: 'skipped',
          reason: 'comment_dialog_blocked',
          snippet: dialogText.slice(0, 140),
        });
        return {
          hadDialog: true,
          confirmed: false,
          blockedComment: true,
          reason: 'comment_dialog_blocked',
        };
      }

      const buttons = dom.findDialogButtons(dialog);
      const confirmBtn = matcher.pickConfirmButton(buttons, labelSet, { actionCategory });
      if (!confirmBtn) {
        dom.dismissOpenMenu();
        return { hadDialog: true, confirmed: false, reason: 'no_safe_confirm_button' };
      }

      dom.safeClick(confirmBtn.item);
      await waitFor(() => !dom.findActiveDialog(excludeDialogs), 5000, 100);
      return { hadDialog: true, confirmed: true, confirmLabel: confirmBtn.text };
    }

    async function confirmActiveDialogIfPresent(labelSet, optionsOrExclude = null) {
      let excludeDialogs = null;
      let postEl = null;
      let actionCategory = '';

      if (
        optionsOrExclude &&
        typeof optionsOrExclude === 'object' &&
        ('excludeDialogs' in optionsOrExclude ||
          'postEl' in optionsOrExclude ||
          'actionCategory' in optionsOrExclude)
      ) {
        excludeDialogs = optionsOrExclude.excludeDialogs || null;
        postEl = optionsOrExclude.postEl || null;
        actionCategory = optionsOrExclude.actionCategory || '';
      } else {
        excludeDialogs = optionsOrExclude;
      }

      const waitMs = actionCategory === 'hide' ? 1600 : 2600;
      const firstResult = await waitFor(
        () => {
          const dlg = dom.findActiveDialog(excludeDialogs);
          if (dlg) return { kind: 'dialog', dialog: dlg };
          if (postEl && postEl.isConnected === false) return { kind: 'removed' };
          return null;
        },
        waitMs,
        80
      );

      if (!firstResult || firstResult.kind === 'removed') {
        return { hadDialog: false, confirmed: true };
      }

      const step1 = await confirmSingleDialog(
        firstResult.dialog,
        labelSet,
        excludeDialogs,
        actionCategory
      );
      if (!step1.confirmed) return step1;

      // Handle occasional 2-step confirmation modals (e.g. "Also delete photo?")
      const secondDialog = await waitFor(() => dom.findActiveDialog(excludeDialogs), 500, 80);
      if (secondDialog) {
        return confirmSingleDialog(secondDialog, labelSet, excludeDialogs, actionCategory);
      }

      return step1;
    }

    async function waitForMenuReady(labelSet, context = 'timeline') {
      const deadline = Date.now() + 2400;
      let lastItems = [];
      let lastCount = 0;
      let stableSince = 0;

      while (!stopRequested) {
        const items = dom.findOpenMenuItems();
        const loading = typeof dom.isMenuLoading === 'function' && dom.isMenuLoading();
        const now = Date.now();

        if (items.length > 0) {
          lastItems = items;
          if (items.length !== lastCount || loading) {
            lastCount = items.length;
            stableSince = now;
          }

          if (!loading) {
            const best = matcher.pickBestMenuItem(items, {
              strategy: settings.strategy,
              fallbackToArchive: settings.fallbackToArchive,
              labelSet,
              context,
            });
            if (best && best.rank === 0) {
              return items;
            }
            if (matcher.isCommentMenu(items, labelSet, { context }) && now - stableSince >= 250) {
              return items;
            }
            if (now - stableSince >= 480) {
              return items;
            }
          }
        }

        if (now >= deadline) {
          return lastItems.length > 0 ? lastItems : null;
        }
        await sleep(80);
      }

      return null;
    }

    async function ensureMenusClosed(toggleBtn = null) {
      if (dom.findOpenMenuItems().length === 0) return;
      dom.dismissOpenMenu(toggleBtn);
      await waitFor(() => dom.findOpenMenuItems().length === 0, 800, 80);
    }

    async function scrollAndWaitForMore(emptyScrolls, maxScrolls, label) {
      const before =
        typeof dom.getScrollMetrics === 'function' ? dom.getScrollMetrics() : null;
      const prevHeight = before ? before.scrollHeight : 0;
      const prevScrollY = before ? before.scrollY : 0;

      emitState('running', `Scrolling ${label} (${emptyScrolls + 1}/${maxScrolls})...`);
      await dom.scrollDownForMore({ jumpToBottom: emptyScrolls >= 3 });
      await sleep(Math.max(900, Math.min(2200, Number(settings.minDelayMs) || 1500)));

      if (typeof dom.isLoadingMore === 'function' && dom.isLoadingMore()) {
        emitState('running', 'Waiting for Facebook to load more posts...');
        await waitFor(() => !dom.isLoadingMore(), 6000, 250);
        await sleep(300);
      }

      const after =
        typeof dom.getScrollMetrics === 'function' ? dom.getScrollMetrics() : null;
      const newHeight = after ? after.scrollHeight : 0;
      const newScrollY = after ? after.scrollY : 0;

      if (newHeight > prevHeight + 50) return true;
      if (after && !after.atBottom && newScrollY > prevScrollY + 40) return true;
      return false;
    }

    async function runProfileTimelineLoop() {
      const labelSet = getLabelSet();
      const processedNodes = new WeakSet();
      const processedKeys = new Set();
      let emptyScrolls = 0;

      while (!stopRequested) {
        await waitIfPaused();
        if (stopRequested) break;
        if (await checkRateLimitOrAbort(labelSet)) break;
        if (hasReachedMaxActions()) {
          emitState('completed', `Reached max actions limit (${settings.maxActions}).`);
          break;
        }

        const posts = dom.findTopLevelPosts(labelSet);
        let nextPost = null;
        let nextMeta = null;

        for (const post of posts) {
          if (processedNodes.has(post)) continue;
          const meta = dom.extractPostMeta(post, labelSet);
          const dedupKey = meta.postKey || meta.fingerprint || '';
          if (dedupKey && processedKeys.has(dedupKey)) {
            processedNodes.add(post);
            continue;
          }
          nextPost = post;
          nextMeta = meta;
          break;
        }

        if (!nextPost) {
          const maxScrolls = Number(settings.maxEmptyScrolls) || 8;
          if (emptyScrolls >= maxScrolls) {
            const actionCount = settings.dryRun ? counters.dryRunMatched : counters.processed;
            const actionWord = settings.dryRun ? 'matched' : 'cleaned';
            emitState(
              'completed',
              `Finished: ${counters.scanned} scanned, ${actionCount} ${actionWord}, ${counters.skipped} skipped.`
            );
            break;
          }
          const pageGrew = await scrollAndWaitForMore(emptyScrolls, maxScrolls, 'for more posts');
          if (pageGrew) {
            emptyScrolls = 0;
          } else {
            emptyScrolls += 1;
          }
          continue;
        }

        emptyScrolls = 0;
        processedNodes.add(nextPost);
        const dedupKey = nextMeta.postKey || nextMeta.fingerprint || '';
        if (dedupKey) processedKeys.add(dedupKey);
        counters.scanned += 1;

        if (typeof onPostInspected === 'function') {
          try {
            onPostInspected(nextPost, nextMeta);
          } catch (_err) {
            // Ignore UI hook errors
          }
        }

        const postLogMeta = {
          postKey: nextMeta.postKey || '',
          postId: nextMeta.postId || '',
          fingerprint: nextMeta.fingerprint || '',
        };

        const skipCheck = matcher.shouldSkipPost(nextMeta, settings);
        if (skipCheck.skip) {
          counters.skipped += 1;
          emitLog({
            ...postLogMeta,
            outcome: 'skipped',
            reason: skipCheck.reason,
            snippet: nextMeta.snippet,
          });
          emitState('running', `Skipped post (${skipCheck.reason})`);
          continue;
        }

        const menuBtn = dom.findPostMenuButton(nextPost, labelSet);
        if (!menuBtn) {
          counters.skipped += 1;
          emitLog({
            ...postLogMeta,
            outcome: 'skipped',
            reason: 'no_menu_button',
            snippet: nextMeta.snippet,
          });
          continue;
        }

        await dom.highlightElement(nextPost, settings.dryRun ? '#f59e0b' : '#ef4444');

        try {
          if (settings.dryRun && !settings.dryRunInspectMenus) {
            counters.dryRunMatched += 1;
            emitLog({
              ...postLogMeta,
              outcome: 'dry_run',
              category: 'scan_only',
              snippet: nextMeta.snippet,
            });
            emitState('running', `[Dry Run] Scanned post #${counters.scanned}`);
            await paceAndCooldown();
            continue;
          }

          await ensureMenusClosed();
          dom.safeClick(menuBtn);
          const menuItems = await waitForMenuReady(labelSet, 'timeline');

          if (!menuItems) {
            await ensureMenusClosed(menuBtn);
            if (recordError('menu_did_not_open', nextMeta.snippet)) break;
            continue;
          }

          if (matcher.isCommentMenu(menuItems, labelSet, { context: 'timeline' })) {
            await ensureMenusClosed(menuBtn);
            counters.skipped += 1;
            emitLog({
              ...postLogMeta,
              outcome: 'skipped',
              reason: 'comment_protected',
              snippet: nextMeta.snippet,
            });
            emitState('running', 'Skipped comment menu (comments are protected)');
            continue;
          }

          const best = matcher.pickBestMenuItem(menuItems, {
            strategy: settings.strategy,
            fallbackToArchive: settings.fallbackToArchive,
            labelSet,
            context: 'timeline',
          });

          if (!best) {
            await ensureMenusClosed(menuBtn);
            counters.skipped += 1;
            const seenLabels = menuItems
              .slice(0, 5)
              .map((m) => (m && m.text ? m.text.trim() : ''))
              .filter(Boolean)
              .join(', ');
            emitLog({
              ...postLogMeta,
              outcome: 'skipped',
              reason: seenLabels ? `no_matching_action (${seenLabels})` : 'no_matching_action',
              snippet: nextMeta.snippet,
            });
            emitState('running', 'Skipped post (no matching cleanup action in menu)');
            continue;
          }

          if (settings.dryRun) {
            await ensureMenusClosed(menuBtn);
            counters.dryRunMatched += 1;
            consecutiveErrors = 0;
            emitLog({
              ...postLogMeta,
              outcome: 'dry_run',
              category: best.category,
              label: best.text,
              snippet: nextMeta.snippet,
            });
            emitState('running', `[Dry Run] Would ${best.category}: "${best.text}"`);
            await paceAndCooldown();
            continue;
          }

          // Live execution
          const existingDialogs =
            typeof dom.findVisibleDialogs === 'function' ? new Set(dom.findVisibleDialogs()) : null;
          dom.safeClick(best.item);
          await sleep(180);
          if (
            !stopRequested &&
            dom.findOpenMenuItems().length > 0 &&
            !dom.findActiveDialog(existingDialogs)
          ) {
            dom.safeClick(best.item);
          }
          const confirmResult = await confirmActiveDialogIfPresent(labelSet, {
            excludeDialogs: existingDialogs,
            postEl: nextPost,
            actionCategory: best.category,
          });
          if (confirmResult.blockedComment) {
            counters.skipped += 1;
            emitState('running', 'Blocked comment delete dialog (comments are protected)');
            continue;
          }
          if (!confirmResult.confirmed) {
            if (recordError(confirmResult.reason || 'confirm_failed', nextMeta.snippet)) break;
            continue;
          }

          consecutiveErrors = 0;
          incrementCategoryCounter(best.category, 1);
          emitLog({
            ...postLogMeta,
            outcome: 'cleaned',
            category: best.category,
            label: best.text,
            snippet: nextMeta.snippet,
          });
          emitState('running', `Cleaned (${best.category}): "${best.text}"`);
          await paceAndCooldown();
        } finally {
          await dom.clearHighlight(nextPost);
          if (typeof onPostInspected === 'function') {
            try {
              onPostInspected(nextPost, nextMeta);
            } catch (_err) {
              // Ignore UI sync errors
            }
          }
        }
      }
    }

    async function runActivityLogRowFallback(labelSet, processedButtons) {
      const rowButtons = dom.findActivityLogRowMenuButtons(labelSet);
      let acted = false;

      for (const btn of rowButtons) {
        if (stopRequested) break;
        await waitIfPaused();
        if (stopRequested) break;
        if (processedButtons.has(btn)) continue;
        if (await checkRateLimitOrAbort(labelSet)) break;
        if (hasReachedMaxActions()) break;

        processedButtons.add(btn);
        counters.scanned += 1;

        dom.safeClick(btn);
        const menuItems = await waitForMenuReady(labelSet, 'activity_log');

        if (!menuItems) {
          dom.dismissOpenMenu();
          if (recordError('row_menu_did_not_open')) break;
          continue;
        }

        if (matcher.isCommentMenu(menuItems, labelSet, { context: 'activity_log' })) {
          dom.dismissOpenMenu();
          counters.skipped += 1;
          emitLog({ outcome: 'skipped', reason: 'comment_protected' });
          continue;
        }

        const best = matcher.pickBestMenuItem(menuItems, {
          strategy: settings.strategy,
          fallbackToArchive: settings.fallbackToArchive,
          labelSet,
          context: 'activity_log',
        });

        if (!best) {
          dom.dismissOpenMenu();
          counters.skipped += 1;
          const seenLabels = menuItems
            .slice(0, 5)
            .map((m) => (m && m.text ? m.text.trim() : ''))
            .filter(Boolean)
            .join(', ');
          emitLog({
            outcome: 'skipped',
            reason: seenLabels ? `no_matching_row_action (${seenLabels})` : 'no_matching_row_action',
          });
          continue;
        }

        if (settings.dryRun) {
          dom.dismissOpenMenu();
          counters.dryRunMatched += 1;
          consecutiveErrors = 0;
          acted = true;
          emitLog({
            outcome: 'dry_run',
            category: best.category,
            label: best.text,
            reason: 'row_fallback',
          });
          emitState('running', `[Dry Run] Row fallback would ${best.category}: "${best.text}"`);
          await paceAndCooldown();
          continue;
        }

        const existingDialogs =
          typeof dom.findVisibleDialogs === 'function' ? new Set(dom.findVisibleDialogs()) : null;
        dom.safeClick(best.item);
        const confirmResult = await confirmActiveDialogIfPresent(labelSet, {
          excludeDialogs: existingDialogs,
          actionCategory: best.category,
        });
        if (confirmResult.blockedComment) {
          counters.skipped += 1;
          emitState('running', 'Blocked comment delete dialog (comments are protected)');
          continue;
        }
        if (!confirmResult.confirmed) {
          if (recordError(confirmResult.reason || 'row_confirm_failed')) break;
          continue;
        }

        consecutiveErrors = 0;
        acted = true;
        incrementCategoryCounter(best.category, 1);
        emitLog({
          outcome: 'cleaned',
          category: best.category,
          label: best.text,
          reason: 'row_fallback',
        });
        emitState('running', `Row cleaned (${best.category}): "${best.text}"`);
        await paceAndCooldown();
      }

      return acted;
    }

    async function uncheckSelectedRows(labelSet) {
      const checked = dom.findActivityLogCheckedRowCheckboxes(labelSet);
      for (const box of checked) {
        dom.safeClick(box);
      }
    }

    async function runActivityLogBulkLoop() {
      const labelSet = getLabelSet();
      const processedRowMenus = new WeakSet();
      let emptyScrolls = 0;
      const batchSize = Number(settings.batchSize) || 25;

      while (!stopRequested) {
        await waitIfPaused();
        if (stopRequested) break;
        if (await checkRateLimitOrAbort(labelSet)) break;
        if (hasReachedMaxActions()) {
          emitState('completed', `Reached max actions limit (${settings.maxActions}).`);
          break;
        }

        const checkboxes = dom.findActivityLogRowCheckboxes(labelSet, batchSize);
        if (checkboxes.length > 0) {
          emptyScrolls = 0;
          for (const box of checkboxes) {
            if (stopRequested) break;
            dom.safeClick(box);
          }
          await sleep(250);
          if (stopRequested) break;

          const toolbarButtons = dom.findActivityLogToolbarButtons(labelSet);
          const bestBulk = matcher.pickBestMenuItem(toolbarButtons, {
            strategy: settings.strategy,
            fallbackToArchive: settings.fallbackToArchive,
            labelSet,
            context: 'activity_log',
          });

          if (bestBulk) {
            const count = checkboxes.length;
            counters.scanned += count;

            if (settings.dryRun) {
              await uncheckSelectedRows(labelSet);
              counters.dryRunMatched += count;
              consecutiveErrors = 0;
              emitLog({
                outcome: 'dry_run',
                category: bestBulk.category,
                label: bestBulk.text,
                count,
                reason: 'bulk_toolbar',
              });
              emitState(
                'completed',
                `[Dry Run] Bulk toolbar would ${bestBulk.category} ${count} item(s) via "${bestBulk.text}".`
              );
              break;
            }

            const existingDialogs =
              typeof dom.findVisibleDialogs === 'function' ? new Set(dom.findVisibleDialogs()) : null;
            dom.safeClick(bestBulk.item);
            const confirmResult = await confirmActiveDialogIfPresent(labelSet, {
              excludeDialogs: existingDialogs,
              actionCategory: bestBulk.category,
            });
            if (!confirmResult.confirmed) {
              await uncheckSelectedRows(labelSet);
              if (recordError(confirmResult.reason || 'bulk_confirm_failed')) break;
              continue;
            }

            consecutiveErrors = 0;
            incrementCategoryCounter(bestBulk.category, count);
            emitLog({
              outcome: 'cleaned',
              category: bestBulk.category,
              label: bestBulk.text,
              count,
              reason: 'bulk_toolbar',
            });
            emitState('running', `Bulk cleaned ${count} item(s) (${bestBulk.category})`);
            await paceAndCooldown();
            continue;
          }

          // Bulk toolbar action unavailable/disabled -> uncheck and fall back to per-row menus
          await uncheckSelectedRows(labelSet);
          await sleep(200);
        }

        const actedInFallback = await runActivityLogRowFallback(labelSet, processedRowMenus);
        if (actedInFallback) {
          emptyScrolls = 0;
          continue;
        }

        const maxScrolls = Number(settings.maxEmptyScrolls) || 8;
        if (emptyScrolls >= maxScrolls) {
          emitState('completed', 'No more Activity Log posts found.');
          break;
        }
        const pageGrew = await scrollAndWaitForMore(emptyScrolls, maxScrolls, 'Activity Log');
        if (pageGrew) {
          emptyScrolls = 0;
        } else {
          emptyScrolls += 1;
        }
      }
    }

    async function runManagePostsModalLoop() {
      const labelSet = getLabelSet();
      const batchSize = Number(settings.batchSize) || 25;

      while (!stopRequested) {
        await waitIfPaused();
        if (stopRequested) break;
        if (await checkRateLimitOrAbort(labelSet)) break;
        if (hasReachedMaxActions()) {
          emitState('completed', `Reached max actions limit (${settings.maxActions}).`);
          break;
        }

        const modal = dom.findManagePostsModal(labelSet);
        if (!modal) {
          emitState('completed', 'Manage Posts modal closed.');
          break;
        }

        const unchecked = modal.checkboxes.filter((b) => !dom.isCheckboxChecked(b)).slice(0, batchSize);
        if (unchecked.length === 0) {
          emitState('completed', 'No selectable posts left in Manage Posts modal.');
          break;
        }

        for (const box of unchecked) {
          if (stopRequested) break;
          dom.safeClick(box);
        }
        await sleep(250);
        if (stopRequested) break;

        const refreshed = dom.findManagePostsModal(labelSet);
        if (!refreshed || !refreshed.nextButton) {
          if (recordError('manage_posts_next_not_found')) break;
          continue;
        }

        if (settings.dryRun) {
          counters.scanned += unchecked.length;
          counters.dryRunMatched += unchecked.length;
          emitLog({
            outcome: 'dry_run',
            category: 'manage_posts_batch',
            count: unchecked.length,
            label: refreshed.nextButton.text,
          });
          emitState(
            'completed',
            `[Dry Run] Selected ${unchecked.length} post(s) in Manage Posts modal (stopped before Next).`
          );
          break;
        }

        dom.safeClick(refreshed.nextButton.item);
        await sleep(500);

        const step2Modal = dom.findManagePostsModal(labelSet);
        if (!step2Modal) {
          if (recordError('manage_posts_step2_missing')) break;
          continue;
        }

        const bestAction = matcher.pickBestMenuItem(step2Modal.buttons, {
          strategy: settings.strategy,
          fallbackToArchive: settings.fallbackToArchive,
          labelSet,
        });
        if (!bestAction) {
          if (recordError('manage_posts_no_matching_action')) break;
          continue;
        }

        dom.safeClick(bestAction.item);
        await sleep(300);

        const doneButtons = dom.findDialogButtons(step2Modal.dialog);
        const doneBtn = matcher.pickConfirmButton(doneButtons, labelSet);
        if (!doneBtn) {
          if (recordError('manage_posts_done_missing')) break;
          continue;
        }

        dom.safeClick(doneBtn.item);
        await sleep(1000);
        counters.scanned += unchecked.length;
        consecutiveErrors = 0;
        incrementCategoryCounter(bestAction.category, unchecked.length);
        emitLog({
          outcome: 'cleaned',
          category: bestAction.category,
          label: bestAction.text,
          count: unchecked.length,
          reason: 'manage_posts_modal',
        });
        emitState('running', `Manage Posts cleaned ${unchecked.length} post(s) (${bestAction.category})`);
        await paceAndCooldown();
      }
    }

    async function start(engineMode = 'profile_timeline') {
      if (state === 'running' || state === 'paused') {
        return runPromise;
      }

      stopRequested = false;
      pauseRequested = false;
      consecutiveErrors = 0;
      actionsSinceCooldown = 0;
      counters = createEmptyCounters();
      activeEngineMode = engineMode;

      emitState(
        'running',
        settings.dryRun
          ? `Running Dry Run (${engineMode})...`
          : `Running Live Cleanup (${engineMode})...`
      );

      runPromise = (async () => {
        try {
          if (engineMode === 'activity_log_bulk') {
            await runActivityLogBulkLoop();
          } else if (engineMode === 'manage_posts_modal') {
            await runManagePostsModalLoop();
          } else {
            await runProfileTimelineLoop();
          }
        } catch (err) {
          emitLog({ outcome: 'error', reason: err && err.message ? err.message : 'unexpected_error' });
          emitState('error', `Stopped due to error: ${err && err.message ? err.message : 'Unknown'}`);
        } finally {
          if (state === 'running' || state === 'stopping' || state === 'paused') {
            emitState(stopRequested ? 'idle' : 'completed', stopRequested ? 'Stopped' : statusMessage);
          }
          runPromise = null;
        }
        return getSnapshot();
      })();

      return runPromise;
    }

    function pause() {
      if (state === 'running') {
        pauseRequested = true;
        emitState('paused', 'Paused by user');
      }
    }

    function resume() {
      if (state === 'paused') {
        pauseRequested = false;
        emitState('running', 'Resumed');
        wakeAllWaiters();
      }
    }

    function stop() {
      if (state === 'running' || state === 'paused') {
        stopRequested = true;
        pauseRequested = false;
        emitState('stopping', 'Stopping...');
        wakeAllWaiters();
      }
    }

    function updateSettings(nextSettings) {
      if (nextSettings && typeof nextSettings === 'object') {
        settings = { ...settings, ...nextSettings };
        emitState(state, statusMessage);
      }
    }

    function resetCounters() {
      counters = createEmptyCounters();
      consecutiveErrors = 0;
      actionsSinceCooldown = 0;
      if (state !== 'running' && state !== 'paused') {
        emitState('idle', 'Logs cleared.');
      } else {
        emitState(state, statusMessage);
      }
    }

    return {
      start,
      pause,
      resume,
      stop,
      updateSettings,
      resetCounters,
      getSnapshot,
    };
  }

  const api = {
    createEmptyCounters,
    createCleanerEngine,
  };

  root.FBCleaner = root.FBCleaner || {};
  root.FBCleaner.engine = api;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : self);
