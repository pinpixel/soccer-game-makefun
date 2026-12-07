/**
 * Modes — ROAR LEAGUE.
 *
 * The three ways to play: Quick Match (one game), Cup (16-team
 * knockout), Season (16-team league). These functions wire the
 * data registries and the cup/season systems into the shared
 * state, then hand over to resetMatch() (Owner A, state.js),
 * which rebuilds the pitch, players and clock for the new game.
 *
 * Modes never import render, main, or audio — no circular
 * imports. They read clubs, stadiums and weather from the
 * registries, and cup/season state from cup.js / season.js.
 */
import { CLUBS, byId as clubById } from './clubs/index.js';
import { byId as stadiumById } from './stadiums/index.js';
import { byId as weatherById } from './weather/index.js';
import { makeCup } from './cup.js';
import { makeSeason } from './season.js';
import { resetMatch } from './state.js';

/**
 * Resolve a selection (club/stadium/weather ids) into the real
 * objects, falling back to safe defaults when an id is unknown.
 * @param {object} sel — { homeId, awayId, stadiumId, weatherId }
 */
function resolveSelection(sel) {
  const safe = sel && typeof sel === 'object' ? sel : {};
  const home = clubById(safe.homeId) || CLUBS[0];
  let away = clubById(safe.awayId) || CLUBS[1];
  if (away.id === home.id) away = CLUBS.find((c) => c.id !== home.id) || CLUBS[1];
  const stadium = stadiumById(safe.stadiumId)
    || stadiumById(home.stadiumId)
    || null;
  const weather = weatherById(safe.weatherId) || weatherById('clear');
  return { home, away, stadium, weather };
}

/**
 * Put a match onto the state and reset the sim for kickoff:
 * set home/away/stadium/weather, clear any stale result, then
 * resetMatch() rebuilds players, ball, clock and score.
 * @param {object} state — the shared game state
 * @param {object} picked — { home, away, stadium, weather }
 */
function stageMatch(state, picked) {
  state.home = picked.home;
  state.away = picked.away;
  state.stadium = picked.stadium;
  state.weather = picked.weather;
  state.result = null;
  // NOTE: state.boost is deliberately NOT cleared here — a boost
  // bought with buyBoost() must survive staging and apply to
  // this match; match.js clears it after kickoff instead.
  resetMatch(state);
  state.screen = 'match';
}

/**
 * Start a one-off Quick Match with the selected clubs, stadium
 * and weather. The player's club is always the home side here.
 * @param {object} state — the shared game state
 * @param {object} sel — { homeId, awayId, stadiumId, weatherId }
 */
export function startQuickMatch(state, sel) {
  state.mode = 'quick';
  state.cup = null;
  state.season = null;
  stageMatch(state, resolveSelection(sel));
}

/**
 * Start a new Cup run for the selected home club. Builds the
 * 16-club bracket, then stages the player's first tie.
 * @param {object} state — the shared game state
 * @param {object} sel — { homeId, awayId, stadiumId, weatherId }
 */
export function startCup(state, sel) {
  state.mode = 'cup';
  state.season = null;
  state.cup = makeCup(CLUBS, sel && sel.homeId ? sel.homeId : CLUBS[0].id);
  if (state.selected) state.selected.homeId = state.cup.playerClub;
  nextCupMatch(state);
}

/**
 * Start a new Season run for the selected home club. Builds the
 * 15-round league, then stages the player's first fixture.
 * @param {object} state — the shared game state
 * @param {object} sel — { homeId, awayId, stadiumId, weatherId }
 */
export function startSeason(state, sel) {
  state.mode = 'season';
  state.cup = null;
  state.season = makeSeason(CLUBS, sel && sel.homeId ? sel.homeId : CLUBS[0].id);
  if (state.selected) state.selected.homeId = state.season.playerClub;
  nextSeasonMatch(state);
}

/**
 * Pick the weather for a cup/season fixture: the weather the
 * player last selected, or clear when nothing was selected.
 * @param {object} state
 */
function fixtureWeather(state) {
  const id = state.selected && state.selected.weatherId;
  return weatherById(id) || weatherById('clear');
}

/**
 * Stage the player's next cup tie (current round, unplayed).
 * The stadium belongs to whichever club is at home. The human
 * always plays as the home side (players.js / match.js steer
 * the home team), so when the real fixture has the player's club
 * away, the sides are swapped for the played match — the tie
 * itself is kept on state.currentTie so the result can be
 * recorded against the real fixture afterwards, and
 * state.fixtureAway remembers the swap for the Away Day feat.
 * Returns the tie, or null when there is no tie left to play.
 * @param {object} state — the shared game state
 */
export function nextCupMatch(state) {
  const cup = state.cup;
  if (!cup || !Array.isArray(cup.bracket)) return null;
  const tie = cup.bracket.find(
    (t) => !t.played && (t.home === cup.playerClub || t.away === cup.playerClub),
  );
  if (!tie) return null;
  state.currentTie = tie;
  state.fixtureAway = tie.away === cup.playerClub;
  // Stage with the player's club at home; the venue stays the real
  // home club's ground.
  const homeId = state.fixtureAway ? tie.away : tie.home;
  const awayId = state.fixtureAway ? tie.home : tie.away;
  const home = clubById(homeId) || CLUBS[0];
  const away = clubById(awayId) || CLUBS[1];
  const realHome = clubById(tie.home) || CLUBS[0];
  const stadium = stadiumById(realHome.stadiumId) || null;
  state.mode = 'cup';
  stageMatch(state, { home, away, stadium, weather: fixtureWeather(state) });
  return tie;
}

/**
 * Stage the player's next season fixture (current round).
 * The stadium belongs to whichever club is at home. As in the
 * cup, the player's club is staged at home when the real
 * fixture has them away; state.currentFixture + state.fixtureAway
 * keep the real fixture for recording the result. Returns the
 * fixture, or null when the season is over.
 * @param {object} state — the shared game state
 */
export function nextSeasonMatch(state) {
  const season = state.season;
  if (!season || !Array.isArray(season.fixtures)) return null;
  if (season.round > 15) return null;
  const roundFixtures = season.fixtures[season.round - 1];
  if (!roundFixtures) return null;
  const fixture = roundFixtures.find(
    (f) => !f.played && (f.home === season.playerClub || f.away === season.playerClub),
  );
  if (!fixture) return null;
  state.currentFixture = fixture;
  state.fixtureAway = fixture.away === season.playerClub;
  const homeId = state.fixtureAway ? fixture.away : fixture.home;
  const awayId = state.fixtureAway ? fixture.home : fixture.away;
  const home = clubById(homeId) || CLUBS[0];
  const away = clubById(awayId) || CLUBS[1];
  const realHome = clubById(fixture.home) || CLUBS[0];
  const stadium = stadiumById(realHome.stadiumId) || null;
  state.mode = 'season';
  stageMatch(state, { home, away, stadium, weather: fixtureWeather(state) });
  return fixture;
}
