import { expect, test, type Page } from '@playwright/test';
import { demoProject } from '../../src/demo.ts';
import { editPoints, totalFrames } from '../../src/core/timeline.ts';

const clips = (page: Page) => page.getByTestId('clip');
const timecode = (page: Page) => page.getByTestId('timecode');
// The demo's layout, computed from the demo project itself.
const DEMO = demoProject();
const DEMO_CLIPS = DEMO.clips.length;
const EDITS = editPoints(DEMO).map((f) => Math.min(f, totalFrames(DEMO) - 1));
const tcAt = (f: number) => {
  const p = (n: number) => String(n).padStart(2, '0');
  return `00:00:${p(Math.floor(f / 24))}:${p(f % 24)}`;
};

test('demo project loads and renders a frame', async ({ page }) => {
  await page.goto('/');
  await expect(clips(page)).toHaveCount(DEMO_CLIPS);
  // The demo fades up from black, so look 2 s in.
  for (let i = 0; i < 48; i++) await page.getByTestId('frame-fwd').click();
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

test('multiple projects: create, rename, switch, survive reload, delete', async ({ page, isMobile }) => {
  test.skip(isMobile, 'same on every viewport');
  await page.goto('/');
  await expect(clips(page)).toHaveCount(DEMO_CLIPS);
  await expect(page.getByTestId('projects-open')).toContainText('Big Buck Bunny demo');

  // New empty project, give it a title clip and a name.
  await page.getByTestId('projects-open').click();
  await page.getByRole('button', { name: 'New project', exact: true }).click();
  await expect(clips(page)).toHaveCount(0);
  await expect(page.getByTestId('projects-open')).toContainText('Untitled project');
  await page.getByTitle('Add title at playhead (T)').click();
  await expect(clips(page)).toHaveCount(1);
  await page.getByTestId('projects-open').click();
  const rows = page.getByTestId('project-row');
  await expect(rows).toHaveCount(2);
  const name = rows.filter({ hasText: 'Open now' }).getByLabel('Project name');
  await name.fill('Second cut');
  await name.press('Enter');
  await expect(page.getByTestId('projects-open')).toContainText('Second cut');

  // Switch back to the demo; its edits are intact.
  await rows.filter({ hasNotText: 'Open now' }).getByRole('button', { name: 'Open' }).click();
  await expect(clips(page)).toHaveCount(DEMO_CLIPS);

  // Reload reopens the last project; the other one is still listed.
  await expect(page.getByTestId('save-state')).toHaveText(/Saved/);
  await page.reload();
  await expect(clips(page)).toHaveCount(DEMO_CLIPS);
  await page.getByTestId('projects-open').click();
  await expect(rows).toHaveCount(2);
  await expect(rows.filter({ hasText: '1 clip ·' })).toHaveCount(1);

  // Delete it (two steps).
  const target = rows.filter({ hasText: '1 clip ·' });
  await target.getByRole('button', { name: 'Delete' }).click();
  await target.getByTestId('confirm-delete').click();
  await expect(rows).toHaveCount(1);
});

test('a project saved before projects existed is kept', async ({ page, isMobile }) => {
  test.skip(isMobile, 'same on every viewport');
  // Write an old-style save on this origin before the app opens its database.
  await page.goto('/demo/CREDITS.txt');
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open('smartknob-nle', 1);
        req.onupgradeneeded = () => {
          req.result.createObjectStore('projects');
          req.result.createObjectStore('media');
        };
        req.onsuccess = () => {
          const t = req.result.transaction('projects', 'readwrite');
          t.objectStore('projects').put(
            {
              format: 1,
              savedAt: Date.now(),
              project: {
                fps: 30, width: 1280, height: 720, media: {},
                tracks: [{ id: 'v', kind: 'video', name: 'V1', muted: false, solo: false, hidden: false }],
                clips: [{ id: 't', kind: 'text', text: 'Old save', trackId: 'v', start: 0, duration: 60 }],
              },
            },
            'current',
          );
          t.oncomplete = () => (req.result.close(), resolve());
          t.onerror = () => reject(t.error);
        };
        req.onerror = () => reject(req.error);
      }),
  );
  await page.goto('/');
  await expect(clips(page)).toHaveCount(1);
  await expect(page.getByTestId('projects-open')).toContainText('My project');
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

test.describe('pro editing', () => {
  test.skip(({ isMobile }) => isMobile, 'keyboard and mouse');

  test('blade tool cuts the clip and its linked audio', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('tool-blade').click();
    const clip = page.locator('[data-track="V1"] [data-testid="clip"]').first();
    const b = (await clip.boundingBox())!;
    await clip.click({ position: { x: b.width * 0.5, y: b.height / 2 } });
    // One video and one audio clip were cut in two.
    await expect(clips(page)).toHaveCount(DEMO_CLIPS + 2);
    await page.keyboard.press('a');
    await expect(page.getByTestId('tool-select')).toHaveAttribute('aria-pressed', 'true');
  });

  test('dragging a video clip moves its linked audio; inspector shows the clip', async ({ page }) => {
    await page.goto('/');
    const v = page.locator('[data-track="V1"] [data-testid="clip"]').nth(2);
    const vid = await v.getAttribute('data-clip-id');
    const a = page.locator('[data-track="A1"] [data-testid="clip"]').nth(2);
    const aid = await a.getAttribute('data-clip-id');
    const video = page.locator(`[data-clip-id="${vid}"]`);
    const audio = page.locator(`[data-clip-id="${aid}"]`);
    await audio.scrollIntoViewIfNeeded();
    const vb = (await video.boundingBox())!;
    const ab = (await audio.boundingBox())!;
    await video.click({ position: { x: vb.width / 2, y: vb.height / 2 } });
    await expect(audio).toHaveClass(/selected/);
    await expect(page.locator('.insp-title')).toHaveText('Butterfly.mp4');
    // Drag right (snapping off so the move is exact).
    await page.keyboard.press('n');
    await page.mouse.move(vb.x + vb.width / 2, vb.y + vb.height / 2);
    await page.mouse.down();
    await page.mouse.move(vb.x + vb.width / 2 + 120, vb.y + vb.height / 2, { steps: 8 });
    await page.mouse.up();
    const vb2 = (await video.boundingBox())!;
    const ab2 = (await audio.boundingBox())!;
    expect(vb2.x - vb.x).toBeGreaterThan(100);
    expect(Math.round(ab2.x - ab.x)).toBe(Math.round(vb2.x - vb.x));

    // With linked selection off, only the picture moves.
    await page.getByTestId('tool-linked').click();
    await page.keyboard.press('Control+z');
    await video.click({ position: { x: 20, y: vb.height / 2 } });
    await expect(audio).not.toHaveClass(/selected/);
  });

  test('up/down jump between edit points; J/K/L shuttle', async ({ page }) => {
    await page.goto('/');
    await expect(clips(page)).toHaveCount(DEMO_CLIPS); // app is mounted and listening
    await page.keyboard.press('Home');
    await page.keyboard.press('ArrowDown');
    await expect(timecode(page)).toHaveText(tcAt(EDITS[1]));
    await page.keyboard.press('ArrowDown');
    await expect(timecode(page)).toHaveText(tcAt(EDITS[2]));
    await page.keyboard.press('ArrowUp');
    await expect(timecode(page)).toHaveText(tcAt(EDITS[1]));
    await page.keyboard.press('l');
    await page.keyboard.press('l');
    await expect(page.locator('.viewer-speed')).toHaveText(/2×/);
    await page.keyboard.press('k');
    await expect(page.locator('.viewer-speed')).toHaveCount(0);
  });
});

test.describe('timeline drawing', () => {
  test.skip(({ isMobile }) => isMobile, 'mouse');

  test('trimming shows a ghost of the full source clip', async ({ page }) => {
    await page.goto('/');
    const id = await page.locator('[data-track="V1"] [data-testid="clip"]').nth(2).getAttribute('data-clip-id');
    const clip = page.locator(`[data-clip-id="${id}"]`);
    await page.locator('[data-track="A1"]').scrollIntoViewIfNeeded();
    const b = (await clip.boundingBox())!;
    await clip.click({ position: { x: b.width / 2, y: b.height / 2 } });
    const h = (await clip.locator('[data-handle="trimEnd"]').boundingBox())!;
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
    await page.mouse.down();
    await page.mouse.move(h.x + h.width / 2 - 30, h.y + h.height / 2, { steps: 5 });
    // Ghost for the picture and its linked sound; 8 s source vs a 4 s clip.
    const ghosts = page.getByTestId('trim-ghost');
    await expect(ghosts).toHaveCount(2);
    const g = (await ghosts.first().boundingBox())!;
    expect(g.width / b.width).toBeCloseTo(2, 1);
    await page.mouse.up();
    await expect(ghosts).toHaveCount(0);
  });

  test('transitions are drawn to scale, centered on the cut', async ({ page }) => {
    await page.goto('/');
    // Burrow has a 24-frame cross dissolve at the cut at frame 108.
    const burrow = page.locator('[data-track="V1"] [data-testid="clip"]').nth(1);
    const cut = (await burrow.boundingBox())!.x;
    // The first V1 transition is the fade up at the start; the second is this cut.
    const v1 = page.locator('[data-track="V1"] .tl-trans').nth(1);
    const t = (await v1.boundingBox())!;
    const clipW = (await burrow.boundingBox())!.width; // 120 frames
    const pxPerFrame = clipW / 120;
    expect(t.width / pxPerFrame).toBeCloseTo(24, 0);
    expect(t.x + t.width / 2).toBeCloseTo(cut, 0);
  });

  test('Ctrl+wheel zooms around the cursor', async ({ page }) => {
    await page.goto('/');
    const clip = page.locator('[data-track="V1"] [data-testid="clip"]').nth(2);
    const w0 = (await clip.boundingBox())!.width;
    const tl = (await page.getByTestId('timeline').boundingBox())!;
    await page.mouse.move(tl.x + tl.width / 2, tl.y + 100);
    await page.keyboard.down('Control');
    await page.mouse.wheel(0, -100);
    await page.keyboard.up('Control');
    await expect.poll(async () => (await clip.boundingBox())!.width).toBeGreaterThan(w0 * 2);
  });
});

test.describe('transitions', () => {
  test.skip(({ isMobile }) => isMobile, 'mouse');

  const framesOf = async (page: Page, i: number) =>
    Number((await page.locator('[data-track="V1"] [data-testid="transition"]').nth(i).getAttribute('title'))!.match(/(\d+) frames/)![1]);

  test('select a transition, drag its edge to resize, delete it', async ({ page }) => {
    await page.goto('/');
    const trans = page.locator('[data-track="V1"] [data-testid="transition"]').nth(1); // Burrow cut, 24 frames
    expect(await framesOf(page, 1)).toBe(24);
    const b = (await trans.boundingBox())!;
    await trans.click({ position: { x: b.width / 2, y: b.height / 2 } });
    await expect(trans).toHaveClass(/selected/);
    await expect(page.locator('.insp-title')).toHaveText('Cross Dissolve');
    // Drag the right edge out: a centered cut transition grows on both sides.
    const h = (await trans.locator('.tl-trans-handle.r').boundingBox())!;
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
    await page.mouse.down();
    await page.mouse.move(h.x + h.width / 2 + b.width / 2, h.y + h.height / 2, { steps: 6 });
    await page.mouse.up();
    await expect.poll(() => framesOf(page, 1)).toBeGreaterThan(40);
    // The linked audio transition followed.
    const audio = page.locator('[data-track="A1"] [data-testid="transition"]').nth(1);
    await expect(audio).toHaveAttribute('title', new RegExp(`${await framesOf(page, 1)} frames`));
    // Fade-in, three cuts and the fade-out: one fewer after deleting.
    await page.keyboard.press('Delete');
    await expect(page.locator('[data-track="V1"] [data-testid="transition"]')).toHaveCount(4);
  });

  test('out transition from the inspector; Ctrl+T adds one at the nearest cut', async ({ page }) => {
    await page.goto('/');
    await expect(clips(page)).toHaveCount(DEMO_CLIPS);
    const outs = page.locator('[data-track="V1"] [data-testid="transition"][data-edge="out"]');
    await expect(outs).toHaveCount(1); // the demo's final fade to black
    // Give Burrow an end transition: it touches Butterfly, so it becomes that cut.
    const v = page.locator('[data-track="V1"] [data-testid="clip"]').nth(1);
    await v.click();
    const end = page.getByTestId('inspector').getByTestId('edge-out');
    await expect(end).toContainText('cut with the neighbouring clip');
    await end.getByTestId('add-out-dipWhite').click();
    await expect(end).toContainText('Dip to White');
    await expect(page.locator('[data-track="V1"] [data-testid="transition"]')).toHaveCount(6);
    // Its card opens the transition editor; set the length in frames.
    await end.locator('.edge-chip').click();
    await expect(page.locator('.insp-title')).toHaveText('Dip to White');
    await page.getByTestId('trans-frames').fill('30');
    await page.getByTestId('trans-frames').press('Tab');
    await expect(page.locator('[data-track="V1"] [data-testid="transition"].selected')).toHaveAttribute('title', /30 frames/);
    // Add one at the Rodents → The plan cut (18:00), which has none yet.
    const before = await page.locator('[data-track="V1"] [data-testid="transition"]').count();
    // Clear the selection (Ctrl+T only looks at selected clips when there are any).
    const lane = (await page.locator('[data-track="V1"] .tl-lane').boundingBox())!;
    const tl = (await page.getByTestId('timeline').boundingBox())!;
    await page.mouse.click(tl.x + tl.width - 12, lane.y + lane.height / 2);
    await expect(page.getByTestId('inspector')).toContainText('Nothing selected');
    await page.keyboard.press('Home');
    const target = EDITS.indexOf(432); // the Rodents → The plan picture cut at 18:00
    for (let i = 0; i < target; i++) await page.keyboard.press('ArrowDown');
    await expect(timecode(page)).toHaveText('00:00:18:00');
    await page.getByTestId('add-transition').click();
    await expect(page.locator('[data-track="V1"] [data-testid="transition"]')).toHaveCount(before + 1);
    await expect(page.locator('.insp-title')).toHaveText('Cross Dissolve');
  });

  test('frame step buttons move one frame, and repeat while held', async ({ page }) => {
    await page.goto('/');
    await expect(clips(page)).toHaveCount(DEMO_CLIPS);
    await page.getByTestId('frame-fwd').click();
    await expect(timecode(page)).toHaveText('00:00:00:01');
    await page.getByTestId('frame-fwd').click();
    await page.getByTestId('frame-back').click();
    await expect(timecode(page)).toHaveText('00:00:00:01');
    const b = (await page.getByTestId('frame-fwd').boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(900);
    await page.mouse.up();
    const [, , ss, ff] = (await timecode(page).innerText()).split(':').map(Number);
    expect(ss * 24 + ff).toBeGreaterThan(5);
  });
});

test('opened on 0.0.0.0 (not a secure context): loads and explains what to do', async ({ page, isMobile }) => {
  test.skip(isMobile, 'same on every viewport');
  await page.goto('http://0.0.0.0:4174/');
  expect(await page.evaluate(() => window.isSecureContext)).toBe(false);
  // The app still loads instead of crashing...
  await expect(clips(page)).toHaveCount(DEMO_CLIPS);
  // ...and points at the localhost address.
  const banner = page.getByTestId('env-banner');
  await expect(banner).toContainText("isn't treated as secure");
  await expect(banner.getByRole('link')).toHaveAttribute('href', 'http://localhost:4174/');
  await banner.getByTitle('Dismiss').click();
  await expect(banner).toHaveCount(0);
});

test('no environment warning on localhost', async ({ page }) => {
  await page.goto('/');
  await expect(clips(page)).toHaveCount(DEMO_CLIPS);
  await expect(page.getByTestId('env-banner')).toHaveCount(0);
});

test.describe('small improvements', () => {
  test.skip(({ isMobile }) => isMobile, 'mouse and keys');

  test("turning off a track's snapping stops its clips snapping and being snap targets", async ({ page }) => {
    await page.goto('/');
    await expect(clips(page)).toHaveCount(DEMO_CLIPS);
    const v1 = page.locator('[data-track="V1"]');
    const snapBtn = v1.getByTestId('track-snap');
    await expect(snapBtn).toHaveAttribute('aria-pressed', 'true');
    await snapBtn.click();
    await expect(snapBtn).toHaveAttribute('aria-pressed', 'false');
    // Drag a V1 clip a few pixels: with snapping off on V1 it lands exactly where dropped.
    const clip = v1.getByTestId('clip').nth(2);
    const id = await clip.getAttribute('data-clip-id');
    const c = page.locator(`[data-clip-id="${id}"]`);
    const b = (await c.boundingBox())!;
    await c.click({ position: { x: b.width / 2, y: b.height / 2 } });
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2 + 7, b.y + b.height / 2, { steps: 4 });
    await expect(page.locator('.tl-snap')).toHaveCount(0);
    await page.mouse.up();
  });

  test('the timeline scrolls to keep the playhead in view', async ({ page }) => {
    await page.goto('/');
    await expect(clips(page)).toHaveCount(DEMO_CLIPS);
    // Zoom far in, then jump to the end: the timeline must follow.
    for (let i = 0; i < 6; i++) await page.keyboard.press('=');
    const tl = page.getByTestId('timeline');
    await page.keyboard.press('Home');
    const s0 = await tl.evaluate((el) => el.scrollLeft);
    await page.keyboard.press('End');
    await expect.poll(() => tl.evaluate((el) => el.scrollLeft)).toBeGreaterThan(s0 + 500);
    const head = (await page.locator('.tl-playhead').boundingBox())!;
    const box = (await tl.boundingBox())!;
    expect(head.x).toBeGreaterThan(box.x);
    expect(head.x).toBeLessThan(box.x + box.width);
  });
});

test.describe('envelopes and attributes', () => {
  test.skip(({ isMobile }) => isMobile, 'mouse');

  test('volume line: drag to change the clip volume, double-click to add and remove keyframes', async ({ page }) => {
    await page.goto('/');
    await expect(clips(page)).toHaveCount(DEMO_CLIPS);
    // The Butterfly sound clip on A1 (no keyframes yet).
    const a = page.locator('[data-track="A1"] [data-testid="clip"]').nth(2);
    const id = await a.getAttribute('data-clip-id');
    const clip = page.locator(`[data-clip-id="${id}"]`);
    await clip.scrollIntoViewIfNeeded();
    const b = (await clip.boundingBox())!;
    await clip.click({ position: { x: b.width / 2, y: b.height - 6 } });
    await expect(clip).toHaveClass(/selected/);
    const hit = clip.getByTestId('gain-hit');
    await expect(hit.locator('title')).toHaveText(/Volume \+?0\.0 dB/);

    // Drag the line down: the clip gets quieter.
    const line = (await clip.getByTestId('gain-line').boundingBox())!;
    const y0 = line.y + line.height * (12 / 72); // 0 dB
    const x = line.x + line.width / 3;
    await page.mouse.move(x, y0);
    await page.mouse.down();
    await page.mouse.move(x, y0 + line.height * 0.2, { steps: 5 });
    await page.mouse.up();
    await expect(hit.locator('title')).toHaveText(/Volume -1\d\.\d dB/);

    // Double-click the line to add a keyframe, double-click the keyframe to remove it.
    const yNow = line.y + line.height * ((12 + 14.4) / 72);
    await page.mouse.dblclick(line.x + line.width / 2, yNow);
    await expect(clip.getByTestId('gain-point')).toHaveCount(1);
    await clip.getByTestId('gain-point').dblclick();
    await expect(clip.getByTestId('gain-point')).toHaveCount(0);
    await page.keyboard.press('Control+z'); // undo the removal
    await expect(clip.getByTestId('gain-point')).toHaveCount(1);
  });

  test('attributes drawer: picture zoom changes the frame; volume keyframe at the playhead', async ({ page }) => {
    await page.goto('/');
    await expect(clips(page)).toHaveCount(DEMO_CLIPS);
    // Park on the Butterfly shot, clear of titles and the cutaway.
    const target = 9.6 * 24;
    for (let i = 0; i < target; i++) await page.keyboard.press('ArrowRight');
    const corner = () =>
      page.getByTestId('preview').evaluate((c: HTMLCanvasElement) => {
        const d = c.getContext('2d')!.getImageData(20, 20, 1, 1).data;
        return d[0] + d[1] + d[2];
      });
    await expect.poll(corner).toBeGreaterThan(30);

    const v = page.locator('[data-track="V1"] [data-testid="clip"]').nth(2);
    await v.scrollIntoViewIfNeeded();
    await v.click();
    const drawer = page.getByTestId('inspector');
    await expect(drawer).toContainText('Butterfly.mp4');
    // Zoom out to 50%: the frame's corner becomes black background.
    for (const id of ['Zoom X', 'Zoom Y']) {
      const input = drawer.getByLabel(`${id} (%)`);
      await input.fill('50');
      await input.press('Tab');
    }
    await expect.poll(corner).toBeLessThan(10);
    // Undo brings it back.
    await page.keyboard.press('Control+z');
    await page.keyboard.press('Control+z');
    await expect.poll(corner).toBeGreaterThan(30);

    // The linked sound's volume keyframes: add one at the playhead.
    await drawer.getByTestId('add-keyframe').click();
    await expect(drawer.locator('.keyframe-list li')).toHaveCount(1);
    // ...and it shows on that clip's volume line (the Butterfly sound, A1's third clip).
    await expect(page.locator('[data-track="A1"] [data-testid="clip"]').nth(2).getByTestId('gain-point')).toHaveCount(1);
  });
});

test('transitions library adds at the nearest cut; the inspector can be hidden', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop layout');
  await page.goto('/');
  await expect(clips(page)).toHaveCount(DEMO_CLIPS);
  await page.keyboard.press('Home');
  for (let i = 0; i < EDITS.indexOf(432); i++) await page.keyboard.press('ArrowDown');
  const before = await page.locator('[data-track="V1"] [data-testid="transition"]').count();
  await page.getByTestId('tab-transitions').click();
  await page.getByTestId('lib-dipBlack').click();
  await expect(page.locator('[data-track="V1"] [data-testid="transition"]')).toHaveCount(before + 1);
  await expect(page.locator('.insp-title')).toHaveText('Dip to Black');
  // Hide and show the docked inspector.
  await page.getByTestId('toggle-inspector').click();
  await expect(page.getByTestId('inspector')).toHaveCount(0);
  await page.keyboard.press('i');
  await expect(page.getByTestId('inspector')).toBeVisible();
});

test.describe('compositing', () => {
  test.skip(({ isMobile }) => isMobile, 'desktop layout');

  test('cross dissolve fades clip A out, even where a smaller clip B does not cover it', async ({ page }) => {
    await page.goto('/');
    await expect(clips(page)).toHaveCount(DEMO_CLIPS);
    // Shrink Burrow (clip B of the 24-frame dissolve centred on frame 108) to 50%.
    const burrow = page.locator('[data-track="V1"] [data-testid="clip"]').nth(1);
    await burrow.scrollIntoViewIfNeeded();
    await burrow.click();
    const insp = page.getByTestId('inspector');
    for (const id of ['Zoom X', 'Zoom Y']) {
      const input = insp.getByLabel(`${id} (%)`);
      await input.fill('50');
      await input.press('Tab');
    }
    // The frame's corner is only ever covered by clip A (Meadow).
    const corner = () =>
      page.getByTestId('preview').evaluate((c: HTMLCanvasElement) => {
        const d = c.getContext('2d')!.getImageData(30, 30, 1, 1).data;
        return d[0] + d[1] + d[2];
      });
    const seekTo = async (f: number) => {
      await page.keyboard.press('Home');
      for (let i = 0; i < f; i++) await page.keyboard.press('ArrowRight');
      await expect(timecode(page)).toHaveText(tcAt(f));
    };
    // Read once the preview has finished rendering that exact frame.
    const settled = async () => {
      const [, , ss, ff] = (await timecode(page).innerText()).split(':').map(Number);
      const f = ss * 24 + ff;
      await expect(page.getByTestId('preview')).toHaveAttribute('data-rendered-frame', String(f), { timeout: 10_000 });
      return corner();
    };
    await seekTo(95); // just before the dissolve: A at full strength
    const full = await settled();
    expect(full).toBeGreaterThan(100);
    await seekTo(106); // middle: A about half
    const mid = await settled();
    expect(mid).toBeGreaterThan(full * 0.3);
    expect(mid).toBeLessThan(full * 0.75);
    await seekTo(118); // end: A almost gone (it used to stay at full strength)
    expect(await settled()).toBeLessThan(full * 0.15);
  });

  test('transitions scroll under the track headers, not over them', async ({ page }) => {
    await page.goto('/');
    await expect(clips(page)).toHaveCount(DEMO_CLIPS);
    // Zoom in and scroll so the Burrow dissolve sits right under the V1 header.
    for (let i = 0; i < 3; i++) await page.keyboard.press('=');
    const trans = page.locator('[data-track="V1"] [data-testid="transition"]').nth(1);
    const head = page.locator('[data-track="V1"] .tl-head');
    const tl = page.getByTestId('timeline');
    await head.scrollIntoViewIfNeeded(); // V2's open curves push V1 down
    const hb = (await head.boundingBox())!;
    const tb = (await trans.boundingBox())!;
    await tl.evaluate((el, dx) => (el.scrollLeft += dx), tb.x - hb.x - 10);
    const hb2 = (await head.boundingBox())!;
    const tb2 = (await trans.boundingBox())!;
    expect(tb2.x).toBeLessThan(hb2.x + hb2.width); // they overlap on screen
    const x = Math.max(tb2.x, hb2.x) + 4;
    const y = tb2.y + tb2.height / 2;
    const top = await page.evaluate(([px, py]) => !!document.elementFromPoint(px, py)?.closest('.tl-head'), [x, y]);
    expect(top).toBe(true);
  });
});

test.describe('keyframes and automation lanes', () => {
  test.skip(({ isMobile }) => isMobile, 'mouse');

  test('expand a track, add an attribute curve, and add, move and remove keyframes', async ({ page }) => {
    await page.goto('/');
    await expect(clips(page)).toHaveCount(DEMO_CLIPS);
    await expect(page.locator('[data-auto="V2"]')).toBeVisible(); // the demo opens V2's curves
    // Open V1's curves and add Rotation.
    const v1 = page.locator('[data-track="V1"]');
    await v1.getByTestId('track-curves').click();
    const auto = page.locator('[data-auto="V1"]');
    await expect(auto).toBeVisible();
    await auto.getByTestId('lane-add').click();
    await auto.getByTestId('lane-add-rotation').click();
    await expect(auto.getByTestId('lane-rotation')).toBeVisible();

    // Double-click inside the Butterfly clip's curve area: one Rotation keyframe.
    const butterflyId = await v1.getByTestId('clip').nth(2).getAttribute('data-clip-id');
    const area = auto.locator(`[data-auto-clip-id="${butterflyId}"]`);
    await area.scrollIntoViewIfNeeded();
    const b = (await area.boundingBox())!;
    await page.mouse.dblclick(b.x + b.width * 0.5, b.y + b.height * 0.5);
    const points = area.getByTestId('auto-point');
    await expect(points).toHaveCount(1);
    await expect(points.first()).toHaveAttribute('title', /Rotation 0°/);

    // Drag it up: rotation increases.
    const p0 = (await points.first().boundingBox())!;
    await page.mouse.move(p0.x + p0.width / 2, p0.y + p0.height / 2);
    await page.mouse.down();
    await page.mouse.move(p0.x + p0.width / 2, p0.y + p0.height / 2 - b.height * 0.25, { steps: 5 });
    await page.mouse.up();
    await expect(points.first()).toHaveAttribute('title', /Rotation (8\d|9\d)(\.\d)?°/);
    // Undo, redo, then double-click to remove.
    await page.keyboard.press('Control+z');
    await expect(points.first()).toHaveAttribute('title', /Rotation 0°/);
    await page.keyboard.press('Control+Shift+z');
    await points.first().dblclick();
    await expect(points).toHaveCount(0);
    // Expanding is a view setting: undo doesn't collapse it.
    await page.keyboard.press('Control+z');
    await expect(auto).toBeVisible();
  });

  test('inspector keyframe button; keyed slider sets the value at the playhead and the picture follows', async ({ page }) => {
    await page.goto('/');
    await expect(clips(page)).toHaveCount(DEMO_CLIPS);
    const target = Math.round(9.6 * 24); // on the Butterfly shot, before the cutaway
    for (let i = 0; i < target; i++) await page.keyboard.press('ArrowRight');
    const v = page.locator('[data-track="V1"] [data-testid="clip"]').nth(2);
    await v.scrollIntoViewIfNeeded();
    await v.click();
    const insp = page.getByTestId('inspector');
    await insp.getByTestId('kf-opacity').click();
    await expect(insp.getByTestId('kf-opacity')).toHaveAttribute('aria-pressed', 'true');
    // Keyed: typing a value sets this keyframe; the picture goes black at the corner.
    const corner = async () => {
      await expect(page.getByTestId('preview')).toHaveAttribute('data-rendered-frame', String(target), { timeout: 10_000 });
      return page.getByTestId('preview').evaluate((c: HTMLCanvasElement) => {
        const d = c.getContext('2d')!.getImageData(30, 30, 1, 1).data;
        return d[0] + d[1] + d[2];
      });
    };
    expect(await corner()).toBeGreaterThan(60);
    const input = insp.getByLabel('Opacity (%)');
    await input.fill('0');
    await input.press('Tab');
    await expect.poll(corner).toBeLessThan(10);
    // Clicking the diamond again removes the keyframe; opacity is back to its 100% static value.
    await insp.getByTestId('kf-opacity').click();
    await expect(insp.getByTestId('kf-opacity')).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(corner).toBeGreaterThan(60);
  });
});

test('crop attributes cut the picture from each edge, and can be curves', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop layout');
  await page.goto('/');
  await expect(clips(page)).toHaveCount(DEMO_CLIPS);
  const target = Math.round(9.6 * 24); // on the Butterfly shot, before the cutaway
  for (let i = 0; i < target; i++) await page.keyboard.press('ArrowRight');
  const v = page.locator('[data-track="V1"] [data-testid="clip"]').nth(2);
  await v.scrollIntoViewIfNeeded();
  await v.click();
  const px = async (x: number) => {
    await expect(page.getByTestId('preview')).toHaveAttribute('data-rendered-frame', String(target), { timeout: 10_000 });
    return page.getByTestId('preview').evaluate((c: HTMLCanvasElement, fx) => {
      const d = c.getContext('2d')!.getImageData(Math.round(c.width * fx), Math.round(c.height / 2), 1, 1).data;
      return d[0] + d[1] + d[2];
    }, x);
  };
  const left0 = await px(0.25);
  const right0 = await px(0.75);
  expect(left0).toBeGreaterThan(60);
  const insp = page.getByTestId('inspector');
  await expect(insp).toContainText('Crop Left');
  const input = insp.getByLabel('Crop Left (%)');
  await input.fill('50');
  await input.press('Tab');
  await expect.poll(() => px(0.25)).toBeLessThan(10); // left half gone
  expect(Math.abs((await px(0.75)) - right0)).toBeLessThan(20); // right half untouched
  // Crop is also available as an automation curve on the track.
  const v1 = page.locator('[data-track="V1"]');
  await v1.getByTestId('track-curves').click();
  const auto = page.locator('[data-auto="V1"]');
  await auto.getByTestId('lane-add').click();
  await expect(auto.getByTestId('lane-add-cropLeft')).toBeVisible();
});

test('removing media from the bin takes its clips too, after a confirm, and undo restores it', async ({ page, isMobile }) => {
  test.skip(isMobile, 'same on every viewport');
  await page.goto('/');
  await expect(clips(page)).toHaveCount(DEMO_CLIPS);
  const bin = page.getByRole('region', { name: 'Media pool' });
  const items = bin.locator('.bin-item');
  const before = await items.count();

  // Media used by clips asks first.
  const media = Object.values(DEMO.media);
  const used = media.find((m) => DEMO.clips.some((c) => c.kind === 'media' && c.mediaId === m.id))!;
  const uses = DEMO.clips.filter((c) => c.kind === 'media' && c.mediaId === used.id).length;
  const card = items.filter({ hasText: used.name });
  await card.hover();
  await card.getByTestId('bin-remove').click();
  await expect(card.getByText(`Also removes ${uses} clip`)).toBeVisible();
  await card.getByRole('button', { name: 'Cancel' }).click();
  await expect(items).toHaveCount(before);
  await card.hover();
  await card.getByTestId('bin-remove').click();
  await card.getByTestId('bin-remove-confirm').click();
  await expect(items).toHaveCount(before - 1);
  await expect(clips(page)).toHaveCount(DEMO_CLIPS - uses);

  await page.getByTitle('Undo (Ctrl+Z)').click();
  await expect(items).toHaveCount(before);
  await expect(clips(page)).toHaveCount(DEMO_CLIPS);

  // Delete on a focused card asks too.
  await items.filter({ hasText: 'Meadow.mp4' }).locator('.bin-card').focus();
  await page.keyboard.press('Delete');
  await expect(items.filter({ hasText: 'Meadow.mp4' }).getByTestId('bin-remove-confirm')).toBeVisible();
  await expect(clips(page)).toHaveCount(DEMO_CLIPS);
  await items.filter({ hasText: 'Meadow.mp4' }).getByRole('button', { name: 'Cancel' }).click();

  // Media no clip uses goes straight away.
  const whoosh = clips(page).filter({ hasText: 'Whoosh.wav' });
  await whoosh.scrollIntoViewIfNeeded();
  await whoosh.click();
  await page.keyboard.press('Delete');
  await expect(clips(page)).toHaveCount(DEMO_CLIPS - 1);
  await items.filter({ hasText: 'Whoosh.wav' }).locator('.bin-card').focus();
  await page.keyboard.press('Delete');
  await expect(items).toHaveCount(before - 1);
  await expect(clips(page)).toHaveCount(DEMO_CLIPS - 1);
});

test.describe('drag and drop', () => {
  test.skip(({ isMobile }) => isMobile, 'mouse drag and desktop file drops');

  /** A point on `track` past the end of the timeline's content (nothing there to overwrite). */
  const emptySpot = async (page: Page, track: string) => {
    await page.locator(`[data-track="${track}"]`).scrollIntoViewIfNeeded();
    const tl = page.getByTestId('timeline');
    await tl.evaluate((el) => (el.scrollLeft = el.scrollWidth));
    const tb = (await tl.boundingBox())!;
    const row = (await page.locator(`[data-track="${track}"]`).boundingBox())!;
    return { x: tb.x + tb.width - 60, y: row.y + row.height / 2 };
  };

  /** Drop files (copies of a demo sound) at a point, as the browser does for a desktop drag. */
  const dropFiles = (page: Page, at: { x: number; y: number }, names: string[]) =>
    page.evaluate(
      async ({ at, names }) => {
        const blob = await (await fetch('/demo/sfx/pop.wav')).blob();
        const dt = new DataTransfer();
        for (const n of names) dt.items.add(new File([blob], n, { type: 'audio/wav' }));
        const el = document.elementFromPoint(at.x, at.y)!;
        for (const type of ['dragenter', 'dragover', 'drop'])
          el.dispatchEvent(new DragEvent(type, { dataTransfer: dt, clientX: at.x, clientY: at.y, bubbles: true, cancelable: true }));
      },
      { at, names },
    );

  const onTrack = (page: Page, track: string) => page.locator(`[data-track="${track}"] [data-testid="clip"]`);

  test('a bin item dragged onto a track lands there, with its sound linked on A1', async ({ page }) => {
    await page.goto('/');
    await expect(clips(page)).toHaveCount(DEMO_CLIPS);
    const v2 = await onTrack(page, 'V2').count();
    const a1 = await onTrack(page, 'A1').count();
    const at = await emptySpot(page, 'V2');
    // A real mouse drag: the previewed clip ends up under the pointer, and
    // the drop must still land.
    await page.locator('.bin-card', { hasText: 'Meadow.mp4' }).hover();
    await page.mouse.down();
    await page.mouse.move(at.x - 30, at.y, { steps: 4 });
    await page.mouse.move(at.x, at.y, { steps: 4 });
    // The timeline previews the result before the drop.
    await expect(onTrack(page, 'V2')).toHaveCount(v2 + 1);
    await expect(page.locator('[data-track="V2"]')).toHaveClass(/drop-target/);
    await page.mouse.up();
    await expect(page.locator('[data-track="V2"]')).not.toHaveClass(/drop-target/);
    await expect(clips(page)).toHaveCount(DEMO_CLIPS + 2);
    await expect(onTrack(page, 'V2')).toHaveCount(v2 + 1);
    await expect(onTrack(page, 'A1')).toHaveCount(a1 + 1);
    await page.getByTitle('Undo (Ctrl+Z)').click();
    await expect(clips(page)).toHaveCount(DEMO_CLIPS);
  });

  test('files dropped on the timeline are imported and placed one after another', async ({ page }) => {
    await page.goto('/');
    await expect(clips(page)).toHaveCount(DEMO_CLIPS);
    const a2 = await onTrack(page, 'A2').count();
    await dropFiles(page, await emptySpot(page, 'A2'), ['one.wav', 'two.wav']);
    await expect(onTrack(page, 'A2')).toHaveCount(a2 + 2);
    await expect(clips(page)).toHaveCount(DEMO_CLIPS + 2);
    const [one, two] = await Promise.all(
      ['one.wav', 'two.wav'].map((n) => onTrack(page, 'A2').filter({ hasText: n }).boundingBox()),
    );
    expect(Math.abs(two!.x - (one!.x + one!.width))).toBeLessThan(2);
    await expect(page.locator('.bin-card', { hasText: 'two.wav' })).toBeVisible();
  });

  test('files dropped anywhere else go into the bin', async ({ page }) => {
    await page.goto('/');
    await expect(clips(page)).toHaveCount(DEMO_CLIPS);
    const viewer = (await page.getByTestId('preview').boundingBox())!;
    const at = { x: viewer.x + viewer.width / 2, y: viewer.y + viewer.height / 2 };
    // The overlay shows while dragging over the app.
    await page.evaluate((at) => {
      const dt = new DataTransfer();
      dt.items.add(new File(['x'], 'x.wav'));
      document.elementFromPoint(at.x, at.y)!.dispatchEvent(
        new DragEvent('dragover', { dataTransfer: dt, clientX: at.x, clientY: at.y, bubbles: true, cancelable: true }),
      );
    }, at);
    await expect(page.getByTestId('file-drop')).toBeVisible();
    await dropFiles(page, at, ['binned.wav']);
    await expect(page.getByTestId('file-drop')).toBeHidden();
    await expect(page.locator('.bin-card', { hasText: 'binned.wav' })).toBeVisible();
    await expect(clips(page)).toHaveCount(DEMO_CLIPS);
  });
});

test('title style: text, position, background and presets, each one undo step', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop layout');
  await page.goto('/');
  await expect(clips(page)).toHaveCount(DEMO_CLIPS);
  const target = 48; // the opening title is fully in
  for (let i = 0; i < target; i++) await page.keyboard.press('ArrowRight');
  const title = page.locator('[data-track="V3"] [data-testid="clip"]').first();
  await title.click();
  // Share of near-black pixels in a band across the middle of the frame (bright sky in the demo).
  const darkMiddle = async () => {
    await expect(page.getByTestId('preview')).toHaveAttribute('data-rendered-frame', String(target), { timeout: 10_000 });
    return page.getByTestId('preview').evaluate((c: HTMLCanvasElement) => {
      const x = Math.round(c.width * 0.4);
      const d = c.getContext('2d')!.getImageData(x, Math.round(c.height * 0.48), Math.round(c.width * 0.2), Math.round(c.height * 0.04)).data;
      let dark = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] < 60) dark++;
      return dark / (d.length / 4);
    });
  };
  await expect.poll(darkMiddle, { timeout: 10_000 }).toBeLessThan(0.05); // once the video has decoded

  const text = page.locator('#clip-text');
  await text.fill('Hello\nthere');
  await text.blur();
  await expect(title).toContainText('Hello');
  await page.getByTestId('title-pos-middle-center').click();
  await page.getByTestId('title-bg-box').click();
  const opacity = page.getByTestId('title-backgroundOpacity');
  await opacity.fill('100');
  await opacity.blur();
  // A solid black box now sits in the middle of the frame.
  await expect.poll(darkMiddle).toBeGreaterThan(0.3);

  // A preset replaces the whole look (Impact: no background).
  await page.getByTestId('title-preset-impact').click();
  await expect(page.getByTestId('title-preset-impact')).toHaveClass(/on/);
  await expect(page.getByTestId('title-bg-none')).toHaveAttribute('aria-checked', 'true');

  // Undo: preset, opacity, box, position, text.
  const undo = page.getByTitle('Undo (Ctrl+Z)');
  await undo.click();
  await expect(page.getByTestId('title-bg-box')).toHaveAttribute('aria-checked', 'true');
  for (let i = 0; i < 3; i++) await undo.click();
  await expect.poll(darkMiddle).toBeLessThan(0.05);
  await expect(page.getByTestId('title-preset-classic')).toHaveClass(/on/);
  await expect(title).toContainText('Hello');
  await undo.click();
  await expect(title).toContainText('Big Buck Bunny');
});

test('Ctrl+Z undoes inspector edits while a slider or number box has focus; typing a number is one step', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop layout');
  await page.goto('/');
  await expect(clips(page)).toHaveCount(DEMO_CLIPS);
  await page.locator('[data-track="V3"] [data-testid="clip"]').first().click();
  const insp = page.getByTestId('inspector');

  // Drag the opacity slider with the mouse: focus stays on it.
  const slider = insp.getByTestId('attr-opacity');
  await slider.scrollIntoViewIfNeeded();
  const bb = (await slider.boundingBox())!;
  await page.mouse.move(bb.x + bb.width * 0.9, bb.y + bb.height / 2);
  await page.mouse.down();
  await page.mouse.move(bb.x + bb.width * 0.3, bb.y + bb.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(slider).toBeFocused();
  expect(Number(await slider.inputValue())).toBeLessThan(60);
  await page.keyboard.press('Control+z');
  await expect(slider).toHaveValue('100');
  await page.keyboard.press('Control+Shift+z');
  expect(Number(await slider.inputValue())).toBeLessThan(60);
  await page.keyboard.press('Control+z');

  // Typing "50" previews as you type and is a single undo step.
  const box = insp.getByLabel('Opacity (%)', { exact: true });
  await box.fill('5');
  await box.press('0');
  await box.press('Enter');
  await expect(slider).toHaveValue('50');
  await box.focus();
  await page.keyboard.press('Control+z');
  await expect(slider).toHaveValue('100');

  // Ctrl+Z before pressing Enter takes back the number being typed.
  await box.fill('30');
  await expect(slider).toHaveValue('30');
  await page.keyboard.press('Control+z');
  await expect(slider).toHaveValue('100');
  await box.blur();
  await expect(slider).toHaveValue('100');

  // Title style sliders too.
  const size = insp.getByTestId('title-size');
  await size.focus();
  await size.press('ArrowRight');
  await expect(size).toHaveValue('9');
  await page.keyboard.press('Control+z');
  await expect(size).toHaveValue('8.5');
});

test('the player holds still while the export dialog is open', async ({ page, isMobile }) => {
  test.skip(isMobile, 'same on every viewport');
  await page.goto('/');
  await expect(clips(page)).toHaveCount(DEMO_CLIPS);
  await page.getByTestId('export-open').click();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('l'); // play
  await page.waitForTimeout(300);
  await expect(timecode(page)).toHaveText('00:00:00:00');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.keyboard.press('ArrowRight');
  await expect(timecode(page)).toHaveText('00:00:00:01');
});

test.describe('focus (zoom and spotlight)', () => {
  test.skip(({ isMobile }) => isMobile, 'desktop layout');
  const preview = (page: Page) => page.getByTestId('preview');
  /** Sum of RGB over a small patch at a fraction of the frame. */
  const patch = (page: Page, fx: number, fy: number) =>
    preview(page).evaluate(
      (c: HTMLCanvasElement, [x, y]) => {
        const d = c.getContext('2d')!.getImageData(Math.round(c.width * x) - 4, Math.round(c.height * y) - 4, 8, 8).data;
        let sum = 0;
        for (let i = 0; i < d.length; i += 4) sum += d[i] + d[i + 1] + d[i + 2];
        return sum / 64;
      },
      [fx, fy],
    );
  const goTo = async (page: Page, f: number) => {
    // Jump along edit points, then step the rest.
    await page.keyboard.press('Home');
    const edits = EDITS.filter((e) => e > 0 && e <= f);
    for (let i = 0; i < edits.length; i++) await page.keyboard.press('ArrowDown');
    const from = edits.length ? edits[edits.length - 1] : 0;
    for (let i = from; i < f; i++) await page.keyboard.press('ArrowRight');
    await expect(timecode(page)).toHaveText(tcAt(f));
    await expect(preview(page)).toHaveAttribute('data-rendered-frame', String(f), { timeout: 10_000 });
  };

  test('a zoom near the frame edge stays inside the picture; its box edits the area', async ({ page }) => {
    await page.goto('/');
    await expect(clips(page)).toHaveCount(DEMO_CLIPS);
    const zoomClip = DEMO.clips.find((c) => c.kind === 'focus' && c.mode === 'zoom')!;
    const f = zoomClip.start + Math.round(zoomClip.duration / 2);
    await goTo(page, f);
    // Zoomed in on the top-right: no black bars at any corner.
    // (Polled: the first frames can draw before the video has loaded.)
    for (const [x, y] of [[0.02, 0.02], [0.98, 0.02], [0.02, 0.98], [0.98, 0.98]]) {
      await expect.poll(() => patch(page, x, y)).toBeGreaterThan(15);
    }
    const zoomed = await patch(page, 0.1, 0.1);

    // Selecting it shows the whole frame and the area box (with its zoom factor).
    const clip = page.locator('[data-track="V2"] [data-testid="clip"]').filter({ hasText: 'Zoom' });
    await clip.scrollIntoViewIfNeeded();
    await clip.click();
    await expect(page.getByTestId('inspector')).toContainText('Focus');
    const box = page.getByTestId('focus-box');
    await expect(box).toBeVisible();
    await expect(box).toContainText('2.4×');
    await expect.poll(async () => Math.abs((await patch(page, 0.1, 0.1)) - zoomed)).toBeGreaterThan(30);

    // Dragging the box past the bottom-left corner stops at the frame edge.
    const screen = (await preview(page).boundingBox())!;
    const b = (await box.boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(screen.x - 200, screen.y + screen.height + 200, { steps: 5 });
    await page.mouse.up();
    const after = (await box.boundingBox())!;
    expect(after.x).toBeGreaterThanOrEqual(screen.x - 1);
    expect(after.y + after.height).toBeLessThanOrEqual(screen.y + screen.height + 1);
    expect(Math.abs(after.x - screen.x)).toBeLessThan(3);
    expect(Math.abs(after.y + after.height - (screen.y + screen.height))).toBeLessThan(3);
    expect(Math.abs(after.width - b.width)).toBeLessThan(2); // moving doesn't resize

    // Resizing keeps the frame's shape for a zoom, and stays inside the frame.
    const br = (await page.getByTestId('focus-tr').boundingBox())!;
    await page.mouse.move(br.x + br.width / 2, br.y + br.height / 2);
    await page.mouse.down();
    await page.mouse.move(br.x + 2000, br.y - 2000, { steps: 5 });
    await page.mouse.up();
    const big = (await box.boundingBox())!;
    expect(big.width / big.height).toBeCloseTo(screen.width / screen.height, 1);
    expect(big.y).toBeGreaterThanOrEqual(screen.y - 1);

    // One undo step per drag.
    await page.keyboard.press('Control+z');
    const undone = (await box.boundingBox())!;
    expect(Math.abs(undone.width - after.width)).toBeLessThan(2);

    // Deselect: the zoom is back, still with no black corners.
    await page.keyboard.press('Escape');
    await expect(box).toHaveCount(0);
    await expect(preview(page)).toHaveAttribute('data-rendered-frame', String(f));
    for (const [x, y] of [[0.02, 0.02], [0.98, 0.98]]) {
      await expect.poll(() => patch(page, x, y)).toBeGreaterThan(15);
    }
  });

  test('add focus, switch it to spotlight: outside the area is dimmed', async ({ page }) => {
    await page.goto('/');
    await expect(clips(page)).toHaveCount(DEMO_CLIPS);
    // On the meadow, away from the demo's focus clips; measured past the ease-in.
    const f = 72;
    await goTo(page, f);
    await expect.poll(() => patch(page, 0.08, 0.1)).toBeGreaterThan(40); // video loaded
    const corner0 = await patch(page, 0.08, 0.1);
    const centre0 = await patch(page, 0.5, 0.5);

    for (let i = 0; i < 24; i++) await page.keyboard.press('ArrowLeft');
    await page.getByTestId('add-focus').click();
    await expect(clips(page)).toHaveCount(DEMO_CLIPS + 1);
    await expect(page.getByTestId('focus-box')).toBeVisible();
    await page.getByTestId('focus-mode-spotlight').click();
    await expect(page.getByTestId('focus-box')).toContainText('Spotlight');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('focus-box')).toHaveCount(0);
    for (let i = 0; i < 24; i++) await page.keyboard.press('ArrowRight');
    await expect(preview(page)).toHaveAttribute('data-rendered-frame', String(f));
    // The default area is the middle of the frame: the corner darkens, the middle doesn't.
    await expect.poll(() => patch(page, 0.08, 0.1)).toBeLessThan(corner0 * 0.6);
    expect(Math.abs((await patch(page, 0.5, 0.5)) - centre0)).toBeLessThan(centre0 * 0.2);
  });
});

test.describe('track and clip dragging fixes', () => {
  test.skip(({ isMobile }) => isMobile, 'mouse');

  test('a clip dragged to another track lets go on release', async ({ page }) => {
    await page.goto('/');
    await expect(clips(page)).toHaveCount(DEMO_CLIPS);
    await page.locator('[data-track="V2"]').getByTestId('track-curves').click(); // all rows on screen
    const spot = page.locator('[data-testid="clip"]').filter({ hasText: 'Spotlight' });
    await spot.scrollIntoViewIfNeeded();
    await spot.click();
    // Over an audio row, a video clip stays on the nearest video track (V1),
    // and the release lands off the clip: that used to leave the drag stuck.
    for (const [target, lands] of [['V3', 'V3'], ['A1', 'V1'], ['V2', 'V2']]) {
      const s = (await spot.boundingBox())!;
      const row = (await page.locator(`[data-track="${target}"] .tl-lane`).boundingBox())!;
      await page.mouse.move(s.x + s.width / 2, s.y + s.height / 2);
      await page.mouse.down();
      await page.mouse.move(s.x + s.width / 2, row.y + row.height / 2, { steps: 6 });
      await page.mouse.up();
      await expect(page.locator(`[data-track="${lands}"] [data-testid="clip"]`).filter({ hasText: 'Spotlight' })).toHaveCount(1);
      // Hovering over the clip after letting go doesn't drag it.
      const before = (await spot.boundingBox())!;
      await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2, { steps: 3 });
      await page.mouse.move(before.x + before.width / 2 + 150, before.y + before.height / 2, { steps: 4 });
      expect((await spot.boundingBox())!.x).toBeCloseTo(before.x, 0);
    }
    // Each move was one undo step.
    await page.keyboard.press('Control+z');
    await expect(page.locator('[data-track="V1"] [data-testid="clip"]').filter({ hasText: 'Spotlight' })).toHaveCount(1);
  });

  test('volume set on one clip stays when another clip is changed', async ({ page }) => {
    await page.goto('/');
    await expect(clips(page)).toHaveCount(DEMO_CLIPS);
    const pick = async (track: string, nth: number) => {
      const clip = page.locator(`[data-track="${track}"] [data-testid="clip"]`).nth(nth);
      await clip.scrollIntoViewIfNeeded();
      const b = (await clip.boundingBox())!;
      await clip.click({ position: { x: b.width / 2, y: b.height - 6 } });
      await expect(clip).toHaveClass(/selected/);
      return clip;
    };
    // (The volume readout is on the selected clip's line.)
    const volume = async (nth: number) => (await pick('A1', nth)).getByTestId('gain-hit').locator('title');
    const dragDown = async (track: string, nth: number) => {
      const clip = await pick(track, nth);
      const line = (await clip.getByTestId('gain-line').boundingBox())!;
      const x = line.x + line.width / 3;
      const y0 = line.y + line.height * (12 / 72);
      await page.mouse.move(x, y0);
      await page.mouse.down();
      await page.mouse.move(x, y0 + line.height * 0.2, { steps: 5 });
      await page.mouse.up();
      return clip.getByTestId('gain-hit').locator('title');
    };
    await expect(await dragDown('A1', 2)).toHaveText(/Volume -1\d\.\d dB/);
    await expect(await dragDown('A1', 3)).toHaveText(/Volume -1\d\.\d dB/);
    await expect(await volume(2)).toHaveText(/Volume -1\d\.\d dB/); // used to snap back to 0 dB
    // And each drag is its own undo step.
    await page.keyboard.press('Control+z');
    await expect(await volume(3)).toHaveText(/Volume \+?0\.0 dB/);
    await expect(await volume(2)).toHaveText(/Volume -1\d\.\d dB/);
  });

  test('tracks: insert from the track menu, drag to reorder', async ({ page }) => {
    await page.goto('/');
    await expect(clips(page)).toHaveCount(DEMO_CLIPS);
    const order = () => page.locator('.tl-row[data-track-id] .tl-badge').allInnerTexts();
    expect(await order()).toEqual(['V3', 'V2', 'V1', 'A1', 'A2', 'A3']);
    const titlesId = await page.locator('[data-track="V3"]').getAttribute('data-track-id');

    // Tap the V1 name: menu → Add track above. It becomes V2; V2 and V3 move up a number.
    await page.locator('[data-track="V1"]').getByTestId('track-name').click();
    const menu = page.getByTestId('track-menu');
    await expect(menu).toContainText('Video track V1');
    await menu.getByRole('menuitem', { name: 'Add track above' }).click();
    await expect(menu).toHaveCount(0);
    expect(await order()).toEqual(['V4', 'V3', 'V2', 'V1', 'A1', 'A2', 'A3']);
    await expect(page.locator('[data-track="V2"] [data-testid="clip"]')).toHaveCount(0); // the new, empty one
    await expect(page.locator('[data-track="V4"]')).toHaveAttribute('data-track-id', titlesId!);

    // Right-click an audio header: Add track below.
    await page.locator('[data-track="A1"] .tl-head').click({ button: 'right' });
    await menu.getByRole('menuitem', { name: 'Add track below' }).click();
    expect(await order()).toEqual(['V4', 'V3', 'V2', 'V1', 'A1', 'A2', 'A3', 'A4']);

    // Drag the titles track (V4) down below V1: it becomes V1 and keeps its clips.
    await page.locator('[data-track="V3"]').getByTestId('track-curves').click(); // close the demo's curves
    const name = page.locator('[data-track="V4"]').getByTestId('track-name');
    await name.scrollIntoViewIfNeeded();
    const from = (await name.boundingBox())!;
    const v1 = (await page.locator('[data-track="V1"]').boundingBox())!;
    await page.mouse.move(from.x + 10, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(from.x + 10, v1.y + v1.height * 0.8, { steps: 8 });
    await expect(page.locator('.tl-row.track-drop-below')).toHaveCount(1);
    await page.mouse.up();
    await expect(page.locator('[data-track="V1"]')).toHaveAttribute('data-track-id', titlesId!);
    await expect(page.locator('[data-track="V1"] [data-testid="clip"]')).toHaveCount(2);
    expect(await order()).toEqual(['V4', 'V3', 'V2', 'V1', 'A1', 'A2', 'A3', 'A4']);
    // A video track can't be dropped among the audio tracks.
    await page.keyboard.press('Control+z');
    await expect(page.locator('[data-track="V4"]')).toHaveAttribute('data-track-id', titlesId!);
  });
});
