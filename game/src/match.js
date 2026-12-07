/**
 * match.js — match flow for ROAR LEAGUE.
 *
 * updateMatch runs one fixed step of a live match: clock, players, ball,
 * goals (long-range detection for the Roar Meter, double goals in ROAR
 * TIME), kickoff resets, set pieces, half-time, and full-time (result +
 * scorers + MOTM + feats + economy). Ball physics lives in ball.js.
 */

import {
  FIELD_LEFT, FIELD_RIGHT, FIELD_TOP, FIELD_BOTTOM, FIELD_CX, FIELD_CY,
  HALF_MINUTES, MATCH_MINUTES, STEPS_PER_MINUTE, inBox, clamp,
} from './config.js';
import { updateBall, placeBall, giveBall, freeBall } from './ball.js';
import { updatePlayers, autoSwitch } from './players.js';
import { tryShoot } from './actions.js';
import { addRoar, updateRoar, isRoarTime } from './roar.js';
import { addEvent } from './state.js';
import { recordSave, recordPossession } from './stats.js';
import { checkFeats } from './feats.js';
import { awardMatch, ticketIncome } from './economy.js';

// Fractional game-minutes accumulate here (WeakMap keyed by state) so the
// clock stays exact without adding a field to the shared state shape.
const clockAcc = new WeakMap();
function clockMinutes(state) { return clockAcc.get(state) || 0; }
function setClockMinutes(state, total) {
  clockAcc.set(state, total);
  state.clock.minute = Math.min(MATCH_MINUTES, Math.floor(total));
  state.clock.second = Math.floor((total - Math.floor(total)) * 60);
}

/** Reset both teams to their formation spots for a kickoff. */
export function kickoffReset(state, concedingTeam) {
  for (const p of state.players) {
    if (p.sentOff) continue;
    p.x = p.spot.x;
    p.y = p.spot.y;
    p.vx = 0; p.vy = 0;
    p.hasBall = false;
    p.controlled = false;
  }
  placeBall(state, FIELD_CX, FIELD_CY);
  // The team that conceded kicks off.
  const kicker = state.players.find((p) => p.team === concedingTeam && p.role === 'FW' && !p.sentOff)
    || state.players.find((p) => p.team === concedingTeam && !p.sentOff);
  if (kicker) giveBall(state, kicker);
  autoSwitch(state);
  state.clock.status = 'playing';
}

/** Score a goal: roar, events, effects, feats, kickoff reset. */
export function handleGoal(state, team, sfx = () => {}) {
  const minute = state.clock.minute;
  const scorer = state.ball._shooter || null;
  const shotFrom = state.ball._shotFrom || null;
  const longRange = shotFrom ? !inBox(shotFrom.x, shotFrom.y, team === 'home' ? 'away' : 'home') : false;
  // Thunderbolt distance: shot origin to the goal mouth centre.
  const goalX = team === 'home' ? FIELD_RIGHT : FIELD_LEFT;
  const shotDistance = shotFrom ? Math.hypot(goalX - shotFrom.x, FIELD_CY - shotFrom.y) : 0;
  const wasRoarGoal = isRoarTime(state);
  delete state.ball._shotFrom; // one shot, one reading — never reuse it
  delete state.ball._shooter;
  const doubleGoal = wasRoarGoal;
  const points = doubleGoal ? 2 : 1;

  state.score[team] += points;
  // Career + per-match counters (player feats count the home side's goals;
  // the human always plays as home — see modes.js).
  const m = state.match || { goals: 0, longRangeGoals: 0, conceded: 0 };
  const c = state.career || {};
  if (team === 'home') {
    m.goals += 1;
    c.goals = (c.goals || 0) + 1;
    if (longRange) m.longRangeGoals += 1;
    if (wasRoarGoal) c.roarGoals = (c.roarGoals || 0) + 1;
  } else {
    m.conceded += 1;
  }
  const scorerName = scorer ? scorer.name : (team === 'home' ? state.home.name : state.away.name);
  const label = doubleGoal ? `ROAR TIME! ${scorerName} scores — counts DOUBLE!` : `GOAL! ${scorerName} scores for ${team === 'home' ? state.home.name : state.away.name}`;
  addEvent(state, minute, label, 'goal');
  state.effects.push({ kind: 'ring', x: state.ball.x, y: state.ball.y, t: 0, life: 1.2, color: '#ffd166' });
  if (longRange) {
    state.effects.push({ kind: 'confetti', x: state.ball.x, y: state.ball.y, t: 0, life: 2, color: '#ffd166' });
    addRoar(state, 34, 'long-range goal', sfx);
  } else {
    addRoar(state, 12, 'goal', sfx);
  }
  if (!state.result) state.result = { scoreH: 0, scoreA: 0, scorers: [], motm: null };
  state.result.scorers.push({ minute, team, name: scorerName, longRange, double: doubleGoal });
  sfx('goal');
  if (state.roar.active) {
    // ROAR TIME is spent by the double goal.
    state.roar.active = false;
    state.roar.timeLeft = 0;
  }
  checkFeats(state, 'goal', {
    team, longRange, double: doubleGoal, minute, shotDistance,
    roarGoal: wasRoarGoal,
    careerGoals: c.goals || 0,
    goalsInMatch: m.goals,
    longRangeGoals: m.longRangeGoals,
    careerRoarGoals: c.roarGoals || 0,
    wasLosing: (state.score.home - state.score.away) < 0,
  });
  // ROAR TIME goal feats fire on their own 'roar' event: the meter-fill
  // event in roar.js cannot know a goal was scored during ROAR TIME.
  if (wasRoarGoal) {
    checkFeats(state, 'roar', {
      roarGoal: true,
      doubleGoal,
      careerRoarGoals: c.roarGoals || 0,
      wasLosing: (state.score.home - state.score.away) < 0,
    });
  }
  freeBall(state);
  kickoffReset(state, team === 'home' ? 'away' : 'home');
}

/** Place a set piece: throw-in, corner, or goal kick. */
export function handleSetPiece(state, kind, team, sfx = () => {}) {
  const b = state.ball;
  const attackingRight = team === 'home';
  if (kind === 'throw') {
    placeBall(state, clamp(b.x, FIELD_LEFT + 20, FIELD_RIGHT - 20), b.y <= 300 ? FIELD_TOP + 14 : FIELD_BOTTOM - 14);
  } else if (kind === 'corner') {
    const cx = attackingRight ? FIELD_RIGHT - 12 : FIELD_LEFT + 12;
    const cy = b.y <= 300 ? FIELD_TOP + 12 : FIELD_BOTTOM - 12;
    placeBall(state, cx, cy);
    state.stats.corners[team] += 1;
  } else {
    // Goal kick: keeper's box, in front of the defending goal.
    const gx = attackingRight ? FIELD_LEFT + 90 : FIELD_RIGHT - 90;
    placeBall(state, gx, FIELD_CY);
  }
  const taker = state.players.find((p) => p.team === team && p.role !== 'GK' && !p.sentOff
    && Math.abs(p.x - b.x) + Math.abs(p.y - b.y) < 400)
    || state.players.find((p) => p.team === team && !p.sentOff);
  if (taker) giveBall(state, taker);
  if (team === 'home') autoSwitch(state); // human drives the set-piece taker
  addEvent(state, state.clock.minute, `${kind === 'throw' ? 'Throw-in' : kind === 'corner' ? 'Corner' : 'Goal kick'} — ${team === 'home' ? state.home.short : state.away.short}`, 'info');
  sfx('whistle');
}

/** Pick man of the match: most goals (home-biased tie). */
function pickMotm(state) {
  const counts = {};
  for (const s of (state.result ? state.result.scorers : [])) counts[s.name] = (counts[s.name] || 0) + 1;
  let best = null;
  let bestN = -1;
  for (const p of state.players) {
    const n = counts[p.name] || 0;
    if (n > bestN) { bestN = n; best = p; }
  }
  return best ? best.name : state.players[0].name;
}

/** Wrap up the match: result, MOTM, feats, economy, screen change. */
export function finishMatch(state, sfx = () => {}) {
  const { home, away } = state.score;
  state.clock.status = 'ended';
  const winner = home > away ? 'home' : away > home ? 'away' : 'draw';
  // The human always plays as the home side (modes.js stages the player's
  // club at home even for away fixtures), so the purse is paid from the
  // player's perspective: home win = win, away win = loss.
  const playerResult = winner === 'draw' ? 'draw' : winner === 'home' ? 'win' : 'loss';
  state.result = state.result || { scoreH: home, scoreA: away, scorers: [], motm: null };
  state.result.scoreH = home;
  state.result.scoreA = away;
  state.result.motm = pickMotm(state);
  state.result.winner = winner;
  state.result.playerResult = playerResult;
  addEvent(state, MATCH_MINUTES, `FULL TIME — ${state.home.name} ${home}–${away} ${state.away.name}`, 'info');
  // Career counters for the feats.
  const c = state.career || {};
  const m = state.match || {};
  c.matches = (c.matches || 0) + 1;
  if (playerResult === 'win') {
    c.wins = (c.wins || 0) + 1;
    c.unbeatenRun = (c.unbeatenRun || 0) + 1;
  } else if (playerResult === 'draw') {
    c.draws = (c.draws || 0) + 1;
    c.unbeatenRun = (c.unbeatenRun || 0) + 1;
  } else {
    c.unbeatenRun = 0;
  }
  if (m.conceded === 0) {
    c.cleanSheets = (c.cleanSheets || 0) + 1;
    c.cleanSheetStreak = (c.cleanSheetStreak || 0) + 1;
  } else {
    c.cleanSheetStreak = 0;
  }
  if (state.mode === 'season') {
    c.seasonGoals = (c.seasonGoals || 0) + home;
    c.seasonConceded = (c.seasonConceded || 0) + away;
  }
  if (state.mode === 'cup') c.cupConceded = (c.cupConceded || 0) + away;
  awardMatch(state, playerResult);
  const gate = ticketIncome(state);
  state.tickets = gate;
  const totalGoalsMatch = home + away;
  checkFeats(state, 'matchEnd', {
    winner, scoreH: home, scoreA: away, totalGoalsMatch,
    concededInMatch: m.conceded || 0,
    careerCleanSheets: c.cleanSheets || 0,
    careerMatches: c.matches || 0,
    // The five feats below read their fields from 'matchEnd' only —
    // without them they could never unlock (see feats.js).
    won: playerResult === 'win',
    margin: home - away,
    unbeatenRun: c.unbeatenRun || 0,
    careerDraws: c.draws || 0,
    goalsInMatch: m.goals || 0,
    cleanSheetStreak: c.cleanSheetStreak || 0,
    wasDownTwo: m.wasDownTwo === true,
  });
  checkFeats(state, 'win', {
    winner, won: playerResult === 'win',
    careerWins: c.wins || 0,
    unbeatenRun: c.unbeatenRun || 0,
    away: state.fixtureAway === true,
    weatherId: state.weather ? state.weather.id : 'clear',
    wasDownTwo: m.wasDownTwo === true,
    underdogWin: playerResult === 'win' && state.home.rating < state.away.rating,
    margin: home - away,
  });
  sfx('whistle');
  state.screen = 'over';
}

/** One fixed step of a live match (input = readInput() snapshot). */
export function updateMatch(state, input, dt, sfx = () => {}) {
  if (state.clock.status === 'ended' || state.paused) return;

  // Clock: one game-minute per 100 fixed steps.
  const total = clockMinutes(state) + 1 / STEPS_PER_MINUTE;
  setClockMinutes(state, total);
  if (state.clock.half === 1 && total >= HALF_MINUTES) {
    state.clock.half = 2;
    state.screen = 'half';
    state.clock.status = 'paused';
    addEvent(state, HALF_MINUTES, 'HALF TIME', 'info');
    sfx('whistle');
    // Kickoff spots for half 2 are set now, but play does NOT resume here:
    // main.js waits for the player's confirm on the half-time screen.
    kickoffReset(state, 'away');
    state.clock.status = 'paused';
  }
  if (total >= MATCH_MINUTES) {
    setClockMinutes(state, MATCH_MINUTES);
    finishMatch(state, sfx);
    return;
  }

  updateRoar(state, 1 / STEPS_PER_MINUTE);
  // Comeback tracking for the feats: remember if the home side ever trailed
  // by two or more (from the player's perspective).
  const diff = state.score.home - state.score.away;
  if (state.match) {
    if (diff < (state.match.minDiff || 0)) state.match.minDiff = diff;
    if (diff <= -2) state.match.wasDownTwo = true;
  }
  updatePlayers(state, input, dt);
  recordPossession(state, dt);

  // Away AI shoots when its carrier gets in range (deliberately hesitant:
  // 0.25% per step inside 220px, so the away side scores a handful across a
  // match, not one every minute — at 2% it fired ~40 shots a match).
  const awayCarrier = state.ball.owner && state.ball.owner.team === 'away' ? state.ball.owner : null;
  if (awayCarrier) {
    const dGoal = Math.hypot(awayCarrier.x - FIELD_LEFT, awayCarrier.y - FIELD_CY);
    if (dGoal < 260 && state.rng() < 0.005) tryShoot(state, 0.7 + state.rng() * 0.3, sfx);
  }

  // Away AI challenges the home carrier: a nearby defender may win it.
  // (The human tackles with L; the AI needs its own steal chance, or the
  // home carrier could never lose the ball.) Defenders tackle harder in
  // their own defensive third, so a sprinting carrier cannot walk
  // unchallenged to the box.
  const homeCarrier = state.ball.owner && state.ball.owner.team === 'home' ? state.ball.owner : null;
  if (homeCarrier) {
    const stealRate = state.ball.x > 640 ? 0.008 : 0.003;
    for (const p of state.players) {
      if (p.team !== 'away' || p.sentOff || p.role === 'GK') continue;
      if (Math.hypot(p.x - homeCarrier.x, p.y - homeCarrier.y) < 22 && state.rng() < stealRate) {
        freeBall(state);
        giveBall(state, p);
        addEvent(state, state.clock.minute, `${p.name} wins the ball back`, 'info');
        break;
      }
    }
  }

  // The mirror image: the home presser (the AI teammate closing the away
  // carrier) may win it back too. Without this the away side kept the ball
  // three quarters of the match, because only the human's L-tackle could
  // ever take it off them.
  const awayCarrier2 = state.ball.owner && state.ball.owner.team === 'away' ? state.ball.owner : null;
  if (awayCarrier2) {
    for (const p of state.players) {
      if (p.team !== 'home' || p.sentOff || p.role === 'GK' || p.controlled) continue;
      if (Math.hypot(p.x - awayCarrier2.x, p.y - awayCarrier2.y) < 22 && state.rng() < 0.002) {
        freeBall(state);
        giveBall(state, p);
        addEvent(state, state.clock.minute, `${p.name} wins the ball back`, 'info');
        break;
      }
    }
  }

  updateBall(state, dt, {
    onGoal: (team) => handleGoal(state, team, sfx),
    onOut: (kind, team) => handleSetPiece(state, kind, team, sfx),
  });

  // A loose ball near a player is picked up. Goalkeepers may also parry a
  // fast shot: shots are lofted (z > 0), so the save check accepts z < 40 —
  // requiring z === 0 made every shot unsaveable while still in the air.
  // A pass in flight (_passTarget set) belongs to its target: anyone else
  // can only intercept it by standing on it (within 12px), otherwise the
  // generic pickup would hand every pass to the nearest pressing opponent
  // and no team could ever keep the ball.
  if (!state.ball.owner) {
    let best = null;
    let bestD = 26;
    for (const p of state.players) {
      if (p.sentOff) continue;
      const d = Math.hypot(p.x - state.ball.x, p.y - state.ball.y);
      if (d < bestD) { bestD = d; best = p; }
    }
    if (best) {
      const isPass = !!state.ball._passTarget;
      const isTarget = isPass && state.ball._passTarget === best.id;
      // A pass in flight belongs to its target: anyone else can only
      // intercept it by standing on it (within 12px) AND only after the
      // ball has flown its first 6 steps — otherwise every pass made
      // with a marker on the carrier was blocked at the source and the
      // ball ping-ponged between tackler and interceptor forever.
      const freshPass = isPass && (state.ball._passAge || 0) < 6;
      const intercepted = isPass && !isTarget && (bestD > 12 || freshPass);
      if (!intercepted) {
        // Keeper parry: a fast shot at the keeper becomes a save, not a goal.
        // Even a great keeper does not stop everything: the parry itself is
        // a seeded 55% chance, so long-range strikes (which give the keeper
        // time to set) still sometimes beat him — otherwise 50-shot matches
        // ended 0-0 and the Roar Meter never filled.
        const ballSpeed = Math.hypot(state.ball.vx, state.ball.vy);
        if (best.role === 'GK' && ballSpeed > 320 && state.ball.z < 40 && state.rng() < 0.55) {
          recordSave(state, best.team);
          // Save feats count the player's keeper (home side).
          if (best.team === 'home') {
            if (state.match) state.match.saves += 1;
            if (state.career) state.career.saves = (state.career.saves || 0) + 1;
            checkFeats(state, 'save', {
              savesInMatch: state.match ? state.match.saves : 0,
              concededInMatch: state.match ? state.match.conceded : 0,
              careerSaves: state.career ? state.career.saves : 0,
            });
          }
          state.ball.vx = -state.ball.vx * 0.4;
          state.ball.vy = (state.rng() - 0.5) * 300;
          state.ball.vz = 120;
          state.effects.push({ kind: 'ring', x: state.ball.x, y: state.ball.y, t: 0, life: 0.8, color: '#ffffff' });
          sfx('save');
        } else if (state.ball.z === 0) {
          giveBall(state, best);
          delete state.ball._passTarget; // received (or intercepted) — no longer in flight
          delete state.ball._passAge;
        }
      }
    }
  }

  // Keep control on the home ball carrier; if the away side has it and our
  // controlled player is stranded far from the action, switch to the
  // nearest home player so the human can defend.
  if (state.ball.owner && state.ball.owner.team === 'home' && !state.ball.owner.controlled) {
    autoSwitch(state);
  } else if (!state.ball.owner || state.ball.owner.team !== 'home') {
    const ctrl = state.players.find((p) => p.controlled);
    const ctrlFar = ctrl && Math.hypot(ctrl.x - state.ball.x, ctrl.y - state.ball.y) > 260;
    if (!ctrl || ctrlFar) autoSwitch(state);
  }
  // Pass completion: a pass in flight that reaches its target is caught.
  if (state.ball._passTarget && !state.ball.owner) {
    const target = state.players.find((p) => p.id === state.ball._passTarget);
    if (target && Math.hypot(target.x - state.ball.x, target.y - state.ball.y) < 24) {
      giveBall(state, target);
      delete state.ball._passTarget;
    }
  }
}
