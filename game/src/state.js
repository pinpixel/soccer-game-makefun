/**
 * state.js — ROAR LEAGUE shared state shape.
 *
 * Owns the one state object every module reads and mutates. createState
 * builds a fresh state for a seed; createPlayers builds the 22 players in a
 * 4-4-2 formation; resetMatch returns a state to kickoff condition between
 * matches (score, clock, ball, roar, stats, cards, events, result).
 * No drawing, no audio, no network here — pure data.
 */

import {
  FIELD_LEFT, FIELD_RIGHT, FIELD_TOP, FIELD_BOTTOM, FIELD_CX, FIELD_CY, GOAL,
  PLAYER_R, GK_R,
} from './config.js';
import { mulberry32 } from './random.js';

// 4-4-2 formation spots, expressed as fractions of the field from the team's
// own goal line (u) and from the top touchline (v). Home attacks right, away
// attacks left, so away spots are mirrored horizontally.
const FORMATION = [
  { role: 'GK', num: 1, u: 0.03, v: 0.50 },
  { role: 'DF', num: 2, u: 0.16, v: 0.16 },
  { role: 'DF', num: 3, u: 0.15, v: 0.38 },
  { role: 'DF', num: 4, u: 0.15, v: 0.62 },
  { role: 'DF', num: 5, u: 0.16, v: 0.84 },
  { role: 'MF', num: 6, u: 0.38, v: 0.14 },
  { role: 'MF', num: 7, u: 0.36, v: 0.38 },
  { role: 'MF', num: 8, u: 0.36, v: 0.62 },
  { role: 'MF', num: 9, u: 0.38, v: 0.86 },
  { role: 'FW', num: 10, u: 0.62, v: 0.36 },
  { role: 'FW', num: 11, u: 0.62, v: 0.64 },
];

// Original player names (one per shirt number, shared by both teams).
const NAMES = [
  'Ash Carter', 'Ben Okafor', 'Cole Marsh', 'Dan Whitfield', 'Eli Frost',
  'Finn Gallagher', 'Gus Thornton', 'Hugo Barrett', 'Ivo Sandoval',
  'Jay Merrick', 'Kai Lindqvist',
];

/**
 * Build the 22 players for two clubs in a 4-4-2.
 * @param {object} homeClub club object (needs id, name, colors, rating)
 * @param {object} awayClub club object
 * @param {function} rng seeded random function
 */
export function createPlayers(homeClub, awayClub, rng) {
  const players = [];
  const mkTeam = (club, team, flip) => {
    FORMATION.forEach((slot, i) => {
      const u = flip ? 1 - slot.u : slot.u;
      // Away spots sit a touch lower: mirroring puts the away forwards
      // almost exactly on the home midfielders (18px apart at kickoff),
      // so their circles overlapped. An 8% vertical shift separates them
      // by ~34px, clear of two player diameters.
      const v = flip ? Math.min(0.95, slot.v + 0.05) : slot.v;
      const x = FIELD_LEFT + u * (FIELD_RIGHT - FIELD_LEFT);
      // y from the field rect, not a magic 60/480 pair, so a pitch resize
      // in config.js can never desync the formation from the lines.
      const y = FIELD_TOP + v * (FIELD_BOTTOM - FIELD_TOP);
      players.push({
        id: `${team}-${slot.num}`,
        team,
        role: slot.role,
        num: slot.num,
        name: NAMES[i],
        x, y,
        vx: 0, vy: 0,
        spot: { x, y },
        stamina: 100,
        speed: 0.9 + rng() * 0.2,
        hasBall: false,
        controlled: false,
        sentOff: false,
        radius: slot.role === 'GK' ? GK_R : PLAYER_R,
        clubId: club.id,
      });
    });
  };
  mkTeam(homeClub, 'home', false);
  mkTeam(awayClub, 'away', true);
  return players;
}

/**
 * Create a fresh game state. Clubs/stadium/weather are plain data objects
 * supplied by the caller (main.js loads them from the data modules); the
 * defaults here are only placeholders so the state shape is complete.
 */
export function createState(seed = 7, home = null, away = null, stadium = null, weather = null) {
  const rng = mulberry32(seed);
  const fallbackClub = (id, name, short) => ({
    id, name, short, colors: { primary: '#888888', secondary: '#ffffff', trim: '#ffffff' },
    style: 'balanced', rating: 72, stadiumId: 'ember-park', motto: '',
  });
  const h = home || fallbackClub('ember', 'Ember Rovers', 'EMB');
  const a = away || fallbackClub('northgate', 'Northgate Falcons', 'NOR');
  const state = {
    screen: 'title',
    mode: 'quick',
    seed,
    rng,
    home: h,
    away: a,
    stadium: stadium || { id: 'ember-park', name: 'Ember Park', capacity: 12000, surface: 'grass', ticketPrice: 12, crowd: 0.8, colors: { stand: '#14264d', roof: '#c0392b' }, desc: '' },
    weather: weather || { id: 'clear', name: 'Clear', ballFriction: 0.985, playerSpeed: 1, staminaDrain: 1, visibility: 1, desc: '' },
    clock: { minute: 0, second: 0, half: 1, status: 'kickoff' },
    score: { home: 0, away: 0 },
    ball: { x: FIELD_CX, y: FIELD_CY, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: 'home' },
    players: createPlayers(h, a, rng),
    roar: { meter: 0, timeLeft: 0, active: false },
    stats: {
      shots: { home: 0, away: 0 }, onTarget: { home: 0, away: 0 },
      poss: { home: 0, away: 0 }, fouls: { home: 0, away: 0 },
      corners: { home: 0, away: 0 }, saves: { home: 0, away: 0 },
      passes: { home: 0, away: 0 },
    },
    cards: [],
    events: [],
    feats: { unlocked: [], fresh: [] },
    purse: 1000,
    tickets: 0,
    cup: null,
    season: null,
    // Career counters persist across matches (never reset by resetMatch);
    // they feed the 60 feats. Per-match counters live in state.match and
    // are rebuilt by resetMatch. The human always plays as the home side:
    // cup/season fixtures stage the player's club at home, and fixtureAway
    // remembers when the real fixture had the player away (for the Away Day
    // feat). selectMode is which mode the select screen will start.
    career: {
      goals: 0, wins: 0, draws: 0, matches: 0, cleanSheets: 0, saves: 0,
      roarGoals: 0, roarFills: 0, cupWins: 0, seasonGoals: 0,
      seasonConceded: 0, cupConceded: 0, unbeatenRun: 0,
      cleanSheetStreak: 0,
    },
    match: {
      goals: 0, longRangeGoals: 0, saves: 0, roarFills: 0, conceded: 0,
      wasDownTwo: false, minDiff: 0,
    },
    fixtureAway: false,
    selectMode: 'quick',
    boost: false,
    boostActive: false,
    effects: [],
    result: null,
    selected: { homeId: 'ember', awayId: 'northgate', stadiumId: 'ember-park', weatherId: 'clear' },
    muted: false,
    paused: false,
  };
  return state;
}

/** Return a state to kickoff condition (new match, same clubs/mode). */
export function resetMatch(state) {
  state.clock = { minute: 0, second: 0, half: 1, status: 'kickoff' };
  state.score = { home: 0, away: 0 };
  state.ball = { x: FIELD_CX, y: FIELD_CY, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: 'home' };
  state.players = createPlayers(state.home, state.away, state.rng);
  state.roar = { meter: 0, timeLeft: 0, active: false };
  state.stats = {
    shots: { home: 0, away: 0 }, onTarget: { home: 0, away: 0 },
    poss: { home: 0, away: 0 }, fouls: { home: 0, away: 0 },
    corners: { home: 0, away: 0 }, saves: { home: 0, away: 0 },
    passes: { home: 0, away: 0 },
  };
  state.cards = [];
  state.events = [];
  state.feats.fresh = [];
  // Fresh per-match counters for the feats; career counters survive.
  state.match = {
    goals: 0, longRangeGoals: 0, saves: 0, roarFills: 0, conceded: 0,
    wasDownTwo: false, minDiff: 0,
  };
  // A bought training boost applies to this match only: stamina drains
  // slower (see players.js). It is spent at kickoff, win or lose.
  state.boostActive = state.boost === true;
  state.boost = false;
  state.fixtureAway = state.fixtureAway === true;
  state.effects = [];
  state.result = null;
  state.paused = false;
}

/** Push a commentary event, keeping at most 40 (newest last). */
export function addEvent(state, minute, text, kind = 'info') {
  state.events.push({ minute, text, kind });
  if (state.events.length > 40) state.events.splice(0, state.events.length - 40);
}
