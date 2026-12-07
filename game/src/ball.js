/**
 * ball.js — ball physics for ROAR LEAGUE.
 *
 * updateBall moves a free ball (friction, height/z arc, bounce off the
 * touchlines) and detects goals and out-of-bounds. When the ball is owned by
 * a player it simply rides with them. Out-of-bounds and goal decisions are
 * reported through the `hooks` callbacks so match.js stays in charge of
 * set pieces and scoring; ball.js never changes the score itself.
 */

import {
  FIELD_LEFT, FIELD_RIGHT, FIELD_TOP, FIELD_BOTTOM, FIELD_CX, GOAL,
  GOAL_Z_MAX, BALL_R, clamp,
} from './config.js';

const GRAVITY = 900; // px/s^2 pulling the ball height (z) back down

/**
 * Advance the ball one fixed step.
 * @param {object} state shared game state
 * @param {number} dt fixed step in seconds (1/60)
 * @param {object} hooks { onGoal(team), onOut(kind, team) }
 *   kind: 'throw' | 'corner' | 'goalkick'; team: side the restart goes to.
 */
export function updateBall(state, dt, hooks = {}) {
  const b = state.ball;

  // Owned ball rides with its owner, glued slightly ahead of them.
  if (b.owner) {
    b.x = b.owner.x + 14;
    b.y = b.owner.y;
    b.z = 0;
    b.vx = 0; b.vy = 0; b.vz = 0;
    return;
  }

  // A pass in flight ages one step at a time: for its first 6 steps the
  // ball cannot be intercepted by anyone but its target (see match.js),
  // so a pass made with a marker on the carrier is not blocked at the
  // source before it has even left the foot.
  if (b._passTarget) b._passAge = (b._passAge || 0) + 1;

  const friction = state.weather ? state.weather.ballFriction : 0.985;
  b.vx *= friction;
  b.vy *= friction;
  b.x += b.vx * dt;
  b.y += b.vy * dt;

  // Height arc: vz decays under gravity, z never goes below the grass.
  if (b.z > 0 || b.vz > 0) {
    b.vz -= GRAVITY * dt;
    b.z += b.vz * dt;
    if (b.z <= 0) { b.z = 0; b.vz = 0; }
  }

  // Stop the ball when it is barely moving.
  if (Math.abs(b.vx) < 2 && Math.abs(b.vy) < 2 && b.z === 0) {
    b.vx = 0; b.vy = 0;
  }

  // Goal detection: crosses a goal line inside the mouth, low enough.
  if (b.x - BALL_R <= FIELD_LEFT && b.y > GOAL.mouthTop && b.y < GOAL.mouthBottom && b.z < GOAL_Z_MAX) {
    if (hooks.onGoal) hooks.onGoal('away'); // away scored in the home goal
    return;
  }
  if (b.x + BALL_R >= FIELD_RIGHT && b.y > GOAL.mouthTop && b.y < GOAL.mouthBottom && b.z < GOAL_Z_MAX) {
    if (hooks.onGoal) hooks.onGoal('home');
    return;
  }

  // Behind a goal line but outside the mouth: corner or goal kick.
  if (b.x - BALL_R <= FIELD_LEFT || b.x + BALL_R >= FIELD_RIGHT) {
    const wentLeft = b.x < FIELD_CX;
    const last = b.lastTouch;
    // Attacking team touched it last -> goal kick; defending team -> corner.
    if (wentLeft) {
      if (hooks.onOut) hooks.onOut(last === 'away' ? 'goalkick' : 'corner', last === 'away' ? 'home' : 'away');
    } else {
      if (hooks.onOut) hooks.onOut(last === 'home' ? 'goalkick' : 'corner', last === 'home' ? 'away' : 'home');
    }
    // No set-piece handler attached (e.g. a bare physics test): pull the
    // ball back inside so it cannot sit out of bounds forever.
    if (!hooks.onOut) {
      b.x = clamp(b.x, FIELD_LEFT + BALL_R, FIELD_RIGHT - BALL_R);
      b.vx = -b.vx * 0.5;
    }
    return;
  }

  // Over a touchline (top/bottom): throw-in to the other team.
  if (b.y - BALL_R <= FIELD_TOP || b.y + BALL_R >= FIELD_BOTTOM) {
    if (hooks.onOut) {
      hooks.onOut('throw', b.lastTouch === 'home' ? 'away' : 'home');
    }
  }
}

/** Place the ball dead still at a spot (used by set pieces and kickoff). */
export function placeBall(state, x, y) {
  const b = state.ball;
  b.x = clamp(x, FIELD_LEFT + BALL_R, FIELD_RIGHT - BALL_R);
  b.y = clamp(y, FIELD_TOP + BALL_R, FIELD_BOTTOM - BALL_R);
  b.z = 0; b.vx = 0; b.vy = 0; b.vz = 0;
  b.owner = null;
}

/** Give the ball to a player (they now dribble it). */
export function giveBall(state, player) {
  if (state.ball.owner) state.ball.owner.hasBall = false;
  state.ball.owner = player;
  if (player) {
    player.hasBall = true;
    state.ball.lastTouch = player.team;
  }
}

/** Release the ball from its owner (pass, shot, tackle). */
export function freeBall(state) {
  if (state.ball.owner) state.ball.owner.hasBall = false;
  state.ball.owner = null;
}
