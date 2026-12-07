/**
 * ambient.js — pre-match stadium murmur bed, synthesized with WebAudio.
 * Low filtered noise with a slow LFO reads as a crowd settling in before
 * kick-off; when the weather is rain a soft high-frequency patter layer
 * is added. Returns a handle to stop the bed. No assets, no network.
 * Safe no-op without an AudioContext.
 */

/** Build a few seconds of white noise to loop as the murmur bed. */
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
 * Start the pre-match ambient bed.
 * @param {AudioContext|null} ctx - audio context (may be null)
 * @param {Object} [opts]
 * @param {string} [opts.weather='clear'] - weather id; 'rain' adds patter
 * @param {number} [opts.level=0.5] - bed loudness 0..1
 * @returns {{ stop: (fadeSeconds?: number) => void } | null} handle to end the bed
 */
export function playAmbient(ctx, opts = {}) {
  if (!ctx || typeof ctx.createBufferSource !== 'function') return null;
  const { weather = 'clear', level = 0.5 } = opts;
  const base = Math.max(0, Math.min(1, level));
  // A zero level means silence: return a no-op handle, not dead air nodes.
  if (base === 0) return { stop: () => {} };

  try {
    const now = ctx.currentTime;
    const nodes = [];

    // Murmur: low-passed noise, quiet and warm, breathing slowly.
    const murmur = ctx.createBufferSource();
    murmur.buffer = makeNoiseBuffer(ctx, 3);
    murmur.loop = true;
    const murmurFilter = ctx.createBiquadFilter();
    murmurFilter.type = 'lowpass';
    murmurFilter.frequency.value = 320;
    const murmurGain = ctx.createGain();
    murmurGain.gain.setValueAtTime(0.0001, now);
    murmurGain.gain.exponentialRampToValueAtTime(0.07 * base, now + 1.5);
    const murmurLfo = ctx.createOscillator();
    murmurLfo.frequency.value = 0.07;
    const murmurLfoGain = ctx.createGain();
    murmurLfoGain.gain.value = 0.02 * base;
    murmurLfo.connect(murmurLfoGain);
    murmurLfoGain.connect(murmurGain.gain);
    murmur.connect(murmurFilter);
    murmurFilter.connect(murmurGain);
    murmurGain.connect(ctx.destination);
    murmur.start(now);
    murmurLfo.start(now);
    nodes.push({ src: murmur, osc: murmurLfo, gain: murmurGain });

    // Rain patter: soft high hiss with a faster tremolo, only when raining.
    if (weather === 'rain') {
      const rain = ctx.createBufferSource();
      rain.buffer = makeNoiseBuffer(ctx, 2);
      rain.loop = true;
      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 2800;
      rainFilter.Q.value = 0.4;
      const rainGain = ctx.createGain();
      rainGain.gain.setValueAtTime(0.0001, now);
      rainGain.gain.exponentialRampToValueAtTime(0.035 * base, now + 1.0);
      const rainLfo = ctx.createOscillator();
      rainLfo.frequency.value = 6.5;
      const rainLfoGain = ctx.createGain();
      rainLfoGain.gain.value = 0.012 * base;
      rainLfo.connect(rainLfoGain);
      rainLfoGain.connect(rainGain.gain);
      rain.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(ctx.destination);
      rain.start(now);
      rainLfo.start(now);
      nodes.push({ src: rain, osc: rainLfo, gain: rainGain });
    }

    let stopped = false;
    const stop = (fadeSeconds = 0.8) => {
      if (stopped) return;
      stopped = true;
      try {
        const t = ctx.currentTime;
        nodes.forEach(({ src, osc, gain }) => {
          gain.gain.cancelScheduledValues(t);
          gain.gain.setValueAtTime(Math.max(0.0001, gain.gain.value), t);
          gain.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(0.05, fadeSeconds));
          src.stop(t + fadeSeconds + 0.05);
          osc.stop(t + fadeSeconds + 0.05);
        });
      } catch (_err) {
        // Already stopped or context closed; nothing to do.
      }
    };
    return { stop };
  } catch (_err) {
    return null;
  }
}
