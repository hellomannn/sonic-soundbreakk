/**
 * Classic 16-bit Web Audio synthesizer inspired by Mega Drive / Genesis FM & PSG tones.
 * Zero external dependencies — guarantees instant, reliable retro sound effects.
 */

export type SfxId = 'ring' | 'jump' | 'spindash' | 'select' | 'emerald' | 'bumper';

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedCtx) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    sharedCtx = new AudioCtx();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {
      // Browser may still block until next gesture
    });
  }
  return sharedCtx;
}

function playRing(ctx: AudioContext, masterVolume: number): void {
  const now = ctx.currentTime;
  const vol = 0.16 * masterVolume;

  // Classic dual-bell bright chime: B5 -> E6
  const osc1 = ctx.createOscillator();
  const gain1 = ctx.createGain();
  osc1.type = 'triangle';
  osc1.frequency.setValueAtTime(987.77, now); // B5
  osc1.frequency.setValueAtTime(1318.51, now + 0.065); // E6

  const osc2 = ctx.createOscillator();
  const gain2 = ctx.createGain();
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(1975.53, now); // B6 shimmer
  osc2.frequency.setValueAtTime(2637.02, now + 0.065); // E7 shimmer

  gain1.gain.setValueAtTime(0.001, now);
  gain1.gain.linearRampToValueAtTime(vol, now + 0.008);
  gain1.gain.exponentialRampToValueAtTime(0.0008, now + 0.42);

  gain2.gain.setValueAtTime(0.001, now);
  gain2.gain.linearRampToValueAtTime(vol * 0.45, now + 0.008);
  gain2.gain.exponentialRampToValueAtTime(0.0008, now + 0.34);

  osc1.connect(gain1).connect(ctx.destination);
  osc2.connect(gain2).connect(ctx.destination);

  osc1.start(now);
  osc2.start(now);
  osc1.stop(now + 0.44);
  osc2.stop(now + 0.36);
}

function playJump(ctx: AudioContext, masterVolume: number): void {
  const now = ctx.currentTime;
  const vol = 0.12 * masterVolume;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(220, now);
  osc.frequency.exponentialRampToValueAtTime(840, now + 0.18);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(2200, now);

  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.21);

  osc.connect(filter).connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.22);
}

function playSpinDash(ctx: AudioContext, masterVolume: number): void {
  const now = ctx.currentTime;
  const vol = 0.1 * masterVolume;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(140, now);
  osc.frequency.exponentialRampToValueAtTime(520, now + 0.12);
  osc.frequency.exponentialRampToValueAtTime(760, now + 0.26);

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(900, now);
  filter.Q.setValueAtTime(2.5, now);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(vol, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.3);

  osc.connect(filter).connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.32);
}

function playSelect(ctx: AudioContext, masterVolume: number): void {
  const now = ctx.currentTime;
  const vol = 0.09 * masterVolume;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'square';
  osc.frequency.setValueAtTime(660, now);
  osc.frequency.setValueAtTime(880, now + 0.032);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1800, now);

  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.085);

  osc.connect(filter).connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.09);
}

function playEmerald(ctx: AudioContext, masterVolume: number): void {
  const now = ctx.currentTime;
  const vol = 0.12 * masterVolume;
  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];

  notes.forEach((freq, i) => {
    const start = now + i * 0.065;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(vol, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.38);

    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.4);
  });
}

function playBumper(ctx: AudioContext, masterVolume: number): void {
  const now = ctx.currentTime;
  const vol = 0.14 * masterVolume;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(420, now);
  osc.frequency.exponentialRampToValueAtTime(110, now + 0.14);

  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);

  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.17);
}

export function playRetroSfx(id: SfxId, enabled: boolean, volume = 0.85): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const clamped = Math.max(0.05, Math.min(1, volume));
  switch (id) {
    case 'ring':
      playRing(ctx, clamped);
      break;
    case 'jump':
      playJump(ctx, clamped);
      break;
    case 'spindash':
      playSpinDash(ctx, clamped);
      break;
    case 'select':
      playSelect(ctx, clamped);
      break;
    case 'emerald':
      playEmerald(ctx, clamped);
      break;
    case 'bumper':
      playBumper(ctx, clamped);
      break;
  }
}
