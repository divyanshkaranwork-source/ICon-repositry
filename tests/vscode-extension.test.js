// Tests for the VS Code extension's code: the bundled dist/extension.js runs
// against a small stand-in for the VS Code API, and its icon index webview is
// loaded in Chromium with a stand-in for the webview host.
// Run `npm run build` first.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import Module, { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXT = path.join(ROOT, 'extensions/vscode');
const BUNDLE = path.join(EXT, 'dist/extension.js');
const pkg = JSON.parse(fs.readFileSync(path.join(EXT, 'package.json'), 'utf8'));
const tick = () => new Promise((r) => setImmediate(r));

// ─── Stand-in for the parts of the VS Code API Folio uses ──────────
function createHost(initial = {}) {
  const settings = { 'workbench.iconTheme': 'vs-seti', 'workbench.colorTheme': 'Default Dark Modern', ...initial };
  const writes = [];
  const commands = new Map();
  const configListeners = [];
  const panels = [];
  const picks = [];
  const event = () => {
    const fns = [];
    const on = (fn) => (fns.push(fn), { dispose() {} });
    on.fire = (v) => fns.forEach((fn) => fn(v));
    return on;
  };
  class Uri {
    constructor(fsPath) {
      this.fsPath = fsPath;
    }
    toString() {
      return pathToFileURL(this.fsPath).href;
    }
    static joinPath(base, ...parts) {
      return new Uri(path.join(base.fsPath, ...parts));
    }
  }
  const vscode = {
    Uri,
    ConfigurationTarget: { Global: 1 },
    ViewColumn: { Active: -1 },
    commands: {
      registerCommand: (id, fn) => (commands.set(id, fn), { dispose() {} }),
    },
    workspace: {
      getConfiguration: (section) => ({
        get: (key) => settings[`${section}.${key}`],
        update: async (key, value, target) => {
          const id = `${section}.${key}`;
          writes.push({ id, value, target });
          settings[id] = value;
          configListeners.forEach((fn) => fn({ affectsConfiguration: (s) => s === id }));
        },
      }),
      onDidChangeConfiguration: (fn) => (configListeners.push(fn), { dispose() {} }),
      fs: { readFile: async (uri) => new Uint8Array(fs.readFileSync(uri.fsPath)) },
    },
    window: {
      createQuickPick() {
        const active = event();
        const accept = event();
        const hide = event();
        const pick = {
          items: [],
          activeItems: [],
          selectedItems: [],
          shown: false,
          disposed: false,
          onDidChangeActive: active,
          onDidAccept: accept,
          onDidHide: hide,
          show() {
            this.shown = true;
          },
          hide: () => hide.fire(),
          dispose() {
            this.disposed = true;
          },
          // Test helpers: what the user does.
          moveTo(item) {
            this.activeItems = [item];
            active.fire([item]);
          },
          choose(item) {
            this.selectedItems = [item];
            accept.fire();
          },
        };
        picks.push(pick);
        return pick;
      },
      createWebviewPanel(viewType, title, column, options) {
        const message = event();
        const dispose = event();
        const panel = {
          viewType,
          title,
          options,
          revealed: 0,
          webview: {
            html: '',
            cspSource: 'file:',
            posted: [],
            asWebviewUri: (uri) => uri,
            onDidReceiveMessage: message,
            postMessage: async (m) => (panel.webview.posted.push(m), true),
            receive: (m) => message.fire(m),
          },
          reveal() {
            this.revealed++;
          },
          onDidDispose: dispose,
          dispose: () => dispose.fire(),
        };
        panels.push(panel);
        return panel;
      },
    },
  };
  return { vscode, settings, writes, commands, panels, picks };
}

/** Load a fresh copy of the bundled extension wired to a host. */
function activate(host) {
  delete require.cache[BUNDLE];
  const load = Module._load;
  Module._load = function (request, ...rest) {
    return request === 'vscode' ? host.vscode : load.call(this, request, ...rest);
  };
  try {
    const ext = require(BUNDLE);
    const context = { extensionUri: new host.vscode.Uri(EXT), subscriptions: [] };
    ext.activate(context);
    return { ext, context, run: (id) => host.commands.get(id)() };
  } finally {
    Module._load = load;
  }
}

const cspOf = (html) => {
  const content = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)"/)[1];
  return Object.fromEntries(content.split(';').map((d) => d.trim().split(/\s+/)).map(([k, ...v]) => [k, v.join(' ')]));
};

// ─── Commands ──────────────────────────────────────────────────────

test('registers exactly the commands the manifest contributes', () => {
  const host = createHost();
  const { context } = activate(host);
  assert.deepEqual([...host.commands.keys()].sort(), pkg.contributes.commands.map((c) => c.command).sort());
  assert.ok(context.subscriptions.length >= 4);
});

test('Choose Edition previews as you move and restores when dismissed', async () => {
  const host = createHost();
  const { run } = activate(host);
  const done = run('folio.chooseEdition');
  const [pick] = host.picks;
  assert.ok(pick.shown);
  assert.deepEqual(pick.items.map((i) => i.label), ['Ink', 'Graphite', 'Primary']);
  assert.equal(pick.activeItems[0].label, 'Ink');
  for (const item of pick.items) {
    for (const mode of ['light', 'dark']) assert.ok(fs.existsSync(item.iconPath[mode].fsPath), `${item.label} ${mode} icon`);
  }

  pick.moveTo(pick.items[1]);
  await tick();
  assert.equal(host.settings['workbench.iconTheme'], 'folio-graphite');
  pick.moveTo(pick.items[2]);
  await tick();
  assert.equal(host.settings['workbench.iconTheme'], 'folio-primary');

  pick.hide();
  assert.equal(await done, undefined);
  assert.equal(host.settings['workbench.iconTheme'], 'vs-seti');
  assert.ok(pick.disposed);
  assert.ok(host.writes.every((w) => w.target === host.vscode.ConfigurationTarget.Global));
});

test('Choose Edition keeps the accepted edition', async () => {
  const host = createHost({ 'workbench.iconTheme': 'folio-graphite' });
  const { run } = activate(host);
  const done = run('folio.chooseEdition');
  const [pick] = host.picks;
  assert.equal(pick.activeItems[0].label, 'Graphite');
  pick.moveTo(pick.items[2]);
  pick.choose(pick.items[2]);
  assert.equal(await done, 'folio-primary');
  assert.equal(host.settings['workbench.iconTheme'], 'folio-primary');
});

test('Choose Color Theme previews, keeps or restores', async () => {
  const host = createHost();
  const { run } = activate(host);
  let done = run('folio.chooseColorTheme');
  let [pick] = host.picks;
  assert.deepEqual(pick.items.map((i) => i.label), ['Folio Dark', 'Folio Light']);
  pick.moveTo(pick.items[1]);
  await tick();
  assert.equal(host.settings['workbench.colorTheme'], 'Folio Light');
  pick.hide();
  await done;
  assert.equal(host.settings['workbench.colorTheme'], 'Default Dark Modern');

  done = run('folio.chooseColorTheme');
  pick = host.picks[1];
  pick.choose(pick.items[0]);
  assert.equal(await done, 'Folio Dark');
  assert.equal(host.settings['workbench.colorTheme'], 'Folio Dark');
  // Only the two theme settings are ever written.
  assert.ok(host.writes.every((w) => ['workbench.colorTheme', 'workbench.iconTheme'].includes(w.id)));
});

// ─── Icon index ───────────────────────────────────────────────────

test('icon index opens one locked-down panel', async () => {
  const host = createHost({ 'workbench.iconTheme': 'folio-primary' });
  const { run } = activate(host);
  await run('folio.openIndex');
  await run('folio.openIndex');
  assert.equal(host.panels.length, 1);
  const [panel] = host.panels;
  assert.equal(panel.revealed, 1);

  const media = path.join(EXT, 'media');
  assert.equal(panel.options.enableScripts, true);
  assert.equal(panel.options.enableCommandUris, false);
  assert.equal(panel.options.enableForms, false);
  assert.deepEqual(panel.options.localResourceRoots.map((u) => u.fsPath), [media]);
  assert.equal(panel.options.retainContextWhenHidden, undefined);

  const html = panel.webview.html;
  const csp = cspOf(html);
  assert.equal(csp['default-src'], "'none'");
  assert.match(csp['script-src'], /^'nonce-[0-9a-f]{32}'$/);
  assert.equal(csp['style-src'], 'file:');
  assert.equal(csp['base-uri'], "'none'");
  assert.doesNotMatch(html, /unsafe-/);
  const scripts = html.match(/<script\b[^>]*>/g);
  assert.equal(scripts.length, 1);
  assert.ok(scripts[0].includes(`nonce="${csp['script-src'].slice(7, -1)}"`));
  for (const [, url] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
    if (url.startsWith('#')) continue;
    assert.ok(url.startsWith(pathToFileURL(media).href), `resource outside media: ${url}`);
  }
  assert.match(html, /<body data-canvas="light" data-host="vscode" data-edition="primary">/);
});

test('a reopened panel gets a fresh nonce', async () => {
  const host = createHost();
  const { run } = activate(host);
  await run('folio.openIndex');
  const first = cspOf(host.panels[0].webview.html)['script-src'];
  host.panels[0].dispose();
  await run('folio.openIndex');
  const second = cspOf(host.panels[1].webview.html)['script-src'];
  assert.equal(host.panels.length, 2);
  assert.notEqual(first, second);
});

test('the panel accepts only a known edition by message', async () => {
  const host = createHost();
  const { run } = activate(host);
  await run('folio.openIndex');
  const { webview } = host.panels[0];
  for (const msg of [
    null,
    'graphite',
    42,
    { type: 'edition' },
    { type: 'edition', edition: 'aurora' },
    { type: 'edition', edition: '<img src=x onerror=alert(1)>' },
    { type: 'edition', edition: ['ink'] },
    { type: 'command', command: 'workbench.action.terminal.new' },
    { type: 'colorTheme', theme: 'Folio Dark' },
  ]) {
    webview.receive(msg);
  }
  await tick();
  assert.equal(host.writes.length, 0);
  webview.receive({ type: 'edition', edition: 'graphite' });
  await tick();
  assert.deepEqual(host.writes, [{ id: 'workbench.iconTheme', value: 'folio-graphite', target: 1 }]);
});

test('an open panel follows icon theme changes made elsewhere', async () => {
  const host = createHost();
  const { run } = activate(host);
  await run('folio.openIndex');
  const { webview } = host.panels[0];
  await host.vscode.workspace.getConfiguration('workbench').update('iconTheme', 'folio-primary', 1);
  await host.vscode.workspace.getConfiguration('workbench').update('iconTheme', 'material-icon-theme', 1);
  await host.vscode.workspace.getConfiguration('workbench').update('colorTheme', 'Folio Light', 1);
  assert.deepEqual(webview.posted, [{ type: 'edition', edition: 'primary' }]);
});

test('the template carries every placeholder the panel swaps', async () => {
  const host = createHost();
  const { ext } = activate(host);
  const media = new host.vscode.Uri(path.join(EXT, 'media'));
  const html = await ext.indexHtml({ cspSource: 'file:', asWebviewUri: (u) => u }, media, 'not-an-edition');
  assert.match(html, /data-edition="ink"/);
});

// ─── Webview, in a real browser ───────────────────────────────────

test('the index page runs in the webview and talks only by message', async () => {
  const { chromium } = require('playwright');
  const host = createHost();
  const { ext } = activate(host);
  const media = new host.vscode.Uri(path.join(EXT, 'media'));
  const html = await ext.indexHtml({ cspSource: 'file:', asWebviewUri: (u) => u }, media, 'ink');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'folio-webview-'));
  const file = path.join(dir, 'index.html');
  fs.writeFileSync(file, html);

  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const problems = [];
    page.on('console', (m) => (m.type() === 'error' || /Content Security Policy/i.test(m.text())) && problems.push(m.text()));
    page.on('pageerror', (e) => problems.push(e.message));
    await page.addInitScript(() => {
      window.__posted = [];
      window.acquireVsCodeApi = () => ({ postMessage: (m) => window.__posted.push(m), getState() {}, setState() {} });
    });
    await page.goto(pathToFileURL(file).href);
    await page.waitForSelector('#editions button');

    const checked = () => page.$eval('#editions button[aria-checked="true"]', (b) => b.textContent);
    assert.equal(await checked(), 'Ink');
    assert.equal(await page.$eval('.install', (el) => getComputedStyle(el).display), 'none');
    assert.ok((await page.$$('#grid .cell')).length > 300);

    await page.click('#editions button:nth-child(2)');
    assert.deepEqual(await page.evaluate(() => window.__posted), [{ type: 'edition', edition: 'graphite' }]);

    // Messages from the extension: only a known edition is honoured.
    await page.evaluate(() => window.postMessage({ type: 'edition', edition: 'evil' }, '*'));
    await page.evaluate(() => window.postMessage({ type: 'edition', edition: 'primary' }, '*'));
    await page.waitForFunction(() => document.querySelector('#editions button[aria-checked="true"]').textContent === 'Primary');

    // It follows VS Code's light theme until the reader picks a background.
    await page.evaluate(() => document.body.classList.add('vscode-light'));
    await page.waitForFunction(() => document.body.dataset.canvas === 'light');

    assert.deepEqual(problems, []);
  } finally {
    await browser.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
