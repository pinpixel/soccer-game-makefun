/**
 * Stadium registry — ROAR LEAGUE.
 *
 * Imports all 8 stadium data files and exposes them in a fixed
 * order (by capacity, largest first). Stadium data drives the
 * render frame, the crowd, and the ticket economy: bigger grounds
 * with higher prices earn a bigger purse after every match.
 * Every stadium name here is an original invention for this game.
 */
import { STADIUM as emberPark } from './ember-park.js';
import { STADIUM as falconsNest } from './falcons-nest.js';
import { STADIUM as coralArena } from './coral-arena.js';
import { STADIUM as ironwoodBowl } from './ironwood-bowl.js';
import { STADIUM as silverlakeDome } from './silverlake-dome.js';
import { STADIUM as harborQuay } from './harbor-quay.js';
import { STADIUM as maplewoodField } from './maplewood-field.js';
import { STADIUM as stormpeakArena } from './stormpeak-arena.js';

/** All 8 stadiums, sorted by capacity (largest first). */
export const STADIUMS = [
  stormpeakArena,
  silverlakeDome,
  ironwoodBowl,
  falconsNest,
  coralArena,
  maplewoodField,
  emberPark,
  harborQuay,
];

/** The 8 stadium ids, in the same order as STADIUMS. */
export const STADIUM_IDS = STADIUMS.map((s) => s.id);

/**
 * Look a stadium up by id. Returns the stadium object, or null
 * when the id is unknown (callers should fall back to STADIUMS[0]).
 * @param {string} id
 */
export function byId(id) {
  if (typeof id !== 'string') return null;
  for (const stadium of STADIUMS) {
    if (stadium.id === id) return stadium;
  }
  return null;
}
