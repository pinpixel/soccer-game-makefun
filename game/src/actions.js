/**
 * actions.js — player actions for ROAR LEAGUE.
 *
 * tryPass, tryShoot, tryTackle: the three things a ball carrier (or a
 * defender) can do. Actions mutate the ball and the stats, fire sound
 * effects through the injected `sfx` callback, and never draw anything.
 * Shooting records the shot origin so match.js can tell a long-range goal
 * (outside the penalty box) from a close one for the Roar Meter.
 */

import {
  FIELD_LEFT, FIELD_RIGHT, FIELD_CY, GOAL, SHOT_MIN, SHOT_MAX,
  PASS_SPEED, dist,
} from './config.js';
import { freeBall } from './ball.js';
import { recordShot } from './stats.js';
import { foulChance, issueCard } from './cards.js';

function noop() {}

/**
 * Pass to the teammate best aligned with the given direction.
 * @param {object} state shared game state
 * @param {number} dx direction x (-1..1)
 * @param {number} dy direction y (-1..1)
 * @param {function} sfx sound callback sfx(name, opts)
 * @param {object} [opts] — { team } restricts the pass to a carrier of
 *   that team; human input passes { team: 'home' } so a key press can
 *   never make the opposition pass.
 */
export function tryPass(state, dx, dy, sfx = noop, opts = {}) {
  const carrier = state.ball.owner;
  if (!carrier) return false;
  if (opts.team && carrier.team !== opts.team) return false;
  const mag = Math.hypot(dx, dy) || 1;
  const nx = dx / mag;
  const ny = dy / mag;

  let best = null;
  let bestScore = -Infinity;
  for (const p of state.players) {
    if (p.team !== carrier.team || p === carrier || p.sentOff) continue;
    const px = p.x - carrier.x;
    const py = p.y - carrier.y;
    const d = Math.hypot(px, py);
    if (d < 10) continue;
    const align = (px * nx + py * ny) / d; // 1 = straight ahead
    const score = align * 2 - d / 400;
    if (score > bestScore) { bestScore = score; best = p; }
  }
  // Refuse a pass that would go backwards into trouble: no teammate is
  // reasonably aligned with the chosen direction, so keep the ball.
  if (!best || bestScore < -0.5) return false;

  freeBall(state);
  const b = state.ball;
  const d = dist(carrier.x, carrier.y, best.x, best.y);
  const t = d / PASS_SPEED;
  b.vx = ((best.x - carrier.x) / d) * PASS_SPEED;
  b.vy = ((best.y - carrier.y) / d) * PASS_SPEED;
  b.z = 0; b.vz = 0;
  b.lastTouch = carrier.team;
  b._passTarget = best.id;
  b._passTime = t;
  b._passAge = 0;
  state.stats.passes[carrier.team] += 1;
  sfx('pass');
  return true;
}

/**
 * Shoot at the opposition goal. Power 0..1 (hold to charge).
 * Records the shot origin on the ball so the goal handler can check
 * whether it was a long-range strike (outside the penalty box).
 * @param {object} state shared game state
 * @param {number} power 0..1 shot power
 * @param {function} sfx sound callback sfx(name, opts)
 * @param {object} [opts] — { aimY } aims at that goal-mouth height
 *   (right-click toward the pointer; clamped near the mouth so a
 *   sloppy click can still miss), { team } restricts the shot to a
 *   carrier of that team (human input passes { team: 'home' }).
 */
export function tryShoot(state, power, sfx = noop, opts = {}) {
  const carrier = state.ball.owner;
  if (!carrier) return false;
  if (opts.team && carrier.team !== opts.team) return false;
  const p = Math.max(0, Math.min(1, power));
  const speed = SHOT_MIN + (SHOT_MAX - SHOT_MIN) * p;
  const attackingRight = carrier.team === 'home';
  const goalX = attackingRight ? FIELD_RIGHT : FIELD_LEFT;
  // Aim at the far post side, with a little seeded wobble — unless the
  // caller aimed (mouse right-click), in which case use the pointer's
  // height, clamped to just outside the mouth.
  const aimY = typeof opts.aimY === 'number'
    ? Math.max(GOAL.mouthTop - 40, Math.min(GOAL.mouthBottom + 40, opts.aimY))
    : GOAL.mouthMid + (state.rng() < 0.5 ? -28 : 28);
  const dx = goalX - carrier.x;
  const dy = aimY - carrier.y;
  const d = Math.hypot(dx, dy) || 1;

  state.ball._shotFrom = { x: carrier.x, y: carrier.y };
  state.ball._shooter = carrier; // handleGoal reads this for the scorer name
  freeBall(state);
  const b = state.ball;
  b.vx = (dx / d) * speed;
  b.vy = (dy / d) * speed;
  b.z = 0;
  b.vz = 90 + p * 160; // lofted shots rise, then drop (see ball.js gravity)
  b.lastTouch = carrier.team;
  recordShot(state, carrier.team, true);
  sfx('kick');
  return true;
}

/**
 * Tackle the ball carrier. Success wins the ball; failure may be a foul
 * (cards.js decides) and costs a little stamina.
 */
export function tryTackle(state, sfx = noop) {
  const carrier = state.ball.owner;
  if (!carrier) return false;
  // Find the nearest defender to the carrier (either team may tackle).
  let tackler = null;
  let bestD = Infinity;
  for (const p of state.players) {
    if (p.team === carrier.team || p.sentOff) continue;
    const d = dist(p.x, p.y, carrier.x, carrier.y);
    if (d < bestD) { bestD = d; tackler = p; }
  }
  if (!tackler || bestD > 34) return false;

  const roll = state.rng();
  if (roll < 0.62) {
    // Clean win: the tackler takes the ball.
    freeBall(state);
    state.ball.owner = tackler;
    tackler.hasBall = true;
    state.ball.lastTouch = tackler.team;
    sfx('tackle');
    return true;
  }
  // Failed tackle: maybe a foul, maybe just a stumble.
  state.stats.fouls[tackler.team] += 1;
  tackler.stamina = Math.max(0, tackler.stamina - 12);
  if (state.rng() < foulChance(state, tackler)) {
    issueCard(state, tackler, state.clock.minute);
    sfx('whistle');
  } else {
    sfx('tackle');
  }
  return false;
}
