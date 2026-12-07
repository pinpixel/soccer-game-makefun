/**
 * autopilot.js — drives the controlled player like a simple coach.
 * Used by photo mode and the demo attract screen. Reads the state
 * only and returns an input-like object; it never mutates state.
 * Field geometry mirrors game/src/config.js (pitch x 40..920,
 * y 60..540, goals at x=40 and x=920, mouth y 250..350).
 */

/** Field geometry (mirrors config.js so this module stays dependency-free). */
const FIELD = { left: 40, right: 920, top: 60, bottom: 540 };
const GOAL_X = 920; // opponent goal: home attacks right
const GOAL_Y = 300; // centre of the goal mouth (mouth spans y 250..350)
const SHOOT_RANGE = 340; // px from the opponent goal: close enough to shoot (long-range strikes feed the Roar Meter, so the autopilot takes them from distance too)
const SPRINT_DIST = 200; // px from the ball: sprint when farther than this

/** Clamp a value into a range. */
function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Normalised direction from (x, y) toward (tx, ty). */
function dirTo(x, y, tx, ty) {
  const dx = tx - x;
  const dy = ty - y;
  const len = Math.hypot(dx, dy) || 1;
  return { mx: dx / len, my: dy / len, dist: len };
}

/**
 * Pick the best passing option: the teammate farthest from any
 * opponent, preferring one ahead of the ball carrier.
 * @returns {{ x: number, y: number, openness: number } | null}
 */
function bestPassTarget(state, me) {
  let best = null;
  for (const mate of state.players) {
    if (mate.team !== me.team || mate === me) continue;
    // Openness: distance to the nearest opponent.
    let nearestOpp = Infinity;
    for (const opp of state.players) {
      if (opp.team === me.team) continue;
      nearestOpp = Math.min(nearestOpp, Math.hypot(opp.x - mate.x, opp.y - mate.y));
    }
    // Prefer teammates ahead (toward the opponent goal) and open — the
    // ahead bonus is large so the move progresses upfield instead of
    // going sideways forever.
    const aheadBonus = mate.x > me.x ? 120 : 0;
    const openness = nearestOpp + aheadBonus;
    if (!best || openness > best.openness) {
      best = { x: mate.x, y: mate.y, openness };
    }
  }
  // Only pass when the target is genuinely open.
  return best && best.openness > 130 ? best : null;
}

/**
 * Decide the next input for the controlled player.
 * @param {Object} state - the shared game state (read-only here)
 * @param {number} dt - step size in seconds (unused; kept for the sim signature)
 * @returns {{ mx: number, my: number, pass: boolean, shoot: boolean, sprint: boolean }}
 */
export function autopilot(state, dt) {
  const idle = { mx: 0, my: 0, pass: false, shoot: false, sprint: false };
  if (!state || !Array.isArray(state.players) || !state.ball) return idle;

  const me =
    state.players.find((p) => p.controlled) ||
    state.players.find((p) => p.team === 'home' && p.hasBall);
  if (!me) return idle;

  const ball = state.ball;
  const ballOwner = ball.owner || null;
  const distToBall = Math.hypot(ball.x - me.x, ball.y - me.y);
  const sprint = distToBall > SPRINT_DIST && (me.stamina ?? 100) > 30;

  // 1) We have the ball: dribble upfield, pass if a mate is open,
  //    shoot when inside range of the opponent goal.
  if (ballOwner === me || me.hasBall) {
    const toGoal = dirTo(me.x, me.y, GOAL_X, GOAL_Y);
    if (toGoal.dist <= SHOOT_RANGE) {
      return { mx: toGoal.mx, my: toGoal.my, pass: false, shoot: true, sprint: false };
    }
    const target = bestPassTarget(state, me);
    if (target) {
      const toMate = dirTo(me.x, me.y, target.x, target.y);
      return { mx: toMate.mx, my: toMate.my, pass: true, shoot: false, sprint: false };
    }
    // No open pass: dribble toward goal, drifting back toward the
    // centre line when hugging a touchline so we stay in play.
    const drift = clamp((GOAL_Y - me.y) / 200, -0.5, 0.5);
    const mx = clamp(toGoal.mx + 0.15, -1, 1);
    const my = clamp(toGoal.my + drift * 0.4, -1, 1);
    return { mx, my, pass: false, shoot: false, sprint };
  }

  // 2) A teammate has the ball: move into space ahead of the carrier
  //    so the carrier has a passing option.
  if (ballOwner && ballOwner.team === me.team) {
    const support = { x: clamp(ball.x + 140, FIELD.left, FIELD.right), y: me.spot ? me.spot.y : me.y };
    const d = dirTo(me.x, me.y, support.x, support.y);
    if (d.dist < 12) return idle;
    return { mx: d.mx, my: d.my, pass: false, shoot: false, sprint: false };
  }

  // 3) Ball is loose or with the opponent: chase it (press the carrier).
  const chase = dirTo(me.x, me.y, ball.x, ball.y);
  if (chase.dist < 10) return { mx: 0, my: 0, pass: false, shoot: false, sprint: false };
  return { mx: chase.mx, my: chase.my, pass: false, shoot: false, sprint };
}
