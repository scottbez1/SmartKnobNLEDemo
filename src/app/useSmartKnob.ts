// React glue between the editor, the player and a SmartKnob.

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Player } from '../engine/player.ts';
import { SmartKnobClient } from '../smartknob/client.ts';
import { KnobController, type KnobContext } from '../smartknob/controller.ts';
import type { KnobMode } from '../smartknob/modes.ts';
import { connectWebSerial, webSerialAvailable, type KnobConnection } from '../smartknob/webserial.ts';

export type KnobStatus = 'unavailable' | 'disconnected' | 'connecting' | 'connected';

export interface KnobView {
  status: KnobStatus;
  mode: KnobMode;
  speed: number;
  connect(): Promise<void>;
  disconnect(): void;
}

export function useSmartKnob(player: Player, ctx: KnobContext, onMessage: (msg: string) => void): KnobView {
  const [status, setStatus] = useState<KnobStatus>(webSerialAvailable() ? 'disconnected' : 'unavailable');
  const [mode, setMode] = useState<KnobMode>('scroll');
  const [speed, setSpeed] = useState(0);

  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;
  const connRef = useRef<KnobConnection | null>(null);

  const parts = useRef<{ client: SmartKnobClient; controller: KnobController } | null>(null);
  if (!parts.current) {
    const controller: KnobController = new KnobController(
      (config) => client.sendConfig(config),
      {
        seek(frame) {
          if (player.getState().playing) player.pause();
          player.seek(frame);
        },
        shuttle(s) {
          if (s === 0) {
            if (player.getState().playing) player.pause();
          } else player.setShuttle(s);
          setSpeed(s);
        },
      },
    );
    const client: SmartKnobClient = new SmartKnobClient({
      onState(state) {
        controller.onState(state, ctxRef.current);
        setMode(controller.mode);
      },
      onLog(msg) {
        console.debug('[SmartKnob]', msg);
      },
    });
    parts.current = { client, controller };
  }
  const { client, controller } = parts.current;

  // Keep the knob in sync with zoom, edits and seeks made in the UI.
  useEffect(() => {
    if (status === 'connected') controller.update(ctx);
  }, [status, controller, ctx]);

  const connect = useCallback(async () => {
    setStatus('connecting');
    try {
      connRef.current = await connectWebSerial(client, (err) => {
        connRef.current = null;
        setStatus('disconnected');
        setSpeed(0);
        if (err) onMessage(`SmartKnob disconnected: ${err.message}`);
      });
      controller.start(ctxRef.current);
      setMode(controller.mode);
      client.requestState();
      setStatus('connected');
    } catch (e) {
      setStatus('disconnected');
      const err = e as DOMException;
      if (err.name === 'NotFoundError') return; // user closed the picker
      if (err.name === 'SecurityError') {
        onMessage('This page is not allowed to use serial ports here. Open the editor in its own browser tab.');
      } else onMessage(`Couldn't connect to the SmartKnob: ${err.message}`);
    }
  }, [client, controller, onMessage]);

  const disconnect = useCallback(() => {
    void connRef.current?.close();
  }, []);

  return { status, mode, speed, connect, disconnect };
}
