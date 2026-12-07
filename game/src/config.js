/**
 * config.js — ROAR LEAGUE shared constants.
 *
 * Pitch geometry, match timing, speeds, and the retro-poster colour palette.
 * Every other module reads its numbers from here so the sim and the render
 * can never disagree about where the pitch, the goals, or the boxes are.
 */

// Canvas size (fixed — the game is a static 960x600 page, no scaling).
export const CANVAS_W = 960;
export const CANVAS_H = 600;

// Field rect: the playable grass area inside the stands.
export const FIELD = { x: 40, y: 60, w: 880, h: 480 };
export const FIELD_LEFT = FIELD.x;
export const FIELD_RIGHT = FIELD.x + FIELD.w; // 920
export const FIELD_TOP = FIELD.y;
export const FIELD_BOTTOM = FIELD.y + FIELD.h; // 540
export const FIELD_CX = FIELD.x + FIELD.w / 2; // 480
export const FIELD_CY = FIELD.y + FIELD.h / 2; // 300

// Goals: home defends the left goal (x=40), away defends the right (x=920).
// Goal mouth is 100px tall, centred on the pitch centre line.
export const GOAL = { mouthTop: 250, mouthBottom: 350, mouthMid: 300, depth: 14 };
export const GOAL_Z_MAX = 28; // ball must be below this height to count

// Penalty box: 130px deep from each goal line, y 170..430.
export const BOX = { depth: 130, top: 170, bottom: 430 };
export const BOX_HOME = { x: FIELD_LEFT, w: BOX.depth, top: BOX.top, bottom: BOX.bottom };
export const BOX_AWAY = { x: FIELD_RIGHT - BOX.depth, w: BOX.depth, top: BOX.top, bottom: BOX.bottom };

// Centre circle.
export const CENTRE = { x: FIELD_CX, y: FIELD_CY, r: 70 };

// Match timing: 90 game-minutes. One game-minute = 100 fixed sim steps of
// 1/60s, so a full match lasts ~150 real seconds. Halves at 45:00.
export const MATCH_MINUTES = 90;
export const HALF_MINUTES = 45;
export const STEPS_PER_MINUTE = 100;
export const FIXED_DT = 1 / 60;

// Players and ball.
export const PLAYER_R = 11;
export const GK_R = 12;
export const BALL_R = 7;
export const PLAYER_SPEED = 150; // px/s top speed
export const SPRINT_MULT = 1.35; // sprint multiplier, drains stamina
export const BALL_FRICTION = 0.985; // per fixed step, weather multiplies it
export const SHOT_MIN = 380; // px/s
export const SHOT_MAX = 620; // px/s
export const PASS_SPEED = 420; // px/s
export const STAMINA_DRAIN = 9; // per second while sprinting
export const STAMINA_REGEN = 4; // per second while not sprinting

// The Roar Meter.
export const ROAR_MAX = 100;
export const ROAR_LONG_RANGE = 34; // meter gain for a goal from outside the box
export const ROAR_NORMAL = 12; // meter gain for any other goal
export const ROAR_DECAY_PER_MIN = 1.5; // meter lost per game-minute, no goal
export const ROAR_TIME_MINUTES = 5; // ROAR TIME lasts 5 game-minutes

// Retro poster palette.
export const COLORS = {
  grassA: '#2e7d46',
  grassB: '#359452',
  chalk: '#f5efe0',
  line: '#ffffff',
  navy: '#14264d',
  cream: '#f5efe0',
  gold: '#ffd166',
  homeKit: '#c0392b',
  awayKit: '#2471a3',
  homeTrim: '#f5efe0',
  awayTrim: '#ffd166',
  ball: '#ffffff',
  shadow: 'rgba(0,0,0,0.25)',
};

/** True when (x, y) is inside the penalty box the given team defends. */
export function inBox(x, y, team) {
  if (y < BOX.top || y > BOX.bottom) return false;
  if (team === 'home') return x < FIELD_LEFT + BOX.depth;
  return x > FIELD_RIGHT - BOX.depth;
}

/** X of the goal a team attacks: home attacks right (920), away left (40). */
export function attackGoalX(team) {
  return team === 'home' ? FIELD_RIGHT : FIELD_LEFT;
}

/** Clamp a value into [min, max]. */
export function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

/** Distance between two points. */
export function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}
