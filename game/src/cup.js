/**
 * Cup (knockout) mode — ROAR LEAGUE.
 *
 * A 16-club single-elimination cup: round of 16, quarter-final,
 * semi-final, final. The bracket is an array of ties
 * { home, away, scoreH, scoreA, played } where home/away are
 * club ids. The player's own ties are played live on the pitch;
 * every other tie is simulated from club ratings with the
 * seeded rng, so the same seed always produces the same cup.
 *
 * Draws in the cup go to the higher-rated club on "away goals"
 * style tiebreak: the sim awards one extra goal to the stronger
 * side so a winner always exists — a cup tie never ends level.
 */

/**
 * Deterministic shuffle of an array using a small seeded
 * generator, so the cup draw depends only on the input order
 * and the player club (no unseeded randomness anywhere in the sim).
 * @param {Array} list
 * @param {number} seed
 */
function seededShuffle(list, seed) {
  const out = list.slice();
  let s = seed >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

/**
 * Simulate one cup tie from the two clubs' ratings.
 * Expected goals scale with rating (68..86 -> ~0.5..2.5 goals),
 * plus a random edge. A level score is broken in favour of
 * the higher-rated club so the cup always has a winner.
 * @param {number} homeRating
 * @param {number} awayRating
 * @param {Function} rng — seeded random fn returning [0, 1)
 * @returns {{ scoreH: number, scoreA: number }}
 */
function simTie(homeRating, awayRating, rng) {
  const goalFor = (rating, isHome) => {
    const base = 0.4 + ((rating - 68) / 18) * 2.1 + (isHome ? 0.25 : 0);
    const roll = Math.floor(rng() * 3.2);
    return Math.max(0, Math.round(base + roll - 1));
  };
  let scoreH = goalFor(homeRating, true);
  let scoreA = goalFor(awayRating, false);
  if (scoreH === scoreA) {
    if (homeRating >= awayRating) scoreH += 1;
    else scoreA += 1;
  }
  return { scoreH, scoreA };
}

/**
 * Build a fresh cup for 16 clubs. The draw is seeded from the
 * player club id so every player's cup is shuffled but stable.
 * The cup also carries a small `ratings` lookup ({ clubId:
 * rating }) so simCupRound can simulate ties from ratings
 * without needing the club registry at call time. The bracket is
 * CUMULATIVE: every round's ties stay in it (each tie carries its
 * round number), so the bracket screen can draw R16 / QF / SF / F
 * columns from the one array.
 * @param {Array} clubs — the 16 club objects
 * @param {string} playerClubId
 * @returns {{ round: number, bracket: Array, playerClub: string, ratings: object }}
 */
export function makeCup(clubs, playerClubId) {
  let seed = 11;
  for (const ch of String(playerClubId)) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const drawn = seededShuffle(clubs, seed);
  const bracket = [];
  for (let i = 0; i < drawn.length; i += 2) {
    bracket.push({
      home: drawn[i].id,
      away: drawn[i + 1].id,
      scoreH: 0,
      scoreA: 0,
      played: false,
      round: 1,
    });
  }
  const ratings = {};
  for (const club of clubs) ratings[club.id] = club.rating;
  return { round: 1, bracket, playerClub: playerClubId, ratings };
}

/**
 * Simulate every unplayed tie of the CURRENT round that does
 * not involve the player's club. Ratings come from the lookup
 * makeCup stored on the cup, so the contract signature
 * simCupRound(cup, rng) needs no club registry at call time.
 * Player ties are left untouched — they are played live and
 * recorded with advanceCup(). Only the current round is touched:
 * the bracket is cumulative, so later rounds' ties must wait.
 * @param {object} cup — the cup object from makeCup()
 * @param {Function} rng — seeded random fn returning [0, 1)
 */
export function simCupRound(cup, rng) {
  if (!cup || !Array.isArray(cup.bracket)) return;
  const ratings = cup.ratings && typeof cup.ratings === 'object' ? cup.ratings : {};
  for (const tie of cup.bracket) {
    if (tie.played) continue;
    if (tie.round !== cup.round) continue;
    if (tie.home === cup.playerClub || tie.away === cup.playerClub) continue;
    const homeRating = typeof ratings[tie.home] === 'number' ? ratings[tie.home] : 70;
    const awayRating = typeof ratings[tie.away] === 'number' ? ratings[tie.away] : 70;
    const score = simTie(homeRating, awayRating, rng);
    tie.scoreH = score.scoreH;
    tie.scoreA = score.scoreA;
    tie.played = true;
  }
}

/**
 * Record the result of the player's tie, then, when every tie
 * in the round is played, build the next round from the winners.
 * Returns { advanced, champion } — advanced is true when the
 * next round was built, champion is the winning club id when
 * the final was just played (otherwise null).
 * @param {object} cup — the cup object from makeCup()
 * @param {{ home: string, away: string, scoreH: number, scoreA: number }} result
 */
export function advanceCup(cup, result) {
  if (!cup || !Array.isArray(cup.bracket) || !result) {
    return { advanced: false, champion: null };
  }
  const tie = cup.bracket.find(
    (t) => !t.played && t.home === result.home && t.away === result.away,
  );
  if (!tie) return { advanced: false, champion: null };
  tie.scoreH = result.scoreH;
  tie.scoreA = result.scoreA;
  tie.played = true;

  const roundTies = cup.bracket.filter((t) => t.round === cup.round);
  const allPlayed = roundTies.every((t) => t.played);
  if (!allPlayed) return { advanced: false, champion: null };

  const winners = roundTies.map((t) => (t.scoreH > t.scoreA ? t.home : t.away));
  if (cup.round >= 4) {
    return { advanced: true, champion: winners[0] || null };
  }
  const next = [];
  for (let i = 0; i < winners.length; i += 2) {
    next.push({
      home: winners[i],
      away: winners[i + 1],
      scoreH: 0,
      scoreA: 0,
      played: false,
      round: cup.round + 1,
    });
  }
  // Cumulative bracket: the new round's ties are appended, so the
  // bracket screen keeps R16 / QF / SF / F columns from one array.
  cup.bracket.push(...next);
  cup.round += 1;
  return { advanced: true, champion: null };
}
