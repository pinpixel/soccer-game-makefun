/**
 * Season (league) mode — ROAR LEAGUE.
 *
 * A 16-club round-robin league: 15 rounds, 8 fixtures per round,
 * every club plays every other club once. The league table is an
 * array of { club, p, w, d, l, gf, ga, pts } rows. The player's
 * fixtures are played live on the pitch; every other fixture is
 * simulated from club ratings with the seeded rng.
 *
 * Fixtures are built with the standard circle method: clubs are
 * arranged in a ring, one club stays fixed, the rest rotate each
 * round, and pairs across the ring play each other. The result
 * is a fair 15-round schedule with no repeated pairing.
 *
 * The season object also carries a small `ratings` lookup
 * ({ clubId: rating }) so simSeasonRound can simulate fixtures
 * from ratings without needing the club registry at call time.
 */

/**
 * Build the 15-round fixture list with the circle method.
 * @param {Array<string>} ids — the 16 club ids in draw order
 * @returns {Array<Array<{ home: string, away: string, scoreH: number, scoreA: number, played: boolean }>>}
 */
function buildFixtures(ids) {
  const ring = ids.slice();
  const rounds = [];
  const total = ring.length; // 16
  for (let round = 0; round < total - 1; round++) {
    const fixtures = [];
    for (let i = 0; i < total / 2; i++) {
      const home = ring[i];
      const away = ring[total - 1 - i];
      // Alternate home/away each round so no club is always home.
      const tie = round % 2 === 0
        ? { home, away, scoreH: 0, scoreA: 0, played: false }
        : { home: away, away: home, scoreH: 0, scoreA: 0, played: false };
      fixtures.push(tie);
    }
    rounds.push(fixtures);
    // Rotate the ring: keep index 0 fixed, move the last club to index 1.
    ring.splice(1, 0, ring.pop());
  }
  return rounds;
}

/**
 * Simulate one league fixture from the two clubs' ratings.
 * Expected goals scale with rating (68..86 -> ~0.4..2.4 goals),
 * plus a random edge. Draws are allowed in the league.
 * @param {number} homeRating
 * @param {number} awayRating
 * @param {Function} rng — seeded random fn returning [0, 1)
 * @returns {{ scoreH: number, scoreA: number }}
 */
function simFixture(homeRating, awayRating, rng) {
  const goalFor = (rating, isHome) => {
    const base = 0.3 + ((rating - 68) / 18) * 2.1 + (isHome ? 0.25 : 0);
    const roll = Math.floor(rng() * 3.2);
    return Math.max(0, Math.round(base + roll - 1));
  };
  return {
    scoreH: goalFor(homeRating, true),
    scoreA: goalFor(awayRating, false),
  };
}

/**
 * Build a fresh season for 16 clubs. Table rows start empty;
 * fixtures cover 15 rounds; round starts at 1.
 * @param {Array} clubs — the 16 club objects
 * @param {string} playerClubId
 * @returns {{ round: number, table: Array, fixtures: Array, playerClub: string, ratings: object }}
 */
export function makeSeason(clubs, playerClubId) {
  const ids = clubs.map((c) => c.id);
  const table = clubs.map((c) => ({
    club: c.id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0,
  }));
  const ratings = {};
  for (const club of clubs) ratings[club.id] = club.rating;
  return {
    round: 1,
    table,
    fixtures: buildFixtures(ids),
    playerClub: playerClubId,
    ratings,
  };
}

/**
 * Apply one played result to the table: played, won/drawn/lost,
 * goals for/against, points (3 for a win, 1 for a draw).
 * @param {Array} table
 * @param {string} homeId
 * @param {string} awayId
 * @param {number} scoreH
 * @param {number} scoreA
 */
function applyToTable(table, homeId, awayId, scoreH, scoreA) {
  const homeRow = table.find((r) => r.club === homeId);
  const awayRow = table.find((r) => r.club === awayId);
  if (!homeRow || !awayRow) return;
  homeRow.p += 1;
  awayRow.p += 1;
  homeRow.gf += scoreH;
  homeRow.ga += scoreA;
  awayRow.gf += scoreA;
  awayRow.ga += scoreH;
  if (scoreH > scoreA) {
    homeRow.w += 1;
    awayRow.l += 1;
    homeRow.pts += 3;
  } else if (scoreH < scoreA) {
    awayRow.w += 1;
    homeRow.l += 1;
    awayRow.pts += 3;
  } else {
    homeRow.d += 1;
    awayRow.d += 1;
    homeRow.pts += 1;
    awayRow.pts += 1;
  }
}

/**
 * Record the player's result for the current round: find the
 * player's fixture, store the score, mark it played, and update
 * the table. Safe to call twice — an already-played fixture is
 * left untouched.
 * @param {object} season — the season object from makeSeason()
 * @param {{ home: string, away: string, scoreH: number, scoreA: number }} result
 */
export function applyResult(season, result) {
  if (!season || !Array.isArray(season.fixtures) || !result) return;
  const roundFixtures = season.fixtures[season.round - 1];
  if (!roundFixtures) return;
  const fixture = roundFixtures.find(
    (f) => !f.played && f.home === result.home && f.away === result.away,
  );
  if (!fixture) return;
  // Guard against non-finite scores from a buggy caller.
  const scoreH = Number.isFinite(result.scoreH) ? Math.max(0, Math.floor(result.scoreH)) : 0;
  const scoreA = Number.isFinite(result.scoreA) ? Math.max(0, Math.floor(result.scoreA)) : 0;
  fixture.scoreH = scoreH;
  fixture.scoreA = scoreA;
  fixture.played = true;
  applyToTable(season.table, result.home, result.away, scoreH, scoreA);
}

/**
 * Simulate the rest of the current round (every fixture except
 * the player's, which is played live), then advance to the next
 * round. When playerResult is supplied it is applied first via
 * applyResult(). Does nothing once round 15 is complete.
 * @param {object} season — the season object from makeSeason()
 * @param {Function} rng — seeded random fn returning [0, 1)
 * @param {object} [playerResult] — { home, away, scoreH, scoreA }
 */
export function simSeasonRound(season, rng, playerResult) {
  if (!season || !Array.isArray(season.fixtures)) return;
  if (season.round > 15) return;
  if (playerResult) applyResult(season, playerResult);
  const roundFixtures = season.fixtures[season.round - 1];
  if (!roundFixtures) return;
  for (const fixture of roundFixtures) {
    if (fixture.played) continue;
    const score = simFixture(
      season.ratings[fixture.home] || 70,
      season.ratings[fixture.away] || 70,
      rng,
    );
    fixture.scoreH = score.scoreH;
    fixture.scoreA = score.scoreA;
    fixture.played = true;
    applyToTable(season.table, fixture.home, fixture.away, score.scoreH, score.scoreA);
  }
  season.round += 1;
}

/**
 * The league table sorted by points, then goal difference,
 * then goals scored — the standard league order. Returns a
 * new sorted array; the stored table order is untouched.
 * @param {object} season — the season object from makeSeason()
 */
export function leagueTable(season) {
  if (!season || !Array.isArray(season.table)) return [];
  return season.table.slice().sort((a, b) => {
    if (b.pts !== a.pts) return b.pts - a.pts;
    const gdA = a.gf - a.ga;
    const gdB = b.gf - b.ga;
    if (gdB !== gdA) return gdB - gdA;
    return b.gf - a.gf;
  });
}
