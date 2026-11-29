import { expect, test, type Page } from '@playwright/test';

const clips = (page: Page) => page.getByTestId('clip');
const timecode = (page: Page) => page.getByTestId('timecode');
const DEMO_CLIPS = 8; // six Big Buck Bunny clips and two titles

test('demo project loads and renders a frame', async ({ page }) => {
  await page.goto('/');
  await expect(clips(page)).toHaveCount(DEMO_CLIPS);
  // Something non-black is drawn in the preview.
  await expect
    .poll(() =>
      page.getByTestId('preview').evaluate((c: HTMLCanvasElement) => {
        const d = c.getContext('2d')!.getImageData(c.width / 2, c.height / 2, 1, 1).data;
        return d[0] + d[1] + d[2];
      }),
    )
    .toBeGreaterThan(30);
});

test('ruler seeks, split and undo', async ({ page }) => {
  await page.goto('/');
  const ruler = page.getByTestId('ruler');
  const box = (await ruler.boundingBox())!;
  await ruler.click({ position: { x: box.width * 0.15, y: 10 } });
  await expect(timecode(page)).not.toHaveText('00:00:00:00');
  await page.getByTestId('split').click();
  // Every clip under the playhead gets split.
  const after = await clips(page).count();
  expect(after).toBeGreaterThan(DEMO_CLIPS);
  await page.getByTitle('Undo (Ctrl+Z)').click();
  await expect(clips(page)).toHaveCount(DEMO_CLIPS);
});

test('playback advances the playhead', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('play').click();
  await expect(timecode(page)).not.toHaveText('00:00:00:00', { timeout: 3000 });
  await page.getByTestId('play').click();
});

test('select a clip, then drag it on the timeline', async ({ page, isMobile }) => {
  await page.goto('/');
  const first = page.locator('[data-track="V2"] [data-testid="clip"]').first();
  const id = await first.getAttribute('data-clip-id');
  const clip = page.locator(`[data-clip-id="${id}"]`);
  const before = (await clip.boundingBox())!;
  await clip.click({ position: { x: before.width / 2, y: before.height / 2 } });
  await expect(clip).toHaveClass(/selected/);
  if (isMobile) return; // touch drags are covered by the desktop project
  await page.mouse.move(before.x + before.width / 2, before.y + 10);
  await page.mouse.down();
  await page.mouse.move(before.x + before.width / 2 + 60, before.y + 10, { steps: 6 });
  await page.mouse.up();
  const after = (await clip.boundingBox())!;
  expect(Math.round(after.x - before.x)).toBeGreaterThan(30);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => Math.round((await clip.boundingBox())!.x)).toBe(Math.round(before.x));
});

test('edits are autosaved and restored after reload', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('save-state')).toHaveText(/Saved/);
  await page.getByTitle('Add title at playhead (T)').click();
  await expect(clips(page)).toHaveCount(DEMO_CLIPS + 1);
  await expect(page.getByTestId('save-state')).toHaveText(/Saved/);
  await page.reload();
  await expect(clips(page)).toHaveCount(DEMO_CLIPS + 1);
});

test('New project can be undone', async ({ page, isMobile }) => {
  await page.goto('/');
  if (isMobile) await page.getByRole('button', { name: 'Media' }).click();
  await page.getByRole('button', { name: 'New', exact: true }).click();
  await expect(clips(page)).toHaveCount(0);
  await page.getByTitle('Undo (Ctrl+Z)').click();
  await expect(clips(page)).toHaveCount(DEMO_CLIPS);
});

for (const format of ['webm', 'mp4'] as const) {
  test(`exports ${format} with video and audio`, async ({ page }, info) => {
    test.skip(info.project.name !== 'desktop', 'export is the same on every viewport');
    test.setTimeout(400_000);
    await page.goto('/');
    await page.getByTestId('export-open').click();
    await page.getByRole('radio', { name: format.toUpperCase() }).check();
    await page.getByTestId('export-start').click();
    const video = page.getByTestId('export-video');
    await expect(video).toBeVisible({ timeout: 390_000 });
    // The exported file decodes and has the full timeline duration (27.5 s).
    const duration = await video.evaluate(
      (v: HTMLVideoElement) =>
        new Promise<number>((resolve) => {
          if (v.readyState >= 1) resolve(v.duration);
          else v.addEventListener('loadedmetadata', () => resolve(v.duration), { once: true });
        }),
    );
    expect(duration).toBeGreaterThan(27);
    expect(duration).toBeLessThan(28.1);
    await expect(page.getByText(/audio /)).toBeVisible();
  });
}

test('project settings change frame rate and keep clips in time', async ({ page, isMobile }) => {
  test.skip(isMobile, 'same on every viewport');
  await page.goto('/');
  await expect(page.getByTestId('settings-open')).toHaveText('1920×1080 · 24 fps');
  // Park the playhead at 2 s.
  await page.keyboard.press('Home');
  for (let i = 0; i < 48; i++) await page.keyboard.press('ArrowRight');
  await expect(timecode(page)).toHaveText('00:00:02:00');
  await page.getByTestId('settings-open').click();
  await page.getByRole('radio', { name: '30' }).check();
  await page.getByLabel('Timeline size').selectOption('1280x720');
  await page.getByTestId('settings-apply').click();
  await expect(page.getByTestId('settings-open')).toHaveText('1280×720 · 30 fps');
  await expect(timecode(page)).toHaveText('00:00:02:00');
  await expect(page.locator('.tc-total')).toHaveText('00:00:27:15');
  await page.getByTitle('Undo (Ctrl+Z)').click();
  await expect(page.getByTestId('settings-open')).toHaveText('1920×1080 · 24 fps');
});
