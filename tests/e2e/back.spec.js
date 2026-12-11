// Going back: the "back" link beside "home", and what the page puts back when the reader returns to a page
// (how far they had scrolled, what a map was showing), whether by that link or by the browser's own button.
const { test, expect, node } = require('./site');

// a window short enough that the pages scroll
test.use({ viewport: { width: 1200, height: 500 } });

const scrollY = page => page.evaluate(() => Math.round(window.scrollY));
// scroll, then give the page the moment it waits before it writes the place down
const scrollTo = async (page, y) => {
  await page.evaluate(to => window.scrollTo(0, to), y);
  await page.waitForTimeout(250);
  return scrollY(page);
};
// what the timeline is zoomed to: scale, and where it was moved to in whole pixels (the page keeps no finer than that)
// bring a link into view the way a reader would, and say where the page then stands
const scrollToLink = async (page, link) => {
  await link.scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  return scrollY(page);
};
const zoomOf = page =>
  page.evaluate(() => {
    const z = window.d3.zoomTransform(document.querySelector('#map svg'));
    return [+z.k.toFixed(3), Math.round(z.x), Math.round(z.y)].join(' ');
  });

test.describe('going back', () => {
  test('the first page opened has no back link, the next one has, and it leads back', async ({ page, site }) => {
    await site.open('a-kafka');
    await expect(page.locator('#go-back')).toHaveCount(0);
    await page.locator('main a[href^="#b-"]').first().click();
    await expect(page.locator('h1')).not.toHaveText(node('a-kafka').label);
    await expect(page.locator('#go-back')).toHaveText('← 上一頁');
    await expect(page.locator('.backs a.back')).toHaveAttribute('href', '#top');
    await page.locator('#go-back').click();
    await expect(page).toHaveURL(/#a-kafka$/);
    await expect(page.locator('h1')).toHaveText(node('a-kafka').label);
    await expect(page.locator('#go-back')).toHaveCount(0);
  });

  test('the back link returns the reader to where they had scrolled', async ({ page, site }) => {
    await site.open('a-kafka');
    const link = page.locator('main a[href^="#a-"]').last();
    const y = await scrollToLink(page, link);
    expect(y).toBeGreaterThan(200);
    await link.click();
    await expect(page.locator('#go-back')).toBeVisible();
    expect(await scrollY(page)).toBe(0);
    await page.locator('#go-back').click();
    await expect(page.locator('h1')).toHaveText(node('a-kafka').label);
    expect(await scrollY(page)).toBe(y);
  });

  test("the browser's own back and forward buttons do the same", async ({ page, site }) => {
    await site.open('a-kafka');
    const link = page.locator('main a[href^="#a-"]').last();
    const y = await scrollToLink(page, link);
    expect(y).toBeGreaterThan(200);
    await link.click();
    await expect(page.locator('#go-back')).toBeVisible();
    const y2 = await scrollTo(page, 300);
    expect(y2).toBeGreaterThan(0);
    await page.goBack();
    await expect(page.locator('h1')).toHaveText(node('a-kafka').label);
    expect(await scrollY(page)).toBe(y);
    await page.goForward();
    await expect(page.locator('#go-back')).toBeVisible();
    expect(await scrollY(page)).toBe(y2);
  });

  test('a page opened by a link starts at its top, even one the reader has been on before', async ({ page, site }) => {
    await site.open('a-kafka');
    await scrollTo(page, 500);
    await page.locator('main a[href^="#b-"]').first().click();
    await expect(page.locator('#go-back')).toBeVisible();
    await page.locator('main a[href="#a-kafka"]').first().click();
    await expect(page.locator('h1')).toHaveText(node('a-kafka').label);
    expect(await scrollY(page)).toBe(0);
    await expect(page.locator('#go-back')).toBeVisible();
  });

  test('reloading keeps the place and the back link', async ({ page, site }) => {
    await site.open('a-kafka');
    await page.locator('main a[href^="#a-"]').last().click();
    await expect(page.locator('#go-back')).toBeVisible();
    const y = await scrollTo(page, 300);
    await page.reload();
    await expect(page.locator('#go-back')).toBeVisible();
    expect(await scrollY(page)).toBe(y);
  });

  test('switching language keeps the back link and says it in English', async ({ page, site }) => {
    await site.open('a-kafka');
    await page.locator('main a[href^="#b-"]').first().click();
    await page.locator('#lang-btn').click();
    await expect(page.locator('#go-back')).toHaveText('← Back');
    await page.locator('#go-back').click();
    await expect(page).toHaveURL(/#a-kafka$/);
    await expect(page.locator('#go-back')).toHaveCount(0);
  });

  test('a link to the page already shown does not lose the way back', async ({ page, site }) => {
    await site.open('a-kafka');
    await page.locator('#nav a[href="#map-lanes"]').click();
    await expect(page.locator('#go-back')).toBeVisible();
    await page.locator('#nav a[href="#map-lanes"]').click();
    await page.locator('#nav a[href="#path"]').click();
    await expect(page).toHaveURL(/#path$/);
    await page.locator('#go-back').click();
    await expect(page).toHaveURL(/#map-lanes$/);
    await expect(page.locator('#go-back')).toBeVisible();
    await page.locator('#go-back').click();
    await expect(page).toHaveURL(/#a-kafka$/);
    await expect(page.locator('#go-back')).toHaveCount(0);
  });

  test('the timeline remembers the writer picked and how far it was zoomed', async ({ page, site }) => {
    await site.open('map-lanes');
    await page.locator('#map-q').fill('Kafka');
    await page.locator('#map-q-list li').first().click();
    await expect(page.locator('#map-info .who')).toContainText(node('a-kafka').label);
    const zoom = await zoomOf(page);
    expect(zoom).not.toBe('1 0 0');
    await page.locator('#map-info .who a').click();
    await expect(page).toHaveURL(/#a-kafka$/);
    await page.locator('#go-back').click();
    await expect(page).toHaveURL(/#map-lanes$/);
    await expect(page.locator('#map-info .who')).toContainText(node('a-kafka').label);
    await expect(page.locator('.mnode.on').first()).toBeVisible();
    expect(await zoomOf(page)).toBe(zoom);
  });

  test('a link to the page already shown keeps what that page was showing', async ({ page, site }) => {
    await site.open('map-lanes');
    await page.locator('#map-q').fill('Kafka');
    await page.locator('#map-q-list li').first().click();
    const zoom = await zoomOf(page);
    const y = await scrollTo(page, 200);
    await page.locator('#nav a[href="#map-lanes"]').evaluate(a => a.click());
    await page.locator('#nav a[href="#path"]').evaluate(a => a.click());
    await expect(page).toHaveURL(/#path$/);
    await page.goBack();
    await expect(page.locator('#map-info .who')).toContainText(node('a-kafka').label);
    expect(await zoomOf(page)).toBe(zoom);
    expect(await scrollY(page)).toBe(y);
  });

  test('in a window of another width the timeline keeps the writer but lets the zoom go', async ({ page, site }) => {
    await site.open('map-lanes');
    await page.locator('#map-q').fill('Kafka');
    await page.locator('#map-q-list li').first().click();
    await page.locator('#map-info .who a').click();
    await expect(page).toHaveURL(/#a-kafka$/);
    await page.setViewportSize({ width: 800, height: 500 });
    await page.goBack();
    await expect(page.locator('#map-info .who')).toContainText(node('a-kafka').label);
    expect(await zoomOf(page)).toBe('1 0 0');
  });

  test('a place scrolled to just before leaving is not lost', async ({ page, site }) => {
    await site.open('a-kafka');
    // scroll and follow a link in the same breath, before the page's own wait to write the place down is over
    const y = await page.evaluate(() => {
      window.scrollTo(0, 450);
      const to = window.scrollY;
      document.querySelector('main a[href^="#b-"]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      document.querySelector('main a[href^="#b-"]').click();
      return Math.round(to);
    });
    expect(y).toBeGreaterThan(200);
    await expect(page.locator('#go-back')).toBeVisible();
    await page.goBack();
    await expect(page.locator('h1')).toHaveText(node('a-kafka').label);
    expect(await scrollY(page)).toBe(y);
  });

  test('the timeline come back to with nothing picked shows nothing picked', async ({ page, site }) => {
    await site.open('map-lanes');
    await page.locator('#nav a[href="#path"]').click();
    await page.locator('#nav a[href="#map-lanes"]').click();
    await page.locator('#map-q').fill('Kafka');
    await page.locator('#map-q-list li').first().click();
    await expect(page.locator('#map-info .who')).toBeVisible();
    await page.goBack();
    await page.goBack();
    await expect(page).toHaveURL(/#map-lanes$/);
    await expect(page.locator('#map-info .hint')).toBeVisible();
    expect(await zoomOf(page)).toBe('1 0 0');
  });

  test('the sunburst remembers the level it was opened to and the book picked', async ({ page, site }) => {
    await site.open('map-sun');
    await page.locator('.map svg .sun.motif').first().click();
    const book = page.locator('.map svg .sun.book').first();
    await book.click();
    await expect(page.locator('.map svg .sun.book.sel').first()).toBeVisible();
    const title = await page.locator('#map-info .who a').first().textContent();
    const books = await page.locator('.map svg .sun.book').count();
    await page.locator('#map-info .who a').first().click();
    await expect(page.locator('h1')).toHaveText(title);
    await page.locator('#go-back').click();
    await expect(page).toHaveURL(/#map-sun$/);
    await expect(page.locator('.map svg .sun.book')).toHaveCount(books);
    await expect(page.locator('.map svg .sun.book.sel').first()).toBeVisible();
    await expect(page.locator('#map-info .who a').first()).toHaveText(title);
  });
});

test.describe('going back on the personal page', () => {
  test.use({ mode: 'personal' });

  test('saving a reading status draws the page again without moving the reader', async ({ page, site }) => {
    await site.open('b-1984');
    await page.locator('main a[href^="#a-"]').first().click();
    await page.locator('main a[href="#b-1984"]').first().click();
    await expect(page.locator('button[data-st="reading"]')).toBeVisible();
    const y = await scrollTo(page, 250);
    expect(y).toBeGreaterThan(100);
    // a second scroll and the save in the same breath: the place written down is still the earlier one
    const now = await page.evaluate(() => {
      window.scrollTo(0, 120);
      document.querySelector('button[data-st="reading"]').click();
      return Math.round(window.scrollY);
    });
    await expect(page.locator('button[data-st="reading"]')).toHaveAttribute('aria-pressed', 'true');
    expect(await scrollY(page)).toBe(now);
    await expect(page.locator('#go-back')).toBeVisible();
  });
});

test.describe('where the browser will not let the page write on its history', () => {
  test('the page works as before, without a back link', async ({ page, site }) => {
    await page.addInitScript(() => {
      history.replaceState = () => {
        throw new DOMException('refused', 'SecurityError');
      };
    });
    await site.open('a-kafka');
    await page.locator('main a[href^="#b-"]').first().click();
    await expect(page.locator('h1')).not.toHaveText(node('a-kafka').label);
    await expect(page.locator('#go-back')).toHaveCount(0);
    await expect(page.locator('.head > a.back')).toHaveAttribute('href', '#top');
    await page.goBack();
    await expect(page.locator('h1')).toHaveText(node('a-kafka').label);
  });
});
