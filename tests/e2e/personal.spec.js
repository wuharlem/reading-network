const { test, expect, node } = require('./site');
const fs = require('fs');
const path = require('path');

const KEY = 'reading-network-overlay-v1';
const stored = page => page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), KEY);

test.describe('personal page', () => {
  test.use({ mode: 'personal' });

  test('says that state stays in this browser', async ({ page, site }) => {
    await site.open();
    await expect(page.locator('#store-note')).toBeVisible();
    await expect(page.locator('#store-note')).toContainText('只存在這個瀏覽器');
    await expect(page.locator('#nav')).toContainText('我的書');
  });

  test('reading status is saved and survives a reload', async ({ page, site }) => {
    await site.open('b-1984');
    await page.locator('button[data-st="reading"]').click();
    await expect(page.locator('button[data-st="reading"]')).toHaveAttribute('aria-pressed', 'true');
    expect(await stored(page)).toEqual({ state: [['b-1984', { status: 'reading' }]] });
    await page.reload();
    await expect(page.locator('button[data-st="reading"]')).toHaveAttribute('aria-pressed', 'true');
  });

  test('a book being read shows on the shelf and the start page', async ({ page, site }) => {
    await site.open('b-1984');
    await page.locator('button[data-st="reading"]').click();
    await site.open('mine-reading');
    await expect(page.locator('main a[href="#b-1984"]')).toBeVisible();
    await site.open('mine-done');
    await expect(page.locator('main a[href="#b-1984"]')).toHaveCount(0);
  });

  test('rating is rounded to halves and rejects nonsense', async ({ page, site }) => {
    await site.open('b-1984');
    const rating = page.locator('#my-rating');
    await rating.fill('4.3');
    await rating.blur();
    await expect(page.locator('#my-rating')).toHaveValue('4.5');
    expect((await stored(page)).state[0][1].rating).toBe(4.5);
    await page.locator('#my-rating').fill('9');
    await page.locator('#my-rating').blur();
    await expect(page.locator('#my-rating')).toHaveValue('4.5');
  });

  test('a click right after typing a rating is not lost', async ({ page, site }) => {
    await site.open('b-1984');
    await page.locator('#my-rating').fill('4');
    await page.locator('button[data-st="done"]').click();
    await expect(page.locator('button[data-st="done"]')).toHaveAttribute('aria-pressed', 'true');
    const entry = (await stored(page)).state[0][1];
    expect(entry.rating).toBe(4);
    expect(entry.status).toBe('done');
  });

  test('finished date appears only for finished books and must be a date', async ({ page, site }) => {
    await site.open('b-1984');
    await expect(page.locator('#my-fin')).toHaveCount(0);
    await page.locator('button[data-st="done"]').click();
    await page.locator('#my-fin').fill('not a date');
    await page.locator('#my-fin').blur();
    await expect(page.locator('#my-fin')).toHaveValue('');
    await page.locator('#my-fin').fill('2026-12-05');
    await page.locator('#my-fin').blur();
    expect((await stored(page)).state[0][1]).toEqual({ status: 'done', finished: '2026-12-05' });
    await page.locator('button[data-st="reading"]').click();
    expect((await stored(page)).state[0][1]).toEqual({ status: 'reading' });
  });

  test('going back to unread clears the stored entry', async ({ page, site }) => {
    await site.open('b-1984');
    await page.locator('button[data-st="reading"]').click();
    await page.locator('button[data-st="to-read"]').click();
    expect((await stored(page)).state).toEqual([]);
  });

  test('load can be set and taken back', async ({ page, site }) => {
    await site.open('b-1984');
    const cell = page.locator('button[data-ov="brain"][data-v="high"]');
    await cell.click();
    await expect(page.locator('button[data-ov="brain"][data-v="high"]')).toHaveAttribute('aria-pressed', 'true');
    expect((await stored(page)).state[0][1]).toEqual({ brain: 'high' });
    await page.locator('button[data-ov="brain"][data-v="high"]').click();
    expect((await stored(page)).state).toEqual([]);
  });

  test('state never leaves the browser', async ({ page, site }) => {
    const sent = [];
    page.on('request', r => { if (r.method() !== 'GET') sent.push(r.method() + ' ' + r.url()); });
    await site.open('b-1984');
    await page.locator('button[data-st="done"]').click();
    await page.locator('#my-rating').fill('5');
    await page.locator('#my-rating').blur();
    expect(sent).toEqual([]);
  });

  test('the public parts still work', async ({ page, site }) => {
    await site.open('a-kafka');
    await expect(page.locator('h1')).toHaveText(node('a-kafka').label);
    await site.open('map-lanes');
    await expect(page.locator('.map svg .mnode.item').first()).toBeVisible();
  });
});

test.describe('personal page with entries stored before the codes', () => {
  test.use({ mode: 'personal' });
  const OLD = { state: [['b-1984', { status: '讀完', rating: 4, finished: '2026-01-02', brain: '高', time: '要整塊', notes: '要記', dlang: '中' }]] };

  test('they are read as the codes they stand for, and stored as codes at the next change', async ({ page, site }) => {
    await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(v)); }, [KEY, OLD]);
    await site.open('b-1984');
    await expect(page.locator('button[data-st="done"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#my-fin')).toHaveValue('2026-01-02');
    for (const [k, v] of [['brain', 'high'], ['time', 'block'], ['notes', 'take'], ['dlang', 'mid']])
      await expect(page.locator(`button[data-ov="${k}"][data-v="${v}"]`)).toHaveAttribute('aria-pressed', 'true');
    await site.open('mine-done');
    await expect(page.locator('main a[href="#b-1984"]')).toBeVisible();
    await site.open('b-1984');
    await page.locator('button[data-ov="emotion"][data-v="low"]').click();
    expect((await stored(page)).state).toEqual([
      ['b-1984', { status: 'done', rating: 4, finished: '2026-01-02', brain: 'high', time: 'block', notes: 'take', dlang: 'mid', emotion: 'low' }],
    ]);
  });

  test('the old words the page knows are the ones the conversion tool knows', async ({ page, site }) => {
    const was = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'data', 'format-1-values.json'), 'utf8')).personal;
    const books = ['b-1984', 'b-letranger', 'b-verwandlung', 'b-ficciones'];
    const pick = (table, i) => Object.entries(table)[i % Object.keys(table).length];
    const fields = [['status', was.status], ['brain', was.level], ['time', was.time], ['notes', was.notes]];
    const entry = (i, side) => Object.fromEntries(fields.map(([k, table]) => [k, pick(table, i)[side]]));
    const old = { state: books.map((id, i) => [id, entry(i, 0)]) };
    await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(v)); }, [KEY, old]);
    await site.open('b-1984');
    await page.locator('#my-fin').fill('2026-01-02');
    await page.locator('#my-fin').blur();
    const now = new Map((await stored(page)).state);
    books.forEach((id, i) => expect(now.get(id), id).toMatchObject(entry(i, 1)));
  });

  test('the buttons carry words in the language of the page', async ({ page, site }) => {
    await site.open('b-1984');
    await expect(page.locator('button[data-st="done"]')).toHaveText('讀完');
    await expect(page.locator('button[data-ov="time"][data-v="block"]')).toHaveText('要整塊');
    await page.locator('#lang-btn').click();
    await expect(page.locator('button[data-st="done"]')).toHaveText('Read');
    await expect(page.locator('button[data-ov="brain"][data-v="high"]')).toHaveText('High');
  });
});

test.describe('personal page with the cloud database', () => {
  test.use({ mode: 'personal', cloud: 'ok' });
  const inCloud = page => page.evaluate(() => Object.fromEntries(window.__cloud));

  test('state goes to the database, not to this browser', async ({ page, site }) => {
    await site.open('b-1984');
    await expect(page.locator('#store-note')).toBeHidden();
    await page.locator('button[data-st="reading"]').click();
    await expect(page.locator('button[data-st="reading"]')).toHaveAttribute('aria-pressed', 'true');
    expect(await inCloud(page)).toEqual({ 'b-1984': { status: 'reading' } });
    expect(await stored(page)).toBeNull();
  });

  test('going back to unread removes the entry from the database', async ({ page, site }) => {
    await site.open('b-1984');
    await page.locator('button[data-st="reading"]').click();
    await page.locator('button[data-st="to-read"]').click();
    await expect(page.locator('button[data-st="to-read"]')).toHaveAttribute('aria-pressed', 'true');
    expect(await inCloud(page)).toEqual({});
  });

  test('a click right after typing a rating is not lost when the database echoes the save', async ({ page, site }) => {
    await site.open('b-1984');
    await page.locator('#my-rating').fill('4');
    await page.locator('button[data-st="done"]').click();
    await expect(page.locator('button[data-st="done"]')).toHaveAttribute('aria-pressed', 'true');
    expect(await inCloud(page)).toEqual({ 'b-1984': { rating: 4, status: 'done' } });
  });

  test('a change made elsewhere shows up without a reload', async ({ page, site }) => {
    await site.open('b-1984');
    await page.evaluate(() => window.claude.use().then(db => db.collection('state').doc('b-1984').set({ status: '擱置', rating: 3 })));
    await expect(page.locator('button[data-st="paused"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#my-rating')).toHaveValue('3');
  });
});

test.describe('personal page when the database refuses a write', () => {
  test.use({ mode: 'personal', cloud: 'fails' });
  test('says the change was not saved', async ({ page, site }) => {
    await site.open('b-1984');
    await page.locator('button[data-st="reading"]').click();
    await expect(page.locator('#store-note')).toContainText('沒有存進去');
  });
});

test.describe('personal page when the database cannot be reached', () => {
  test.use({ mode: 'personal', cloud: 'unreachable' });
  test('warns and keeps changes in this browser', async ({ page, site }) => {
    await site.open('b-1984');
    await expect(page.locator('#store-note')).toContainText('沒有連上雲端儲存');
    await page.locator('button[data-st="reading"]').click();
    expect((await stored(page)).state).toEqual([['b-1984', { status: 'reading' }]]);
  });
});

test.describe('personal page with a book whose edition is known', () => {
  const os = require('os');
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rn-isbn-')), 'data.json');
  const sample = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'data', 'sample', 'data.json'), 'utf8'));
  sample.nodes.find(n => n.id === 'b-1984').isbn = '978-0-452-28423-4（平裝）';
  sample.nodes.find(n => n.id === 'b-letranger').isbn = '"><img src=x>';
  fs.writeFileSync(file, JSON.stringify(sample));
  test.use({ mode: 'personal', dataFile: file });

  test('the ISBN comes with places to buy and to borrow that edition', async ({ page, site }) => {
    await site.open('b-1984');
    const row = page.locator('dd', { hasText: '978-0-452-28423-4' });
    await expect(row.locator('a')).toHaveCount(2);
    await expect(row.locator('a').nth(0)).toHaveAttribute('href', 'https://search.books.com.tw/search/query/key/9780452284234');
    await expect(row.locator('a').nth(1)).toHaveAttribute('href', 'https://search.worldcat.org/search?q=bn%3A9780452284234');
  });

  test('something that is not an ISBN gets no links and stays text', async ({ page, site }) => {
    await site.open('b-letranger');
    await expect(page.locator('dd', { hasText: '"><img src=x>' })).toBeVisible();
    await expect(page.locator('dd img')).toHaveCount(0);
    await expect(page.locator('dd a[href*="books.com.tw"]')).toHaveCount(0);
  });
});
