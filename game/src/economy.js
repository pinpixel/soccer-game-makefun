/**
 * Economy — ROAR LEAGUE.
 *
 * The club purse. Money comes from match results plus ticket
 * income (attendance x ticket price at the stadium in use) and
 * from season prizes. Money goes out on training boosts, which
 * give the squad +20 stamina for the next match. All amounts
 * are whole coins; the purse never goes below zero.
 *
 * The sim calls awardMatch() at full time and seasonPrize()
 * when a season ends; the UI calls buyBoost() from the
 * select screen. Nothing here touches the DOM or storage.
 */

/**
 * Ticket income for the current match, from the stadium in use.
 * Attendance is roughly capacity x (55% base + a rating bonus
 * of up to 25% for the home club), capped at capacity. The ticket
 * price is coins per 100 seats, so a full house at the biggest
 * ground pays low five figures — in the same league as the win
 * bonus (500) and a training boost (300), instead of dwarfing
 * the whole economy a thousand times over.
 * Returns an integer number of coins.
 * @param {object} state — the shared game state
 */
export function ticketIncome(state) {
  const stadium = state && state.stadium;
  const home = state && state.home;
  if (!stadium || typeof stadium.capacity !== 'number') return 0;
  const rating = home && typeof home.rating === 'number' ? home.rating : 70;
  const fill = 0.55 + 0.25 * (rating / 86);
  const attendance = Math.min(
    stadium.capacity,
    Math.round(stadium.capacity * fill),
  );
  const price = typeof stadium.ticketPrice === 'number'
    ? Math.max(0, stadium.ticketPrice)
    : 0;
  return Math.max(0, Math.round(attendance * price / 100));
}

/**
 * Pay the purse after a match ends. Win +500, draw +200,
 * loss +50, plus ticket income for the stadium. Updates
 * state.purse and state.tickets (tickets sold this match)
 * and returns the breakdown.
 * @param {object} state — the shared game state
 * @param {'win'|'draw'|'loss'} result
 * @returns {{ base: number, tickets: number, total: number }}
 */
export function awardMatch(state, result) {
  const base = result === 'win' ? 500 : result === 'draw' ? 200 : 50;
  const tickets = ticketIncome(state);
  const total = base + tickets;
  if (state && typeof state.purse === 'number') {
    state.purse = Math.max(0, state.purse + total);
  }
  if (state) state.tickets = tickets;
  return { base, tickets, total };
}

/**
 * Buy a training boost for the next match: the squad's stamina
 * drains 40% slower for that match (see players.js). Costs 300
 * coins. Sets state.boost = true when the purchase succeeds
 * (state.js spends it at kickoff). Returns true on success,
 * false when the purse is too small.
 * @param {object} state — the shared game state
 */
export function buyBoost(state) {
  if (!state || typeof state.purse !== 'number') return false;
  if (state.purse < 300) return false;
  state.purse -= 300;
  state.boost = true;
  return true;
}

/**
 * End-of-season prize money by final league position.
 * 1st 5000, 2nd 3000, 3rd 2000, top half (4th-8th) 1000,
 * anywhere else 300. Returns 0 for an invalid position.
 * @param {number} position — final league position (1-based)
 */
export function seasonPrize(position) {
  if (position === 1) return 5000;
  if (position === 2) return 3000;
  if (position === 3) return 2000;
  if (typeof position === 'number' && position >= 4 && position <= 8) return 1000;
  if (typeof position === 'number' && position > 8) return 300;
  return 0;
}

/**
 * Cup winner's prize money, paid when the cup is won (see
 * advanceAfterMatch in main.js). Same order as winning the league:
 * lifting a cup is the biggest single payday in the game.
 * @returns {number} 5000 coins
 */
export function cupPrize() {
  return 5000;
}
