/**
 * Feats (medals) — ROAR LEAGUE.
 *
 * Exactly 60 feats. Each feat is { id, name, desc, on, check }.
 * `on` is the event name the sim passes to checkFeats(); `check`
 * returns true when the feat is earned. All checks are cheap,
 * pure reads of state/ctx, and guard every field they touch —
 * a missing ctx field must never throw.
 *
 * The `ctx` object the sim (match.js / cup.js / season.js) passes in:
 *   careerGoals, careerWins, careerSaves, careerMatches,
 *   careerCleanSheets, careerRoarGoals, careerDraws,
 *   goalsInMatch, concededInMatch, savesInMatch, longRangeGoals,
 *   totalGoalsMatch, scoreH, scoreA, minute, shotDistance,
 *   longRange (this goal), roarGoal (scored during ROAR TIME),
 *   doubleGoal (this goal counted double), roarFilled,
 *   roarFillsInMatch, roarFillMinute, wasLosing, wasDownTwo,
 *   away (player club is the away side), weatherId, won (the
 *   player's side won the match), margin (player goals minus
 *   conceded, from the player's perspective), underdogWin,
 *   cupWins, cupRound, cupWon, cupConceded,
 *   position, seasonWon, seasonGoals, seasonConceded,
 *   seasonComplete.
 * A check that needs a field the sim has not supplied simply
 * returns false — feats are never awarded on missing data.
 *
 * checkFeats(state, eventName, ctx) unlocks every matching feat
 * whose check passes, records it in state.feats.unlocked/fresh,
 * appends a 'feat' event to state.events, and returns the newly
 * unlocked ids. It never touches the DOM or audio directly; the
 * sim plays the unlock sound from the returned ids.
 */

// Small helpers so the 60 checks stay one-liners and safe.
const n = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const has = (ctx, key) => ctx && typeof ctx[key] !== 'undefined';

/** The full feat list — exactly 60 entries. */
export const FEATS = [
  // ---- goals (12) ----
  { id: 'first-goal', name: 'First Blood', desc: 'Score your first ever goal.', on: 'goal',
    check: (s, c) => has(c, 'careerGoals') && n(c.careerGoals) >= 1 },
  { id: 'brace', name: 'Brace Yourself', desc: 'Score 2 goals in one match.', on: 'goal',
    check: (s, c) => n(c.goalsInMatch) >= 2 },
  { id: 'hat-trick', name: 'Hat-Trick Hero', desc: 'Score 3 goals in one match.', on: 'goal',
    check: (s, c) => n(c.goalsInMatch) >= 3 },
  { id: 'five-goal-haul', name: 'Five-Star Striker', desc: 'Score 5 goals in one match.', on: 'goal',
    check: (s, c) => n(c.goalsInMatch) >= 5 },
  { id: 'long-ranger', name: 'Long Ranger', desc: 'Score from outside the penalty box.', on: 'goal',
    check: (s, c) => c && c.longRange === true },
  { id: 'long-range-treble', name: 'Sniper Treble', desc: 'Score 3 long-range goals in one match.', on: 'goal',
    check: (s, c) => n(c.longRangeGoals) >= 3 },
  { id: 'thunderbolt', name: 'Thunderbolt', desc: 'Score from 420px or further out.', on: 'goal',
    check: (s, c) => n(c.shotDistance) >= 420 },
  { id: 'last-gasp', name: 'Last-Gasp Hero', desc: 'Score in the 85th minute or later.', on: 'goal',
    check: (s, c) => n(c.minute) >= 85 },
  { id: 'early-bird', name: 'Early Bird', desc: 'Score inside the first 5 minutes.', on: 'goal',
    check: (s, c) => n(c.minute) <= 5 && n(c.goalsInMatch) >= 1 },
  { id: 'golden-boot-25', name: 'Golden Boot 25', desc: 'Score 25 career goals.', on: 'goal',
    check: (s, c) => has(c, 'careerGoals') && n(c.careerGoals) >= 25 },
  { id: 'fifty-club', name: 'Fifty Club', desc: 'Score 50 career goals.', on: 'goal',
    check: (s, c) => has(c, 'careerGoals') && n(c.careerGoals) >= 50 },
  { id: 'century-striker', name: 'Century Striker', desc: 'Score 100 career goals.', on: 'goal',
    check: (s, c) => has(c, 'careerGoals') && n(c.careerGoals) >= 100 },

  // ---- wins (10) ----
  { id: 'first-win', name: 'First Win', desc: 'Win your first ever match.', on: 'win',
    check: (s, c) => has(c, 'careerWins') && n(c.careerWins) >= 1 },
  { id: 'away-day', name: 'Away Day', desc: 'Win a match away from home.', on: 'win',
    check: (s, c) => c && c.won === true && c.away === true },
  { id: 'rain-winner', name: 'Rain Dancer', desc: 'Win a match in the rain.', on: 'win',
    check: (s, c) => c && c.won === true && c.weatherId === 'rain' },
  { id: 'fog-winner', name: 'Fog Finder', desc: 'Win a match in the fog.', on: 'win',
    check: (s, c) => c && c.won === true && c.weatherId === 'fog' },
  { id: 'heat-winner', name: 'Heat Wave', desc: 'Win a match in the heat.', on: 'win',
    check: (s, c) => c && c.won === true && c.weatherId === 'heat' },
  { id: 'wind-winner', name: 'Wind Runner', desc: 'Win a match in the wind.', on: 'win',
    check: (s, c) => c && c.won === true && c.weatherId === 'wind' },
  { id: 'comeback-2-down', name: 'Comeback Kings', desc: 'Win after trailing 0-2.', on: 'win',
    check: (s, c) => c && c.won === true && c.wasDownTwo === true },
  { id: 'underdog-win', name: 'Giant Killer', desc: 'Beat a higher-rated club.', on: 'win',
    check: (s, c) => c && c.won === true && c.underdogWin === true },
  { id: 'ten-wins', name: 'Ten Wins', desc: 'Win 10 career matches.', on: 'win',
    check: (s, c) => has(c, 'careerWins') && n(c.careerWins) >= 10 },
  { id: 'unbeaten-five', name: 'Unbeaten Five', desc: 'Go 5 matches unbeaten.', on: 'win',
    check: (s, c) => n(c.unbeatenRun) >= 5 },

  // ---- saves (6) ----
  { id: 'safe-hands', name: 'Safe Hands', desc: 'Make your first great save.', on: 'save',
    check: (s, c) => n(c.savesInMatch) >= 1 },
  { id: 'triple-save', name: 'Triple Save', desc: 'Make 3 great saves in one match.', on: 'save',
    check: (s, c) => n(c.savesInMatch) >= 3 },
  { id: 'five-save-wall', name: 'Five-Save Wall', desc: 'Make 5 great saves in one match.', on: 'save',
    check: (s, c) => n(c.savesInMatch) >= 5 },
  { id: 'clean-sheet-keeper', name: 'Keeper’s Clean Sheet', desc: 'Keep a clean sheet with 3+ saves.', on: 'save',
    check: (s, c) => n(c.concededInMatch) === 0 && n(c.savesInMatch) >= 3 },
  { id: 'shot-stopper-25', name: 'Shot Stopper 25', desc: 'Make 25 career great saves.', on: 'save',
    check: (s, c) => has(c, 'careerSaves') && n(c.careerSaves) >= 25 },
  { id: 'shot-stopper-100', name: 'Shot Stopper 100', desc: 'Make 100 career great saves.', on: 'save',
    check: (s, c) => has(c, 'careerSaves') && n(c.careerSaves) >= 100 },

  // ---- match end (12) ----
  { id: 'clean-sheet', name: 'Clean Sheet', desc: 'Finish a match without conceding.', on: 'matchEnd',
    check: (s, c) => has(c, 'concededInMatch') && n(c.concededInMatch) === 0 },
  { id: 'clean-sheet-treble', name: 'Clean Sheet Treble', desc: 'Keep 3 career clean sheets.', on: 'matchEnd',
    check: (s, c) => has(c, 'careerCleanSheets') && n(c.careerCleanSheets) >= 3 },
  { id: 'goal-fest', name: 'Goal Fest', desc: 'Play in a match with 5+ total goals.', on: 'matchEnd',
    check: (s, c) => n(c.totalGoalsMatch) >= 5 },
  { id: 'bore-draw', name: 'Honours Even', desc: 'Finish a match 0-0.', on: 'matchEnd',
    check: (s, c) => has(c, 'scoreH') && has(c, 'scoreA') && n(c.scoreH) === 0 && n(c.scoreA) === 0 },
  { id: 'six-pointer', name: 'Statement Win', desc: 'Win by 3 goals or more.', on: 'matchEnd',
    check: (s, c) => c && c.won === true && n(c.margin) >= 3 },
  { id: 'comeback-draw', name: 'Never Beaten', desc: 'Draw after trailing 0-2.', on: 'matchEnd',
    check: (s, c) => c && c.wasDownTwo === true && has(c, 'scoreH') && n(c.scoreH) === n(c.scoreA) },
  { id: 'unbeaten-ten', name: 'Unbeaten Ten', desc: 'Go 10 matches unbeaten.', on: 'matchEnd',
    check: (s, c) => n(c.unbeatenRun) >= 10 },
  { id: 'first-draw', name: 'First Draw', desc: 'Draw your first ever match.', on: 'matchEnd',
    check: (s, c) => has(c, 'careerDraws') && n(c.careerDraws) >= 1 && has(c, 'scoreH') && n(c.scoreH) === n(c.scoreA) },
  { id: 'high-scorer', name: 'Four-Midable', desc: 'Score 4+ goals in one match.', on: 'matchEnd',
    check: (s, c) => n(c.goalsInMatch) >= 4 },
  { id: 'defensive-rock', name: 'Defensive Rock', desc: 'Keep 3 clean sheets in a row.', on: 'matchEnd',
    check: (s, c) => n(c.cleanSheetStreak) >= 3 },
  { id: 'ever-present', name: 'Ever Present', desc: 'Play 10 career matches.', on: 'matchEnd',
    check: (s, c) => has(c, 'careerMatches') && n(c.careerMatches) >= 10 },
  { id: 'veteran', name: 'Veteran', desc: 'Play 25 career matches.', on: 'matchEnd',
    check: (s, c) => has(c, 'careerMatches') && n(c.careerMatches) >= 25 },

  // ---- roar (8) ----
  { id: 'first-roar', name: 'First Roar', desc: 'Fill the Roar Meter for the first time.', on: 'roar',
    check: (s, c) => c && c.roarFilled === true },
  { id: 'roar-time-goal', name: 'Roar Time Goal', desc: 'Score during ROAR TIME.', on: 'roar',
    check: (s, c) => c && c.roarGoal === true },
  { id: 'roar-double', name: 'Double Roar', desc: 'Score a goal that counts double in ROAR TIME.', on: 'roar',
    check: (s, c) => c && c.doubleGoal === true },
  { id: 'roar-treble', name: 'Roar Treble', desc: 'Score 3 career ROAR TIME goals.', on: 'roar',
    check: (s, c) => has(c, 'careerRoarGoals') && n(c.careerRoarGoals) >= 3 },
  { id: 'crowd-favourite', name: 'Crowd Favourite', desc: 'Fill the Roar Meter twice in one match.', on: 'roar',
    check: (s, c) => n(c.roarFillsInMatch) >= 2 },
  { id: 'roar-master', name: 'Roar Master', desc: 'Score 10 career ROAR TIME goals.', on: 'roar',
    check: (s, c) => has(c, 'careerRoarGoals') && n(c.careerRoarGoals) >= 10 },
  { id: 'full-house', name: 'Full House', desc: 'Fill the Roar Meter in the first half.', on: 'roar',
    check: (s, c) => c && c.roarFilled === true && n(c.roarFillMinute) <= 45 },
  { id: 'roar-comeback', name: 'Roar Comeback', desc: 'Score a ROAR TIME goal while trailing.', on: 'roar',
    check: (s, c) => c && c.roarGoal === true && c.wasLosing === true },

  // ---- season (6) ----
  { id: 'champions', name: 'League Champions', desc: 'Win the Season league.', on: 'season',
    check: (s, c) => n(c.position) === 1 && c && c.seasonWon === true },
  { id: 'runners-up', name: 'Runners-Up', desc: 'Finish 2nd in the Season league.', on: 'season',
    check: (s, c) => n(c.position) === 2 },
  { id: 'top-half', name: 'Top Half', desc: 'Finish in the top half of the league.', on: 'season',
    check: (s, c) => has(c, 'position') && n(c.position) >= 1 && n(c.position) <= 8 },
  { id: 'golden-boot-season', name: 'Season Golden Boot', desc: 'Score 20+ goals in one season.', on: 'season',
    check: (s, c) => n(c.seasonGoals) >= 20 },
  { id: 'iron-defence', name: 'Iron Defence', desc: 'Concede 10 or fewer goals in a season.', on: 'season',
    check: (s, c) => has(c, 'seasonConceded') && n(c.seasonConceded) <= 10 },
  { id: 'season-survivor', name: 'Season Survivor', desc: 'Complete a full 15-round season.', on: 'season',
    check: (s, c) => c && c.seasonComplete === true },

  // ---- cup (6) ----
  { id: 'cup-debut', name: 'Cup Debut Win', desc: 'Win your first cup tie.', on: 'cup',
    check: (s, c) => has(c, 'cupWins') && n(c.cupWins) >= 1 },
  { id: 'semi-finalist', name: 'Semi-Finalist', desc: 'Reach the cup semi-finals.', on: 'cup',
    check: (s, c) => n(c.cupRound) >= 3 },
  { id: 'cup-finalist', name: 'Cup Finalist', desc: 'Reach the cup final.', on: 'cup',
    check: (s, c) => n(c.cupRound) >= 4 },
  { id: 'cup-champions', name: 'Cup Champions', desc: 'Win the cup.', on: 'cup',
    check: (s, c) => c && c.cupWon === true },
  { id: 'cup-clean-sweep', name: 'Cup Clean Sweep', desc: 'Win the cup without conceding a goal.', on: 'cup',
    check: (s, c) => c && c.cupWon === true && has(c, 'cupConceded') && n(c.cupConceded) === 0 },
  { id: 'treble-dream', name: 'Treble Dream', desc: 'Win the cup and the season.', on: 'cup',
    check: (s, c) => c && c.cupWon === true && c.seasonWon === true },
];

/**
 * Check all feats listening to `eventName` and unlock the ones
 * whose check passes. Updates state.feats.unlocked and
 * state.feats.fresh, appends one 'feat' event per unlock to
 * state.events (capped at 40 entries, newest last), and returns
 * the ids newly unlocked in this call.
 *
 * @param {object} state — the shared game state (contract shape)
 * @param {string} eventName — one of the `on` values above
 * @param {object} [ctx] — match/cup/season context for the checks
 * @returns {string[]} newly unlocked feat ids
 */
export function checkFeats(state, eventName, ctx) {
  const unlocked = [];
  if (!state || typeof eventName !== 'string') return unlocked;
  if (!state.feats) state.feats = { unlocked: [], fresh: [] };
  if (!Array.isArray(state.feats.unlocked)) state.feats.unlocked = [];
  if (!Array.isArray(state.feats.fresh)) state.feats.fresh = [];
  if (!Array.isArray(state.events)) state.events = [];
  const safeCtx = ctx && typeof ctx === 'object' ? ctx : {};
  const minute = state.clock && typeof state.clock.minute === 'number'
    ? state.clock.minute
    : 0;

  for (const feat of FEATS) {
    if (feat.on !== eventName) continue;
    if (state.feats.unlocked.includes(feat.id)) continue;
    let earned = false;
    try {
      earned = feat.check(state, safeCtx) === true;
    } catch (err) {
      earned = false;
    }
    if (!earned) continue;
    state.feats.unlocked.push(feat.id);
    state.feats.fresh.push(feat.id);
    state.events.push({
      minute,
      text: 'Feat unlocked: ' + feat.name + ' — ' + feat.desc,
      kind: 'feat',
    });
    if (state.events.length > 40) {
      state.events.splice(0, state.events.length - 40);
    }
    unlocked.push(feat.id);
  }
  return unlocked;
}
