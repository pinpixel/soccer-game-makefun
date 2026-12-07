/**
 * Heat — ROAR LEAGUE weather data.
 *
 * A baking afternoon sun. The ball behaves normally, but the
 * players do not: stamina drains 60% faster, so sprinting is
 * a luxury and the second half belongs to the fitter side.
 * Water breaks are a state of mind in this game — there are
 * none, so manage the sprint key.
 *
 * ballFriction 0.985, playerSpeed 0.97, staminaDrain 1.6,
 * visibility 0.9 (heat haze shimmers over the far touchline).
 *
 * Winning in the heat earns its own feat.
 * Tip: save the sprint key for the final third in the heat.
 */
export const WEATHER = {
  id: 'heat',
  name: 'Heat',
  ballFriction: 0.985,
  playerSpeed: 0.97,
  staminaDrain: 1.6,
  visibility: 0.9,
  desc: 'Baking sun: the ball is fine, the legs are not.',
};
