// SmartKnob serial framing: protobuf || CRC32(LE) -> COBS -> 0x00 delimiter.

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();

/** Standard CRC-32 (IEEE 802.3, as used by zlib). */
export function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** COBS-encode `data`. The result contains no 0x00 bytes and no trailing delimiter. */
export function cobsEncode(data: Uint8Array): Uint8Array {
  const out = new Uint8Array(data.length + Math.ceil(data.length / 254) + 1);
  let codeIdx = 0;
  let code = 1;
  let o = 1;
  for (let i = 0; i < data.length; i++) {
    if (data[i] === 0) {
      out[codeIdx] = code;
      codeIdx = o++;
      code = 1;
    } else {
      out[o++] = data[i];
      code++;
      if (code === 0xff) {
        out[codeIdx] = code;
        codeIdx = o++;
        code = 1;
      }
    }
  }
  out[codeIdx] = code;
  return out.slice(0, o);
}

/** COBS-decode one frame (without delimiter). Returns null if malformed. */
export function cobsDecode(data: Uint8Array): Uint8Array | null {
  const out = new Uint8Array(data.length);
  let o = 0;
  let i = 0;
  while (i < data.length) {
    const code = data[i++];
    if (code === 0) return null;
    const end = i + code - 1;
    if (end > data.length) return null;
    while (i < end) out[o++] = data[i++];
    if (code !== 0xff && i < data.length) out[o++] = 0;
  }
  return out.slice(0, o);
}

/** Build a full wire packet (including trailing 0x00) from a protobuf payload. */
export function encodePacket(payload: Uint8Array): Uint8Array {
  const withCrc = new Uint8Array(payload.length + 4);
  withCrc.set(payload, 0);
  new DataView(withCrc.buffer).setUint32(payload.length, crc32(payload), true);
  const enc = cobsEncode(withCrc);
  const out = new Uint8Array(enc.length + 1);
  out.set(enc, 0);
  return out; // last byte is already 0
}

/**
 * Accumulates raw serial bytes and yields verified protobuf payloads.
 * Frames that are too short, malformed, or fail the CRC are dropped.
 */
export class PacketReader {
  private buf: number[] = [];
  dropped = 0;

  push(chunk: Uint8Array): Uint8Array[] {
    const packets: Uint8Array[] = [];
    for (const b of chunk) {
      if (b !== 0) {
        this.buf.push(b);
        continue;
      }
      const frame = Uint8Array.from(this.buf);
      this.buf = [];
      if (frame.length === 0) continue;
      const dec = cobsDecode(frame);
      if (!dec || dec.length <= 4) {
        this.dropped++;
        continue;
      }
      const payload = dec.subarray(0, dec.length - 4);
      const crc = new DataView(dec.buffer, dec.byteOffset).getUint32(dec.length - 4, true);
      if (crc !== crc32(payload)) {
        this.dropped++;
        continue;
      }
      packets.push(payload.slice());
    }
    return packets;
  }
}
