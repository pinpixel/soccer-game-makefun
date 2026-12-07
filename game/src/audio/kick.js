/**
 * kick.js — boot-on-ball thump, synthesized with WebAudio.
 * A sine wave dropping from ~160 Hz to ~60 Hz plus a short filtered
 * noise burst for the leather smack. Gain scales with shot power.
 * No audio assets, no network. Safe no-op without an AudioContext.
 */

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
 * Play a kick thump.
 * @param {AudioContext|null} ctx - audio context (may be null)
 * @param {Object} [opts]
 * @param {number} [opts.power=0.7] - 0..1, scales loudness and body
 * @param {number} [opts.pitch=160] - starting sine frequency in Hz
 */
export function playKick(ctx, opts = {}) {
  if (!ctx || typeof ctx.createOscillator !== 'function') return;
  const { power = 0.7, pitch = 160 } = opts;
  const p = Math.max(0.05, Math.min(1, power));
  const startPitch = Math.max(80, Math.min(320, pitch));

  try {
    const now = ctx.currentTime;

    // Body: sine pitch-drop, the "thump".
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startPitch, now);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.12);
    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.9 * p, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);

    // Smack: short burst of noise through a low-pass filter.
    const noise = ctx.createBufferSource();
    noise.buffer = makeNoiseBuffer(ctx, 0.08);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.5 * p, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.09);
  } catch (_err) {
    // Audio must never break the game loop; swallow device errors.
  }
}
