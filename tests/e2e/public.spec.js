const fs = require('fs');
const os = require('os');
const path = require('path');
const { test, expect, data, node } = require('./site');

const count = type => data.nodes.filter(n => n.type === type).length;
const lines = data.edges.filter(e => e.type === 'influence');

test.describe('public page', () => {
  test('start page shows the size of the network', async ({ page, site }) => {
    await site.open();
    await expect(page.locator('h1')).toHaveText('誰影響了誰，誰在回應誰。');
    const stats = page.locator('.stats b');
    await expect(stats.nth(0)).toHaveText(String(count('author')));
    await expect(stats.nth(1)).toHaveText(String(count('book')));
    await expect(stats.nth(2)).toHaveText(String(lines.length));
  });

  test('has no personal layer', async ({ page, site }) => {
    await site.open('b-1984');
    await expect(page.locator('h1')).toHaveText(node('b-1984').label);
    await expect(page.locator('button[data-st]')).toHaveCount(0);
    await expect(page.locator('#my-rating')).toHaveCount(0);
    await expect(page.locator('#nav')).not.toContainText('我的書');
    expect(await page.evaluate(() => localStorage.getItem('reading-network-overlay-v1'))).toBeNull();
  });

  test('search finds a writer and opens the page', async ({ page, site }) => {
    await site.open();
    await page.locator('#q').fill('Kafka');
    const hit = page.locator('#q-list li').first();
    await expect(hit).toContainText(node('a-kafka').label);
    await hit.click();
    await expect(page).toHaveURL(/#a-kafka$/);
    await expect(page.locator('h1')).toHaveText(node('a-kafka').label);
  });

  test('search can be driven from the keyboard', async ({ page, site }) => {
    await site.open();
    const q = page.locator('#q');
    await q.fill('Kafka');
    await expect(q).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#q-list li[aria-selected="true"]')).toContainText(node('a-kafka').label);
    await q.press('Escape');
    await expect(page.locator('#q-list')).toBeHidden();
    await q.fill('Kafka');
    await q.press('Enter');
    await expect(page).toHaveURL(/#a-kafka$/);
  });

  test('search says so when nothing matches', async ({ page, site }) => {
    await site.open();
    await page.locator('#q').fill('zzzzzz');
    await expect(page.locator('#q-list .none')).toBeVisible();
  });

  test('author page lists every line of influence with its source', async ({ page, site }) => {
    await site.open('a-kafka');
    const mine = lines.filter(e => e.source === 'a-kafka' || e.target === 'a-kafka');
    expect(mine.length).toBeGreaterThan(0);
    await expect(page.locator('.lines > li')).toHaveCount(mine.length);
    for (const e of mine) {
      const other = node(e.source === 'a-kafka' ? e.target : e.source);
      await expect(page.locator('.lines > li', { hasText: other.label }).first()).toBeVisible();
    }
    const withRef = mine.filter(e => e.ref && e.ref.length);
    await expect(page.locator('.lines .src a').first()).toHaveAttribute('href', /^https?:\/\//);
    expect(await page.locator('.lines .src a').count()).toBeGreaterThanOrEqual(withRef.length);
  });

  test('book page links to its writer and themes', async ({ page, site }) => {
    await site.open('b-1984');
    const writer = node(data.edges.find(e => e.type === 'wrote' && e.target === 'b-1984').source);
    await page.locator('main a[href="#' + writer.id + '"]').first().click();
    await expect(page.locator('h1')).toHaveText(writer.label);
    await page.goBack();
    const theme = node(data.edges.find(e => e.type === 'theme' && e.source === 'b-1984').target);
    await page.locator('main a[href="#' + theme.id + '"]').first().click();
    await expect(page.locator('h1')).toHaveText(theme.label);
    await expect(page.locator('main a[href="#b-1984"]').first()).toBeVisible();
  });

  test('switching to English is remembered', async ({ page, site }) => {
    await site.open('a-kafka');
    await page.locator('#lang-btn').click();
    await expect(page.locator('h1')).toHaveText(node('a-kafka').original);
    await expect(page.locator('#brand')).toHaveText('Reading Network');
    await page.reload();
    await expect(page.locator('h1')).toHaveText(node('a-kafka').original);
  });

  test('every page has its own tab title', async ({ page, site }) => {
    await site.open();
    await expect(page).toHaveTitle('閱讀網絡');
    await page.goto('http://rn.test/#a-kafka');
    await expect(page).toHaveTitle(node('a-kafka').label + ' · 閱讀網絡');
    await page.goto('http://rn.test/#map-lanes');
    await expect(page).toHaveTitle(/ · 閱讀網絡$/);
    await page.locator('#lang-btn').click();
    await expect(page).toHaveTitle(/ · Reading Network$/);
  });

  test('footer links to the code, the data and a place to report errors', async ({ page, site }) => {
    await site.open();
    const links = page.locator('#foot-links a');
    await expect(links).toHaveCount(3);
    await expect(links.nth(0)).toHaveAttribute('href', 'https://github.com/wuharlem/reading-network');
    await expect(links.nth(0)).toContainText('MIT');
    await expect(links.nth(1)).toHaveAttribute('href', 'https://github.com/wuharlem/reading-network-data');
    await expect(links.nth(1)).toContainText('CC BY 4.0');
    await expect(links.nth(2)).toHaveAttribute('href', 'https://github.com/wuharlem/reading-network-data/issues/new');
  });

  test('footer says which version of the code and of the data this is', async ({ page, site }) => {
    await site.open();
    const version = require('../../package.json').version;
    const line = page.locator('#foot-version');
    await expect(line.locator('a').first()).toHaveText('程式 v' + version);
    await expect(line.locator('a').first()).toHaveAttribute('href', 'https://github.com/wuharlem/reading-network/releases/tag/v' + version);
    await expect(line).not.toContainText('資料 v'); // the sample carries no dataset version
  });

  test('English page shows questions, countries, languages and counts in English', async ({ page, site }) => {
    await site.open();
    await page.locator('#lang-btn').click();
    const motif = data.nodes.find(n => n.type === 'motif' && n.questionEn);
    const card = page.locator('a.card.ask[href="#' + motif.id + '"]');
    await expect(card.locator('.q')).toHaveText(motif.questionEn);
    await expect(card.locator('.q')).toHaveAttribute('lang', 'en');
    await expect(card.locator('.count')).toHaveText(/^\d+ books?$/);
    await page.goto('http://rn.test/#' + motif.id);
    await expect(page.locator('.bigq')).toHaveText(motif.questionEn);
    await page.goto('http://rn.test/#a-kafka');
    await expect(page.locator('.head')).toContainText('Austria-Hungary');
    await expect(page.locator('.head')).not.toContainText('奧匈帝國');
    await expect(page.locator('main')).toContainText('Notes on each line are in Chinese for now.');
    await page.goto('http://rn.test/#b-1984');
    await expect(page.locator('main dl')).toContainText('English');
    await expect(page.locator('main dl')).not.toContainText('英文');
    // the Chinese page keeps the Chinese words
    await page.locator('#lang-btn').click();
    await expect(page.locator('main dl')).toContainText('英文');
    await page.goto('http://rn.test/#' + motif.id);
    await expect(page.locator('.bigq')).toHaveText(motif.question);
    await expect(page.locator('.bigq')).toHaveAttribute('lang', 'zh-Hant');
  });

  test('an unknown address says the page is missing', async ({ page, site }) => {
    await site.open('a-nobody-here');
    await expect(page.locator('main')).toContainText('找不到');
    await expect(page.locator('main a[href="#top"]').first()).toBeVisible();
  });

  test('timeline map draws every writer that has a line', async ({ page, site }) => {
    await site.open('map-lanes');
    const onMap = new Set(lines.flatMap(e => [e.source, e.target]));
    await expect(page.locator('.map svg .mnode.item')).toHaveCount(onMap.size);
    await expect(page.locator('#map-count')).toContainText(String(lines.length));
  });

  test('searching the map picks the writer out', async ({ page, site }) => {
    await site.open('map-lanes');
    await page.locator('#map-q').fill('Kafka');
    await page.locator('#map-q-list li').first().click();
    await expect(page.locator('.mnode.found')).toHaveCount(1);
    await expect(page.locator('#map-info')).toContainText(node('a-kafka').label);
  });

  test('the map search says so when nothing matches', async ({ page, site }) => {
    await site.open('map-lanes');
    await page.locator('#map-q').fill('zzzzzz');
    await expect(page.locator('#map-q-list .none')).toContainText('zzzzzz');
  });

  test('text typed into a search box is shown as text, never run as markup', async ({ page, site }) => {
    for (const [hash, box, list] of [['', '#q', '#q-list'], ['map-lanes', '#map-q', '#map-q-list'], ['map-sun', '#map-q', '#map-q-list']]) {
      await site.open(hash);
      await page.locator(box).fill('<img src=x onerror="window.__ran=1"><b>zz</b>');
      await expect(page.locator(list + ' .none')).toContainText('<b>zz</b>');
      await expect(page.locator(list + ' img, ' + list + ' b')).toHaveCount(0);
      expect(await page.evaluate(() => window.__ran)).toBeUndefined();
    }
  });

  test('the sunburst search opens the theme of a book whose themes are folded away at the top', async ({ page, site }) => {
    await site.open('map-sun');
    const folded = await page.evaluate(() => [...document.querySelectorAll('.map svg .sun.more')].length);
    expect(folded).toBeGreaterThan(0);
    const book = node('b-zarathustra') || data.nodes.find(n => n.type === 'book');
    await page.locator('#map-q').fill(book.label);
    await page.locator('#map-q-list li[data-id="' + book.id + '"]').click();
    await expect(page.locator('.map svg .sun.book.sel')).toHaveCount(1);
  });

  test('an address that is not valid percent-encoding says the page is missing', async ({ page, site }) => {
    await site.open('100%');
    await expect(page.locator('main')).toContainText('找不到');
  });

  test('addresses of the two earlier maps lead to the maps that replaced them', async ({ page, site }) => {
    await site.open('map-lineage');
    await expect(page.locator('.map[data-kind="lanes"] svg .mnode.item').first()).toBeVisible();
    await site.open('map-books');
    await expect(page.locator('.map[data-kind="sun"] svg .sun.motif').first()).toBeVisible();
  });

  test('sunburst map draws and drills into a question', async ({ page, site }) => {
    await site.open('map-sun');
    const motifs = page.locator('.map svg .sun.motif');
    expect(await motifs.count()).toBeGreaterThan(0);
    await motifs.first().click();
    await expect(page.locator('.map svg .sun.book').first()).toBeVisible();
  });

  test('path finder links two writers through the network', async ({ page, site }) => {
    await site.open('path');
    await page.locator('#path-a').fill(await optionFor(page, 'a-dostoevsky'));
    await page.locator('#path-b').fill(await optionFor(page, 'a-camus'));
    await page.locator('#path-form button').click();
    await expect(page).toHaveURL(/#path:a-dostoevsky(>|%3E)a-camus$/);
    const stops = page.locator('.pathl').first().locator('.pn');
    await expect(stops.first()).toContainText(node('a-dostoevsky').label);
    await expect(stops.last()).toContainText(node('a-camus').label);
  });

  test('path finder refuses a name that is not in the network', async ({ page, site }) => {
    await site.open('path');
    await page.locator('#path-a').fill('不存在的人');
    await page.locator('#path-b').fill('也不存在');
    await page.locator('#path-form button').click();
    await expect(page.locator('#path-msg')).not.toBeEmpty();
    await expect(page).toHaveURL(/#path$/);
  });
});

test.describe('public page with broken data', () => {
  test.use({ dataFile: '/nonexistent/data.json' });
  test('says the data could not be loaded', async ({ page, site }) => {
    await page.goto('http://rn.test/');
    await expect(page.locator('#boot')).not.toHaveText('載入中… Loading…');
    await expect(page.locator('#boot')).toBeVisible();
  });
});

test.describe('public page with data in a newer format', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rn-')), 'data.json'); // a folder of its own: every worker loads this file
  fs.writeFileSync(file, JSON.stringify({ ...data, format: 99 }));
  test.use({ dataFile: file });
  test('says the page needs updating instead of guessing', async ({ page, site }) => {
    await page.goto('http://rn.test/');
    await expect(page.locator('#boot')).toContainText('格式比這個頁面新');
    await expect(page.locator('#foot-version')).toContainText('程式 v' + require('../../package.json').version);
  });
});

test.describe('public page with a versioned dataset', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rn-')), 'data.json');
  fs.writeFileSync(file, JSON.stringify({ ...data, version: '1.2.0' }));
  test.use({ dataFile: file });
  test('footer links to that release of the data', async ({ page, site }) => {
    await site.open();
    const link = page.locator('#foot-version a', { hasText: '資料 v1.2.0' });
    await expect(link).toHaveAttribute('href', 'https://github.com/wuharlem/reading-network-data/releases/tag/v1.2.0');
  });
});

test.describe('public page with data that misstates its format or version', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rn-')), 'data.json');
  fs.writeFileSync(file, JSON.stringify({ ...data, format: 1, version: 'v1.2.0' }));
  test.use({ dataFile: file });
  test('a version that is not three numbers is not shown', async ({ page, site }) => {
    await site.open();
    await expect(page.locator('#foot-version')).not.toContainText('資料');
  });
});

test.describe('public page with a format that is not a number', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rn-')), 'data.json');
  fs.writeFileSync(file, JSON.stringify({ ...data, format: '2.0.0' }));
  test.use({ dataFile: file });
  test('is not read', async ({ page, site }) => {
    await page.goto('http://rn.test/');
    await expect(page.locator('#boot')).toContainText('讀不到資料');
  });
});

// the text the path form expects for a node, read from its datalist
async function optionFor(page, id) {
  const label = node(id).label;
  const value = await page.locator('#path-dl option').evaluateAll((os, l) => (os.find(o => o.value.includes(l)) || {}).value, label);
  expect(value, 'datalist offers ' + label).toBeTruthy();
  return value;
}
