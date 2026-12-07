/**
 * effects.js — draws transient effects and weather overlays: confetti
 * particles, goal celebration rings, splash marks, plus rain streaks,
 * fog, heat shimmer and wind streaks driven by state.weather.id.
 * Draw only; never mutates state. All randomness is a deterministic hash.
 */

/** Deterministic 0..1 hash from an integer (no Math.random in render code). */
function hash(n) {
  let h = (n * 2654435761) >>> 0;
  h ^= h >>> 15;
  h = (h * 2246822519) >>> 0;
  h ^= h >>> 13;
  return ((h >>> 0) % 1000) / 1000;
}

/** Game-clock seconds, used as the animation clock so replays stay in sync. */
function clockSeconds(state) {
  const c = state && state.clock ? state.clock : null;
  if (!c) return 0;
  return (c.minute || 0) * 60 + (c.second || 0);
}

/**
 * Draw effects + weather overlays.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} state - shared game state; reads state.effects, state.weather.
 */
export function drawEffects(ctx, state) {
  const effects = state && Array.isArray(state.effects) ? state.effects : [];
  for (const fx of effects) {
    if (!fx || typeof fx.t !== 'number' || typeof fx.life !== 'number') continue;
    const p = Math.max(0, Math.min(1, fx.t / fx.life));
    if (fx.kind === 'confetti') drawConfetti(ctx, fx, p);
    else if (fx.kind === 'ring') drawRing(ctx, fx, p);
    else if (fx.kind === 'splash') drawSplash(ctx, fx, p);
  }

  const weatherId = state && state.weather ? state.weather.id : 'clear';
  const t = clockSeconds(state);
  if (weatherId === 'rain') drawRain(ctx, t);
  else if (weatherId === 'fog') drawFog(ctx);
  else if (weatherId === 'heat') drawHeat(ctx, t);
  else if (weatherId === 'wind') drawWind(ctx, t);
}

/** One falling, spinning confetti piece. */
function drawConfetti(ctx, fx, p) {
  const alpha = 1 - p;
  const y = fx.y + p * 46;
  ctx.save();
  ctx.translate(fx.x, y);
  ctx.rotate(p * 6 + (fx.x % 3));
  ctx.globalAlpha = alpha;
  ctx.fillStyle = fx.color || '#ffd166';
  ctx.fillRect(-3.5, -2, 7, 4);
  ctx.restore();
}

/** An expanding celebration ring, e.g. after a goal. */
function drawRing(ctx, fx, p) {
  const radius = 10 + p * 70;
  ctx.globalAlpha = 1 - p;
  ctx.strokeStyle = fx.color || '#ffd166';
  ctx.lineWidth = Math.max(1, 4 - p * 3);
  ctx.beginPath();
  ctx.arc(fx.x, fx.y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/** A small splash mark (wet slide tackle / puddle). */
function drawSplash(ctx, fx, p) {
  const radius = 4 + p * 16;
  ctx.globalAlpha = (1 - p) * 0.7;
  ctx.fillStyle = '#aed6f1';
  ctx.beginPath();
  ctx.ellipse(fx.x, fx.y, radius, radius * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

/** Rain: a grey-blue wash over the pitch plus slanted streaks. */
function drawRain(ctx, t) {
  ctx.fillStyle = 'rgba(120, 140, 180, 0.08)';
  ctx.fillRect(0, 0, 960, 600);
  ctx.strokeStyle = 'rgba(200, 220, 255, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 90; i++) {
    const x = hash(i * 5 + 1) * 960;
    const y = (hash(i * 5 + 2) * 600 + t * 260) % 600;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 4, y + 14);
  }
  ctx.stroke();
}

/** Fog: a soft white radial haze, thick at the edges, clear in the middle. */
function drawFog(ctx) {
  const g = ctx.createRadialGradient(480, 300, 150, 480, 300, 540);
  g.addColorStop(0, 'rgba(245, 239, 224, 0)');
  g.addColorStop(0.6, 'rgba(245, 239, 224, 0.28)');
  g.addColorStop(1, 'rgba(245, 239, 224, 0.55)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 960, 600);
}

/** Heat: slow wavy shimmer lines rising off the pitch. */
function drawHeat(ctx, t) {
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 6;
  for (let i = 0; i < 6; i++) {
    const x0 = 120 + i * 140;
    ctx.beginPath();
    for (let y = 540; y >= 120; y -= 24) {
      const wobble = Math.sin(y / 46 + t * 2 + i * 1.3) * 6;
      if (y === 540) ctx.moveTo(x0 + wobble, y);
      else ctx.lineTo(x0 + wobble, y);
    }
    ctx.stroke();
  }
}

/** Wind: fast horizontal streaks blowing across the pitch. */
function drawWind(ctx, t) {
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 24; i++) {
    const y = 70 + hash(i * 9 + 4) * 460;
    const x = (hash(i * 9 + 5) * 960 + t * 180) % 960;
    ctx.moveTo(x, y);
    ctx.lineTo(x + 42, y);
  }
  ctx.stroke();
}
