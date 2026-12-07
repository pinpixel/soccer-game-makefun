/**
 * Rain — ROAR LEAGUE weather data.
 *
 * Heavy rain turns the pitch slick: the ball slides further
 * (higher friction value means less grip loss per step, so it
 * keeps rolling), players lose a step of pace, and stamina
 * drains faster in the mud. The render draws rain streaks
 * and the crowd dots huddle under the roof line.
 *
 * ballFriction 0.992 (slippery — the ball keeps its speed),
 * playerSpeed 0.94, staminaDrain 1.15, visibility 0.85.
 *
 * Winning a match in the rain earns its own feat.
 * Tip: keep passes short in the rain — long balls skid on.
 */
export const WEATHER = {
  id: 'rain',
  name: 'Rain',
  ballFriction: 0.992,
  playerSpeed: 0.94,
  staminaDrain: 1.15,
  visibility: 0.85,
  desc: 'Heavy rain: a slick pitch, a sliding ball, tired legs.',
};
