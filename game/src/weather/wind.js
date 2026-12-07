/**
 * Wind — ROAR LEAGUE weather data.
 *
 * A swirling coastal wind that bends long balls and makes
 * every cross an adventure. The sim reads weather.id === 'wind'
 * and adds a sideways drift to the ball in flight; the numbers
 * below keep players at full pace, since the wind hurts the
 * ball more than the legs.
 *
 * ballFriction 0.985, playerSpeed 1.0, staminaDrain 1.05,
 * visibility 0.95. The render draws drifting leaves and a
 * windsock-style flag flutter on the corner flags. Wind is the
 * only weather whose effect lives in ball.js (sideways drift),
 * not in these numbers alone.
 */
export const WEATHER = {
  id: 'wind',
  name: 'Wind',
  ballFriction: 0.985,
  playerSpeed: 1.0,
  staminaDrain: 1.05,
  visibility: 0.95,
  desc: 'A swirling wind that bends long balls and crosses.',
};
