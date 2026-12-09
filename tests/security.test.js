// Security invariants. Each test pins down one property promised in SECURITY.md,
// so a change that weakens it fails the build instead of shipping quietly.
// Run `npm run build` first.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sanitize, DEFAULTS } from '../extensions/chrome/src/settings.js';
import { brandSvg } from '../src/core/brand.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const walk = (dir, ext) =>
  fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
    const rel = path.join(dir, e.name);
    if (e.isDirectory()) return walk(rel, ext);
    return rel.endsWith(ext) ? [rel] : [];
  });

// ─── Chrome manifest ────────────────────────────────────────────────
const manifest = JSON.parse(read('extensions/chrome/manifest.json'));

test('manifest asks for storage and nothing else', () => {
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(manifest.permissions, ['storage']);
  for (const key of ['host_permissions', 'optional_permissions', 'optional_host_permissions', 'background', 'web_accessible_resources', 'externally_connectable', 'content_security_policy.sandbox']) {
    assert.equal(manifest[key], undefined, `${key} must not be declared`);
  }
});

test('content script runs only on github.com, top frame, isolated world', () => {
  assert.equal(manifest.content_scripts.length, 1);
  const [cs] = manifest.content_scripts;
  assert.deepEqual(cs.matches, ['https://github.com/*']);
  assert.equal(cs.all_frames, false);
  assert.equal(cs.world, 'ISOLATED');
  assert.deepEqual(cs.js, ['dist/content.js']);
});

test('extension pages run under a closed CSP', () => {
  const csp = manifest.content_security_policy?.extension_pages || '';
  const directives = Object.fromEntries(csp.split(';').map((d) => d.trim().split(/\s+/)).map(([k, ...v]) => [k, v.join(' ')]));
  assert.equal(directives['default-src'], "'none'");
  assert.equal(directives['script-src'], "'self'");
  assert.equal(directives['object-src'], "'none'");
  assert.equal(directives['connect-src'], "'none'");
  assert.equal(directives['base-uri'], "'none'");
  assert.equal(directives['form-action'], "'none'");
  assert.doesNotMatch(csp, /unsafe-(inline|eval|hashes)|wasm-unsafe-eval|https?:|\*/);
});

// ─── Shipped code ──────────────────────────────────────────────────
const SOURCES = [
  ...walk('extensions/chrome/src', '.js'),
  ...walk('src/core', '.js'),
  ...walk('src/runtime', '.js'),
  ...walk('src/gallery', '.js'),
];
const BUNDLES = [...walk('extensions/chrome/dist', '.js'), 'docs/gallery.js', 'extensions/vscode/media/gallery.js'];

test('no HTML parsing or dynamic code anywhere in shipped code', () => {
  const forbidden = /\.innerHTML\b|\.outerHTML\b|insertAdjacentHTML|document\.write|\beval\s*\(|new\s+Function\s*\(|set(?:Timeout|Interval)\(\s*['"`]|createContextualFragment|DOMParser/;
  for (const file of [...SOURCES, ...BUNDLES]) {
    const hit = read(file).match(forbidden);
    assert.equal(hit, null, `${file} uses ${hit?.[0]}`);
  }
});

test('the extension makes no network requests and opens no channels', () => {
  const forbidden = /\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon|EventSource|importScripts|\bruntime\.(?:sendMessage|connect|onMessage)|chrome\.(?:tabs|scripting|cookies|webRequest|history)\b/;
  for (const file of [...walk('extensions/chrome/src', '.js'), ...walk('src/runtime', '.js'), ...BUNDLES]) {
    const hit = read(file).match(forbidden);
    assert.equal(hit, null, `${file} uses ${hit?.[0]}`);
  }
});

test('extension ships only the files it needs', () => {
  const dist = fs.readdirSync(path.join(ROOT, 'extensions/chrome/dist')).sort();
  assert.deepEqual(dist, ['content.js', 'fonts', 'gallery.css', 'gallery.html', 'gallery.js', 'popup.js']);
  for (const file of BUNDLES) assert.doesNotMatch(read(file), /sourceMappingURL/, `${file} must not reference a source map`);
});

// ─── Pages ─────────────────────────────────────────────────────────
test('every page carries a CSP and no inline script or handlers', () => {
  for (const file of ['extensions/chrome/popup.html', 'extensions/chrome/dist/gallery.html', 'docs/index.html']) {
    const html = read(file);
    assert.match(html, /<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self';/, `${file} CSP`);
    assert.match(html, /<meta name="referrer" content="no-referrer"/, `${file} referrer policy`);
    for (const tag of html.match(/<script\b[^>]*>/g) || []) assert.match(tag, /\ssrc="[^":]+"/, `${file}: inline or remote script ${tag}`);
    assert.doesNotMatch(html, /\son[a-z]+\s*=|javascript:/i, `${file} has an inline handler`);
    assert.doesNotMatch(html, /\s(?:src|href)="(?:https?:)?\/\//, `${file} loads a remote resource`);
  }
});

// ─── Icons ─────────────────────────────────────────────────────────
const TAGS = new Set(['svg', 'defs', 'mask', 'g', 'rect', 'path']);
const ATTRS = new Set(['xmlns', 'viewBox', 'id', 'maskUnits', 'x', 'y', 'width', 'height', 'rx', 'fill', 'fill-rule', 'd', 'mask', 'transform', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin']);

function assertSafeSvg(svg, label) {
  for (const [, tag] of svg.matchAll(/<\/?([a-zA-Z][\w:-]*)/g)) assert.ok(TAGS.has(tag), `${label}: element <${tag}>`);
  for (const [, attr] of svg.matchAll(/\s([a-zA-Z][\w:-]*)=/g)) assert.ok(ATTRS.has(attr), `${label}: attribute ${attr}`);
  for (const [ref] of svg.matchAll(/url\([^)]*\)/g)) assert.match(ref, /^url\(#m\d+\)$/, `${label}: reference ${ref}`);
  assert.equal(svg.match(/<svg\b/g).length, 1, `${label}: nested svg`);
}

test('every generated SVG uses only inert elements and internal references', () => {
  const files = walk('extensions/vscode/icons', '.svg');
  assert.ok(files.length > 4000);
  for (const file of files) assertSafeSvg(read(file), file);
  assertSafeSvg(brandSvg(), 'brand mark');
});

// ─── Settings ──────────────────────────────────────────────────────
test('settings are validated field by field', () => {
  assert.deepEqual(sanitize(undefined), { ...DEFAULTS });
  assert.deepEqual(sanitize('ink'), { ...DEFAULTS });
  assert.deepEqual(
    sanitize({ enabled: 'yes', edition: '<img src=x onerror=alert(1)>', mode: 'javascript:alert(1)', folders: 1, extra: 'x' }),
    { ...DEFAULTS },
  );
  // Values inherited through the prototype are ignored.
  assert.deepEqual(sanitize(Object.create({ enabled: false, edition: 'primary' })), { ...DEFAULTS });
  assert.deepEqual(sanitize(JSON.parse('{"__proto__": {"enabled": false}}')), { ...DEFAULTS });
  assert.deepEqual(sanitize({ enabled: false, edition: 'graphite', mode: 'dark', folders: false }), {
    enabled: false,
    edition: 'graphite',
    mode: 'dark',
    folders: false,
  });
});

// ─── VS Code ───────────────────────────────────────────────────────
test('VS Code extension is one dependency-free bundle, safe in restricted mode', () => {
  const pkg = JSON.parse(read('extensions/vscode/package.json'));
  assert.equal(pkg.main, './dist/extension.js');
  assert.equal(pkg.browser, './dist/extension.js');
  for (const key of ['extensionDependencies', 'extensionPack', 'scripts', 'dependencies']) {
    assert.equal(pkg[key], undefined, `${key} must not be declared`);
  }
  assert.deepEqual(pkg.capabilities, { untrustedWorkspaces: { supported: true }, virtualWorkspaces: true });
  // Activation only on its own commands (implicit), never on startup or files.
  assert.ok(!pkg.activationEvents || pkg.activationEvents.every((e) => e.startsWith('onCommand:quire.')));
  assert.match(read('extensions/vscode/.vscodeignore'), /^src\/\*\*$/m);
});

test('VS Code extension code stays offline and out of the shell', () => {
  const forbidden =
    /child_process|require\(["'](?:fs|fs\/promises|http|https|http2|net|tls|dgram|dns|os|path|worker_threads|vm)["']\)|\bfetch\s*\(|XMLHttpRequest|WebSocket|\beval\s*\(|new\s+Function\s*\(|createTerminal|executeCommand|openExternal|enableCommandUris:\s*true|retainContextWhenHidden|\.innerHTML\b/;
  for (const file of ['extensions/vscode/src/extension.js', 'extensions/vscode/dist/extension.js']) {
    const hit = read(file).match(forbidden);
    assert.equal(hit, null, `${file} uses ${hit?.[0]}`);
  }
  const bundle = read('extensions/vscode/dist/extension.js');
  assert.deepEqual([...new Set(bundle.match(/require\("[^"]+"\)/g))].sort(), ['require("crypto")', 'require("vscode")']);
  const src = read('extensions/vscode/src/extension.js');
  assert.match(src, /enableCommandUris: false/);
  assert.match(src, /localResourceRoots: \[media\]/);
  assert.match(src, /script-src 'nonce-\$\{n\}'/);
});

// ─── Supply chain ──────────────────────────────────────────────────
test('installs never run dependency scripts and versions are exact', () => {
  const npmrc = read('.npmrc');
  assert.match(npmrc, /^ignore-scripts=true$/m);
  assert.match(npmrc, /^save-exact=true$/m);
  const pkg = JSON.parse(read('package.json'));
  for (const [name, version] of Object.entries(pkg.devDependencies)) assert.match(version, /^\d+\.\d+\.\d+$/, `${name}@${version} is not pinned`);
});

test('CI runs with a read-only token and no persisted credentials', () => {
  const wf = read('.github/workflows/build.yml');
  assert.match(wf, /^permissions:\n {2}contents: read$/m);
  assert.match(wf, /persist-credentials: false/);
  assert.match(wf, /npm audit --audit-level=moderate/);
  assert.doesNotMatch(wf, /pull_request_target|\$\{\{\s*github\.event\.(?:issue|pull_request|comment|head_commit)/);
});
