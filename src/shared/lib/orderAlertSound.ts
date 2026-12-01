/** Kitchen new-order alert via Web Audio (no asset file). Browsers need a user gesture first. */

const VOLUME_KEY = 'roots.orderAlertVolume';
const TONE_KEY = 'roots.orderAlertTone';

/** Default high so kitchen staff hear new orders without digging into settings. */
export const DEFAULT_ORDER_ALERT_VOLUME = 90;
export const DEFAULT_ORDER_ALERT_TONE = 'kitchen' as const;
export const ORDER_ALERT_VOLUME_EVENT = 'roots:order-alert-volume';
export const ORDER_ALERT_TONE_EVENT = 'roots:order-alert-tone';

export const ORDER_ALERT_TONES = [
  {
    id: 'kitchen',
    label: 'Kitchen pulse',
    description: 'Loud rising pulses — cuts through café noise',
  },
  {
    id: 'chime',
    label: 'Soft chime',
    description: 'Gentle two-note ding',
  },
  {
    id: 'bell',
    label: 'Service bell',
    description: 'Bright ringing bell',
  },
  {
    id: 'double',
    label: 'Double beep',
    description: 'Classic POS-style beeps',
  },
  {
    id: 'siren',
    label: 'Urgent siren',
    description: 'Attention-grabbing sweep',
  },
  {
    id: 'ping',
    label: 'Sharp ping',
    description: 'Short high ping',
  },
] as const;

export type OrderAlertToneId = (typeof ORDER_ALERT_TONES)[number]['id'];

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
    const raw = window.localStorage.getItem(VOLUME_KEY);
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
    window.localStorage.setItem(VOLUME_KEY, String(next));
  } catch {
    /* private mode / blocked storage */
  }
  window.dispatchEvent(
    new CustomEvent(ORDER_ALERT_VOLUME_EVENT, { detail: next }),
  );
  return next;
}

function isToneId(value: string): value is OrderAlertToneId {
  return ORDER_ALERT_TONES.some((t) => t.id === value);
}

export function getOrderAlertTone(): OrderAlertToneId {
  if (typeof window === 'undefined') return DEFAULT_ORDER_ALERT_TONE;
  try {
    const raw = window.localStorage.getItem(TONE_KEY);
    if (raw && isToneId(raw)) return raw;
  } catch {
    /* ignore */
  }
  return DEFAULT_ORDER_ALERT_TONE;
}

export function setOrderAlertTone(tone: OrderAlertToneId) {
  const next = isToneId(tone) ? tone : DEFAULT_ORDER_ALERT_TONE;
  try {
    window.localStorage.setItem(TONE_KEY, next);
  } catch {
    /* private mode / blocked storage */
  }
  window.dispatchEvent(
    new CustomEvent(ORDER_ALERT_TONE_EVENT, { detail: next }),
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

function sweep(
  audio: AudioContext,
  fromHz: number,
  toHz: number,
  start: number,
  duration: number,
  gainPeak: number,
  type: OscillatorType = 'sawtooth',
) {
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(fromHz, start);
  osc.frequency.exponentialRampToValueAtTime(
    Math.max(20, toHz),
    start + duration,
  );
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(
    Math.max(0.0001, gainPeak),
    start + 0.04,
  );
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

function playTonePattern(audio: AudioContext, tone: OrderAlertToneId, master: number) {
  const t0 = audio.currentTime;

  switch (tone) {
    case 'chime':
      beep(audio, 880, t0, 0.18, master * 0.35, 'sine');
      beep(audio, 1174.66, t0 + 0.16, 0.32, master * 0.28, 'sine');
      break;
    case 'bell':
      beep(audio, 1568, t0, 0.55, master * 0.5, 'sine');
      beep(audio, 2349, t0, 0.45, master * 0.28, 'triangle');
      beep(audio, 3136, t0 + 0.02, 0.35, master * 0.16, 'sine');
      break;
    case 'double':
      beep(audio, 1000, t0, 0.12, master * 0.75, 'square');
      beep(audio, 1000, t0 + 0.22, 0.12, master * 0.75, 'square');
      break;
    case 'siren':
      sweep(audio, 650, 1400, t0, 0.35, master * 0.7, 'sawtooth');
      sweep(audio, 1400, 650, t0 + 0.35, 0.35, master * 0.7, 'sawtooth');
      sweep(audio, 650, 1400, t0 + 0.7, 0.3, master * 0.65, 'sawtooth');
      break;
    case 'ping':
      beep(audio, 1760, t0, 0.08, master * 0.85, 'square');
      beep(audio, 2093, t0 + 0.09, 0.14, master * 0.45, 'triangle');
      break;
    case 'kitchen':
    default: {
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
      break;
    }
  }
}

/**
 * Plays the selected alert tone. Peak level scales with saved volume (0–100).
 */
export function playOrderAlertSound(toneOverride?: OrderAlertToneId) {
  const volumePct = getOrderAlertVolume();
  if (volumePct <= 0) return;

  const audio = getCtx();
  if (!audio) return;

  const tone = toneOverride ?? getOrderAlertTone();

  const run = () => {
    const master = Math.min(1, (volumePct / 100) * 0.95);
    playTonePattern(audio, tone, master);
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
