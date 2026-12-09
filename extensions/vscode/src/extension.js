// Folio for VS Code: choose an edition or a color theme with live preview, and
// browse the icon index in a native panel.
//
// The extension only changes two user settings (workbench.iconTheme and
// workbench.colorTheme). It makes no network requests, reads only its own
// bundled files, and its webview runs under a nonce-locked CSP.

import * as vscode from 'vscode';
import { EDITIONS } from '../../../src/core/editions.js';

const EDITION_IDS = EDITIONS.map((e) => e.id);
const COLOR_THEMES = [
  { label: 'Folio Dark', description: 'Warm ink with one vermilion accent' },
  { label: 'Folio Light', description: 'Warm paper with one vermilion accent' },
];

const iconThemeOf = (edition) => `folio-${edition}`;
const workbench = () => vscode.workspace.getConfiguration('workbench');

/** The Folio edition currently set as the icon theme, if any. */
function currentEdition() {
  const theme = workbench().get('iconTheme');
  const id = typeof theme === 'string' && theme.startsWith('folio-') ? theme.slice(6) : null;
  return EDITION_IDS.includes(id) ? id : null;
}

function setIconTheme(edition) {
  if (!EDITION_IDS.includes(edition)) return Promise.resolve();
  return workbench().update('iconTheme', iconThemeOf(edition), vscode.ConfigurationTarget.Global);
}

/**
 * A quick pick that previews each item as it becomes active, keeps the choice
 * on accept and restores the original setting when dismissed.
 * @returns {Promise<string | undefined>} the chosen value
 */
function pickWithPreview({ title, placeholder, items, setting, valueOf, current }) {
  const original = workbench().get(setting);
  const pick = vscode.window.createQuickPick();
  pick.title = title;
  pick.placeholder = placeholder;
  pick.matchOnDescription = true;
  pick.items = items;
  const active = items.find((item) => valueOf(item) === current);
  if (active) pick.activeItems = [active];

  // Settings writes are queued so a fast scroll never lands out of order.
  let queue = Promise.resolve();
  const apply = (value) => (queue = queue.then(() => workbench().update(setting, value, vscode.ConfigurationTarget.Global)));

  return new Promise((resolve) => {
    let chosen;
    pick.onDidChangeActive(([item]) => {
      if (item) apply(valueOf(item));
    });
    pick.onDidAccept(() => {
      [chosen] = pick.selectedItems;
      if (chosen) apply(valueOf(chosen));
      pick.hide();
    });
    pick.onDidHide(async () => {
      if (!chosen) apply(original);
      await queue;
      pick.dispose();
      resolve(chosen ? valueOf(chosen) : undefined);
    });
    pick.show();
  });
}

function chooseEdition(context) {
  const icon = (edition, mode) => vscode.Uri.joinPath(context.extensionUri, 'icons', mode === 'light' ? `${edition}-light` : edition, 'folders', 'src.svg');
  return pickWithPreview({
    title: 'Folio: Choose Edition',
    placeholder: 'Each edition previews as you move through the list',
    setting: 'iconTheme',
    current: iconThemeOf(currentEdition() ?? 'ink'),
    valueOf: (item) => iconThemeOf(item.edition),
    items: EDITIONS.map((e) => ({
      label: e.name,
      description: e.tagline,
      edition: e.id,
      iconPath: { light: icon(e.id, 'light'), dark: icon(e.id, 'dark') },
    })),
  });
}

function chooseColorTheme() {
  return pickWithPreview({
    title: 'Folio: Choose Color Theme',
    placeholder: 'Each theme previews as you move through the list',
    setting: 'colorTheme',
    current: workbench().get('colorTheme'),
    valueOf: (item) => item.label,
    items: COLOR_THEMES.map((t) => ({ ...t })),
  });
}

// ─── Icon index ────────────────────────────────────────────────────

function nonce() {
  const bytes = new Uint8Array(16);
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes);
  // Desktop hosts on Node < 19 expose Web Crypto only on the crypto module.
  else require('crypto').webcrypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Build the panel HTML from the bundled template, locking it to its own files. */
export async function indexHtml(webview, media, edition) {
  const template = new TextDecoder().decode(await vscode.workspace.fs.readFile(vscode.Uri.joinPath(media, 'index.html')));
  const n = nonce();
  const src = webview.cspSource;
  const csp = `default-src 'none'; img-src ${src} data:; style-src ${src}; font-src ${src}; script-src 'nonce-${n}'; base-uri 'none'; form-action 'none'`;
  const uri = (file) => webview.asWebviewUri(vscode.Uri.joinPath(media, file)).toString();
  const swaps = [
    [/<meta http-equiv="Content-Security-Policy" content="[^"]*" \/>/, `<meta http-equiv="Content-Security-Policy" content="${csp}" />`],
    ['<link rel="stylesheet" href="gallery.css" />', `<link rel="stylesheet" href="${uri('gallery.css')}" />`],
    ['<script src="gallery.js"></script>', `<script nonce="${n}" src="${uri('gallery.js')}"></script>`],
    ['<body data-canvas="light">', `<body data-canvas="light" data-host="vscode" data-edition="${EDITION_IDS.includes(edition) ? edition : 'ink'}">`],
  ];
  let html = template;
  for (const [from, to] of swaps) {
    const next = html.replace(from, to);
    if (next === html) throw new Error(`Folio: index template is missing ${from}`);
    html = next;
  }
  return html;
}

let panel;

async function openIndex(context) {
  if (panel) {
    panel.reveal();
    return;
  }
  const media = vscode.Uri.joinPath(context.extensionUri, 'media');
  panel = vscode.window.createWebviewPanel('folio.index', 'Folio Icon Index', vscode.ViewColumn.Active, {
    enableScripts: true,
    enableCommandUris: false,
    enableForms: false,
    localResourceRoots: [media],
  });
  panel.iconPath = vscode.Uri.joinPath(media, 'mark.svg');
  panel.onDidDispose(() => (panel = undefined), null, context.subscriptions);
  // The webview may only ask for an edition by name; anything else is ignored.
  panel.webview.onDidReceiveMessage(
    (msg) => {
      if (msg && typeof msg === 'object' && msg.type === 'edition' && EDITION_IDS.includes(msg.edition)) setIconTheme(msg.edition);
    },
    null,
    context.subscriptions,
  );
  panel.webview.html = await indexHtml(panel.webview, media, currentEdition() ?? 'ink');
}

export function activate(context) {
  context.subscriptions.push(
    vscode.commands.registerCommand('folio.chooseEdition', () => chooseEdition(context)),
    vscode.commands.registerCommand('folio.chooseColorTheme', () => chooseColorTheme()),
    vscode.commands.registerCommand('folio.openIndex', () => openIndex(context)),
    // Keep an open index in step with the icon theme, however it was changed.
    vscode.workspace.onDidChangeConfiguration((e) => {
      const edition = currentEdition();
      if (panel && edition && e.affectsConfiguration('workbench.iconTheme')) panel.webview.postMessage({ type: 'edition', edition });
    }),
  );
}

export function deactivate() {}
