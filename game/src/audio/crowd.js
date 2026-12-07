/**
 * crowd.js — stadium crowd bed and cheer bursts, synthesized with WebAudio.
 * Looping filtered noise (band-passed around 400–800 Hz) reads as a crowd
 * murmur; a slow amplitude swell makes it breathe like a real stand.
 * No audio assets, no network. Safe no-op without an AudioContext.
 */

/** Build a few seconds of white noise to loop as the crowd bed. */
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
 * Start a looping crowd bed that swells with the match.
 * @param {AudioContext|null} ctx - audio context (may be null)
 * @param {Object} [opts]
 * @param {number} [opts.level=0.4] - base loudness 0..1
 * @param {number} [opts.swell=0.3] - extra loudness added during the swell 0..1
 * @param {number} [opts.duration=0] - auto-stop after this many seconds (0 = loop until stop() is called)
 * @returns {{ stop: (fadeSeconds?: number) => void } | null} handle to end the bed
 */
export function playCrowd(ctx, opts = {}) {
  if (!ctx || typeof ctx.createBufferSource !== 'function') return null;
  const { level = 0.4, swell = 0.3, duration = 0 } = opts;
  const base = Math.max(0, Math.min(1, level));
  const extra = Math.max(0, Math.min(1, swell));

  try {
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = makeNoiseBuffer(ctx, 2.5);
    src.loop = true;

    // Crowd murmur lives in the mid band; keep the very low/high hiss out.
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 600;
    filter.Q.value = 0.7;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    // Breathe in over ~1.2 s, then ride the swell.
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, 0.16 * base), now + 1.2);
    gain.gain.linearRampToValueAtTime(0.16 * (base + extra), now + 2.4);

    // Slow LFO so the stand never sounds like a flat loop.
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.11;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.03 * (base + extra);
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    lfo.start(now);

    let stopped = false;
    const stop = (fadeSeconds = 0.6) => {
      if (stopped) return;
      stopped = true;
      try {
        const t = ctx.currentTime;
        gain.gain.cancelScheduledValues(t);
        gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.05, fadeSeconds));
        src.stop(t + fadeSeconds + 0.05);
        lfo.stop(t + fadeSeconds + 0.05);
      } catch (_err) {
        // Already stopped or context closed; nothing to do.
      }
    };
    if (duration > 0) {
      // Auto-stop later; stop() is idempotent, so an early manual
      // stop and this timer can never double-stop the nodes.
      setTimeout(() => stop(0.8), Math.max(0, duration) * 1000);
    }
    return { stop };
  } catch (_err) {
    return null;
  }
}

/**
 * Short cheer burst: a quick crowd swell that peaks and dies.
 * @param {AudioContext|null} ctx - audio context (may be null)
 * @param {Object} [opts]
 * @param {number} [opts.level=0.8] - peak loudness 0..1
 * @param {number} [opts.duration=1.4] - burst length in seconds
 */
export function playCheer(ctx, opts = {}) {
  if (!ctx || typeof ctx.createBufferSource !== 'function') return;
  const { level = 0.8, duration = 1.4 } = opts;
  const peak = Math.max(0.05, Math.min(1, level));

  try {
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = makeNoiseBuffer(ctx, 2);
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 750;
    filter.Q.value = 0.5;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.3 * peak, now + 0.25);
    gain.gain.setValueAtTime(0.3 * peak, now + duration * 0.55);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.05);
  } catch (_err) {
    // Audio must never break the game loop; swallow device errors.
  }
}
