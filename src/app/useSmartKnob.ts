// React glue between the editor, the player and a SmartKnob.

import { useCallback, useEffect, useRef, useState } from 'react';
import type { Player } from '../engine/player.ts';
import { SmartKnobClient } from '../smartknob/client.ts';
import { KnobController, type KnobContext } from '../smartknob/controller.ts';
import type { KnobMode } from '../smartknob/modes.ts';
import { connectWebSerial, webSerialAvailable, type KnobConnection } from '../smartknob/webserial.ts';

export type KnobStatus = 'unavailable' | 'disconnected' | 'connecting' | 'connected';

/** Latest raw reading from the knob, for drawing the dial. */
export interface KnobReading {
  position: number;
  sub: number;
  /** Detent width in radians from the config in effect. */
  width: number;
  at: number;
}

export interface KnobView {
  status: KnobStatus;
  mode: KnobMode;
  speed: number;
  /** Updated on every state message (read it in an animation frame, not render). */
  reading: { current: KnobReading | null };
  connect(): Promise<void>;
  disconnect(): void;
  /** Switch modes from the UI (same as pressing the knob). */
  selectMode(mode: KnobMode): void;
}

export function useSmartKnob(player: Player, ctx: KnobContext, onMessage: (msg: string) => void): KnobView {
  const [status, setStatus] = useState<KnobStatus>(webSerialAvailable() ? 'disconnected' : 'unavailable');
  const [mode, setMode] = useState<KnobMode>('scroll');
  const [speed, setSpeed] = useState(0);

  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;
  const connRef = useRef<KnobConnection | null>(null);
  const reading = useRef<KnobReading | null>(null);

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
        reading.current = {
          position: state.currentPosition ?? 0,
          sub: state.subPositionUnit ?? 0,
          width: state.config?.positionWidthRadians ?? 0,
          at: performance.now(),
        };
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
  // Playback state is read from the player itself: the knob may have changed
  // it since this render, and a stale value would look like an editor change.
  useEffect(() => {
    if (status !== 'connected') return;
    const live = player.getState();
    controller.update({ ...ctx, playing: live.playing, speed: live.playing ? live.speed : 0 });
    setMode(controller.mode);
    setSpeed(controller.speed);
  }, [status, controller, ctx, player]);

  const connect = useCallback(async () => {
    setStatus('connecting');
    try {
      connRef.current = await connectWebSerial(client, (err) => {
        connRef.current = null;
        setStatus('disconnected');
        setSpeed(0);
        if (err) onMessage(`SmartKnob disconnected: ${err.message}`);
      });
      reading.current = null;
      controller.start(ctxRef.current); // always starts in Scroll mode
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

  const selectMode = useCallback(
    (m: KnobMode) => {
      if (status !== 'connected' || m === controller.mode) return;
      controller.setMode(m, ctxRef.current);
      setMode(m);
      setSpeed(0);
    },
    [status, controller],
  );

  return { status, mode, speed, reading, connect, disconnect, selectMode };
}
