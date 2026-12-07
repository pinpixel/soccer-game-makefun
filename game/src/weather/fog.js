/**
 * Fog — ROAR LEAGUE weather data.
 *
 * Thick fog rolls in off the water and swallows the far half
 * of the pitch. Visibility 0.55 means the render draws a heavy
 * haze over everything beyond the midfield line, and the far
 * goal is a rumour until the ball is nearly there.
 *
 * ballFriction 0.985, playerSpeed 0.98, staminaDrain 1.05,
 * visibility 0.55. Long shots are a gamble in the fog — which
 * is exactly why the crowd roars louder when one goes in.
 *
 * Winning in the fog earns its own feat.
 * Tip: shoot early in the fog — the keeper sees it as late as you do.
 */
export const WEATHER = {
  id: 'fog',
  name: 'Fog',
  ballFriction: 0.985,
  playerSpeed: 0.98,
  staminaDrain: 1.05,
  visibility: 0.55,
  desc: 'Thick fog: the far goal is a rumour until the ball arrives.',
};
