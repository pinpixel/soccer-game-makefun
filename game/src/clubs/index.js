/**
 * Club registry — ROAR LEAGUE.
 *
 * Imports all 16 club data files and exposes the league table of
 * clubs in a fixed, deterministic order (by rating, best first, so
 * the select screen and the cup draw always list them the same way).
 * Every club name here is an original invention for this game.
 */
import { CLUB as ember } from './ember.js';
import { CLUB as northgate } from './northgate.js';
import { CLUB as coral } from './coral.js';
import { CLUB as ironwood } from './ironwood.js';
import { CLUB as silverlake } from './silverlake.js';
import { CLUB as harbor } from './harbor.js';
import { CLUB as maplewood } from './maplewood.js';
import { CLUB as stormpeak } from './stormpeak.js';
import { CLUB as velvet } from './velvet.js';
import { CLUB as copperfield } from './copperfield.js';
import { CLUB as juniper } from './juniper.js';
import { CLUB as tidepool } from './tidepool.js';
import { CLUB as foxglove } from './foxglove.js';
import { CLUB as marble } from './marble.js';
import { CLUB as willowbend } from './willowbend.js';
import { CLUB as cinderford } from './cinderford.js';

/** All 16 clubs, sorted by rating (highest first). */
export const CLUBS = [
  stormpeak,
  foxglove,
  marble,
  ember,
  silverlake,
  northgate,
  velvet,
  coral,
  copperfield,
  ironwood,
  cinderford,
  harbor,
  tidepool,
  maplewood,
  juniper,
  willowbend,
];

/** The 16 club ids, in the same order as CLUBS. */
export const CLUB_IDS = CLUBS.map((c) => c.id);

/**
 * Look a club up by id. Returns the club object, or null when the
 * id is unknown (callers should fall back to CLUBS[0]).
 * @param {string} id
 */
export function byId(id) {
  if (typeof id !== 'string') return null;
  for (const club of CLUBS) {
    if (club.id === id) return club;
  }
  return null;
}
