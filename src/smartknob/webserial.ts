// Web Serial transport for the SmartKnob.

import { BAUD, USB_FILTERS, type SmartKnobClient } from './client.ts';

export interface KnobConnection {
  close(): Promise<void>;
}

export function webSerialAvailable(): boolean {
  return typeof navigator !== 'undefined' && 'serial' in navigator && !!navigator.serial;
}

/**
 * Ask the user to pick a SmartKnob, open it, and pump bytes through `client`
 * until the port closes. `onClose` gets an error if the port failed.
 */
export async function connectWebSerial(
  client: SmartKnobClient,
  onClose: (error?: Error) => void,
): Promise<KnobConnection> {
  const port = await navigator.serial.requestPort({ filters: USB_FILTERS });
  await port.open({ baudRate: BAUD });
  if (!port.readable || !port.writable) {
    await port.close().catch(() => undefined);
    throw new Error('The serial port opened without a readable or writable stream.');
  }

  const writer = port.writable.getWriter();
  const reader = port.readable.getReader();
  let closed = false;

  const finish = async (error?: Error) => {
    if (closed) return;
    closed = true;
    client.setWriter(null);
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
    writer.releaseLock();
    await port.close().catch(() => undefined);
    onClose(error);
  };

  // Any 0x00 switches the firmware from its plaintext protocol to protobuf.
  await writer.write(new Uint8Array(8));
  client.setWriter((bytes) => {
    writer.write(bytes).catch((e: Error) => void finish(e));
  });

  port.addEventListener('disconnect', () => void finish(new Error('The SmartKnob was disconnected.')));

  void (async () => {
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        if (value) client.receive(value);
      }
      await finish();
    } catch (e) {
      await finish(e as Error);
    }
  })();

  return { close: () => finish() };
}
