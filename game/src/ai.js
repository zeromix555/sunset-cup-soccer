// Sunset Cup Soccer — the Azure Herons' brain, plus the off-ball Foxes.
// The AI chases the loose ball, dribbles upfield, shoots inside range, passes
// when crowded, and the goalkeeper guards the line and smothers close shots.

import { PITCH, TUNING, formationSpot, TEAMS } from './config.js';
import { clamp, dist, moveToward } from './physics.js';

function nearestTo(players, x, y, teamKey) {
  let best = null;
  let bd = Infinity;
  for (const p of players) {
    if (teamKey && p.team !== teamKey) continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

function teamOf(players, key) {
  return players.filter((p) => p.team === key);
}

export function aiThink(state, dt) {
  const { players, ball } = state;
  const now = state.time;
  const herons = teamOf(players, 'away');
  const foxes = teamOf(players, 'home');
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const loose = ballSpeed < 60 && !state.ballOwner;

  // Decide who owns the ball right now.
  const carrier = nearestTo(players, ball.x, ball.y, null);
  const carrierClose = carrier && dist(carrier.x, carrier.y, ball.x, ball.y) < TUNING.playerRadius + TUNING.ballRadius + 4;
  state.ballOwner = carrierClose ? carrier : null;

  for (const p of herons) {
    const spot = formationSpot(TEAMS.away, p.index);
    const goalX = PITCH.left; // Herons attack the left goal
    const distToGoal = dist(ball.x, ball.y, goalX, PITCH.centerY);
    const distToBall = dist(p.x, p.y, ball.x, ball.y);

    if (p.index === 0) {
      goalkeeperThink(p, ball, goalX, dt);
      continue;
    }

    const isChaser = p === nearestTo(herons, ball.x, ball.y, 'away');
    const weHaveIt = state.ballOwner && state.ballOwner.team === 'away';

    if (weHaveIt && state.ballOwner === p) {
      // Dribble upfield, shoot when in range, pass when crowded.
      const nearestFoe = nearestTo(foxes, p.x, p.y, 'home');
      const foeDist = nearestFoe ? dist(p.x, p.y, nearestFoe.x, nearestFoe.y) : 999;
      const shootRange = 250;
      if (distToGoal < shootRange && Math.abs(ball.y - PITCH.centerY) < 150) {
        state.shootRequest = { player: p, power: 0.75 + Math.random() * 0.25 };
      } else if (foeDist < 55 && Math.random() < 0.5) {
        const mate = bestPassTarget(herons, p, foxes);
        if (mate) state.passRequest = { player: p, target: mate };
        else moveToward(p, goalX, PITCH.centerY + (Math.random() * 120 - 60), TUNING.walkSpeed, dt);
      } else {
        moveToward(p, goalX + 40, PITCH.centerY + (p.y - PITCH.centerY) * 0.4, TUNING.walkSpeed * 1.05, dt);
      }
    } else if (weHaveIt) {
      // Support run: push upfield, stay open.
      const up = clamp(spot.x - 90, PITCH.left + 40, PITCH.right - 40);
      moveToward(p, up, spot.y + (ball.y - PITCH.centerY) * 0.25, TUNING.walkSpeed * 0.9, dt);
    } else if (loose && isChaser) {
      moveToward(p, ball.x, ball.y, TUNING.sprintSpeed * 0.92, dt);
    } else if (state.ballOwner && state.ballOwner.team === 'home') {
      // Press the Foxes' carrier; the second-nearest cuts the passing lane.
      const second = herons.filter((q) => q.index !== 0).sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y))[1];
      if (p === second) {
        const midX = (state.ballOwner.x + goalX) / 2;
        moveToward(p, midX, PITCH.centerY, TUNING.walkSpeed, dt);
      } else {
        moveToward(p, state.ballOwner.x, state.ballOwner.y, TUNING.sprintSpeed * 0.9, dt);
        if (distToBall < TUNING.playerRadius + TUNING.ballRadius + 6 && now - p.tackleAt > TUNING.tackleCooldown) {
          p.tackleAt = now;
          state.tackleRequest = { player: p };
        }
      }
    } else {
      // Hold shape, drift toward the ball's side.
      moveToward(p, spot.x, spot.y + (ball.y - PITCH.centerY) * 0.2, TUNING.walkSpeed * 0.85, dt);
    }
  }

  // Off-ball Foxes hold their shape and make runs; the human controls one.
  for (const p of foxes) {
    if (p === state.controlled) continue;
    const spot = formationSpot(TEAMS.home, p.index);
    if (p.index === 0) {
      goalkeeperThink(p, ball, PITCH.right, dt);
      continue;
    }
    const weHaveIt = state.ballOwner && state.ballOwner.team === 'home';
    if (weHaveIt && state.ballOwner !== p) {
      const up = clamp(spot.x + 90, PITCH.left + 40, PITCH.right - 40);
      moveToward(p, up, spot.y + (ball.y - PITCH.centerY) * 0.25, TUNING.walkSpeed * 0.9, dt);
    } else if (!weHaveIt && !state.ballOwner) {
      const chaser = nearestTo(foxes.filter((q) => q !== state.controlled), ball.x, ball.y, 'home');
      if (p === chaser && dist(p.x, p.y, ball.x, ball.y) < 260) {
        moveToward(p, ball.x, ball.y, TUNING.walkSpeed, dt);
      } else {
        moveToward(p, spot.x, spot.y + (ball.y - PITCH.centerY) * 0.2, TUNING.walkSpeed * 0.8, dt);
      }
    } else {
      moveToward(p, spot.x, spot.y + (ball.y - PITCH.centerY) * 0.2, TUNING.walkSpeed * 0.8, dt);
    }
  }
}

function goalkeeperThink(p, ball, goalX, dt) {
  // Stay on the line, shuffle with the ball, rush out for a slow ball close by.
  const lineX = goalX === PITCH.left ? PITCH.left + 18 : PITCH.right - 18;
  const ballClose = Math.abs(ball.x - goalX) < 170 && Math.abs(ball.y - PITCH.centerY) < 170;
  const ballSlow = Math.hypot(ball.vx, ball.vy) < 260;
  if (ballClose && ballSlow) {
    moveToward(p, ball.x, ball.y, TUNING.sprintSpeed * 0.95, dt);
  } else {
    const guardY = clamp(PITCH.centerY + (ball.y - PITCH.centerY) * 0.45, PITCH.goalTop + 20, PITCH.goalBottom - 20);
    moveToward(p, lineX, guardY, TUNING.walkSpeed * 1.1, dt);
  }
}

function bestPassTarget(mates, passer, foes) {
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    if (m === passer || m.index === 0) continue;
    const forward = m.x - passer.x;
    if (passer.team === 'away' && forward > 30) continue; // Herons pass upfield (left)
    if (passer.team === 'home' && forward < -30) continue;
    const foeNear = Math.min(...foes.map((f) => dist(m.x, m.y, f.x, f.y)));
    const score = foeNear + Math.abs(m.x - passer.x) * 0.4;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best;
}
