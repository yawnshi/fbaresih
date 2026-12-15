# Chrome Web Store Listing — FBaresih — Post Cleaner for Facebook

> Last Updated: 2026-12-13

## Store Listing

**Extension Name** [REQUIRED]
FBaresih — Post Cleaner for Facebook

**Short Description** [REQUIRED]
Bulk-clean or sweep posts from your Facebook profile with Dry Run previews, Keep Post exclusions, and comment protection.

**Detailed Description** [REQUIRED]
FBaresih helps you clear old posts from your own Facebook profile cleanly and safely right inside your logged-in browser tab.

FEATURES
• Dry Run safe preview (ON by default) — inspect which posts will be trashed, deleted, archived, or hidden before making any real changes
• Keep Post exclusions — mark specific posts right on your wall or inside the activity panel to protect them during Live Cleanup
• Click-to-scroll log — click any scanned post entry in the panel to jump straight to that post on your wall
• Two-stage cleanup workflow — use Activity Log bulk actions for fast multi-post cleanup, then run a Profile timeline sweep to catch remaining wall posts, legacy statuses, and tagged posts
• Flexible cleanup strategies — choose Move to Trash / Delete (with fallback to Hide from Profile, Remove Tag, or Archive), Move to Archive, or Hide / Remove Tag only
• Built-in comment protection — avoids deleting comments or replies and blocks running on Activity Log comment views
• Bilingual support — works with both English and Bahasa Indonesia Facebook interfaces, plus custom label overrides in Settings
• Account-safe pacing — configurable randomized delays, periodic cooldown pauses, and automatic pause if Facebook shows a rate-limit notice or if you navigate away
• Local audit log — review session activity anytime, reset logs, or export your history as JSON or CSV

HOW TO USE
1. Click the FBaresih icon in your toolbar and select "1. Activity Log — Manage Posts" for fast bulk cleanup, or "2. My Profile — Posts Timeline Sweep".
2. Click the floating FBaresih pill in the bottom-right corner of Facebook.
3. Keep Dry Run Mode enabled first and click "Start Dry Run" to preview matched posts. Click "Keep post" on any wall posts you want to preserve.
4. Turn off Dry Run Mode, click "Start Live Cleanup" (and click again to confirm), and let FBaresih clean the remaining posts automatically.

PRIVACY
FBaresih runs 100% locally in your browser. It makes zero external network requests, includes no analytics or tracking, and never transmits your Facebook data or logs off your device. Your settings, kept-post exclusions, and local audit log stay on your device and can be cleared anytime.

PERMISSIONS
• Storage — saves your cleanup preferences, kept-post exclusions, and local audit log on your device.
• Access to facebook.com — displays the FBaresih control panel and performs your user-initiated cleanup actions strictly on desktop Facebook pages.

SUPPORT
Found a bug or have a suggestion? Open an issue at https://github.com/yawnshi/fbaresih/issues or visit https://dev.syamsulbahtiar.com/fbaresih.

DISCLAIMER
FBaresih is an independent tool and is not affiliated with, endorsed by, or sponsored by Meta Platforms, Inc. or Facebook.

Version 1.0.0 — Initial release with Activity Log bulk cleanup, Profile timeline sweep, Dry Run preview, Keep Post exclusions, click-to-scroll log, comment protection, EN/ID support, and JSON/CSV audit export.

**Category** [REQUIRED]
Productivity

**Single Purpose** [REQUIRED]
Clean and organize posts on your own Facebook profile using Activity Log bulk actions and Profile timeline automation.

**Primary Language** [REQUIRED]
English

## Graphics & Assets

| Asset | Dimensions | Status | Filename |
|-------|-----------|--------|----------|
| Store Icon [REQUIRED] | 128×128 PNG | ✅ Ready | `icons/icon-128.png` |
| Screenshot 1 [REQUIRED] | 1280×800 PNG | ✅ Ready | `store-assets/screenshot-1-hud.png` |
| Screenshot 2 [RECOMMENDED] | 1280×800 PNG | ✅ Ready | `store-assets/screenshot-2-popup-options.png` |
| Small Promo Tile [RECOMMENDED] | 440×280 PNG | ✅ Ready | `store-assets/promo-tile-440x280.png` |

### Screenshot Notes
- Screenshot 1 (`1280×800`): Shows FBaresih active on a dark-mode Facebook Profile Posts page with Dry Run mode enabled, inline "Keep post" / "✓ Kept" badges on wall posts, clickable log rows, and live counters.
- Screenshot 2 (`1280×800`): Shows the FBaresih toolbar popup (quick navigation to Activity Log, Profile Posts, Tagged Posts, and Trash) alongside the Settings & Audit Log page with Kept Wall Posts management and JSON/CSV export.
- Small Promo Tile (`440×280`): Clean brand showcase card featuring the FBaresih icon, title, subtitle, and key safety badges.

## Permissions Justification

| Permission | Type | Justification |
|------------|------|---------------|
| `storage` | permissions | Stores user preferences (cleanup strategy, language pack, pacing delays, cooldown intervals, exclusion keywords, custom label overrides), user-selected kept post entries, and the local action audit log on the user's device. |
| `https://www.facebook.com/*` | host_permissions | Required to display the floating FBaresih control panel on desktop Facebook Profile and Activity Log pages, detect whether the user is on their own profile or Activity Log, and perform user-initiated post cleanup actions strictly on Facebook. |
| `https://web.facebook.com/*` | host_permissions | Same as `www.facebook.com` for users routed to the `web.facebook.com` desktop subdomain. |

## Privacy & Data Use

### Data Collection

**Does the extension collect user data?** No

*(Note for CWS review: FBaresih processes visible post text locally in the browser only during user-initiated cleanup runs, and stores user preferences, user-selected kept-post snippets, and the local audit log strictly on-device in local browser storage. Zero data is ever transmitted off the user's device, sent to external servers, or shared with third parties.)*

### Data Use Certification
- [x] Data is NOT sold to third parties
- [x] Data is NOT used for purposes unrelated to the extension's core functionality
- [x] Data is NOT used for creditworthiness or lending purposes

## Privacy Policy

**Privacy Policy URL** [REQUIRED]
https://github.com/yawnshi/fbaresih/blob/main/PRIVACY.md
*(Or https://dev.syamsulbahtiar.com/fbaresih/privacy once hosted on your site.)*

## Distribution

**Visibility**: Public
**Regions**: All regions

## Developer Info

**Publisher Name** [REQUIRED]
Syamsul Bahtiar

**Contact Email** [REQUIRED]
*(Use your verified Chrome Web Store developer contact email)*

**Homepage URL** [RECOMMENDED]
https://dev.syamsulbahtiar.com/fbaresih

**Support URL** [RECOMMENDED]
https://github.com/yawnshi/fbaresih/issues

**Source Repository**
https://github.com/yawnshi/fbaresih

## Version History

| Version | Date | Changes | Status |
|---------|------|---------|--------|
| 1.0.0 | 2026-12-13 | Initial release of FBaresih with Activity Log bulk mode, Profile timeline sweep, Dry Run preview, Keep Post exclusions, click-to-scroll log, 6-layer comment protection, EN/ID support, and JSON/CSV audit export. | Draft |

## Review Notes

### Reviewer Testing Guide
- FBaresih starts in **Dry Run Mode** by default and requires an explicit toggle + two-click confirmation before performing live cleanup actions.
- FBaresih verifies that the user is on their own Facebook Profile or a post-focused Activity Log page before allowing cleanup to start, and blocks running on the Home Feed, Groups, Messages, or Activity Log comment views.
- FBaresih requests only `storage` plus desktop Facebook host permissions (`www.facebook.com` and `web.facebook.com`) — it does not request `tabs`, `history`, or `<all_urls>`.

### Known Issues / Limitations
- Facebook periodically updates button wording or layout; users can add custom action or confirm button phrases in Settings if Facebook changes labels in their region.
- Items moved to Facebook's Trash / Recycle Bin are hidden from the profile immediately and permanently deleted by Facebook after 30 days (unless emptied manually).
