/**
 * main.js — boot + game loop for ROAR LEAGUE.
 *
 * Boots the canvas, loads clubs/stadiums/weather, owns the screen state
 * machine (title / select / match / half / over / cup / season / trophy /
 * help), runs a fixed-step loop (1/60s), and wires input + sim + render +
 * UI + audio together. Also implements the photo-mode hook: ?shot=cover |
 * kickoff | cup | trophy (&seed=) stages a deterministic scene via
 * stageShot() from shots.js and renders one frozen frame.
 */

import { CANVAS_W, CANVAS_H, FIXED_DT } from './config.js';
import { createState, resetMatch } from './state.js';
import { updateMatch, kickoffReset } from './match.js';
import { tryPass, tryShoot, tryTackle } from './actions.js';
import { attachInput, readInput } from './input.js';
import { CLUBS, byId as clubById } from './clubs/index.js';
import { STADIUMS, byId as stadiumById } from './stadiums/index.js';
import { WEATHERS, byId as weatherById } from './weather/index.js';
import { startQuickMatch, startCup, startSeason, nextCupMatch, nextSeasonMatch } from './modes.js';
import { advanceCup, simCupRound } from './cup.js';
import { applyResult, simSeasonRound, leagueTable } from './season.js';
import { seasonPrize, cupPrize, buyBoost } from './economy.js';
import { checkFeats } from './feats.js';
import { save, load } from './progress.js';
import { drawPitch } from './render/pitch.js';
import { drawPlayers } from './render/players.js';
import { drawBall } from './render/ball.js';
import { drawCrowd } from './render/crowd.js';
import { drawEffects } from './render/effects.js';
import { drawStadiumFrame } from './render/stadium.js';
import { drawHUD } from './render/hud.js';
import { drawTitle, drawSelect, drawHelp } from './ui/menu.js';
import { drawCupScreen, drawSeasonScreen, drawTrophyScreen, drawMatchOver, drawHalfTime } from './ui/screens.js';
import { drawToasts } from './ui/toasts.js';
import { sfx, setMuted, startAmbient, stopAmbient } from './audio/index.js';
import { stageShot, SHOT_NAMES } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

attachInput(canvas);

// ---- state ---------------------------------------------------------------
const params = new URLSearchParams(window.location.search);
const seedParam = parseInt(params.get('seed') || '7', 10);
const shotParam = params.get('shot');

const saved = load();
const state = createState(
  Number.isFinite(seedParam) ? seedParam : 7,
  clubById('ember'), clubById('northgate'),
  stadiumById('ember-park'), weatherById('clear'),
);
if (saved) {
  if (typeof saved.purse === 'number') state.purse = saved.purse;
  if (Array.isArray(saved.feats)) state.feats.unlocked = saved.feats;
}

// Menu cursor (module-local, not part of the sim state).
const menu = { row: 0, col: 0 };

// ---- rendering -----------------------------------------------------------
function drawMatchFrame() {
  drawStadiumFrame(ctx, state);
  drawPitch(ctx, state);
  drawCrowd(ctx, state);
  drawPlayers(ctx, state);
  drawBall(ctx, state);
  drawEffects(ctx, state);
  drawHUD(ctx, state);
  drawToasts(ctx, state);
}

function render() {
  // The menu screens highlight state.menuIndex; keep it on the cursor.
  state.menuIndex = menu.row;
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  switch (state.screen) {
    case 'title': drawTitle(ctx, state, menu); break;
    case 'select': drawSelect(ctx, state, menu); break;
    case 'help': drawHelp(ctx, state); break;
    case 'match': drawMatchFrame(); break;
    case 'half': drawMatchFrame(); drawHalfTime(ctx, state); break;
    case 'over': drawMatchFrame(); drawMatchOver(ctx, state); break;
    case 'cup': drawCupScreen(ctx, state); break;
    case 'season': drawSeasonScreen(ctx, state); break;
    case 'trophy': drawTrophyScreen(ctx, state); break;
    default: drawTitle(ctx, state, menu);
  }
  // Toasts also show on the title/select screens (e.g. the boost
  // confirmation bought on select) — drawMatchFrame covers match only.
  if (state.screen === 'title' || state.screen === 'select') {
    drawToasts(ctx, state);
  }
}

// ---- menu navigation ------------------------------------------------------
// Title rows: 0 Quick Match, 1 Cup, 2 Season, 3 Help (see ui/menu.js).
// Select rows: 0 home club, 1 away club, 2 stadium, 3 weather; left/right
// cycles the value, Enter kicks off in the mode picked on the title screen.
function cycleId(list, currentId, dir) {
  const i = list.findIndex((x) => x.id === currentId);
  const next = list[(((i < 0 ? 0 : i) + dir) % list.length + list.length) % list.length];
  return next.id;
}

function menuKeys(input) {
  if (state.screen === 'title') {
    if (input.down) menu.row = Math.min(3, menu.row + 1);
    if (input.up) menu.row = Math.max(0, menu.row - 1);
    if (input.confirm) {
      sfx('click');
      if (menu.row === 3) {
        state.screen = 'help';
      } else {
        state.selectMode = menu.row === 0 ? 'quick' : menu.row === 1 ? 'cup' : 'season';
        state.screen = 'select';
      }
      menu.row = 0;
    }
    return;
  }
  if (state.screen === 'help') {
    if (input.back || input.confirm) state.screen = 'title';
    return;
  }
  if (state.screen === 'select') {
    if (input.down) menu.row = Math.min(3, menu.row + 1);
    if (input.up) menu.row = Math.max(0, menu.row - 1);
    if (input.left || input.right) {
      const dir = input.right ? 1 : -1;
      const sel = state.selected;
      if (menu.row === 0) sel.homeId = cycleId(CLUBS, sel.homeId, dir);
      else if (menu.row === 1) sel.awayId = cycleId(CLUBS, sel.awayId, dir);
      else if (menu.row === 2) sel.stadiumId = cycleId(STADIUMS, sel.stadiumId, dir);
      else sel.weatherId = cycleId(WEATHERS, sel.weatherId, dir);
      sfx('click');
    }
    // B buys a training boost for the next match (300 coins).
    if (input.boost) {
      if (buyBoost(state)) {
        state.toast = { text: 'Boost bought — stamina drains slower next match!', t: 0, life: 2.5 };
        sfx('click');
      } else {
        state.toast = { text: 'Not enough coins for a boost (300).', t: 0, life: 2.5 };
        sfx('click');
      }
    }
    if (input.back) {
      state.screen = 'title';
      menu.row = 0;
      return;
    }
    if (input.confirm) {
      sfx('click');
      if (state.selectMode === 'cup') startCup(state, state.selected);
      else if (state.selectMode === 'season') startSeason(state, state.selected);
      else startQuickMatch(state, state.selected);
      state.screen = 'match';
      sfx('whistle');
      startAmbient({ weather: state.weather ? state.weather.id : 'clear' });
      menu.row = 0;
    }
    return;
  }
}

/**
 * Advance the cup/season after a match ends (called from the match-over
 * screen's confirm). Records the result against the real fixture — the
 * played match always stages the player's club at home, so a swapped
 * fixture's scores are mapped back first — simulates the rest of the
 * round, and stages the next match or the trophy/table screen.
 */
function advanceAfterMatch() {
  const res = state.result;
  if (!res) {
    save(state);
    state.screen = 'title';
    return;
  }
  // Staged scores (player is always the staged home side) mapped back to
  // the real fixture's orientation.
  const stagedH = res.scoreH;
  const stagedA = res.scoreA;
  if (state.mode === 'cup' && state.cup && state.currentTie) {
    const tie = state.currentTie;
    let scoreH = state.fixtureAway ? stagedA : stagedH;
    let scoreA = state.fixtureAway ? stagedH : stagedA;
    // A cup tie cannot end level: the higher-rated club advances.
    if (scoreH === scoreA) {
      const ratings = state.cup.ratings || {};
      if ((ratings[tie.home] || 70) >= (ratings[tie.away] || 70)) scoreH += 1;
      else scoreA += 1;
    }
    simCupRound(state.cup, state.rng);
    const out = advanceCup(state.cup, { home: tie.home, away: tie.away, scoreH, scoreA });
    const playerWon = stagedH > stagedA;
    if (playerWon && state.career) state.career.cupWins += 1;
    // Lifting the cup pays the cup prize on top of the match payout.
    if (out.champion && out.champion === state.cup.playerClub) {
      state.purse += cupPrize();
    }
    checkFeats(state, 'cup', {
      cupWins: state.career ? state.career.cupWins : 0,
      cupRound: state.cup.round,
      cupWon: out.champion === state.cup.playerClub,
      cupConceded: state.career ? state.career.cupConceded : 0,
      seasonWon: state.career ? state.career.seasonWon === true : false,
    });
    save(state);
    if (out.champion) {
      state.trophy = { kind: 'cup', champion: out.champion };
      state.screen = out.champion === state.cup.playerClub ? 'trophy' : 'cup';
    } else if (playerWon && nextCupMatch(state)) {
      state.screen = 'match';
      sfx('whistle');
    } else {
      state.screen = 'cup';
    }
    return;
  }
  if (state.mode === 'season' && state.season && state.currentFixture) {
    const f = state.currentFixture;
    const scoreH = state.fixtureAway ? stagedA : stagedH;
    const scoreA = state.fixtureAway ? stagedH : stagedA;
    simSeasonRound(state.season, state.rng, { home: f.home, away: f.away, scoreH, scoreA });
    if (state.season.round > 15) {
      const table = leagueTable(state.season);
      const pos = table.findIndex((row) => row.club === state.season.playerClub) + 1;
      const prize = seasonPrize(pos);
      state.purse += prize;
      state.seasonPosition = pos;
      if (state.career) state.career.seasonWon = pos === 1;
      checkFeats(state, 'season', {
        position: pos,
        seasonWon: pos === 1,
        seasonGoals: state.career ? state.career.seasonGoals : 0,
        seasonConceded: state.career ? state.career.seasonConceded : 0,
        seasonComplete: true,
      });
      state.trophy = pos === 1 ? { kind: 'season', position: pos } : null;
      state.screen = pos === 1 ? 'trophy' : 'season';
    } else if (nextSeasonMatch(state)) {
      state.screen = 'match';
      sfx('whistle');
    } else {
      state.screen = 'season';
    }
    save(state);
    return;
  }
  save(state);
  state.screen = 'title';
}

// ---- fixed-step loop -------------------------------------------------------
let acc = 0;
let last = performance.now();
// Screen the loop was on last frame, for ambient-bed transitions.
let lastScreen = 'title';

function step(input) {
  if (state.screen === 'match') {
    if (input.pause) {
      state.paused = !state.paused;
      sfx('click');
    }
    if (!state.paused) {
      if (input.pass) {
        // K passes forward; mouse click passes toward the pointer.
        // Human input only ever drives the HOME carrier: without the
        // team check, pressing K while the away side had the ball made
        // the away carrier pass.
        const carrier = state.ball.owner;
        if (carrier && carrier.team === 'home') {
          const dx = input.click ? input.mouseX - carrier.x : 1;
          const dy = input.click ? input.mouseY - carrier.y : 0;
          tryPass(state, dx, dy, sfx, { team: 'home' });
        }
      }
      if (input.shoot) {
        // Same guard for the shot — and a right-click aims at the
        // pointer's height (input.shootAimY), otherwise the usual
        // far-post wobble. Keyboard shots carry the hold-to-charge
        // power from input.shootPower.
        const carrier = state.ball.owner;
        if (carrier && carrier.team === 'home') {
          tryShoot(state, input.shootPower, sfx, { team: 'home', aimY: input.shootAimY });
        }
      }
      // Tackle only on an explicit L press: calling tryTackle every step
      // would attempt a tackle 60x/second and spam fouls/cards.
      if (input.tackle && (!state.ball.owner || state.ball.owner.team !== 'home')) {
        tryTackle(state, sfx);
      }
      updateMatch(state, input, FIXED_DT, sfx);
    }
  }
  // Effects age in real time on every screen.
  for (const e of state.effects) e.t += FIXED_DT;
  state.effects = state.effects.filter((e) => e.t < e.life);
}

function frame(now) {
  // Read input ONCE per frame and reuse the snapshot everywhere: a second
  // readInput() call would find the edge-triggered presses already consumed.
  const input = readInput();
  if (input.mute) {
    state.muted = !state.muted;
    setMuted(state.muted);
  }
  if (state.screen === 'title' || state.screen === 'select' || state.screen === 'help') {
    menuKeys(input);
  } else if (state.screen === 'half') {
    // Half-time waits for the player's confirm before resuming play.
    if (input.confirm) {
      state.screen = 'match';
      state.clock.status = 'playing';
      sfx('whistle');
    }
  } else if (state.screen === 'over') {
    // Match over: confirm advances the cup/season (or back to the title).
    if (input.confirm || input.back) advanceAfterMatch();
  } else if (state.screen === 'cup') {
    // Bracket screen: Enter plays the next tie (while the player is alive),
    // Esc goes back to the title.
    if (input.confirm) {
      const alive = state.cup && state.cup.bracket.some(
        (t) => !t.played && (t.home === state.cup.playerClub || t.away === state.cup.playerClub),
      );
      if (alive && nextCupMatch(state)) {
        state.screen = 'match';
        sfx('whistle');
      } else {
        save(state);
        state.screen = 'title';
      }
    } else if (input.back) {
      save(state);
      state.screen = 'title';
    }
  } else if (state.screen === 'season') {
    // Table screen: Enter plays the next fixture, Esc goes back.
    if (input.confirm) {
      if (state.season && state.season.round <= 15 && nextSeasonMatch(state)) {
        state.screen = 'match';
        sfx('whistle');
      } else {
        save(state);
        state.screen = 'title';
      }
    } else if (input.back) {
      save(state);
      state.screen = 'title';
    }
  } else if (state.screen === 'trophy') {
    if (input.confirm || input.back) {
      save(state);
      state.screen = 'title';
    }
  }
  // Toasts age in real time on every screen. They used to never age:
  // step() only runs on 'match', so a toast bought on select (boost)
  // or fired by a goal never faded.
  if (state.toast && typeof state.toast.t === 'number' && typeof state.toast.life === 'number') {
    state.toast.t += FIXED_DT;
    if (state.toast.t >= state.toast.life) state.toast = null;
  }
  // The crowd murmur stops when the match ends or the player is back
  // at the title (it starts again at the next kick-off).
  if (state.screen === 'over' && lastScreen === 'match') stopAmbient();
  if (state.screen === 'title' && lastScreen !== 'title') stopAmbient();
  lastScreen = state.screen;
  if (state.screen === 'match') {
    acc += Math.min(0.1, (now - last) / 1000);
    while (acc >= FIXED_DT) {
      step(input);
      acc -= FIXED_DT;
    }
  }
  last = now;
  render();
  requestAnimationFrame(frame);
}

// ---- photo mode -----------------------------------------------------------
if (shotParam && SHOT_NAMES.includes(shotParam)) {
  // Stage the deterministic scene, then render exactly one frozen frame.
  // Photo mode hides the page chrome so the canvas fills the whole frame —
  // the screenshots are the game's own render, edge to edge.
  document.body.classList.add('shot');
  stageShot(state, shotParam, state.seed);
  render();
} else {
  // Normal play: kickoff reset so the title screen shows a live pitch behind
  // the menu, then start the loop.
  kickoffReset(state, 'home');
  state.screen = 'title';
  requestAnimationFrame(frame);
}

// Debug handle (not a global API — handy for the parent's local checks).
window.__roarLeague = { state, resetMatch };
