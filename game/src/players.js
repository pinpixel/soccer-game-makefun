/**
 * players.js — player movement AI for ROAR LEAGUE.
 *
 * updatePlayers steers all 22 players each fixed step:
 * - the controlled player (home team, chosen by input) follows the stick;
 * - teammates hold their 4-4-2 shape and support the ball carrier;
 * - opponents press the ball carrier and track back;
 * - goalkeepers shuffle along their line and dive at close shots.
 * Sprinting drains stamina; resting regenerates it. No drawing here.
 */

import {
  FIELD_LEFT, FIELD_RIGHT, FIELD_TOP, FIELD_BOTTOM, FIELD_CX, FIELD_CY,
  GOAL, PLAYER_SPEED, SPRINT_MULT, STAMINA_DRAIN, STAMINA_REGEN, clamp, dist,
} from './config.js';

/** Pick the home outfield player nearest the ball as the controlled one. */
export function nearestHomePlayer(state) {
  let best = null;
  let bestD = Infinity;
  for (const p of state.players) {
    if (p.team !== 'home' || p.role === 'GK' || p.sentOff) continue;
    const d = dist(p.x, p.y, state.ball.x, state.ball.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

/** Switch control to the nearest home outfield player to the ball. */
export function autoSwitch(state) {
  // If a home player has the ball, they ARE the controlled player — the
  // human must always drive the carrier, never chase their own teammate.
  if (state.ball.owner && state.ball.owner.team === 'home' && !state.ball.owner.sentOff) {
    for (const p of state.players) p.controlled = false;
    state.ball.owner.controlled = true;
    return;
  }
  const next = nearestHomePlayer(state);
  if (!next) return;
  for (const p of state.players) p.controlled = false;
  next.controlled = true;
}

function moveToward(p, tx, ty, speed, dt) {
  const d = dist(p.x, p.y, tx, ty);
  if (d < 2) return;
  const step = Math.min(d, speed * dt);
  p.vx = ((tx - p.x) / d) * step / dt;
  p.vy = ((ty - p.y) / d) * step / dt;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
}

function clampToField(p) {
  p.x = clamp(p.x, FIELD_LEFT + 6, FIELD_RIGHT - 6);
  p.y = clamp(p.y, FIELD_TOP + 6, FIELD_BOTTOM - 6);
}

/**
 * Advance all players one fixed step.
 * @param {object} state shared game state
 * @param {object} input readInput() result {mx, my, sprint, ...}
 * @param {number} dt fixed step in seconds
 */
export function updatePlayers(state, input, dt) {
  const b = state.ball;
  const weatherSpeed = state.weather ? state.weather.playerSpeed : 1;
  const drainMult = (state.weather ? state.weather.staminaDrain : 1)
    * (state.boostActive ? 0.6 : 1); // training boost: stamina drains slower

  // The ball carrier dribbles slightly slower than a free runner.
  // The nearest home outfielder (other than the controlled one) is the
  // designated presser when the away side has the ball.
  const homePresser = (() => {
    if (!state.ball.owner || state.ball.owner.team !== 'away') return null;
    let best = null;
    let bestD = Infinity;
    for (const p of state.players) {
      if (p.team !== 'home' || p.role === 'GK' || p.sentOff || p.controlled) continue;
      const d = dist(p.x, p.y, state.ball.x, state.ball.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  })();

  for (const p of state.players) {
    if (p.sentOff) continue; // sent off: off the field, no longer plays
    const base = PLAYER_SPEED * p.speed * weatherSpeed;
    const sprinting = p.controlled && input.sprint && p.stamina > 5;
    const speed = base * (sprinting ? SPRINT_MULT : 1) * (p.hasBall ? 0.93 : 1);

    if (p.controlled) {
      // Human-controlled: follow the input stick directly.
      const mag = Math.hypot(input.mx, input.my);
      if (mag > 0.05) {
        const nx = input.mx / Math.max(1, mag);
        const ny = input.my / Math.max(1, mag);
        p.vx = nx * speed;
        p.vy = ny * speed;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      } else {
        p.vx = 0; p.vy = 0;
      }
      if (sprinting) p.stamina = Math.max(0, p.stamina - STAMINA_DRAIN * drainMult * dt);
      else p.stamina = Math.min(100, p.stamina + STAMINA_REGEN * dt);
    } else if (p.role === 'GK') {
      // Keeper: shuffle on the goal line toward the ball's y, dive at shots.
      const goalX = p.team === 'home' ? FIELD_LEFT + 16 : FIELD_RIGHT - 16;
      const targetY = clamp(b.y, GOAL.mouthTop - 30, GOAL.mouthBottom + 30);
      const ballSpeed = Math.hypot(b.vx, b.vy);
      const diving = !b.owner && ballSpeed > 300 && dist(p.x, p.y, b.x, b.y) < 130;
      moveToward(p, goalX, targetY, diving ? base * 1.5 : base * 0.55, dt);
      p.stamina = Math.min(100, p.stamina + STAMINA_REGEN * dt);
    } else if (p.team === 'home') {
      // Home teammates: hold shape, drift toward the ball when we attack,
      // track back when the away side has it — and the designated presser
      // closes the away carrier down instead of holding shape.
      const weHaveIt = b.owner && b.owner.team === 'home';
      const theyHaveIt = b.owner && b.owner.team === 'away';
      let tx = p.spot.x;
      let ty = p.spot.y;
      if (p === homePresser) {
        // The presser runs the carrier down — fast enough to bite
        // (0.88x trailed forever), but not so fast the away attack
        // never reaches the final third (1.0x strangled it).
        moveToward(p, b.x, b.y, base * 0.95, dt);
        p.stamina = Math.min(100, p.stamina + STAMINA_REGEN * dt);
      } else {
        if (weHaveIt) {
          tx = p.spot.x + (b.x - p.spot.x) * 0.25;
          ty = p.spot.y + (b.y - p.spot.y) * 0.25;
        } else if (theyHaveIt) {
          // Drop five percent goal-side so the shape stays compact.
          tx = p.spot.x + (FIELD_LEFT - p.spot.x) * 0.12;
          ty = p.spot.y + (b.y - p.spot.y) * 0.15;
        }
        moveToward(p, tx, ty, base * 0.6, dt);
        p.stamina = Math.min(100, p.stamina + STAMINA_REGEN * dt);
      }
    } else {
      // Away AI: the ball carrier dribbles at the home goal; the nearest
      // two press the ball, the rest hold shape. A pressed carrier
      // (a home player within 60px) slows down, so the press can bite
      // instead of trailing the dribble all the way to the box.
      if (p.hasBall) {
        let nearestHome = Infinity;
        for (const q of state.players) {
          if (q.team !== 'home' || q.sentOff) continue;
          nearestHome = Math.min(nearestHome, dist(p.x, p.y, q.x, q.y));
        }
        const pressed = nearestHome < 60;
        moveToward(p, FIELD_LEFT + 30, GOAL.mouthMid, base * (pressed ? 0.85 : 0.9), dt);
      } else if (dist(p.x, p.y, b.x, b.y) < 220) {
        // The press bites harder in the away side's own defensive third,
        // so a sprinting carrier cannot walk unchallenged to the box.
        const inThird = b.x > 640;
        moveToward(p, b.x, b.y, base * (inThird ? 0.95 : 0.85), dt);
      } else {
        moveToward(p, p.spot.x, p.spot.y, base * 0.55, dt);
      }
      p.stamina = Math.min(100, p.stamina + STAMINA_REGEN * dt);
    }

    clampToField(p);
  }

  // Keep players from stacking on top of each other (cheap separation).
  for (let i = 0; i < state.players.length; i++) {
    const a = state.players[i];
    if (a.sentOff) continue;
    for (let j = i + 1; j < state.players.length; j++) {
      const c = state.players[j];
      if (c.sentOff) continue;
      const dx = c.x - a.x;
      const dy = c.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = a.radius + c.radius - 2;
      if (d > 0 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push; a.y -= ny * push;
        c.x += nx * push; c.y += ny * push;
      }
    }
  }
}
