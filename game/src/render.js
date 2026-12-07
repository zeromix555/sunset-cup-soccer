// Sunset Cup Soccer — everything the eye sees: striped pitch, marked areas,
// goals with nets, the crowd in the stands, the players, the ball and its
// shadow. The scoreboard, banners and menus are DOM in index.html.

import { PITCH, TUNING, TEAMS } from './config.js';

const STRIPES = 12;

export function makeCrowd(seed) {
  // Deterministic crowd dots around the pitch, so screenshots are stable.
  let s = seed || 7;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const dots = [];
  const colors = ['#ffd23e', '#ff8c9e', '#7fd4ff', '#c9f2c7', '#ffffff', '#ffb347', '#e6e6fa'];
  for (let i = 0; i < 340; i++) {
    const side = i % 4;
    let x;
    let y;
    if (side === 0) { x = 8 + rnd() * 944; y = 4 + rnd() * 40; }
    else if (side === 1) { x = 8 + rnd() * 944; y = 556 + rnd() * 40; }
    else if (side === 2) { x = 4 + rnd() * 40; y = 60 + rnd() * 480; }
    else { x = 916 + rnd() * 40; y = 60 + rnd() * 480; }
    dots.push({ x, y, r: 2 + rnd() * 2.4, color: colors[Math.floor(rnd() * colors.length)], jump: rnd() });
  }
  return dots;
}

export function drawPitch(ctx, state) {
  const { width, height } = PITCH;
  ctx.clearRect(0, 0, width, height);

  // Stands and crowd.
  ctx.fillStyle = '#12261a';
  ctx.fillRect(0, 0, width, height);
  const excitement = state.crowdExcitement || 0;
  for (const d of state.crowd) {
    const lift = excitement > 0.1 && d.jump > 0.55 ? -Math.sin(state.time * 9 + d.jump * 20) * 7 * excitement : 0;
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.arc(d.x, d.y + lift, d.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Floodlight glow at the corners.
  const glow = ctx.createRadialGradient(120, 40, 10, 120, 40, 260);
  glow.addColorStop(0, 'rgba(255,240,180,0.16)');
  glow.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Grass stripes.
  const pw = PITCH.right - PITCH.left;
  const ph = PITCH.bottom - PITCH.top;
  for (let i = 0; i < STRIPES; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2f8f4e' : '#2a8146';
    ctx.fillRect(PITCH.left + (pw / STRIPES) * i, PITCH.top, pw / STRIPES + 1, ph);
  }

  // Mowing sheen near the touchlines.
  ctx.fillStyle = 'rgba(255,255,255,0.03)';
  ctx.fillRect(PITCH.left, PITCH.top, pw, 14);
  ctx.fillRect(PITCH.left, PITCH.bottom - 14, pw, 14);

  // Line markings.
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.left, PITCH.top, pw, ph);
  ctx.beginPath();
  ctx.moveTo(PITCH.centerX, PITCH.top);
  ctx.lineTo(PITCH.centerX, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.centerX, PITCH.centerY, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(PITCH.centerX, PITCH.centerY, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const dir of [1, -1]) {
    const x0 = dir === 1 ? PITCH.left : PITCH.right;
    const w = dir === 1 ? 1 : -1;
    ctx.strokeRect(x0, PITCH.top + 96, 118 * w, 296);
    ctx.strokeRect(x0, PITCH.top + 178, 52 * w, 132);
    ctx.beginPath();
    ctx.arc(x0 + 84 * w, PITCH.centerY, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x0 + 118 * w, PITCH.centerY, 66, dir === 1 ? -Math.PI / 3 : Math.PI * 2 / 3, dir === 1 ? Math.PI / 3 : Math.PI * 4 / 3);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0, a1] of [
    [PITCH.left, PITCH.top, 0, Math.PI / 2],
    [PITCH.right, PITCH.top, Math.PI / 2, Math.PI],
    [PITCH.right, PITCH.bottom, Math.PI, Math.PI * 1.5],
    [PITCH.left, PITCH.bottom, Math.PI * 1.5, Math.PI * 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 12, a0, a1);
    ctx.stroke();
  }

  drawGoals(ctx);
}

function drawGoals(ctx) {
  for (const [gx, dir] of [[PITCH.left, -1], [PITCH.right, 1]]) {
    const x0 = gx + (dir === -1 ? -PITCH.goalDepth : 0);
    // Net.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(x0, PITCH.goalTop, PITCH.goalDepth, PITCH.goalBottom - PITCH.goalTop);
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1;
    for (let y = PITCH.goalTop; y <= PITCH.goalBottom; y += 12) {
      ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + PITCH.goalDepth, y); ctx.stroke();
    }
    for (let x = x0; x <= x0 + PITCH.goalDepth; x += 10) {
      ctx.beginPath(); ctx.moveTo(x, PITCH.goalTop); ctx.lineTo(x, PITCH.goalBottom); ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, PITCH.goalTop);
    ctx.lineTo(gx, PITCH.goalBottom);
    ctx.stroke();
  }
}

export function drawPlayers(ctx, state) {
  for (const p of state.players) {
    const team = TEAMS[p.team];
    const isControlled = p === state.controlled;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(p.x + 3, p.y + 9, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Control ring.
    if (isControlled) {
      ctx.strokeStyle = '#ffe08a';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, TUNING.playerRadius + 6, 0, Math.PI * 2);
      ctx.stroke();
      // Direction tick.
      ctx.fillStyle = '#ffe08a';
      ctx.beginPath();
      ctx.moveTo(p.x + p.facing * 20, p.y);
      ctx.lineTo(p.x + p.facing * 12, p.y - 5);
      ctx.lineTo(p.x + p.facing * 12, p.y + 5);
      ctx.closePath();
      ctx.fill();
    }
    // Shirt.
    ctx.fillStyle = team.color;
    ctx.strokeStyle = team.dark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, TUNING.playerRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Trim ring and number.
    ctx.strokeStyle = team.trim;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, TUNING.playerRadius - 3.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), p.x, p.y + 0.5);
  }
}

export function drawBall(ctx, state) {
  const b = state.ball;
  // Shadow grows smaller as the ball "rises" after a hard shot.
  const speed = Math.hypot(b.vx, b.vy);
  const lift = Math.min(10, speed / 70);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(b.x + 3, b.y + 6, 7, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(b.x, b.y - lift);
  ctx.rotate(b.spin);
  ctx.fillStyle = '#f8f8f8';
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, TUNING.ballRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#222';
  ctx.beginPath();
  ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(4.5, -3, 1.6, 0, Math.PI * 2);
  ctx.arc(-4, 3.5, 1.6, 0, Math.PI * 2);
  ctx.arc(-3.5, -4, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Speed trail.
  if (speed > 320) {
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(b.x - b.vx * 0.03, b.y - b.vy * 0.03);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

export function drawAim(ctx, state) {
  if (state.aiming <= 0) return;
  const p = state.controlled;
  if (!p) return;
  const power = state.aiming;
  const dir = state.aimDir || p.facing;
  const len = 26 + power * 60;
  ctx.strokeStyle = `rgba(255,224,138,${0.5 + power * 0.5})`;
  ctx.lineWidth = 2 + power * 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(p.x + dir * len, p.y + (state.aimDy || 0) * len * 0.4);
  ctx.stroke();
  ctx.setLineDash([]);
}
