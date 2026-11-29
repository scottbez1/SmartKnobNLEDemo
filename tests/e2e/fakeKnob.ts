// A simulated SmartKnob for end-to-end tests: a mocked Web Serial port in the
// page, with firmware behavior implemented on the test side.

import type { Page } from '@playwright/test';
import { PB } from '../../src/smartknob/proto/smartknob.js';
import { encodePacket, PacketReader } from '../../src/smartknob/framing.ts';

/** Installs a fake `navigator.serial` whose port forwards bytes to the test. */
export const MOCK_SERIAL_SCRIPT = `(() => {
  let ctrl = null;
  const port = {
    readable: null,
    writable: null,
    async open() {
      this.readable = new ReadableStream({ start(c) { ctrl = c; } });
      this.writable = new WritableStream({ write(chunk) { window.__skHostWrite(Array.from(chunk)); } });
    },
    async close() {},
    addEventListener() {},
    removeEventListener() {},
    getInfo() { return { usbVendorId: 0x303a, usbProductId: 0x1001 }; },
  };
  Object.defineProperty(navigator, 'serial', {
    configurable: true,
    value: { requestPort: async () => port, getPorts: async () => [port], addEventListener() {}, removeEventListener() {} },
  });
  window.__skPush = (arr) => ctrl && ctrl.enqueue(new Uint8Array(arr));
})();`;

export class FakeKnob {
  config: PB.ISmartKnobConfig = {};
  position = 0;
  sub = 0;
  pressNonce = 7;
  received: PB.ToSmartknob[] = [];
  private prevConfig: PB.ISmartKnobConfig = {};
  private lastNonce: number | null = null;
  private reader = new PacketReader();
  private page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  static async install(page: Page): Promise<FakeKnob> {
    const knob = new FakeKnob(page);
    await page.exposeFunction('__skHostWrite', (arr: number[]) => knob.onHostBytes(Uint8Array.from(arr)));
    await page.addInitScript(MOCK_SERIAL_SCRIPT);
    return knob;
  }

  get configs(): PB.ISmartKnobConfig[] {
    return this.received.filter((m) => m.smartknobConfig).map((m) => m.smartknobConfig!);
  }

  private async onHostBytes(bytes: Uint8Array): Promise<void> {
    for (const payload of this.reader.push(bytes)) {
      const msg = PB.ToSmartknob.decode(payload);
      await this.push({ ack: { nonce: msg.nonce } });
      if (msg.nonce === this.lastNonce) continue; // firmware ignores repeats
      this.lastNonce = msg.nonce;
      this.received.push(msg);
      if (msg.smartknobConfig) this.applyConfig(msg.smartknobConfig);
      await this.sendState();
    }
  }

  /** Mirrors the firmware: position only applies when it changed vs the previous config. */
  private applyConfig(c: PB.ISmartKnobConfig): void {
    const prev = this.prevConfig;
    if (c.position !== prev.position || c.subPositionUnit !== prev.subPositionUnit || c.positionNonce !== prev.positionNonce) {
      this.position = c.position ?? 0;
      this.sub = c.subPositionUnit ?? 0;
    }
    this.prevConfig = c;
    this.config = c;
  }

  async sendState(): Promise<void> {
    await this.push({
      smartknobState: {
        currentPosition: this.position,
        subPositionUnit: this.sub,
        config: this.config,
        pressNonce: this.pressNonce,
      },
    });
  }

  async turnTo(position: number, sub = 0): Promise<void> {
    this.position = position;
    this.sub = sub;
    await this.sendState();
  }

  async press(): Promise<void> {
    this.pressNonce = (this.pressNonce + 1) % 256;
    await this.sendState();
  }

  private async push(msg: PB.IFromSmartKnob): Promise<void> {
    const bytes = encodePacket(PB.FromSmartKnob.encode({ protocolVersion: 1, ...msg }).finish());
    await this.page.evaluate((arr) => (window as unknown as { __skPush(a: number[]): void }).__skPush(arr), Array.from(bytes));
  }
}
