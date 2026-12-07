/**
 * shots.js — photo mode staging for ROAR LEAGUE.
 * Each named shot runs the real sim from a seed to a deterministic
 * moment, then leaves the state frozen for main.js to render one
 * frame. Used by `?shot=cover|kickoff|cup|trophy&seed=7` and by the
 * screenshot pipeline. Never uses Math.random; all randomness flows
 * through the seeded rng.
 */

import { updateMatch } from './match.js';
import { autopilot } from './autopilot.js';
import { CLUBS, byId as clubById } from './clubs/index.js';
import { byId as stadiumById } from './stadiums/index.js';
import { byId as weatherById } from './weather/index.js';
import { startQuickMatch, startCup } from './modes.js';
import { simCupRound, advanceCup } from './cup.js';
import { cupPrize, ticketIncome } from './economy.js';
import { mulberry32 } from './random.js';

/** The four photo-mode scene names, in screenshot order. */
export const SHOT_NAMES = ['cover', 'kickoff', 'cup', 'trophy'];

/** Fixed sim step used when advancing a staged scene (1/60 s). */
const STEP = 1 / 60;
/** Confetti palette: gold, cream, home red, away blue. */
const CONFETTI_COLORS = ['#ffd166', '#f5efe0', '#c0392b', '#2471a3', '#2e7d46'];

/** Push `count` confetti effects around (x, y), using the seeded rng. */
function addConfetti(state, x, y, count, rng) {
  for (let i = 0; i < count; i++) {
    state.effects.push({
      kind: 'confetti',
      x: x + (rng() - 0.5) * 220,
      y: y + (rng() - 0.5) * 160,
      t: rng() * 0.6,
      life: 2 + rng() * 2,
      color: CONFETTI_COLORS[Math.floor(rng() * CONFETTI_COLORS.length)],
    });
  }
}

/** Advance the real sim `steps` fixed steps, driven by the autopilot. */
function stepSim(state, steps) {
  for (let i = 0; i < steps; i++) {
    const input = autopilot(state, STEP);
    updateMatch(state, input, STEP);
  }
}

/** The default selection every staged shot starts from. */
function defaultSelection() {
  return {
    homeId: 'ember',
    awayId: 'northgate',
    stadiumId: 'ember-park',
    weatherId: 'clear',
  };
}

/**
 * Stage the cover shot: 67th minute, Ember Rovers 2–1 up, Roar Meter
 * at 96, ball mid-flight toward the away goal after a long-range
 * strike, confetti bursting at the far end.
 */
function stageCover(state, rng) {
  const sel = defaultSelection();
  startQuickMatch(state, sel);
  state.screen = 'match';
  state.clock.minute = 67;
  state.clock.second = 0;
  state.clock.half = 2;
  state.clock.status = 'playing';
  state.score.home = 2;
  state.score.away = 1;
  state.roar.meter = 96;
  state.roar.active = false;
  state.roar.timeLeft = 0;

  // A match with a history: shots, possession, and the goals so far.
  state.stats.shots = { home: 9, away: 6 };
  state.stats.onTarget = { home: 5, away: 3 };
  state.stats.poss = { home: 54, away: 46 };
  state.stats.saves = { home: 2, away: 3 };
  state.stats.passes = { home: 210, away: 180 };
  state.stats.corners = { home: 4, away: 2 };
  state.stats.fouls = { home: 6, away: 8 };
  state.events.push(
    { minute: 23, text: 'GOAL! Ember Rovers strike from distance.', kind: 'goal' },
    { minute: 41, text: 'Northgate Falcons pull one back.', kind: 'goal' },
    { minute: 58, text: 'GOAL! Ember Rovers retake the lead.', kind: 'goal' },
    { minute: 67, text: 'The Roar Meter is nearly full — the crowd is on its feet!', kind: 'info' },
  );

  // The shooter: a home forward at the edge of the box, shot just taken.
  const shooter = state.players.find((p) => p.team === 'home' && p.role === 'FW');
  if (shooter) {
    shooter.x = 640;
    shooter.y = 300;
    shooter.hasBall = false;
  }
  // Ball mid-flight toward the away goal, rising slightly, ownerless.
  state.ball.x = 740;
  state.ball.y = 285;
  state.ball.z = 20;
  state.ball.vx = 540;
  state.ball.vy = -30;
  state.ball.vz = 0;
  state.ball.owner = null;
  state.ball.lastTouch = 'home';

  // Let the real sim carry the ball a few steps so the frame is alive,
  // then pin the clock back to exactly 67:00 — and the Roar Meter back
  // to 96, since the sim's slow decay would otherwise shave it to ~95.8.
  stepSim(state, 10);
  state.clock.minute = 67;
  state.clock.second = 0;
  state.roar.meter = 96;
  state.roar.active = false;

  addConfetti(state, 880, 300, 24, rng);
  state.effects.push({
    kind: 'ring', x: 920, y: 300, t: 0, life: 1.2, color: '#ffd166',
  });
}

/**
 * Stage the kickoff shot: 0–0 at 00:00, both teams in formation,
 * ball on the centre spot ready for kick-off.
 */
function stageKickoff(state, _rng) {
  const sel = defaultSelection();
  startQuickMatch(state, sel);
  state.screen = 'match';
  state.clock.minute = 0;
  state.clock.second = 0;
  state.clock.half = 1;
  state.clock.status = 'kickoff';
  state.score.home = 0;
  state.score.away = 0;
  state.roar.meter = 0;
  state.roar.active = false;
  state.roar.timeLeft = 0;

  // Ball dead centre, at the feet of the home centre-forward.
  const striker = state.players.find((p) => p.team === 'home' && p.role === 'FW');
  state.ball.x = 480;
  state.ball.y = 300;
  state.ball.z = 0;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.vz = 0;
  state.ball.owner = striker || null;
  state.ball.lastTouch = 'home';
  if (striker) {
    striker.x = 468;
    striker.y = 300;
    striker.hasBall = true;
  }
  state.events.push({
    minute: 0,
    text: 'Welcome to Ember Park!',
    kind: 'info',
  });
}

/**
 * Stage the cup shot: the cup screen at the quarter-final stage.
 * The bracket is cumulative (see cup.js): 8 round-of-16 ties, all
 * played — Ember Rovers through 2–0 — then 4 quarter-final ties,
 * Ember's played 2–0 and the rest to come. The bracket is built by
 * the real cup machinery (makeCup via startCup, simCupRound,
 * advanceCup), so the quarter-finalists are the real R16 winners —
 * the old hand-built staging repeated Ember's R16 opponent in the
 * QF and paired clubs that had already been eliminated.
 */
function stageCup(state, rng) {
  const sel = defaultSelection();
  startCup(state, sel);
  state.screen = 'cup';
  state.mode = 'cup';

  // Sim every R16 tie that does not involve Ember, then record Ember's
  // R16 win 2-0 through advanceCup, which builds the quarter-finals
  // from the real R16 winners.
  simCupRound(state.cup, rng);
  const r16Tie = state.cup.bracket.find(
    (t) => t.round === 1 && (t.home === 'ember' || t.away === 'ember'),
  );
  if (r16Tie) {
    advanceCup(state.cup, {
      home: r16Tie.home,
      away: r16Tie.away,
      scoreH: r16Tie.home === 'ember' ? 2 : 0,
      scoreA: r16Tie.home === 'ember' ? 0 : 2,
    });
  }
  // Quarter-final stage: Ember's QF tie is played 2-0 against the real
  // QF opponent (a winner from the round of 16); the other three QF
  // ties are still to come, so they stay unplayed. Recorded directly,
  // not via advanceCup, so the round stays at 2 and no semi-final is
  // built yet.
  const qfTie = state.cup.bracket.find(
    (t) => t.round === 2 && (t.home === 'ember' || t.away === 'ember'),
  );
  if (qfTie) {
    qfTie.scoreH = qfTie.home === 'ember' ? 2 : 0;
    qfTie.scoreA = qfTie.home === 'ember' ? 0 : 2;
    qfTie.played = true;
  }
  state.events.push({
    minute: 0,
    text: 'Ember Rovers reach the quarter-finals, 2–0 on the night.',
    kind: 'info',
  });
}

/**
 * Stage the trophy shot: the cup won by Ember Rovers, 3–1 in the
 * final, with full-match stats and confetti over the pitch.
 */
function stageTrophy(state, rng) {
  const sel = defaultSelection();
  startCup(state, sel);
  state.screen = 'trophy';
  state.mode = 'cup';
  state.clock.minute = 90;
  state.clock.second = 0;
  state.clock.half = 2;
  state.clock.status = 'ended';
  state.score.home = 3;
  state.score.away = 1;
  state.roar.meter = 100;
  state.roar.active = false;
  state.roar.timeLeft = 0;

  const home = clubById('ember');
  const away = clubById('northgate');
  state.cup.round = 4;
  state.cup.playerClub = 'ember';
  state.cup.bracket = [
    { home, away, scoreH: 3, scoreA: 1, played: true },
  ];

  state.result = {
    scoreH: 3,
    scoreA: 1,
    scorers: [
      { minute: 18, team: 'home', name: `${home.short} #9` },
      { minute: 44, team: 'away', name: `${away.short} #11` },
      { minute: 61, team: 'home', name: `${home.short} #10` },
      { minute: 83, team: 'home', name: `${home.short} #7` },
    ],
    motm: `${home.short} #10`,
  };
  // The cup pays: the winner's purse grows by the cup prize plus the
  // final's ticket income, mirroring the real flow (awardMatch at full
  // time, then cupPrize in advanceAfterMatch). Without this the trophy
  // screen still showed the pre-final purse of $1,000.
  state.purse = (typeof state.purse === 'number' ? state.purse : 0)
    + cupPrize() + ticketIncome(state);
  state.stats.shots = { home: 12, away: 7 };
  state.stats.onTarget = { home: 7, away: 4 };
  state.stats.poss = { home: 58, away: 42 };
  state.stats.saves = { home: 3, away: 4 };
  state.stats.passes = { home: 260, away: 190 };
  state.stats.corners = { home: 6, away: 3 };
  state.stats.fouls = { home: 9, away: 11 };
  state.events.push(
    { minute: 83, text: 'GOAL! Ember Rovers seal the cup, 3–1!', kind: 'goal' },
    { minute: 90, text: 'FULL TIME — Ember Rovers lift the trophy!', kind: 'info' },
  );

  addConfetti(state, 480, 300, 60, rng);
  state.effects.push({
    kind: 'ring', x: 480, y: 300, t: 0, life: 1.5, color: '#ffd166',
  });
}

/**
 * Stage a deterministic photo-mode scene on the given state.
 * The state is left frozen: main.js renders one frame and does not
 * advance the sim. `seed` (default 7) drives every random choice.
 * @param {Object} state - the shared game state, staged in place
 * @param {string} name - one of SHOT_NAMES
 * @param {number} [seed=7] - determinism seed
 * @returns {Object} the staged state (same object, for chaining)
 */
export function stageShot(state, name, seed = 7) {
  if (!state) throw new Error('stageShot: state is required');
  if (!SHOT_NAMES.includes(name)) {
    throw new Error(`stageShot: unknown shot "${name}" (want one of ${SHOT_NAMES.join(', ')})`);
  }
  // Re-seed the state's rng from the requested seed BEFORE staging, so
  // every random choice below (including inside the mode makers and
  // the sim steps) is driven by this seed. Capturing state.rng first
  // would silently keep whatever seed the caller happened to use.
  state.seed = seed;
  state.rng = mulberry32(seed);
  const rng = state.rng;
  // Resolve the selection through the registries so a bad id fails
  // loudly here instead of silently staging the wrong clubs.
  state.selected = {
    homeId: 'ember',
    awayId: 'northgate',
    stadiumId: 'ember-park',
    weatherId: 'clear',
  };
  state.home = clubById(state.selected.homeId);
  state.away = clubById(state.selected.awayId);
  state.stadium = stadiumById(state.selected.stadiumId);
  state.weather = weatherById(state.selected.weatherId);
  state.paused = false;

  if (name === 'cover') stageCover(state, rng);
  else if (name === 'kickoff') stageKickoff(state, rng);
  else if (name === 'cup') stageCup(state, rng);
  else stageTrophy(state, rng);

  return state;
}
