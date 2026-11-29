// SmartKnob protocol client: reliable, ordered config delivery and state
// decoding. Ported from smartknobjs-core (scottbez1/smartknob, Apache-2.0),
// using this repo's framing and generated protobuf code.

import { PB } from './proto/smartknob.js';
import { encodePacket, PacketReader } from './framing.ts';

export const PROTOCOL_VERSION = 1;
export const BAUD = 921600;
export const USB_FILTERS = [
  { usbVendorId: 0x1a86, usbProductId: 0x7523 }, // CH340
  { usbVendorId: 0x303a, usbProductId: 0x1001 }, // ESP32-S3
];

const RETRY_MS = 250;
const MAX_QUEUE = 10;

export type SmartKnobState = PB.ISmartKnobState;
export type SmartKnobConfig = PB.ISmartKnobConfig;

export interface ClientEvents {
  onState(state: SmartKnobState): void;
  onLog?(msg: string): void;
}

interface Pending {
  nonce: number;
  payload: Uint8Array;
}

export class SmartKnobClient {
  private reader = new PacketReader();
  private queue: Pending[] = [];
  private nonce = (Math.random() * 0xffffffff) >>> 0;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private write: ((bytes: Uint8Array) => void) | null = null;
  private events: ClientEvents;
  /** Counters, useful for diagnostics. `badPackets` counts undecodable or wrong-version messages. */
  stats = { sent: 0, retries: 0, acks: 0, dropped: 0, badPackets: 0 };

  /** Frames dropped for bad framing or CRC. */
  get badFrames(): number {
    return this.reader.dropped;
  }

  constructor(events: ClientEvents) {
    this.events = events;
  }

  /** Start sending through `write`. Pass null when the port closes. */
  setWriter(write: ((bytes: Uint8Array) => void) | null): void {
    this.write = write;
    if (!write) {
      this.queue.length = 0;
      this.clearRetry();
    } else this.service();
  }

  sendConfig(config: SmartKnobConfig): void {
    this.enqueue({ smartknobConfig: config });
  }

  requestState(): void {
    this.enqueue({ requestState: {} });
  }

  /** Feed raw bytes read from the port. */
  receive(bytes: Uint8Array): void {
    for (const payload of this.reader.push(bytes)) {
      let msg: PB.FromSmartKnob;
      try {
        msg = PB.FromSmartKnob.decode(payload);
      } catch {
        this.stats.badPackets++;
        continue;
      }
      if (msg.protocolVersion !== PROTOCOL_VERSION) {
        this.stats.badPackets++;
        continue;
      }
      if (msg.payload === 'ack' && msg.ack) this.handleAck(msg.ack.nonce ?? 0);
      else if (msg.payload === 'log' && msg.log) this.events.onLog?.(msg.log.msg ?? '');
      else if (msg.payload === 'smartknobState' && msg.smartknobState) this.events.onState(msg.smartknobState);
    }
  }

  private enqueue(body: Omit<PB.IToSmartknob, 'protocolVersion' | 'nonce'>): void {
    if (!this.write) return;
    this.nonce = (this.nonce + 1) >>> 0;
    const payload = PB.ToSmartknob.encode({ ...body, protocolVersion: PROTOCOL_VERSION, nonce: this.nonce }).finish();
    if (this.queue.length > MAX_QUEUE) {
      this.stats.dropped += this.queue.length;
      this.queue.length = 0;
      this.clearRetry();
    }
    this.queue.push({ nonce: this.nonce, payload });
    this.service();
  }

  private handleAck(nonce: number): void {
    this.stats.acks++;
    if (this.queue[0]?.nonce !== nonce) return;
    this.clearRetry();
    this.queue.shift();
    this.service();
  }

  private service(): void {
    if (!this.write || this.retry || this.queue.length === 0) return;
    const head = this.queue[0];
    this.retry = setTimeout(() => {
      this.retry = null;
      this.stats.retries++;
      this.service();
    }, RETRY_MS);
    this.stats.sent++;
    this.write(encodePacket(head.payload));
  }

  private clearRetry(): void {
    if (this.retry) clearTimeout(this.retry);
    this.retry = null;
  }

  dispose(): void {
    this.setWriter(null);
  }
}
