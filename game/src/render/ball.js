/**
 * ball.js — draws the ball: white with pentagon dots, a ground shadow that
 * shrinks and fades as the ball rises (ball.z), and a short motion trail
 * from its velocity. Draw only; never mutates state.
 */

const BALL_R = 7;

/**
 * Draw the ball from state.ball {x, y, z, vx, vy}.
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} state - shared game state.
 */
export function drawBall(ctx, state) {
  if (!state || !state.ball) return;
  const b = state.ball;
  if (typeof b.x !== 'number' || typeof b.y !== 'number') return;

  const z = Math.max(0, b.z || 0);
  const vx = b.vx || 0;
  const vy = b.vy || 0;
  const speed = Math.hypot(vx, vy);
  const bx = b.x;
  const by = b.y - z;

  // Motion trail: fading circles behind the ball along -velocity.
  if (speed > 60) {
    const nx = vx / speed;
    const ny = vy / speed;
    for (let i = 4; i >= 1; i--) {
      const tx = bx - nx * i * 9;
      const ty = by - ny * i * 9;
      ctx.fillStyle = `rgba(255, 255, 255, ${0.22 - i * 0.04})`;
      ctx.beginPath();
      ctx.arc(tx, ty, BALL_R * (1 - i * 0.14), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Ground shadow: shrinks and fades as the ball rises.
  const shadowR = Math.max(2.5, BALL_R - z * 0.08);
  const shadowA = Math.max(0.06, 0.35 - z * 0.004);
  ctx.fillStyle = `rgba(0, 0, 0, ${shadowA.toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(b.x, b.y + 5, shadowR, shadowR * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();

  // Ball body: white with a soft grey outline.
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#9aa5b1';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(bx, by, BALL_R, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Pentagon dots: one centre dot + five around it. The pattern rotates
  // with the ball's x position so the ball visibly rolls as it moves.
  const roll = ((b.x * 0.02) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(bx, by, 1.4, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2 + roll;
    const dx = bx + Math.cos(a) * 3.6;
    const dy = by + Math.sin(a) * 3.6;
    ctx.beginPath();
    ctx.arc(dx, dy, 1.2, 0, Math.PI * 2);
    ctx.fill();
  }
}
