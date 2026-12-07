/**
 * audio/index.js — the tiny mixer for ROAR LEAGUE.
 * Lazily creates one shared AudioContext (only after a user gesture),
 * dispatches named sound effects to the synth modules, and owns the
 * mute flag. Every call is a safe no-op when audio is unavailable
 * or muted. No assets, no network.
 */

import { playWhistle } from './whistle.js';
import { playKick } from './kick.js';
import { playCrowd, playCheer } from './crowd.js';
import { playGoal } from './goal.js';
import { playClick } from './ui.js';
import { playAmbient } from './ambient.js';

/** The single shared context, created lazily by ensureAudio(). */
let audioCtx = null;
/** Mute flag; when true, sfx() does nothing. */
let muted = false;
/** Handle of the currently running crowd bed, if any. */
let crowdHandle = null;
/** Handle of the currently running ambient bed, if any. */
let ambientHandle = null;

/**
 * Lazily create (and resume) the shared AudioContext.
 * Call from a user gesture handler (click / keydown) so the browser
 * allows sound. Safe to call repeatedly; returns null when the
 * Web Audio API is unavailable (e.g. headless screenshot runs).
 * @returns {AudioContext|null}
 */
export function ensureAudio() {
  if (audioCtx) {
    if (audioCtx.state === 'suspended' && !muted) {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }
  try {
    const AC =
      typeof window !== 'undefined' &&
      (window.AudioContext || window.webkitAudioContext);
    if (!AC) return null;
    audioCtx = new AC();
    if (audioCtx.state === 'suspended' && !muted) {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch (_err) {
    audioCtx = null;
    return null;
  }
}

/**
 * Play a named sound effect. Unknown names are ignored silently.
 * @param {string} name - 'whistle' | 'kick' | 'pass' | 'save' | 'goal' | 'roar' | 'click' | 'tackle'
 * @param {Object} [opts] - forwarded to the underlying synth function
 */
export function sfx(name, opts = {}) {
  if (muted) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  try {
    switch (name) {
      case 'whistle':
        playWhistle(ctx, opts);
        break;
      case 'kick':
        playKick(ctx, opts);
        break;
      case 'pass':
        // A pass is a softer, shorter kick.
        playKick(ctx, { power: 0.35, pitch: 190, ...opts });
        break;
      case 'save':
        // Glove thump plus a short crowd gasp (half a cheer, quick fade).
        playKick(ctx, { power: 0.9, pitch: 120, ...opts });
        playCheer(ctx, { level: 0.35, duration: 0.6 });
        break;
      case 'goal':
        playGoal(ctx, opts);
        break;
      case 'roar': {
        // A crowd swell that fades on its own after a few seconds.
        if (crowdHandle) crowdHandle.stop(0.4);
        crowdHandle = playCrowd(ctx, {
          level: 0.55,
          swell: 0.45,
          duration: 3.5,
          ...opts,
        });
        break;
      }
      case 'click':
        playClick(ctx, opts);
        break;
      case 'tackle':
        // Low, heavy thud: a deep kick with no smack.
        playKick(ctx, { power: 1, pitch: 90, ...opts });
        break;
      default:
        break;
    }
  } catch (_err) {
    // Audio must never break the game loop; swallow device errors.
  }
}

/**
 * Start the pre-match ambient murmur bed (rain patter when wet).
 * Any previous ambient bed is stopped first.
 * @param {Object} [opts] - forwarded to playAmbient
 * @returns {{ stop: (fadeSeconds?: number) => void } | null}
 */
export function startAmbient(opts = {}) {
  if (muted) return null;
  const ctx = ensureAudio();
  if (!ctx) return null;
  if (ambientHandle) ambientHandle.stop(0.4);
  ambientHandle = playAmbient(ctx, opts);
  return ambientHandle;
}

/** Stop the ambient bed, if one is running. */
export function stopAmbient() {
  if (ambientHandle) {
    ambientHandle.stop(0.6);
    ambientHandle = null;
  }
}

/**
 * Mute or unmute all game audio. Muting suspends the context so any
 * running bed goes quiet immediately; unmuting resumes it.
 * @param {boolean} m - true to mute
 */
export function setMuted(m) {
  muted = !!m;
  if (!audioCtx) return;
  try {
    if (muted) {
      audioCtx.suspend().catch(() => {});
    } else {
      audioCtx.resume().catch(() => {});
    }
  } catch (_err) {
    // Context already closed; nothing to do.
  }
}

/** @returns {boolean} true when muted. */
export function isMuted() {
  return muted;
}
