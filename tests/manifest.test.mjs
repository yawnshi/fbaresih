import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, relPath), 'utf8'));
}

function collectFiles(dir, exts, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(full, exts, out);
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

function readPngDimensions(filePath) {
  const buf = fs.readFileSync(filePath);
  const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  assert.ok(buf.length >= 24, `PNG too small: ${filePath}`);
  assert.ok(buf.subarray(0, 8).equals(PNG_SIG), `Invalid PNG signature: ${filePath}`);
  assert.equal(buf.subarray(12, 16).toString('ascii'), 'IHDR', `Missing IHDR chunk: ${filePath}`);
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

test('manifest.json is strict MV3 with minimal storage-only permission and scoped Facebook host_permissions', () => {
  const manifest = readJson('manifest.json');

  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.short_name, 'FBaresih');
  assert.deepEqual(manifest.permissions, ['storage']);
  assert.deepEqual(manifest.host_permissions, [
    'https://www.facebook.com/*',
    'https://web.facebook.com/*',
  ]);
  assert.equal(manifest.background?.service_worker, 'src/background.js');
  assert.equal(manifest.background?.type, undefined, 'Classic SW required for importScripts');
  assert.ok(manifest.action?.default_popup, 'manifest must declare action.default_popup');
  assert.ok(manifest.options_ui?.page, 'manifest must declare options_ui.page');
  assert.ok(Array.isArray(manifest.content_scripts) && manifest.content_scripts.length === 1);
  assert.deepEqual(manifest.content_scripts[0].matches, [
    'https://www.facebook.com/*',
    'https://web.facebook.com/*',
  ]);
});

test('all manifest-referenced files and exact-dimension PNG icons exist', () => {
  const manifest = readJson('manifest.json');

  const pathsToCheck = [
    manifest.background.service_worker,
    manifest.action.default_popup,
    manifest.options_ui.page,
    ...manifest.content_scripts[0].js,
  ];

  for (const rel of pathsToCheck) {
    assert.ok(fs.existsSync(path.join(ROOT, rel)), `Missing file referenced in manifest: ${rel}`);
  }

  for (const [sizeStr, rel] of Object.entries(manifest.icons)) {
    const expected = Number(sizeStr);
    const abs = path.join(ROOT, rel);
    assert.ok(fs.existsSync(abs), `Missing icon file: ${rel}`);
    const dims = readPngDimensions(abs);
    assert.equal(dims.width, expected, `${rel} width mismatch`);
    assert.equal(dims.height, expected, `${rel} height mismatch`);
  }

  for (const [sizeStr, rel] of Object.entries(manifest.action.default_icon)) {
    const expected = Number(sizeStr);
    const abs = path.join(ROOT, rel);
    assert.ok(fs.existsSync(abs), `Missing action icon file: ${rel}`);
    const dims = readPngDimensions(abs);
    assert.equal(dims.width, expected, `${rel} width mismatch`);
    assert.equal(dims.height, expected, `${rel} height mismatch`);
  }
});

test('all __MSG_*__ placeholders in manifest.json exist in _locales/en/messages.json and meet CWS length limits', () => {
  const rawManifest = fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8');
  const messages = readJson('_locales/en/messages.json');

  const matches = [...rawManifest.matchAll(/__MSG_([A-Za-z0-9_]+)__/g)];
  assert.ok(matches.length > 0, 'Expected at least one __MSG_*__ placeholder');

  for (const match of matches) {
    const key = match[1];
    assert.ok(
      messages[key] && typeof messages[key].message === 'string' && messages[key].message.length > 0,
      `Missing locale message key: ${key}`
    );
  }

  assert.ok(
    messages.extName.message.length <= 75,
    `extName exceeds CWS 75-char limit: ${messages.extName.message.length}`
  );
  assert.ok(
    messages.extDescription.message.length <= 132,
    `extDescription exceeds CWS 132-char limit: ${messages.extDescription.message.length}`
  );
});

test('Chrome Web Store listing docs and exact-dimension store graphics are ready', () => {
  const messages = readJson('_locales/en/messages.json');
  const cwsPath = path.join(ROOT, 'CHROMEWEBSTORE.md');
  const privacyPath = path.join(ROOT, 'PRIVACY.md');

  assert.ok(fs.existsSync(cwsPath), 'Missing CHROMEWEBSTORE.md');
  assert.ok(fs.existsSync(privacyPath), 'Missing PRIVACY.md');

  const cwsContent = fs.readFileSync(cwsPath, 'utf8');
  assert.ok(cwsContent.includes(messages.extName.message), 'CHROMEWEBSTORE.md must include exact extName');
  assert.ok(
    cwsContent.includes(messages.extDescription.message),
    'CHROMEWEBSTORE.md must include exact extDescription'
  );

  // Store Listing section must not leak implementation details
  const listingSection = cwsContent.split('## Graphics & Assets')[0] || '';
  const bannedCopyTerms = [
    /\bMutationObserver\b/i,
    /\bShadow DOM\b/i,
    /\bchrome\.storage\b/i,
    /\bservice worker\b/i,
    /\bManifest V3\b/i,
  ];
  for (const re of bannedCopyTerms) {
    assert.equal(re.test(listingSection), false, `Implementation detail ${re} leaked into Store Listing copy`);
  }

  const expectedAssets = [
    { rel: 'store-assets/promo-tile-440x280.png', width: 440, height: 280 },
    { rel: 'store-assets/screenshot-1-hud.png', width: 1280, height: 800 },
    { rel: 'store-assets/screenshot-2-popup-options.png', width: 1280, height: 800 },
  ];
  for (const asset of expectedAssets) {
    const abs = path.join(ROOT, asset.rel);
    assert.ok(fs.existsSync(abs), `Missing CWS asset: ${asset.rel}`);
    const dims = readPngDimensions(abs);
    assert.equal(dims.width, asset.width, `${asset.rel} width mismatch`);
    assert.equal(dims.height, asset.height, `${asset.rel} height mismatch`);
  }
});

test('static MV3 CSP & best-practice audit across src/: no eval, .then chains, or inline scripts', () => {
  const jsFiles = collectFiles(path.join(ROOT, 'src'), ['.js']);
  const htmlFiles = collectFiles(path.join(ROOT, 'src'), ['.html']);

  assert.ok(jsFiles.length >= 10);
  assert.ok(htmlFiles.length >= 2);

  const forbiddenJsPatterns = [
    { name: 'chrome.windows.query (nonexistent API)', regex: /\bchrome\.windows\.query\b/ },
    { name: 'eval()', regex: /\beval\s*\(/ },
    { name: 'new Function()', regex: /\bnew\s+Function\s*\(/ },
    { name: '.then() chain', regex: /\.then\s*\(/ },
    { name: '<all_urls> wildcard', regex: /<all_urls>/ },
  ];

  for (const file of jsFiles) {
    const content = fs.readFileSync(file, 'utf8');
    const rel = path.relative(ROOT, file);
    for (const rule of forbiddenJsPatterns) {
      assert.equal(rule.regex.test(content), false, `Forbidden ${rule.name} found in ${rel}`);
    }
  }

  for (const file of htmlFiles) {
    const content = fs.readFileSync(file, 'utf8');
    const rel = path.relative(ROOT, file);

    assert.ok(
      /<meta\s+name="color-scheme"\s+content="light dark"\s*\/?>/i.test(content),
      `Missing color-scheme meta tag in ${rel}`
    );

    const scriptTags = [...content.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
    for (const tag of scriptTags) {
      assert.ok(/\bsrc=/.test(tag[1]), `Inline <script> without src in ${rel}`);
      assert.equal(tag[2].trim(), '', `Non-empty inline <script> body in ${rel}`);
    }

    assert.equal(/\son[a-z]+\s*=/i.test(content), false, `Inline HTML event handler found in ${rel}`);
  }
});
