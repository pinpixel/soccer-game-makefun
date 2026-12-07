/**
 * stats.js — match statistics for ROAR LEAGUE.
 *
 * Small recorders the sim calls when things happen (shots, passes, saves,
 * possession ticks), plus matchSummary, which turns the raw counters into
 * the numbers the match-over screen and the trophy screen show.
 * Pure data — no drawing, no audio.
 */

/** A shot was taken. onTarget: it was heading for the goal mouth. */
export function recordShot(state, team, onTarget = false) {
  state.stats.shots[team] += 1;
  if (onTarget) state.stats.onTarget[team] += 1;
}

/** A pass was attempted by a team. */
export function recordPass(state, team) {
  state.stats.passes[team] += 1;
}

/** A goalkeeper save by a team. */
export function recordSave(state, team) {
  state.stats.saves[team] += 1;
}

/**
 * Possession tick: called once per fixed step. The team that owns the ball
 * (or, for a loose ball, the team that touched it last) gains possession.
 */
export function recordPossession(state, dt) {
  // Only a team in possession counts: a loose ball (pass in flight, shot,
  // rebound) belongs to nobody — attributing it to the last toucher
  // inflated the shooting side's share every time it shot.
  if (!state.ball.owner) return;
  state.stats.poss[state.ball.owner.team] += dt;
}

/** Possession split as whole percentages { home, away }. */
export function possessionSplit(state) {
  const h = state.stats.poss.home;
  const a = state.stats.poss.away;
  const total = h + a;
  if (total <= 0) return { home: 50, away: 50 };
  return { home: Math.round((h / total) * 100), away: Math.round((a / total) * 100) };
}

/** Total shots (both teams) — handy for feats. */
export function totalShots(state) {
  return state.stats.shots.home + state.stats.shots.away;
}

/**
 * Plain-object summary of the finished (or in-progress) match, for the
 * match-over screen, trophy screen, and photo mode.
 */
export function matchSummary(state) {
  const poss = possessionSplit(state);
  const r = state.result;
  return {
    scoreH: state.score.home,
    scoreA: state.score.away,
    shotsH: state.stats.shots.home,
    shotsA: state.stats.shots.away,
    onTargetH: state.stats.onTarget.home,
    onTargetA: state.stats.onTarget.away,
    possH: poss.home,
    possA: poss.away,
    savesH: state.stats.saves.home,
    savesA: state.stats.saves.away,
    cornersH: state.stats.corners.home,
    cornersA: state.stats.corners.away,
    foulsH: state.stats.fouls.home,
    foulsA: state.stats.fouls.away,
    passesH: state.stats.passes.home,
    passesA: state.stats.passes.away,
    cards: state.cards.length,
    scorers: r ? r.scorers : [],
    motm: r ? r.motm : null,
    winner: r ? r.winner : null,
    // Current meter reading (the state does not track a peak, so do not
    // pretend this is one — the HUD shows the live value instead).
    roarMeter: Math.round(state.roar.meter),
  };
}
