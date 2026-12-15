# FBaresih — Post Cleaner for Facebook

**FBaresih** is a local-only, Manifest V3 Chrome & Chromium extension that helps you clean posts from your own Facebook profile using your already logged-in browser session (no extra login, cookies, or external servers).

## Key Features

- **Three Cleanup Engines** (auto-selected by page):
  1. **Activity Log Bulk Mode** (`Manage your posts`) — selects batches of up to 25–50 posts and moves them to Trash/Archive in bulk, with automatic per-row `•••` menu fallback when Facebook disables bulk Trash on mixed posts.
  2. **Profile Timeline Mode** (`facebook.com/me`) — sweeps your profile Posts tab post-by-post to catch remaining posts, legacy plain-text statuses, friend posts on your wall, and tagged posts.
  3. **Profile "Manage Posts" Modal Mode** — supports Facebook's in-profile Manage Posts dialog when opened.
- **Dry Run + Keep Post Exclusions + Click-to-Scroll**:
  - **Dry Run ON by default** — inspects posts and logs exact matched actions without clicking delete or confirm.
  - **Keep Post toggles** — click **Keep post** directly on any wall post (or **Keep** inside the HUD log) during Dry Run to protect specific posts during Live Cleanup.
  - **Click-to-scroll log** — click any scanned post entry in the HUD log to jump straight to that post on your wall.
  - **Reset Logs** — clear logs and counters anytime without erasing your kept posts.
- **6-Layer Comment Protection**:
  - Blocks Activity Log comment/reaction URLs, skips comment rows and nested comment articles, rejects comment menu buttons (`Edit or delete this`, `Hide or report this`), blocks comment menus (`["Edit", "Delete"]`), and blocks comment-delete confirmation dialogs.
- **Flexible Strategies & Bilingual EN + Bahasa Indonesia (`auto`)**:
  - **Move to Trash / Delete** *(default)* with fallback to **Hide from profile**, **Remove tag**, or **Archive**.
  - **Move to Archive** or **Hide / Remove tag only**.
  - Built-in English & Bahasa Indonesia label packs plus custom label overrides in Options.
- **Account-Safe Pacing & Audit Log**:
  - Randomized delays, periodic cooldowns, automatic pause on rate-limit alerts or URL navigation, and local JSON/CSV audit log export.

## Install Locally (Unpacked)

1. Open `chrome://extensions` (or `edge://extensions`, `brave://extensions`).
2. Enable **Developer mode** in the top-right corner.
3. Click **Load unpacked** and select this `social/fb-cleaner` folder.

## Development, Tests & Chrome Web Store Packaging

Run all automated tests (Node.js 18+):

```powershell
node --test tests/manifest.test.mjs tests/matcher.test.mjs tests/page-detector.test.mjs tests/settings.test.mjs tests/engine-dom.test.mjs
```

Regenerate PNG icons and Chrome Web Store graphics (Python 3 + Pillow):

```powershell
python scripts/generate_icons.py
python scripts/generate_store_assets.py
```

Build a clean Chrome Web Store `.zip` package:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/package.ps1
```

See [CHROMEWEBSTORE.md](CHROMEWEBSTORE.md) for the complete store listing copy, permissions justifications, and submission checklist, and [PRIVACY.md](PRIVACY.md) for the privacy policy.
