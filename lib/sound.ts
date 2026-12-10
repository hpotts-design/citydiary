'use client';

import { useSyncExternalStore } from 'react';

// Subtle interface sounds, synthesized with the Web Audio API (no audio
// files). The audio context is created on the first sound after a click or
// key press, so nothing plays before the user interacts. Muting is saved in
// localStorage.

const STORAGE_KEY = 'citydiary:muted';
let ctx: AudioContext | null = null;
let muted = false;
const listeners = new Set<() => void>();

if (typeof window !== 'undefined') {
  muted = window.localStorage.getItem(STORAGE_KEY) === '1';
}

function audio(allowCreate: boolean): AudioContext | null {
  if (muted || typeof window === 'undefined') return null;
  if (!ctx) {
    if (!allowCreate) return null;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

interface Note {
  freq: number;
  /** Seconds after the sound starts. */
  at?: number;
  dur?: number;
  type?: OscillatorType;
  gain?: number;
  /** Glide to this frequency over the note. */
  to?: number;
}

function play(notes: Note[], allowCreate = true): void {
  const ac = audio(allowCreate);
  if (!ac) return;
  const now = ac.currentTime + 0.01;
  for (const { freq, at = 0, dur = 0.12, type = 'sine', gain = 0.06, to } of notes) {
    const osc = ac.createOscillator();
    const amp = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + at);
    if (to) osc.frequency.exponentialRampToValueAtTime(to, now + at + dur);
    amp.gain.setValueAtTime(0, now + at);
    amp.gain.linearRampToValueAtTime(gain, now + at + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + at + dur);
    osc.connect(amp).connect(ac.destination);
    osc.start(now + at);
    osc.stop(now + at + dur + 0.02);
  }
}

export const sounds = {
  /** Buttons, chips, tabs. */
  click: () => play([{ freq: 1250, dur: 0.035, type: 'triangle', gain: 0.035 }]),
  /** Selecting a spot on the map. */
  select: () => play([{ freq: 660, to: 990, dur: 0.09, gain: 0.045 }]),
  /** Picking a side in a comparison. */
  choose: () => play([{ freq: 520, dur: 0.06, type: 'triangle', gain: 0.045 }, { freq: 780, at: 0.05, dur: 0.07, type: 'triangle', gain: 0.04 }]),
  /** Saved: a spot ranked, a memory added. */
  chime: () =>
    play([
      { freq: 784, dur: 0.18, gain: 0.05 },
      { freq: 1046.5, at: 0.09, dur: 0.22, gain: 0.045 },
      { freq: 1568, at: 0.18, dur: 0.3, gain: 0.03 },
    ]),
  /** Removed or deleted. */
  remove: () => play([{ freq: 520, to: 260, dur: 0.16, type: 'triangle', gain: 0.045 }]),
  /** Someone else changed something (Realtime). Only plays once audio is unlocked. */
  ping: () => play([{ freq: 1320, dur: 0.08, gain: 0.03 }, { freq: 1760, at: 0.07, dur: 0.12, gain: 0.025 }], false),
};

export function setMuted(next: boolean): void {
  muted = next;
  window.localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
  if (next && ctx) void ctx.suspend();
  listeners.forEach((fn) => fn());
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useMuted(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => muted,
    () => false,
  );
}
