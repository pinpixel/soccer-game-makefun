/**
 * ui.js — tiny interface blips for menu navigation and confirmation.
 * Synthesized with WebAudio; no assets, no network.
 * Safe no-op without an AudioContext.
 */

/**
 * Play a short menu blip.
 * @param {AudioContext|null} ctx - audio context (may be null)
 * @param {Object} [opts]
 * @param {number} [opts.frequency=880] - blip pitch in Hz
 * @param {number} [opts.volume=0.12] - peak gain 0..1
 * @param {boolean} [opts.confirm=false] - if true, play a two-note confirm chirp
 */
export function playClick(ctx, opts = {}) {
  if (!ctx || typeof ctx.createOscillator !== 'function') return;
  const { frequency = 880, volume = 0.12, confirm = false } = opts;
  // A UI blip must stay quiet; clamp even with odd caller input.
  const peak = Math.max(0.01, Math.min(0.4, volume));

  try {
    const now = ctx.currentTime;
    const notes = confirm ? [frequency, frequency * 1.5] : [frequency];
    notes.forEach((freq, i) => {
      const start = now + i * 0.07;
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.value = freq;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(peak, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.07);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.09);
    });
  } catch (_err) {
    // Audio must never break the game loop; swallow device errors.
  }
}
