/**
 * roar.js — THE ROAR METER, the named mechanic of ROAR LEAGUE.
 *
 * One sentence: goals scored from outside the penalty box fill the crowd's
 * Roar Meter; when the meter is full, ROAR TIME starts and the next goal
 * counts double.
 *
 * The meter runs 0..100. A long-range goal adds 34, any other goal adds 12.
 * The meter slowly decays when no goal is scored. At 100 the meter empties
 * into ROAR TIME (5 game-minutes); the next goal in that window counts
 * double, then ROAR TIME ends.
 */

import { ROAR_MAX, ROAR_DECAY_PER_MIN, ROAR_TIME_MINUTES } from './config.js';
import { addEvent } from './state.js';
import { checkFeats } from './feats.js';

/** Add meter points (clamped 0..100); hitting 100 triggers ROAR TIME. */
export function addRoar(state, amount, why = '', sfx = () => {}) {
  if (state.roar.active) return; // already roaring — no double banking
  if (!(amount > 0)) return; // ignore zero/negative adds (decay owns that)
  state.roar.meter = Math.min(ROAR_MAX, state.roar.meter + amount);
  if (why) {
    addEvent(state, state.clock.minute, `Roar Meter +${amount} (${why})`, 'info');
  }
  if (state.roar.meter >= ROAR_MAX) {
    state.roar.meter = 0;
    state.roar.active = true;
    state.roar.timeLeft = ROAR_TIME_MINUTES;
    addEvent(state, state.clock.minute, 'ROAR TIME! Next goal counts DOUBLE!', 'info');
    state.effects.push({ kind: 'ring', x: 480, y: 300, t: 0, life: 1.5, color: '#ffd166' });
    // The fill is the game's loudest moment: roar sound + centre banner.
    sfx('roar');
    state.toast = { text: 'ROAR TIME! Next goal counts double!', t: 0, life: 3 };
    // Feats: filling the meter is a 'roar' event (First Roar, Full House...).
    if (state.match) state.match.roarFills += 1;
    if (state.career) state.career.roarFills += 1;
    checkFeats(state, 'roar', {
      roarFilled: true,
      roarFillsInMatch: state.match ? state.match.roarFills : 0,
      careerRoarFills: state.career ? state.career.roarFills : 0,
      roarFillMinute: state.clock.minute,
    });
  }
}

/**
 * Per-step update: decay the meter slowly, count ROAR TIME down in
 * game-minutes. `dtMinutes` is the game-minutes elapsed this step.
 */
export function updateRoar(state, dtMinutes) {
  if (state.roar.active) {
    state.roar.timeLeft -= dtMinutes;
    if (state.roar.timeLeft <= 0) {
      state.roar.active = false;
      state.roar.timeLeft = 0;
      addEvent(state, state.clock.minute, 'ROAR TIME over — the crowd settles.', 'info');
    }
    return;
  }
  if (state.roar.meter > 0) {
    state.roar.meter = Math.max(0, state.roar.meter - ROAR_DECAY_PER_MIN * dtMinutes);
  }
}

/** True while ROAR TIME is running (next goal counts double). */
export function isRoarTime(state) {
  return state.roar.active && state.roar.timeLeft > 0;
}

/** Meter as a 0..1 fraction for the HUD bar. */
export function roarFraction(state) {
  if (state.roar.active) return 1;
  return state.roar.meter / ROAR_MAX;
}
