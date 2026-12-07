/**
 * toasts.js — big centre banner for the latest major event ("GOAL!",
 * "ROAR TIME!", "FULL TIME", feat unlock "FEAT: <name>"). Reads
 * state.toast = { text, t, life } when present; no-ops otherwise.
 * Draw only; never mutates state.
 */

const NAVY = '#14264d';
const CREAM = '#f5efe0';
const GOLD = '#ffd166';

/**
 * Draw the toast banner.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} state - shared game state; reads state.toast.
 */
export function drawToasts(ctx, state) {
  if (!state || !state.toast) return;

  let text = '';
  let alpha = 1;
  const toast = state.toast;
  if (typeof toast === 'string') {
    text = toast;
  } else if (typeof toast === 'object' && typeof toast.text === 'string') {
    text = toast.text;
    if (typeof toast.t === 'number' && typeof toast.life === 'number' && toast.life > 0) {
      const p = Math.max(0, Math.min(1, toast.t / toast.life));
      if (p >= 1) return; // expired
      alpha = p < 0.75 ? 1 : 1 - (p - 0.75) / 0.25; // fade out in the last quarter
    }
  } else {
    return;
  }
  if (!text) return;

  ctx.save();
  ctx.globalAlpha = alpha;
  // Shrink the font for very long banner text so the pill fits the canvas.
  let fontPx = 32;
  ctx.font = `bold ${fontPx}px system-ui, sans-serif`;
  let textW = ctx.measureText(text).width;
  while (textW + 64 > 920 && fontPx > 18) {
    fontPx -= 2;
    ctx.font = `bold ${fontPx}px system-ui, sans-serif`;
    textW = ctx.measureText(text).width;
  }
  const w = textW + 64;
  const h = 58;
  const x = 480 - w / 2;
  const y = 246;

  ctx.fillStyle = NAVY;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);

  ctx.fillStyle = GOLD;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 480, y + h / 2 + 1);
  ctx.restore();
}
