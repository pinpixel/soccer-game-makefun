/**
 * hud.js — draws the in-match HUD: top-centre scoreboard panel (short codes,
 * score, clock + half), the ROAR METER bar with a pulsing ROAR TIME banner,
 * weather + stadium top-left, purse top-right, shots + possession strip
 * bottom-right, and the event feed bottom-left.
 * Big text and high contrast so it stays legible at 768x480.
 * Draw only; never mutates state.
 */

const NAVY = '#14264d';
const CREAM = '#f5efe0';
const GOLD = '#ffd166';
const HOME_RED = '#c0392b';
const AWAY_BLUE = '#2471a3';

/** Rounded-rect path helper (works in every canvas, no roundRect dependency). */
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function clockText(clock) {
  if (!clock) return '00:00';
  return `${pad2(clock.minute || 0)}:${pad2(clock.second || 0)}`;
}

function halfLabel(clock) {
  if (!clock) return '1ST HALF';
  if (clock.status === 'ended') return 'FULL TIME';
  if (clock.status === 'paused') return 'PAUSED';
  return clock.half === 2 ? '2ND HALF' : '1ST HALF';
}

function shortOf(club, fallback) {
  if (club && club.short) return club.short;
  if (club && club.name) return club.name.slice(0, 3).toUpperCase();
  return fallback;
}

/** Game-clock seconds, used to pulse the ROAR TIME banner. */
function clockSeconds(state) {
  const c = state && state.clock ? state.clock : null;
  if (!c) return 0;
  return (c.minute || 0) * 60 + (c.second || 0);
}

/**
 * Draw the HUD (match screen only; callers should only call it then).
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} state - shared game state.
 */
export function drawHUD(ctx, state) {
  if (!state) return;
  const score = state.score || { home: 0, away: 0 };
  const roar = state.roar || { meter: 0, active: false };
  const stats = state.stats || {};
  const clock = state.clock || null;

  // Contain the pulsing banner's globalAlpha so it cannot leak.
  ctx.save();
  drawScoreboard(ctx, state, score, roar, clock);
  drawTopLeft(ctx, state);
  drawTopRight(ctx, state);
  drawBottomRight(ctx, stats);
  drawEventFeed(ctx, state);
  ctx.restore();
}

/** Top-centre scoreboard panel + Roar Meter bar + ROAR TIME banner. */
function drawScoreboard(ctx, state, score, roar, clock) {
  const x = 350;
  const y = 4;
  const w = 260;
  const h = 60;

  ctx.fillStyle = NAVY;
  rr(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2;
  rr(ctx, x + 1, y + 1, w - 2, h - 2, 7);
  ctx.stroke();

  // Row 1: HOME short — score — AWAY short.
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 21px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = CREAM;
  ctx.fillText(shortOf(state.home, 'HOM'), x + 16, y + 18);
  ctx.textAlign = 'right';
  ctx.fillText(shortOf(state.away, 'AWY'), x + w - 16, y + 18);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.fillText(`${score.home} - ${score.away}`, x + w / 2, y + 18);

  // Row 2: clock + half label.
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = CREAM;
  ctx.fillText(`${clockText(clock)}  •  ${halfLabel(clock)}`, x + w / 2, y + 40);

  // Row 3: ROAR METER bar.
  const barX = x + 46;
  const barY = y + 50;
  const barW = w - 92;
  const barH = 9;
  const meter = Math.max(0, Math.min(100, roar.meter || 0));
  ctx.font = 'bold 10px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = GOLD;
  ctx.fillText('ROAR', x + 10, barY + barH / 2 + 0.5);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fillRect(barX, barY, barW, barH);
  ctx.fillStyle = GOLD;
  ctx.fillRect(barX, barY, (barW * meter) / 100, barH);
  ctx.strokeStyle = 'rgba(245, 239, 224, 0.6)';
  ctx.lineWidth = 1;
  ctx.strokeRect(barX + 0.5, barY + 0.5, barW - 1, barH - 1);

  // Pulsing ROAR TIME x2 banner while the meter is active.
  if (roar.active) {
    const t = clockSeconds(state);
    const alpha = 0.65 + 0.35 * Math.sin(t * 6);
    ctx.globalAlpha = alpha;
    const bw = 150;
    const bx = x + (w - bw) / 2;
    const by = y + h + 4;
    ctx.fillStyle = GOLD;
    rr(ctx, bx, by, bw, 20, 10);
    ctx.fill();
    ctx.fillStyle = NAVY;
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ROAR TIME x2', bx + bw / 2, by + 11);
    ctx.globalAlpha = 1;
  }
}

/** Top-left: weather + stadium name, on a dark pill so the crowd dots
 * behind it never eat the letters. */
function drawTopLeft(ctx, state) {
  const weather = state.weather && state.weather.name ? state.weather.name : 'CLEAR';
  const stadium = state.stadium && state.stadium.name ? state.stadium.name : 'ROAR PARK';
  ctx.fillStyle = 'rgba(20, 38, 77, 0.8)';
  rr(ctx, 4, 6, 150, 38, 6);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(20, 38, 77, 0.9)';
  ctx.fillText(weather.toUpperCase(), 13, 21);
  ctx.fillStyle = CREAM;
  ctx.fillText(weather.toUpperCase(), 12, 20);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(20, 38, 77, 0.9)';
  ctx.fillText(stadium, 13, 37);
  ctx.fillStyle = CREAM;
  ctx.fillText(stadium, 12, 36);
}

/** Top-right: purse (+ tickets) in gold, on a dark pill so the crowd
 * dots behind it never eat the letters. */
function drawTopRight(ctx, state) {
  const purse = typeof state.purse === 'number' ? state.purse : 0;
  const tickets = typeof state.tickets === 'number' ? state.tickets : 0;
  ctx.fillStyle = 'rgba(20, 38, 77, 0.8)';
  rr(ctx, 806, 6, 150, 38, 6);
  ctx.fill();
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(20, 38, 77, 0.9)';
  ctx.fillText(`PURSE $${purse.toLocaleString('en-US')}`, 953, 21);
  ctx.fillStyle = GOLD;
  ctx.fillText(`PURSE $${purse.toLocaleString('en-US')}`, 952, 20);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = CREAM;
  ctx.fillText(`TICKETS ${tickets.toLocaleString('en-US')}`, 952, 36);
}

/** Bottom-right: shots + possession split bar. */
function drawBottomRight(ctx, stats) {
  const shots = stats.shots || { home: 0, away: 0 };
  const poss = stats.poss || { home: 0, away: 0 };
  const x = 640;
  const y = 560;
  const w = 312;
  const h = 32;

  ctx.fillStyle = 'rgba(20, 38, 77, 0.82)';
  rr(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 209, 102, 0.7)';
  ctx.lineWidth = 1;
  rr(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 6);
  ctx.stroke();

  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = CREAM;
  ctx.fillText(`SHOTS  ${shots.home || 0} - ${shots.away || 0}`, x + 10, y + 10);

  // Possession split bar.
  const total = (poss.home || 0) + (poss.away || 0);
  const homeShare = total > 0 ? (poss.home || 0) / total : 0.5;
  const barX = x + 10;
  const barY = y + 19;
  const barW = w - 20;
  const barH = 7;
  ctx.fillStyle = HOME_RED;
  ctx.fillRect(barX, barY, barW * homeShare, barH);
  ctx.fillStyle = AWAY_BLUE;
  ctx.fillRect(barX + barW * homeShare, barY, barW * (1 - homeShare), barH);
  ctx.textAlign = 'right';
  ctx.fillStyle = CREAM;
  ctx.fillText(`POSS ${Math.round(homeShare * 100)}% - ${Math.round((1 - homeShare) * 100)}%`, x + w - 10, y + 10);
}

/** Bottom-left: the last three commentary events. */
function drawEventFeed(ctx, state) {
  const events = state.events && Array.isArray(state.events) ? state.events : [];
  const last = events.slice(-3);
  const x = 8;
  const y = 552;
  const w = 322;
  const h = 44;

  ctx.fillStyle = 'rgba(20, 38, 77, 0.75)';
  rr(ctx, x, y, w, h, 6);
  ctx.fill();

  ctx.font = '11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = CREAM;
  for (let i = 0; i < last.length; i++) {
    const ev = last[i];
    const minute = typeof ev.minute === 'number' ? `${ev.minute}'` : '';
    // Truncate by measured pixel width (with an ellipsis), never by a
    // fixed character count — a fixed slice cut words mid-letter at the
    // box edge in the screenshots.
    const full = `${minute} ${String(ev.text || '')}`;
    ctx.fillText(fitText(ctx, full, w - 16), x + 8, y + 10 + i * 14);
  }
  if (last.length === 0) {
    ctx.fillStyle = 'rgba(245, 239, 224, 0.6)';
    ctx.fillText('Kick-off — the crowd is waiting…', x + 8, y + 10);
  }
}

/** Shrink `text` with a trailing ellipsis until it fits `maxWidth`. */
function fitText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text.length;
  while (cut > 0 && ctx.measureText(`${text.slice(0, cut)}…`).width > maxWidth) {
    cut -= 1;
  }
  return `${text.slice(0, cut)}…`;
}
