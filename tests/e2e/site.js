// Serves a built page to the browser without a web server or the network:
// http://rn.test/ maps to .e2e-site/<mode>/, d3 comes from node_modules, everything else (fonts) is dropped.
const { test: base, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', '..');
const TYPES = { '.html': 'text/html', '.json': 'application/json' };

const test = base.extend({
  mode: ['public', { option: true }],
  dataFile: [null, { option: true }],
  // cloud: 'ok' | 'fails' | 'unreachable' gives the page a stand-in for the database it finds inside Claude (see cloud() below)
  cloud: [null, { option: true }],
  errors: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    await use(errors);
    expect(errors, 'the page threw no errors').toEqual([]);
  },
  site: async ({ page, mode, dataFile, cloud: cloudMode, errors }, use) => {
    if (cloudMode) await page.addInitScript(cloud, cloudMode);
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.host === 'rn.test') {
        const name = url.pathname === '/' ? '/index.html' : url.pathname;
        const file = name === '/data.json' && dataFile ? dataFile : path.join(root, '.e2e-site', mode, name);
        if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: '' });
        return route.fulfill({ body: fs.readFileSync(file), contentType: TYPES[path.extname(file)] || 'text/plain' });
      }
      if (url.pathname.endsWith('/d3.min.js')) {
        return route.fulfill({ body: fs.readFileSync(path.join(root, 'node_modules', 'd3', 'dist', 'd3.min.js')), contentType: 'text/javascript' });
      }
      return route.abort();
    });
    // open(hash): load the page at a node id or a view name and wait until it has drawn
    const open = async (hash = '') => {
      await page.goto('http://rn.test/' + (hash ? '#' + hash : ''));
      await expect(page.locator('#boot')).toHaveCount(0);
    };
    await use({ open });
  },
});

// Runs in the page before its own script. A small copy of the database the personal page uses inside Claude:
// one collection of documents, set and delete, and a listener that is told the whole collection after every change.
// Like the real one it tells the listener at once, before the write is confirmed, and returns fields in its own order.
// The documents are kept in window.__cloud so a test can read them.
function cloud(mode) {
  const docs = (window.__cloud = new Map());
  let listener = null;
  const tell = () => listener && listener({ docs: [...docs].map(([id, o]) => ({ id, data: () => Object.fromEntries(Object.entries(o).sort().reverse()) })) });
  const write = change => {
    if (mode === 'fails') return Promise.reject(new Error('write refused'));
    change();
    tell();
    return new Promise(done => setTimeout(done, 20));
  };
  const db = {
    collection: () => ({
      onSnapshot: cb => { listener = cb; setTimeout(tell, 0); },
      doc: id => ({ set: o => write(() => docs.set(id, { ...o })), delete: () => write(() => docs.delete(id)) }),
    }),
  };
  window.claude = { use: () => (mode === 'unreachable' ? Promise.reject(new Error('no database')) : Promise.resolve(db)) };
}

const data = JSON.parse(fs.readFileSync(path.join(root, 'data', 'sample', 'data.json'), 'utf8'));
const node = id => data.nodes.find(n => n.id === id);

module.exports = { test, expect, data, node };
