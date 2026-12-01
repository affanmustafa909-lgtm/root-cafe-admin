/** Kitchen new-order alert via Web Audio (no asset file). Browsers need a user gesture first. */

const STORAGE_KEY = 'roots.orderAlertVolume';
/** Default high so kitchen staff hear new orders without digging into settings. */
export const DEFAULT_ORDER_ALERT_VOLUME = 90;
export const ORDER_ALERT_VOLUME_EVENT = 'roots:order-alert-volume';

let ctx: AudioContext | null = null;
let unlocked = false;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AC =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  return ctx;
}

export function getOrderAlertVolume(): number {
  if (typeof window === 'undefined') return DEFAULT_ORDER_ALERT_VOLUME;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null || raw === '') return DEFAULT_ORDER_ALERT_VOLUME;
    const n = Number(raw);
    if (!Number.isFinite(n)) return DEFAULT_ORDER_ALERT_VOLUME;
    return Math.min(100, Math.max(0, Math.round(n)));
  } catch {
    return DEFAULT_ORDER_ALERT_VOLUME;
  }
}

export function setOrderAlertVolume(volume: number) {
  const next = Math.min(100, Math.max(0, Math.round(volume)));
  try {
    window.localStorage.setItem(STORAGE_KEY, String(next));
  } catch {
    /* private mode / blocked storage */
  }
  window.dispatchEvent(
    new CustomEvent(ORDER_ALERT_VOLUME_EVENT, { detail: next }),
  );
  return next;
}

/** Call once after any click/keydown so later alerts can play without a gesture. */
export function unlockOrderAlertSound() {
  const audio = getCtx();
  if (!audio) return;
  if (audio.state === 'suspended') {
    void audio.resume().then(() => {
      unlocked = true;
    });
  } else {
    unlocked = true;
  }
}

export function ensureOrderAlertSoundUnlocked() {
  if (unlocked) return;
  const unlock = () => {
    unlockOrderAlertSound();
    window.removeEventListener('pointerdown', unlock);
    window.removeEventListener('keydown', unlock);
  };
  window.addEventListener('pointerdown', unlock, { once: true });
  window.addEventListener('keydown', unlock, { once: true });
}

function beep(
  audio: AudioContext,
  frequency: number,
  start: number,
  duration: number,
  gainPeak: number,
  type: OscillatorType = 'square',
) {
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(
    Math.max(0.0001, gainPeak),
    start + 0.015,
  );
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

/**
 * Loud multi-pulse kitchen alert. Peak level scales with saved volume (0–100).
 * Designed to cut through café noise better than a soft sine chime.
 */
export function playOrderAlertSound() {
  const volumePct = getOrderAlertVolume();
  if (volumePct <= 0) return;

  const audio = getCtx();
  if (!audio) return;

  const run = () => {
    const master = Math.min(1, (volumePct / 100) * 0.95);
    const t0 = audio.currentTime;
    // Three rising pulses — attention-grabbing, still short.
    const pulses = [
      { at: 0, freqs: [740, 988] as const },
      { at: 0.32, freqs: [880, 1175] as const },
      { at: 0.64, freqs: [988, 1319] as const },
    ];
    for (const pulse of pulses) {
      const start = t0 + pulse.at;
      beep(audio, pulse.freqs[0], start, 0.18, master * 0.72, 'square');
      beep(audio, pulse.freqs[1], start + 0.04, 0.22, master * 0.55, 'sawtooth');
    }
  };

  if (audio.state === 'suspended') {
    void audio
      .resume()
      .then(() => {
        unlocked = true;
        run();
      })
      .catch(() => undefined);
  } else {
    unlocked = true;
    run();
  }
}
