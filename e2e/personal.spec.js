const { test, expect, node } = require('./site');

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
    await page.locator('button[data-st="在讀"]').click();
    await expect(page.locator('button[data-st="在讀"]')).toHaveAttribute('aria-pressed', 'true');
    expect(await stored(page)).toEqual({ state: [['b-1984', { status: '在讀' }]] });
    await page.reload();
    await expect(page.locator('button[data-st="在讀"]')).toHaveAttribute('aria-pressed', 'true');
  });

  test('a book being read shows on the shelf and the start page', async ({ page, site }) => {
    await site.open('b-1984');
    await page.locator('button[data-st="在讀"]').click();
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
    await page.locator('button[data-st="讀完"]').click();
    await expect(page.locator('button[data-st="讀完"]')).toHaveAttribute('aria-pressed', 'true');
    const entry = (await stored(page)).state[0][1];
    expect(entry.rating).toBe(4);
    expect(entry.status).toBe('讀完');
  });

  test('finished date appears only for finished books and must be a date', async ({ page, site }) => {
    await site.open('b-1984');
    await expect(page.locator('#my-fin')).toHaveCount(0);
    await page.locator('button[data-st="讀完"]').click();
    await page.locator('#my-fin').fill('not a date');
    await page.locator('#my-fin').blur();
    await expect(page.locator('#my-fin')).toHaveValue('');
    await page.locator('#my-fin').fill('2026-12-05');
    await page.locator('#my-fin').blur();
    expect((await stored(page)).state[0][1]).toEqual({ status: '讀完', finished: '2026-12-05' });
    await page.locator('button[data-st="在讀"]').click();
    expect((await stored(page)).state[0][1]).toEqual({ status: '在讀' });
  });

  test('going back to unread clears the stored entry', async ({ page, site }) => {
    await site.open('b-1984');
    await page.locator('button[data-st="在讀"]').click();
    await page.locator('button[data-st="待讀"]').click();
    expect((await stored(page)).state).toEqual([]);
  });

  test('load can be set and taken back', async ({ page, site }) => {
    await site.open('b-1984');
    const cell = page.locator('button[data-ov="brain"][data-v="高"]');
    await cell.click();
    await expect(page.locator('button[data-ov="brain"][data-v="高"]')).toHaveAttribute('aria-pressed', 'true');
    expect((await stored(page)).state[0][1]).toEqual({ brain: '高' });
    await page.locator('button[data-ov="brain"][data-v="高"]').click();
    expect((await stored(page)).state).toEqual([]);
  });

  test('state never leaves the browser', async ({ page, site }) => {
    const sent = [];
    page.on('request', r => { if (r.method() !== 'GET') sent.push(r.method() + ' ' + r.url()); });
    await site.open('b-1984');
    await page.locator('button[data-st="讀完"]').click();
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

test.describe('personal page with the cloud database', () => {
  test.use({ mode: 'personal', cloud: 'ok' });
  const inCloud = page => page.evaluate(() => Object.fromEntries(window.__cloud));

  test('state goes to the database, not to this browser', async ({ page, site }) => {
    await site.open('b-1984');
    await expect(page.locator('#store-note')).toBeHidden();
    await page.locator('button[data-st="在讀"]').click();
    await expect(page.locator('button[data-st="在讀"]')).toHaveAttribute('aria-pressed', 'true');
    expect(await inCloud(page)).toEqual({ 'b-1984': { status: '在讀' } });
    expect(await stored(page)).toBeNull();
  });

  test('going back to unread removes the entry from the database', async ({ page, site }) => {
    await site.open('b-1984');
    await page.locator('button[data-st="在讀"]').click();
    await page.locator('button[data-st="待讀"]').click();
    await expect(page.locator('button[data-st="待讀"]')).toHaveAttribute('aria-pressed', 'true');
    expect(await inCloud(page)).toEqual({});
  });

  test('a click right after typing a rating is not lost when the database echoes the save', async ({ page, site }) => {
    await site.open('b-1984');
    await page.locator('#my-rating').fill('4');
    await page.locator('button[data-st="讀完"]').click();
    await expect(page.locator('button[data-st="讀完"]')).toHaveAttribute('aria-pressed', 'true');
    expect(await inCloud(page)).toEqual({ 'b-1984': { rating: 4, status: '讀完' } });
  });

  test('a change made elsewhere shows up without a reload', async ({ page, site }) => {
    await site.open('b-1984');
    await page.evaluate(() => window.claude.use().then(db => db.collection('state').doc('b-1984').set({ status: '擱置', rating: 3 })));
    await expect(page.locator('button[data-st="擱置"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#my-rating')).toHaveValue('3');
  });
});

test.describe('personal page when the database refuses a write', () => {
  test.use({ mode: 'personal', cloud: 'fails' });
  test('says the change was not saved', async ({ page, site }) => {
    await site.open('b-1984');
    await page.locator('button[data-st="在讀"]').click();
    await expect(page.locator('#store-note')).toContainText('沒有存進去');
  });
});

test.describe('personal page when the database cannot be reached', () => {
  test.use({ mode: 'personal', cloud: 'unreachable' });
  test('warns and keeps changes in this browser', async ({ page, site }) => {
    await site.open('b-1984');
    await expect(page.locator('#store-note')).toContainText('沒有連上雲端儲存');
    await page.locator('button[data-st="在讀"]').click();
    expect((await stored(page)).state).toEqual([['b-1984', { status: '在讀' }]]);
  });
});
