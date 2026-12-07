/**
 * Weather registry — ROAR LEAGUE.
 *
 * Imports all 5 weather data files and exposes them in a fixed
 * order (clear first, then rain, wind, heat, fog). Weather data
 * drives the sim (ball friction, player speed, stamina drain)
 * and the render (rain streaks, fog haze, heat shimmer).
 */
import { WEATHER as clear } from './clear.js';
import { WEATHER as rain } from './rain.js';
import { WEATHER as wind } from './wind.js';
import { WEATHER as heat } from './heat.js';
import { WEATHER as fog } from './fog.js';

/** All 5 weathers, in select-screen order. */
export const WEATHERS = [clear, rain, wind, heat, fog];

/** The 5 weather ids, in the same order as WEATHERS. */
export const WEATHER_IDS = WEATHERS.map((w) => w.id);

/**
 * Look a weather up by id. Returns the weather object, or null
 * when the id is unknown (callers should fall back to WEATHERS[0]).
 * @param {string} id
 */
export function byId(id) {
  if (typeof id !== 'string') return null;
  for (const weather of WEATHERS) {
    if (weather.id === id) return weather;
  }
  return null;
}
