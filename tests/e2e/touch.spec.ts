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
