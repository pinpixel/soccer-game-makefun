/**
 * Clear — ROAR LEAGUE weather data.
 *
 * A perfect day for football: bright sun, still air, a true
 * bounce and a fast pitch. The baseline every other weather
 * is measured against — no modifiers, no excuses.
 *
 * ballFriction 0.985 (the contract default), players at full
 * speed, normal stamina drain, full visibility.
 *
 * The sim reads these numbers every step; the render uses
 * visibility to dim or haze the pitch overlay. Clear is the
 * default weather for photo mode and the opening match.
 */
export const WEATHER = {
  id: 'clear',
  name: 'Clear',
  ballFriction: 0.985,
  playerSpeed: 1.0,
  staminaDrain: 1.0,
  visibility: 1.0,
  desc: 'A perfect day: bright sun, still air, a true bounce.',
};
