import { expect, test, type Page } from '@playwright/test';

/** Real touch events through the Chrome DevTools Protocol. */
async function touchDrag(page: Page, x: number, y: number, dx: number) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= 10; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (dx * i) / 10, y }] });
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

async function clipById(page: Page, track: string, index: number) {
  const id = await page.locator(`[data-track="${track}"] [data-testid="clip"]`).nth(index).getAttribute('data-clip-id');
  return page.locator(`[data-clip-id="${id}"]`);
}

test.describe('touch', () => {
  test.skip(({ isMobile }) => !isMobile, 'phone only');

  test('tap selects, drag moves, handle trims', async ({ page }) => {
    await page.goto('/');
    const clip = await clipById(page, 'V1', 1);
    const b0 = (await clip.boundingBox())!;

    // An unselected clip doesn't move on drag (the timeline scrolls instead).
    await page.touchscreen.tap(b0.x + b0.width / 2, b0.y + b0.height / 2);
    await expect(clip).toHaveClass(/selected/);

    await touchDrag(page, b0.x + b0.width / 2, b0.y + b0.height / 2, 50);
    await expect.poll(async () => (await clip.boundingBox())!.x - b0.x).toBeGreaterThan(30);

    const b1 = (await clip.boundingBox())!;
    const handle = (await clip.locator('[data-handle="trimEnd"]').boundingBox())!;
    await touchDrag(page, handle.x + handle.width / 2, handle.y + handle.height / 2, -40);
    await expect.poll(async () => (await clip.boundingBox())!.width).toBeLessThan(b1.width - 20);
  });
});

test('playhead never goes before zero when audio starts late (iOS)', async ({ page }) => {
  // Make audio start ~0.5 s after resume(), like iOS Safari.
  await page.addInitScript(() => {
    const Real = window.AudioContext;
    window.AudioContext = class extends Real {
      private ready = false;
      get state() {
        return this.ready ? super.state : 'suspended';
      }
      resume() {
        return new Promise<void>((r) =>
          setTimeout(() => {
            this.ready = true;
            void super.resume().then(r, r);
          }, 500),
        );
      }
    } as typeof AudioContext;
  });
  await page.goto('/');
  await page.waitForTimeout(1500); // let the page clock run ahead of the audio clock
  await page.getByTestId('play').click();
  const xs: number[] = [];
  const ruler0 = (await page.getByTestId('ruler').boundingBox())!.x;
  for (let i = 0; i < 12; i++) {
    xs.push((await page.locator('.tl-playhead').boundingBox())!.x);
    await page.waitForTimeout(100);
  }
  await page.getByTestId('play').click();
  for (const x of xs) expect(x).toBeGreaterThanOrEqual(ruler0 - 2);
  // It kept moving forward.
  expect(xs[xs.length - 1]).toBeGreaterThan(xs[0]);
});

test.describe('pinch', () => {
  test.skip(({ isMobile }) => !isMobile, 'phone only');

  test('two-finger pinch zooms the timeline around the fingers', async ({ page }) => {
    await page.goto('/');
    const clip = await clipById(page, 'V1', 2);
    const w0 = (await clip.boundingBox())!.width;
    const tl = (await page.getByTestId('timeline').boundingBox())!;
    const y = tl.y + 120;
    const cx = tl.x + tl.width * 0.6;
    const cdp = await page.context().newCDPSession(page);
    const pts = (d: number) => [
      { x: cx - d, y, id: 1 },
      { x: cx + d, y, id: 2 },
    ];
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts(30) });
    for (let d = 30; d <= 90; d += 10) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pts(d) });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    // Spread 60 px -> 180 px: about 3x wider.
    await expect.poll(async () => (await clip.boundingBox())!.width / w0).toBeGreaterThan(2.5);
    expect((await clip.boundingBox())!.width / w0).toBeLessThan(3.5);
  });
});

test('touch: drag a clip to another track and back', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phone only');
  await page.goto('/');
  const cdp = await page.context().newCDPSession(page);
  const drag = async (x: number, y: number, x2: number, y2: number) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let i = 1; i <= 10; i++) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: x + ((x2 - x) * i) / 10, y: y + ((y2 - y) * i) / 10 }],
      });
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const on = (track: string) => page.locator(`[data-track="${track}"] [data-testid="clip"]`).filter({ hasText: 'Spotlight' });
  const spot = page.locator('[data-testid="clip"]').filter({ hasText: 'Spotlight' });
  await spot.scrollIntoViewIfNeeded();
  let b = (await spot.boundingBox())!;
  await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
  await expect(spot).toHaveClass(/selected/);
  for (const target of ['V3', 'V2']) {
    b = (await spot.boundingBox())!;
    const row = (await page.locator(`[data-track="${target}"] .tl-lane`).boundingBox())!;
    await drag(b.x + b.width / 2, b.y + b.height / 2, b.x + b.width / 2, row.y + row.height / 2);
    await expect(on(target)).toHaveCount(1);
    await expect(spot).toHaveClass(/selected/);
  }
  // Nothing is left mid-drag: a tap elsewhere on the lane deselects as usual.
  const lane = (await page.locator('[data-track="V3"] .tl-lane').boundingBox())!;
  await page.touchscreen.tap(lane.x + 20, lane.y + lane.height / 2);
  await expect(spot).not.toHaveClass(/selected/);
});
