/**
 * Progression save/load — ROAR LEAGUE.
 *
 * Persists the cross-match progression to localStorage under
 * the key 'roar-league-save-v1': the purse, unlocked feat ids,
 * the cup and season snapshots, and per-club win records.
 * Every localStorage and JSON call is wrapped in try/catch, so
 * a private-browsing browser or a corrupt save can never crash
 * the game — load() simply returns null and the game starts fresh.
 *
 * Saved shape:
 *   { version: 1, purse, feats: [ids], cup, season, clubRecords }
 * clubRecords is { [clubId]: { wins, draws, losses, goals } }.
 */

/** localStorage key for the save file. */
export const SAVE_KEY = 'roar-league-save-v1';

/**
 * Build a club-records table from the state when one is present,
 * otherwise return an empty table. Records live on state.clubRecords
 * when the sim maintains them; save() never invents numbers.
 * @param {object} state
 */
function readClubRecords(state) {
  if (state && state.clubRecords && typeof state.clubRecords === 'object') {
    return state.clubRecords;
  }
  return {};
}

/**
 * Save the current progression. Returns true when the save was
 * written, false when storage is unavailable or the write failed.
 * @param {object} state — the shared game state
 */
export function save(state) {
  if (!state) return false;
  try {
    if (typeof localStorage === 'undefined') return false;
    const data = {
      version: 1,
      purse: typeof state.purse === 'number' ? state.purse : 1000,
      feats: state.feats && Array.isArray(state.feats.unlocked)
        ? state.feats.unlocked.slice()
        : [],
      cup: state.cup || null,
      season: state.season || null,
      clubRecords: readClubRecords(state),
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch (err) {
    return false;
  }
}

/**
 * Load the saved progression. Returns the saved data object, or
 * null when nothing is saved, storage is unavailable, or the
 * saved JSON is corrupt or the wrong version.
 */
export function load() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object' || data.version !== 1) return null;
    // Normalise a damaged feats list instead of trusting it blindly.
    if (data.feats && !Array.isArray(data.feats)) data.feats = [];
    if (data.purse && typeof data.purse !== 'number') data.purse = 1000;
    return data;
  } catch (err) {
    return null;
  }
}
