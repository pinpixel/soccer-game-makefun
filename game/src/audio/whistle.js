/**
 * whistle.js — classic referee whistle, synthesized with WebAudio.
 * Two/three short square-wave bursts around 2200 Hz with a fast vibrato,
 * plus a long-blast variant for full time. No audio assets, no network.
 * Safe no-op when the AudioContext is missing or unusable.
 */

/**
 * Play a referee whistle.
 * @param {AudioContext|null} ctx - audio context (may be null)
 * @param {Object} [opts]
 * @param {number} [opts.blasts=2] - number of short blasts
 * @param {boolean} [opts.long=false] - if true, one long blast instead
 * @param {number} [opts.frequency=2200] - base whistle pitch in Hz
 * @param {number} [opts.volume=0.25] - peak gain 0..1
 */
export function playWhistle(ctx, opts = {}) {
  if (!ctx || typeof ctx.createOscillator !== 'function') return;
  const {
    blasts = 2,
    long: isLong = false,
    frequency = 2200,
    volume = 0.25,
  } = opts;
  // Keep the whistle in its shrill band even with odd caller input.
  const pitch = Math.max(1500, Math.min(3000, frequency));

  try {
    const now = ctx.currentTime;
    // A pea whistle warbles: a slow LFO wobbles the pitch a few dozen Hz.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 28;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 45;
    lfo.connect(lfoGain);

    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = pitch;
    lfoGain.connect(osc.frequency);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    osc.connect(gain);
    gain.connect(ctx.destination);

    const blastLen = isLong ? 0.7 : 0.14;
    const gap = isLong ? 0 : 0.09;
    const count = isLong ? 1 : Math.max(1, Math.min(4, Math.round(blasts)));
    let t = now + 0.01;
    for (let i = 0; i < count; i++) {
      gain.gain.linearRampToValueAtTime(volume, t + 0.015);
      gain.gain.setValueAtTime(volume, t + blastLen - 0.02);
      gain.gain.linearRampToValueAtTime(0, t + blastLen);
      t += blastLen + gap;
    }

    lfo.start(now);
    osc.start(now);
    const stopAt = t + 0.05;
    lfo.stop(stopAt);
    osc.stop(stopAt);
  } catch (_err) {
    // Audio must never break the game loop; swallow device errors.
  }
}
