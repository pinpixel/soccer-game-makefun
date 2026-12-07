/**
 * cards.js — fouls and cards for ROAR LEAGUE.
 *
 * A failed tackle may be a foul; a foul may be a card. Two yellows become a
 * red, and a red sends the player off — they leave the field and their team
 * plays short for the rest of the match. All probabilities use the seeded
 * rng through state.rng, never Math.random.
 */

import { addEvent } from './state.js';

/** Probability that a failed tackle by this player is whistled as a foul. */
export function foulChance(state, tackler) {
  // Tired, aggressive defenders foul more; keepers almost never do.
  let p = 0.45;
  if (tackler.role === 'DF') p += 0.1;
  if (tackler.role === 'FW') p -= 0.15; // forwards rarely get carded for it
  if (tackler.role === 'GK') p -= 0.3;
  if (tackler.stamina < 40) p += 0.1;
  return Math.max(0.05, Math.min(0.9, p));
}

/** How many yellows this player already has. */
export function yellowCount(state, playerId) {
  return state.cards.filter((c) => c.playerId === playerId && c.kind === 'yellow').length;
}

/**
 * Show a card to a player. A second yellow becomes a red and a sending off.
 * Returns the kind actually issued ('yellow' | 'red').
 */
export function issueCard(state, player, minute) {
  const secondYellow = yellowCount(state, player.id) >= 1;
  const kind = secondYellow ? 'red' : 'yellow';
  state.cards.push({ playerId: player.id, team: player.team, kind, minute });
  const teamName = player.team === 'home' ? state.home.name : state.away.name;
  addEvent(
    state, minute,
    `${kind === 'red' ? 'RED CARD' : 'Yellow card'} — ${player.name} (${teamName})`,
    'card',
  );
  if (kind === 'red') sendOff(state, player);
  return kind;
}

/** Send a player off: they leave the field and stop playing. */
export function sendOff(state, player) {
  player.sentOff = true;
  player.hasBall = false;
  player.controlled = false;
  // Park them off the pitch so the render never draws them in play.
  player.x = -100;
  player.y = -100;
  if (state.ball.owner === player) {
    state.ball.owner = null;
  }
  addEvent(state, state.clock.minute, `${player.name} is sent off — ${player.team === 'home' ? state.home.short : state.away.short} play with ${countOnField(state, player.team)} men.`, 'card');
}

/** How many players of a team are still on the field. */
export function countOnField(state, team) {
  return state.players.filter((p) => p.team === team && !p.sentOff).length;
}
