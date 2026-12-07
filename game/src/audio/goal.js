/**
 * goal.js — the goal moment: a rising crowd roar swell, a referee
 * whistle, and a short major-chord horn sting. All synthesized with
 * WebAudio oscillators and filtered noise. No assets, no network.
 * Safe no-op without an AudioContext.
 */

import { playWhistle } from './whistle.js';
import { playCheer } from './crowd.js';

/** Build a short white-noise buffer on the given context. */
function makeNoiseBuffer(ctx, seconds) {
  const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

/**
 * Play the goal celebration sound.
 * @param {AudioContext|null} ctx - audio context (may be null)
 * @param {Object} [opts]
 * @param {number} [opts.roar=1] - roar intensity 0..1
 */
export function playGoal(ctx, opts = {}) {
  if (!ctx || typeof ctx.createOscillator !== 'function') return;
  const { roar = 1 } = opts;
  const intensity = Math.max(0.1, Math.min(1, roar));

  try {
    const now = ctx.currentTime;

    // 1) The roar: crowd noise swelling up fast and washing out slowly.
    const noise = ctx.createBufferSource();
    noise.buffer = makeNoiseBuffer(ctx, 3);
    noise.loop = true;
    const roarFilter = ctx.createBiquadFilter();
    roarFilter.type = 'bandpass';
    roarFilter.frequency.value = 650;
    roarFilter.Q.value = 0.6;
    const roarGain = ctx.createGain();
    roarGain.gain.setValueAtTime(0.0001, now);
    roarGain.gain.exponentialRampToValueAtTime(0.42 * intensity, now + 0.7);
    roarGain.gain.setValueAtTime(0.42 * intensity, now + 1.4);
    roarGain.gain.exponentialRampToValueAtTime(0.0001, now + 3.0);
    noise.connect(roarFilter);
    roarFilter.connect(roarGain);
    roarGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 3.1);

    // A second cheer layer an octave of excitement higher, slightly delayed.
    playCheer(ctx, { level: 0.7 * intensity, duration: 1.8 });

    // 2) The referee confirms it: two short blasts, a beat after the roar.
    // Guard the delayed call: the context may have been closed by then.
    setTimeout(() => {
      if (ctx.state !== 'closed') playWhistle(ctx, { blasts: 2, volume: 0.22 });
    }, 650);

    // 3) Horn sting: a bright major triad (C–E–G) that rings and fades.
    const chord = [261.63, 329.63, 392.0];
    chord.forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const g = ctx.createGain();
      const start = now + 0.15;
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(0.16 * intensity, start + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 1.1);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 1.2);
    });
  } catch (_err) {
    // Audio must never break the game loop; swallow device errors.
  }
}
