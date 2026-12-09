// Settings shared between the content script, popup and gallery.
// Falls back to localStorage when running outside the extension (gallery site).
// Stored values are never trusted: every field is validated on the way in and out.

import { EDITION_IDS } from '../../../src/core/editions.js';

export const DEFAULTS = Object.freeze({
  enabled: true,
  edition: 'ink',
  mode: 'auto', // auto | dark | light
  folders: true,
});

const MODES = ['auto', 'dark', 'light'];
const STORAGE_KEY = 'folio-settings';
const hasChrome = typeof chrome !== 'undefined' && chrome.storage && chrome.storage.sync;

/** Keep only known keys with values of the right type and range. */
export function sanitize(raw) {
  const obj = raw && typeof raw === 'object' ? raw : {};
  // Own properties only, so nothing can arrive through a polluted prototype.
  const get = (key) => (Object.hasOwn(obj, key) ? obj[key] : undefined);
  const enabled = get('enabled');
  const edition = get('edition');
  const mode = get('mode');
  const folders = get('folders');
  return {
    enabled: typeof enabled === 'boolean' ? enabled : DEFAULTS.enabled,
    edition: EDITION_IDS.includes(edition) ? edition : DEFAULTS.edition,
    mode: MODES.includes(mode) ? mode : DEFAULTS.mode,
    folders: typeof folders === 'boolean' ? folders : DEFAULTS.folders,
  };
}

export async function loadSettings() {
  if (hasChrome) return sanitize(await chrome.storage.sync.get(DEFAULTS));
  try {
    return sanitize(JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}'));
  } catch {
    return { ...DEFAULTS };
  }
}

export async function saveSettings(patch) {
  const next = sanitize({ ...(await loadSettings()), ...patch });
  if (hasChrome) await chrome.storage.sync.set(next);
  else {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Storage can be unavailable (private mode); settings then last for the session.
    }
  }
  return next;
}

export function onSettingsChanged(cb) {
  if (!hasChrome) return;
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'sync') loadSettings().then(cb);
  });
}
