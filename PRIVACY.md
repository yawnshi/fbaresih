# Privacy Policy for FBaresih — Post Cleaner for Facebook

Last updated: 2026-12-13

## Overview

FBaresih is built to help you clean posts from your own Facebook profile while keeping all activity 100% private on your device. FBaresih never transmits your Facebook content, profile information, settings, or audit logs to any external server.

## What Data FBaresih Stores Locally

All data used by FBaresih is stored strictly in your browser's local storage on your device:

- **Extension preferences:** Your chosen cleanup strategy, language pack (`auto`, `en`, `id`), pacing delays, cooldown intervals, exclusion keywords, and custom label overrides.
- **Kept / excluded wall posts:** When you click **Keep post** during a Dry Run, FBaresih saves the post's identifier/fingerprint and a short text snippet (up to 140 characters) locally so Live Cleanup knows to skip that post.
- **Local audit log:** During cleanup or Dry Run sessions, FBaresih records a local history of actions (timestamp, mode, outcome, action label, and a short snippet, capped at the most recent 5,000 entries) so you can review or export your activity as JSON or CSV.

## Permissions

- **`storage`:** Saves your preferences, kept-post exclusions, and local audit log on your device.
- **`https://www.facebook.com/*` and `https://web.facebook.com/*`:** Allows FBaresih to display its floating control panel on desktop Facebook pages, verify that you are on your own Profile or Activity Log, and run user-initiated cleanup actions strictly on Facebook.

FBaresih does **not** request `tabs`, `history`, `cookies`, or access to any non-Facebook websites.

## Third-Party Services & Data Sharing

FBaresih does not use analytics, telemetry, cookies, remote code, or any third-party services. No data is ever transmitted off your device, sold, or shared with third parties.

## Data Retention & Deletion

- You can clear the local audit log anytime using the **Reset Logs** button in the floating panel or Options page.
- You can remove individual kept posts or clear all kept posts anytime from the floating panel or Options page (**Clear All Kept**).
- You can reset all preferences using **Reset Defaults** in Options, or remove all locally stored data completely by uninstalling the extension.

## Changes to This Policy

If FBaresih's data practices ever change, this privacy policy will be updated with a new "Last updated" date before any updated version is published to the Chrome Web Store.

## Contact

For privacy questions or support, open an issue at https://github.com/yawnshi/fbaresih/issues, visit https://dev.syamsulbahtiar.com/alpine/fbaresih#support, or use the developer contact listed on the Chrome Web Store page.
