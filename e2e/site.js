// Serves a built page to the browser without a web server or the network:
// http://rn.test/ maps to .e2e-site/<mode>/, d3 comes from node_modules, everything else (fonts) is dropped.
const { test: base, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.json': 'application/json' };

const test = base.extend({
  mode: ['public', { option: true }],
  dataFile: [null, { option: true }],
  errors: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', e => errors.push(String(e)));
    await use(errors);
    expect(errors, 'the page threw no errors').toEqual([]);
  },
  site: async ({ page, mode, dataFile, errors }, use) => {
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

const data = JSON.parse(fs.readFileSync(path.join(root, 'data', 'sample', 'data.json'), 'utf8'));
const node = id => data.nodes.find(n => n.id === id);

module.exports = { test, expect, data, node };
