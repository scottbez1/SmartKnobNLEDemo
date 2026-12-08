import { expect, test, type Page } from '@playwright/test';
import { FakeKnob } from './fakeKnob.ts';
import { demoProject } from '../../src/demo.ts';
import { editPoints, totalFrames } from '../../src/core/timeline.ts';

test.skip(({ isMobile }) => isMobile, 'Web Serial is a desktop feature');

const FPS = 24;
// Edit points in the demo project (clip edges on all tracks, start and last frame).
const DEMO = demoProject();
const DEMO_EDITS = editPoints(DEMO).map((f) => Math.min(f, totalFrames(DEMO) - 1));

async function playheadFrame(page: Page): Promise<number> {
  const [hh, mm, ss, ff] = (await page.getByTestId('timecode').innerText()).split(':').map(Number);
  return ((hh * 60 + mm) * 60 + ss) * FPS + ff;
}

async function connect(page: Page): Promise<FakeKnob> {
  const knob = await FakeKnob.install(page);
  await page.goto('/');
  await page.getByTestId('knob-connect').click();
  await expect(page.getByTestId('knob-mode')).toHaveAttribute('data-mode', 'scroll');
  await expect.poll(() => knob.config.text).toBe('SKDEMO_Scroll');
  return knob;
}

test('connects and sends the Scroll config with edit-point detents', async ({ page }) => {
  const knob = await connect(page);
  expect(knob.config.detentPositions?.length).toBe(5);
  expect(knob.config.ledHue).toBe(0);
  expect(knob.config.minPosition).toBe(0);
  expect(knob.config.maxPosition).toBeGreaterThan(0);
});

test('Scroll mode: turning moves the playhead and detents land on edit points', async ({ page }) => {
  const knob = await connect(page);
  const detents = knob.config.detentPositions!;
  const target = detents.find((d) => d > 0)!;
  await knob.turnTo(target);
  await expect.poll(() => playheadFrame(page)).toBeGreaterThan(0);
  expect(DEMO_EDITS).toContain(await playheadFrame(page));
  // Detents follow the knob: near the far end, a different nearest five are sent.
  const before = JSON.stringify(knob.config.detentPositions);
  await knob.turnTo(knob.config.maxPosition! - 1, 0.2);
  await expect.poll(() => JSON.stringify(knob.config.detentPositions)).not.toBe(before);
});

test('press cycles modes and Frames mode steps one frame per position', async ({ page }) => {
  const knob = await connect(page);
  await knob.press();
  await expect(page.getByTestId('knob-mode')).toHaveAttribute('data-mode', 'frames');
  await expect.poll(() => knob.config.text).toBe('SKDEMO_Frames');
  expect(knob.config.ledHue).toBe(85);
  await knob.turnTo(50);
  await expect.poll(() => playheadFrame(page)).toBe(50);
  await knob.turnTo(51);
  await expect.poll(() => playheadFrame(page)).toBe(51);

  // Seeking in the UI moves the knob to match.
  const ruler = page.getByTestId('ruler');
  const box = (await ruler.boundingBox())!;
  await ruler.click({ position: { x: box.width * 0.3, y: 10 } });
  const uiFrame = await playheadFrame(page);
  await expect.poll(() => knob.position).toBe(uiFrame);

  await knob.press();
  await expect(page.getByTestId('knob-mode')).toHaveAttribute('data-mode', 'speed');
  await knob.press();
  await expect(page.getByTestId('knob-mode')).toHaveAttribute('data-mode', 'scroll');
});

test('Speed mode shuttles forward and backward, and stops at 0', async ({ page }) => {
  const knob = await connect(page);
  await knob.press();
  // The knob must have the new mode's config before its states count.
  await expect.poll(() => knob.config.text).toBe('SKDEMO_Frames');
  await knob.turnTo(150);
  await expect.poll(() => playheadFrame(page)).toBe(150);
  await knob.press();
  await expect.poll(() => knob.config.text).toBe('SKDEMO_Speed');
  expect(knob.config.minPosition).toBe(-6);
  expect(knob.config.maxPosition).toBe(6);

  await knob.turnTo(2); // 2x forward
  await expect(page.getByTestId('knob-mode')).toContainText('2×');
  await expect.poll(() => playheadFrame(page)).toBeGreaterThan(160);
  await knob.turnTo(0);
  const stopped = await playheadFrame(page);
  await page.waitForTimeout(200);
  expect(await playheadFrame(page)).toBe(stopped);

  await knob.turnTo(-2); // 2x reverse
  await expect.poll(() => playheadFrame(page)).toBeLessThan(stopped - 5);
  await knob.turnTo(0);
});

test('knob panel: connect, starts in Scroll, click a mode to switch, live readout', async ({ page }) => {
  const knob = await FakeKnob.install(page);
  await page.goto('/');
  await expect(page.getByTestId('knob-panel-status')).toHaveText('Not connected');
  await page.getByTestId('knob-panel-connect').click();
  await expect(page.getByTestId('knob-panel-status')).toHaveText('Connected');
  await expect(page.getByTestId('knob-mode-scroll')).toHaveClass(/active/);
  await expect.poll(() => knob.config.text).toBe('SKDEMO_Scroll');
  // Click Frames in the panel: the knob gets the Frames config.
  await page.getByTestId('knob-mode-frames').click();
  await expect(page.getByTestId('knob-mode-frames')).toHaveClass(/active/);
  await expect.poll(() => knob.config.text).toBe('SKDEMO_Frames');
  await knob.turnTo(30);
  await expect(page.getByTestId('knob-readout')).toHaveText('00:00:01:06');
  await page.getByTestId('knob-mode-speed').click();
  await expect.poll(() => knob.config.text).toBe('SKDEMO_Speed');
  await expect(page.getByTestId('knob-readout')).toHaveText('Stopped');
});

test('a parked playhead on a cut highlights the clip edges there', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('clip').first()).toBeVisible();
  await page.keyboard.press('Home');
  await expect(page.locator('.clip.hot-in, .clip.hot-out')).not.toHaveCount(0); // timeline start
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.clip.hot-in, .clip.hot-out')).toHaveCount(0);
  // Jump to the next edit point: edges at that frame light up.
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('.clip.hot-in, .clip.hot-out')).not.toHaveCount(0);
});

test("a track's magnet toggle adds or removes its clip edges from the knob's Scroll detents", async ({ page }) => {
  const knob = await connect(page);
  // Turn every track's magnet off: only the timeline start and end remain.
  const toggles = page.getByTestId('track-snap');
  const n = await toggles.count();
  for (let i = 0; i < n; i++) {
    await toggles.nth(i).scrollIntoViewIfNeeded();
    await toggles.nth(i).click();
  }
  await expect.poll(() => knob.config.detentPositions?.length).toBe(2);
  expect(knob.config.detentPositions![0]).toBe(0);
  // Turn V1 back on: its picture cuts become detents again.
  const v1 = page.locator('[data-track="V1"]').getByTestId('track-snap');
  await v1.scrollIntoViewIfNeeded();
  await v1.click();
  await expect.poll(() => knob.config.detentPositions?.length).toBe(5);
});

test('starting playback in the editor switches the knob to Speed mode at that speed', async ({ page }) => {
  const knob = await connect(page);
  await page.getByTestId('play').click();
  await expect(page.getByTestId('knob-mode')).toHaveAttribute('data-mode', 'speed');
  await expect.poll(() => knob.config.text).toBe('SKDEMO_Speed');
  expect(knob.config.position).toBe(1); // one detent forward = 1×
  // Still playing at normal speed (the knob's echo doesn't change it).
  const f0 = await playheadFrame(page);
  await expect.poll(() => playheadFrame(page)).toBeGreaterThan(f0 + 5);
  // L again: 2×, and the knob follows.
  await page.keyboard.press('l');
  await expect.poll(() => knob.config.position).toBe(2);
  // Turning the knob takes over from there.
  await knob.turnTo(-1);
  await expect(page.getByTestId('knob-mode')).toContainText('-1×');
  // Stopping in the editor puts the knob back in the middle.
  await page.keyboard.press('k');
  await expect.poll(() => knob.config.position).toBe(0);
  await expect(page.getByTestId('knob-mode')).toHaveAttribute('data-mode', 'speed');
});
