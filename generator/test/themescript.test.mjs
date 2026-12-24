import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { createHash } from 'node:crypto';
import { THEMES, themeScript } from '../lib/themescript.mjs';
import { headersFile } from '../lib/headers.mjs';
import { NO_ADDON } from '../lib/addon.mjs';

/** Just enough DOM for the script: attributes, classList, listeners, querySelectorAll. */
class El {
  constructor(attrs = {}) { this.attrs = { ...attrs }; this.classes = new Set(); this.on = {}; this.textContent = ''; }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  removeAttribute(k) { Reflect.deleteProperty(this.attrs, k); }
  get classList() { return { add: (c) => this.classes.add(c) }; }
  addEventListener(type, fn) { this.on[type] = fn; }
}

/** Runs the script for a design `mode` against `stored` (null, a value, or 'throw'), returning the page to poke at. */
function load(stored, mode = 'auto') { // 'auto': most cases are about the stored choice, not the mode
  const store = new Map(stored === null || stored === 'throw' ? [] : [['theme', stored]]);
  const storage = stored === 'throw'
    ? { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } }
    : { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
  const root = new El();
  const buttons = THEMES.map((t) => new El({ 'data-set-theme': t, 'aria-pressed': 'false' }));
  const status = new El();
  const copy = new El({ 'data-copy': 'npm i x', 'aria-describedby': 'copy-status' });
  const copied = [];
  const document = {
    documentElement: root,
    listeners: {},
    addEventListener(type, fn) { this.listeners[type] = fn; },
    querySelectorAll: (sel) => (sel === '[data-set-theme]' ? buttons : sel === '[data-copy]' ? [copy] : []),
    getElementById: (id) => (id === 'copy-status' ? status : null),
  };
  const navigator = { clipboard: { writeText: (t) => { copied.push(t); return Promise.resolve(); } } };
  runInNewContext(themeScript(mode), { document, localStorage: storage, navigator });
  return { root, buttons, store, document, copy, status, copied, ready: () => document.listeners.DOMContentLoaded() };
}
const pressed = (p) => p.buttons.map((b) => b.getAttribute('aria-pressed'));

test('with no stored choice the theme follows the OS (no data-theme), and "system" is pressed', () => {
  const p = load(null);
  assert.equal(p.root.getAttribute('data-theme'), null);
  assert.ok(p.root.classes.has('js'));
  p.ready();
  assert.deepEqual(pressed(p), ['false', 'true', 'false']);
});

test('a stored choice is applied before first paint, before DOMContentLoaded', () => {
  assert.equal(load('dark').root.getAttribute('data-theme'), 'dark');
  assert.equal(load('light').root.getAttribute('data-theme'), 'light');
});

test('a stored value that is not light, dark or system is ignored', () => {
  assert.equal(load('<script>').root.getAttribute('data-theme'), null);
  assert.equal(load('<script>', 'dark').root.getAttribute('data-theme'), 'dark');
});

test('the design mode is the theme of a first visit; a stored choice, system included, overrides it', () => {
  assert.equal(load(null, 'dark').root.getAttribute('data-theme'), 'dark');
  assert.equal(load(null, 'light').root.getAttribute('data-theme'), 'light');
  assert.equal(load('light', 'dark').root.getAttribute('data-theme'), 'light');
  assert.equal(load('system', 'dark').root.getAttribute('data-theme'), null);
  const p = load(null, 'dark');
  p.ready();
  assert.deepEqual(pressed(p), ['false', 'false', 'true']);
  assert.throws(() => themeScript('sepia'), /site_design\.mode: "sepia" is not one of auto, light, dark/);
  assert.throws(() => themeScript(undefined), /site_design\.mode/);
});

test('blocked storage neither throws nor applies a theme, and the buttons still work', () => {
  const p = load('throw');
  assert.equal(p.root.getAttribute('data-theme'), null);
  p.ready();
  p.buttons[2].on.click();
  assert.equal(p.root.getAttribute('data-theme'), 'dark');
});

test('the buttons set and store the choice, system included, and aria-pressed follows', () => {
  const p = load(null);
  p.ready();
  p.buttons[2].on.click();
  assert.equal(p.root.getAttribute('data-theme'), 'dark');
  assert.equal(p.store.get('theme'), 'dark');
  assert.deepEqual(pressed(p), ['false', 'false', 'true']);
  p.buttons[1].on.click();
  assert.equal(p.root.getAttribute('data-theme'), null);
  assert.equal(p.store.get('theme'), 'system');
  assert.deepEqual(pressed(p), ['false', 'true', 'false']);
});

test('the copy button copies its command and says so in the live region', async () => {
  const p = load(null);
  p.ready();
  p.copy.on.click();
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(p.copied, ['npm i x']);
  assert.equal(p.status.textContent, 'Copied');
});

test('the CSP admits the script and the style by hash, and never unsafe-inline', () => {
  const scriptHash = createHash('sha256').update(themeScript('auto')).digest('base64');
  const h = headersFile({ styleHash: 'S', scriptHashes: [scriptHash], csp: NO_ADDON.csp, cached: ['/assets/*', '/fonts/*'] });
  assert.match(h, new RegExp(`script-src 'sha256-${scriptHash.replace(/[+/]/g, '\\$&')}'`));
  assert.match(h, /style-src 'sha256-S'/);
  assert.match(h, /font-src 'self'/);
  assert.doesNotMatch(h, /unsafe-inline|unsafe-eval/);
  assert.match(h, /\/fonts\/\*\n {2}Cache-Control: public, max-age=86400/);
});
