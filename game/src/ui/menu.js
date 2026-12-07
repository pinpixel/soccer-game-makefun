/**
 * menu.js — title, match setup and help screens.
 * drawTitle: big ROAR LEAGUE poster title + mechanic line + menu items.
 * drawSelect: club / stadium / weather pickers driven by state.selected
 *   and the data registries (clubs, stadiums, weather).
 * drawHelp: the controls list.
 * Draw only; never mutates state.
 */

import { CLUBS, byId as clubById } from '../clubs/index.js';
import { STADIUMS, byId as stadiumById } from '../stadiums/index.js';
import { WEATHERS, byId as weatherById } from '../weather/index.js';

const NAVY = '#14264d';
const CREAM = '#f5efe0';
const GOLD = '#ffd166';
const MECHANIC_LINE =
  'Long-range goals fill the Roar Meter — fill it and your next goal counts double!';
const MENU_ITEMS = ['1  QUICK MATCH', '2  CUP', '3  SEASON', 'H  HELP'];
const CONTROLS_FOOTER =
  'WASD / Arrows move  •  J or Space shoot  •  K pass  •  L tackle  •  Shift sprint  •  P pause  •  M mute';

/** Navy backdrop with a faint pitch outline, shared by all menu screens. */
function drawBackdrop(ctx) {
  ctx.fillStyle = NAVY;
  ctx.fillRect(0, 0, 960, 600);
  ctx.strokeStyle = 'rgba(245, 239, 224, 0.12)';
  ctx.lineWidth = 2;
  ctx.strokeRect(120, 90, 720, 420);
  ctx.beginPath();
  ctx.moveTo(480, 90);
  ctx.lineTo(480, 510);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(480, 300, 60, 0, Math.PI * 2);
  ctx.stroke();
}

/** Selection highlight: a gold bar behind the given row. */
function drawHighlight(ctx, x, y, w, h) {
  ctx.fillStyle = GOLD;
  ctx.fillRect(x, y, w, h);
}

/**
 * Title screen.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} state - shared game state; reads state.menuIndex.
 */
export function drawTitle(ctx, state) {
  drawBackdrop(ctx);
  const sel = state && typeof state.menuIndex === 'number' ? state.menuIndex : 0;

  // Big poster title with a cream shadow offset.
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillStyle = CREAM;
  ctx.fillText('ROAR LEAGUE', 484, 184);
  ctx.fillStyle = GOLD;
  ctx.fillText('ROAR LEAGUE', 480, 180);

  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = CREAM;
  ctx.fillText('THE ROAR METER', 480, 226);

  // The named mechanic, in one line.
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(245, 239, 224, 0.9)';
  ctx.fillText(MECHANIC_LINE, 480, 254);

  // Menu items with a gold highlight on the selected one.
  ctx.font = 'bold 24px system-ui, sans-serif';
  for (let i = 0; i < MENU_ITEMS.length; i++) {
    const y = 316 + i * 48;
    if (i === sel) {
      const w = ctx.measureText(MENU_ITEMS[i]).width + 36;
      drawHighlight(ctx, 480 - w / 2, y - 26, w, 36);
      ctx.fillStyle = NAVY;
    } else {
      ctx.fillStyle = CREAM;
    }
    ctx.fillText(MENU_ITEMS[i], 480, y);
  }

  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(245, 239, 224, 0.75)';
  ctx.fillText(CONTROLS_FOOTER, 480, 566);
  ctx.fillText('16 clubs  •  8 stadiums  •  5 weathers  •  3 modes  •  60 feats', 480, 588);
}

/** Capacity as a number, tolerating a pre-formatted string like "12,000". */
function capacityNumber(capacity) {
  const n = Number(String(capacity == null ? 0 : capacity).replace(/[^0-9]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

/** Look up helpers with safe fallbacks when a registry id is unknown. */
function club(id, fallback) {
  return (clubById && clubById(id)) || fallback || CLUBS[0];
}
function stadium(id) {
  return (stadiumById && stadiumById(id)) || STADIUMS[0];
}
function weather(id) {
  return (weatherById && weatherById(id)) || WEATHERS[0];
}

/**
 * Match setup screen: pick home club, away club, stadium, weather.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} state - shared game state; reads state.selected, state.menuIndex.
 */
export function drawSelect(ctx, state) {
  drawBackdrop(ctx);
  const selected = (state && state.selected) || {};
  const row = state && typeof state.menuIndex === 'number' ? state.menuIndex : 0;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 32px system-ui, sans-serif';
  ctx.fillStyle = GOLD;
  ctx.fillText('PICK YOUR MATCH', 480, 84);

  const home = club(selected.homeId, CLUBS[0]);
  const away = club(selected.awayId, CLUBS[1] || CLUBS[0]);
  const stad = stadium(selected.stadiumId);
  const wth = weather(selected.weatherId);

  const rows = [
    { label: 'HOME CLUB', value: home.name, sub: `${home.short}  •  ${home.motto || ''}`, color: home.colors ? home.colors.primary : null },
    { label: 'AWAY CLUB', value: away.name, sub: `${away.short}  •  ${away.motto || ''}`, color: away.colors ? away.colors.primary : null },
    { label: 'STADIUM', value: stad.name, sub: `${capacityNumber(stad.capacity).toLocaleString('en-US')} seats  •  ${stad.surface}`, color: null },
    { label: 'WEATHER', value: wth.name, sub: wth.desc || '', color: null },
  ];

  for (let i = 0; i < rows.length; i++) {
    const y = 128 + i * 96;
    const r = rows[i];
    if (i === row) {
      ctx.fillStyle = 'rgba(255, 209, 102, 0.14)';
      ctx.fillRect(150, y - 6, 660, 78);
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 2;
      ctx.strokeRect(151, y - 5, 658, 76);
    }
    // Club colour swatch.
    if (r.color) {
      ctx.fillStyle = r.color;
      ctx.beginPath();
      ctx.arc(196, y + 32, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = CREAM;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(196, y + 32, 16, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.textAlign = 'left';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(245, 239, 224, 0.7)';
    ctx.fillText(r.label, 230, y + 18);
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillStyle = i === row ? GOLD : CREAM;
    ctx.fillText(`<  ${r.value}  >`, 230, y + 48);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(245, 239, 224, 0.75)';
    ctx.fillText(r.sub, 230, y + 68);
  }

  ctx.textAlign = 'center';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillStyle = CREAM;
  ctx.fillText('← →  change      ↑ ↓  choose row      ENTER  kick off      ESC  back', 480, 540);
  ctx.fillStyle = 'rgba(245, 239, 224, 0.7)';
  const purse = state && typeof state.purse === 'number' ? state.purse : 0;
  ctx.fillText(`Purse $${purse.toLocaleString('en-US')}   •   B — buy boost ($300, stamina drains slower)   •   purse, feats and cup progress carry over.`, 480, 566);
}

/**
 * Help screen: the full controls list.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} state - shared game state (unused beyond the backdrop).
 */
export function drawHelp(ctx, state) {
  drawBackdrop(ctx);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 32px system-ui, sans-serif';
  ctx.fillStyle = GOLD;
  ctx.fillText('HOW TO PLAY', 480, 96);

  const lines = [
    ['WASD / ARROW KEYS', 'Move your player (gold ring)'],
    ['J  or  SPACE', 'Shoot — hold to charge a harder shot'],
    ['K', 'Pass to a teammate'],
    ['L', 'Tackle the ball carrier'],
    ['SHIFT', 'Sprint — drains stamina'],
    ['MOUSE CLICK', 'Pass toward the pointer'],
    ['MOUSE RIGHT-CLICK', 'Shoot toward the pointer'],
    ['P', 'Pause the match'],
    ['M', 'Mute / unmute sound'],
    ['ENTER', 'Confirm  •  ESC  Back'],
  ];
  ctx.textAlign = 'left';
  for (let i = 0; i < lines.length; i++) {
    const y = 150 + i * 34;
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillStyle = GOLD;
    ctx.fillText(lines[i][0], 250, y);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = CREAM;
    ctx.fillText(lines[i][1], 470, y);
  }

  ctx.textAlign = 'center';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = GOLD;
  ctx.fillText('THE ROAR METER', 480, 490);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = CREAM;
  ctx.fillText(MECHANIC_LINE, 480, 516);
  ctx.fillStyle = 'rgba(245, 239, 224, 0.75)';
  ctx.fillText('Win matches to grow your purse. Spend it on boosts. Chase all 60 feats.', 480, 542);
  ctx.fillText('ESC — back to title', 480, 576);
}
