// Sunset Cup Soccer — ball physics and player movement. The ball rolls with
// friction, bounces off the touchlines and goal frames, and only crosses the
// line inside a goal mouth. Players collide softly and can dribble the ball.

import { PITCH, TUNING } from './config.js';

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function makeBall() {
  return { x: PITCH.centerX, y: PITCH.centerY, vx: 0, vy: 0, spin: 0, lastTouch: null };
}

export function makePlayer(team, index, spot) {
  return {
    team: team.key,
    index,
    number: [1, 4, 5, 8, 10][index],
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    home: { x: spot.x, y: spot.y },
    stamina: TUNING.staminaMax,
    tackleAt: -10,
    kickAt: -10,
    hasBall: false,
    facing: team.attackDir,
    speed: TUNING.walkSpeed,
  };
}

// Move the ball one step. Returns 'home' | 'away' when a goal is scored,
// 'post' when the ball clips a goal frame, or null.
export function stepBall(ball, dt, now, sounds) {
  const damp = Math.exp(-TUNING.ballFriction * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.spin += Math.hypot(ball.vx, ball.vy) * dt * 0.02;

  const r = TUNING.ballRadius;
  const inMouth = ball.y > PITCH.goalTop && ball.y < PITCH.goalBottom;

  // Goal mouths: the ball may cross the line inside the mouth.
  if (ball.x - r < PITCH.left && inMouth) return 'away'; // into the left goal: Herons concede, Foxes score
  if (ball.x + r > PITCH.right && inMouth) return 'home';
  // Net back: stop the ball a little inside the goal.
  if (ball.x - r < PITCH.left - PITCH.goalDepth) { ball.x = PITCH.left - PITCH.goalDepth + r; ball.vx = Math.abs(ball.vx) * 0.3; }
  if (ball.x + r > PITCH.right + PITCH.goalDepth) { ball.x = PITCH.right + PITCH.goalDepth - r; ball.vx = -Math.abs(ball.vx) * 0.3; }

  // Touchlines and the wall beside each goal: bounce.
  if (ball.x - r < PITCH.left) {
    if (!inMouth) {
      ball.x = PITCH.left + r;
      if (Math.abs(ball.vx) > 60) sounds.bounce();
      ball.vx = Math.abs(ball.vx) * TUNING.ballBounce;
    }
  }
  if (ball.x + r > PITCH.right) {
    if (!inMouth) {
      ball.x = PITCH.right - r;
      if (Math.abs(ball.vx) > 60) sounds.bounce();
      ball.vx = -Math.abs(ball.vx) * TUNING.ballBounce;
    }
  }
  if (ball.y - r < PITCH.top) {
    ball.y = PITCH.top + r;
    if (Math.abs(ball.vy) > 60) sounds.bounce();
    ball.vy = Math.abs(ball.vy) * TUNING.ballBounce;
  }
  if (ball.y + r > PITCH.bottom) {
    ball.y = PITCH.bottom - r;
    if (Math.abs(ball.vy) > 60) sounds.bounce();
    ball.vy = -Math.abs(ball.vy) * TUNING.ballBounce;
  }

  // Goal posts: the two corners of each mouth.
  for (const py of [PITCH.goalTop, PITCH.goalBottom]) {
    for (const px of [PITCH.left, PITCH.right]) {
      const d = dist(ball.x, ball.y, px, py);
      if (d < r + 4 && d > 0.01) {
        const nx = (ball.x - px) / d;
        const ny = (ball.y - py) / d;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.vx *= 0.8;
          ball.vy *= 0.8;
          sounds.bounce();
          return 'post';
        }
      }
    }
  }
  return null;
}

// Push a player toward a target point at a given speed.
export function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 2) return;
  const s = Math.min(speed, d / dt);
  p.vx = (dx / d) * s;
  p.vy = (dy / d) * s;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  if (Math.abs(p.vx) > 4) p.facing = p.vx > 0 ? 1 : -1;
}

// Keep a player inside the pitch (goalkeepers may step a little into the goal).
export function clampPlayer(p) {
  const r = TUNING.playerRadius;
  const inGoal = p.x < PITCH.left + 4 || p.x > PITCH.right - 4;
  p.x = clamp(p.x, PITCH.left - (inGoal ? PITCH.goalDepth : 0) + r * 0.4, PITCH.right + (inGoal ? PITCH.goalDepth : 0) - r * 0.4);
  p.y = clamp(p.y, PITCH.top + r, PITCH.bottom - r);
}

// Soft separation so players never stack on one spot.
export function separate(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = TUNING.playerRadius * 2 - 2;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

// A gentle dribble touch: a player running into the ball nudges it along.
export function dribbleTouch(player, ball, dt) {
  const d = dist(player.x, player.y, ball.x, ball.y);
  const touch = TUNING.playerRadius + TUNING.ballRadius - 1;
  if (d < touch && d > 0.01) {
    const nx = (ball.x - player.x) / d;
    const ny = (ball.y - player.y) / d;
    const speed = Math.hypot(player.vx, player.vy);
    ball.vx = nx * Math.max(90, speed * 0.85) + player.vx * 0.25;
    ball.vy = ny * Math.max(90, speed * 0.85) + player.vy * 0.25;
    ball.x = player.x + nx * touch;
    ball.y = player.y + ny * touch;
    ball.lastTouch = player.team;
    player.hasBall = true;
    return true;
  }
  return false;
}
