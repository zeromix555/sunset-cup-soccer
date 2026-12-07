// Sunset Cup Soccer — the match itself: state machine, game loop, shooting
// and passing, goals, the clock, and the scoreboard. Ember Foxes (you, orange)
// against the Azure Herons (AI, blue), one 2-minute final under floodlights.

import { PITCH, MATCH_SECONDS, TEAMS, TUNING, formationSpot } from './config.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { aiThink } from './ai.js';
import { drawPitch, drawPlayers, drawBall, drawAim, makeCrowd } from './render.js';
import {
  clamp, dist, makeBall, makePlayer, stepBall, moveToward, clampPlayer,
  separate, dribbleTouch,
} from './physics.js';
import { applyShot, showFullTime, hideBanner } from './shots.js';

const canvas = document.getElementById('pitch');
const ctx = canvas.getContext('2d');
const sounds = new SoundBank();
const input = new Input(canvas);

const el = {
  scoreHome: document.getElementById('score-home'),
  scoreAway: document.getElementById('score-away'),
  clock: document.getElementById('clock'),
  phase: document.getElementById('phase'),
  stamina: document.getElementById('stamina-fill'),
  banner: document.getElementById('banner'),
  overlay: document.getElementById('overlay'),
};

function newMatch() {
  const players = [];
  for (const team of [TEAMS.home, TEAMS.away]) {
    for (let i = 0; i < 5; i++) players.push(makePlayer(team, i, formationSpot(team, i)));
  }
  return {
    players,
    ball: makeBall(),
    score: { home: 0, away: 0 },
    clock: MATCH_SECONDS,
    phase: 'title', // title | play | goal | over
    time: 0,
    crowd: makeCrowd(7),
    crowdExcitement: 0,
    controlled: players.find((p) => p.team === 'home' && p.index === 4),
    ballOwner: null,
    shootRequest: null,
    passRequest: null,
    tackleRequest: null,
    aiming: 0,
    aimDir: 1,
    aimDy: 0,
    goalPauseUntil: 0,
    bannerUntil: 0,
    uiDirty: true,
    requestRestart: () => restartMatch(),
  };
}

let state = newMatch();
showTitle();

function showTitle() {
  el.overlay.innerHTML = `<h1>SUNSET CUP</h1>`
    + `<h2>Ember Foxes vs Azure Herons</h2>`
    + `<p>One 2-minute final under the floodlights. Move with WASD or the arrows,`
    + ` shoot with SPACE (hold to charge), pass with X, sprint with SHIFT,`
    + ` switch player with TAB or a mouse click. First to the final whistle wins the cup.</p>`
    + `<button id="start-btn" type="button">KICK OFF</button>`;
  el.overlay.classList.remove('hidden');
  const btn = document.getElementById('start-btn');
  if (btn) btn.addEventListener('click', () => startMatch());
}

function startMatch() {
  sounds.ensure();
  sounds.whistle(1);
  el.overlay.classList.add('hidden');
  state.phase = 'play';
  state.uiDirty = true;
}

function restartMatch() {
  const keepCrowd = state.crowd;
  state = newMatch();
  state.crowd = keepCrowd;
  hideBanner();
  startMatch();
}

function resetKickoff(scoringTeam) {
  for (const p of state.players) {
    const spot = formationSpot(TEAMS[p.team], p.index);
    p.x = spot.x;
    p.y = spot.y;
    p.vx = 0;
    p.vy = 0;
    p.stamina = TUNING.staminaMax;
  }
  state.ball = makeBall();
  state.ballOwner = null;
  // The team that conceded kicks off.
  state.controlled = state.players.find((p) => p.team === (scoringTeam === 'home' ? 'away' : 'home') && p.index === 4);
  state.phase = 'play';
  state.uiDirty = true;
}

function onGoal(scoringTeam) {
  state.score[scoringTeam] += 1;
  state.phase = 'goal';
  state.crowdExcitement = 1;
  state.goalPauseUntil = state.time + TUNING.goalPause;
  sounds.goalCheer();
  el.banner.textContent = 'GOAL!';
  el.banner.classList.remove('hidden');
  state.bannerUntil = state.time + TUNING.goalPause;
  state.uiDirty = true;
}

function endMatch() {
  state.phase = 'over';
  state.clock = 0;
  sounds.whistle(3);
  showFullTime(state);
  state.uiDirty = true;
}

function bestPassTarget(passer) {
  const mates = state.players.filter((p) => p.team === 'home' && p !== passer && p.index !== 0);
  const foes = state.players.filter((p) => p.team === 'away');
  let best = null;
  let bestScore = -Infinity;
  for (const m of mates) {
    const forward = m.x - passer.x; // Foxes attack right
    if (forward < -20) continue;
    const foeNear = Math.min(...foes.map((f) => dist(m.x, m.y, f.x, f.y)));
    const score = foeNear + forward * 0.5 - dist(passer.x, passer.y, m.x, m.y) * 0.15;
    if (score > bestScore) { bestScore = score; best = m; }
  }
  return best || mates.sort((a, b) => dist(passer.x, passer.y, a.x, a.y) - dist(passer.x, passer.y, b.x, b.y))[0];
}

function kickBall(player, tx, ty, speed) {
  const dx = tx - state.ball.x;
  const dy = ty - state.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  state.ball.vx = (dx / d) * speed;
  state.ball.vy = (dy / d) * speed;
  state.ball.lastTouch = player.team;
  player.hasBall = false;
  state.ballOwner = null;
}

function shootBall(player, power) {
  const targetX = PITCH.right;
  const aimY = PITCH.centerY + (input.mouse.y - player.y) * 0.35;
  const spread = (Math.random() - 0.5) * 46 * (1 - power * 0.5);
  const speed = TUNING.shotSpeed * (0.55 + power * 0.6);
  kickBall(player, targetX, clamp(aimY + spread, PITCH.goalTop - 30, PITCH.goalBottom + 30), speed);
  sounds.kick(0.5 + power * 0.5);
}

function updatePlayerControl(dt) {
  const p = state.controlled;
  if (!p) return;
  const mv = input.moveVector();
  const wantSprint = input.sprinting && p.stamina > 1 && (mv.x !== 0 || mv.y !== 0);
  const speed = wantSprint ? TUNING.sprintSpeed : TUNING.walkSpeed;
  if (wantSprint) p.stamina = Math.max(0, p.stamina - TUNING.staminaDrain * dt);
  else p.stamina = Math.min(TUNING.staminaMax, p.stamina + TUNING.staminaRegen * dt);
  p.vx = mv.x * speed;
  p.vy = mv.y * speed;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  if (mv.x !== 0) p.facing = mv.x > 0 ? 1 : -1;
  clampPlayer(p);

  const nearBall = dist(p.x, p.y, state.ball.x, state.ball.y) < TUNING.playerRadius + TUNING.ballRadius + 14;

  // Shooting: hold Space to charge, release to shoot toward the right goal.
  if (input.shooting && nearBall) {
    state.aiming = Math.min(1, state.aiming + dt / TUNING.shotChargeMax);
    state.aimDir = 1;
    state.aimDy = clamp((input.mouse.y - p.y) / 200, -1, 1);
  } else if (input.consumeShootRelease() && state.aiming > 0.05) {
    shootBall(p, state.aiming);
    state.aiming = 0;
  } else if (!input.shooting) {
    state.aiming = 0;
  }

  // Passing with X.
  if (input.consumePass() && nearBall) {
    const target = bestPassTarget(p);
    if (target) {
      kickBall(p, target.x, target.y, TUNING.passSpeed);
      sounds.pass();
    }
  }

  // Switch control with Tab or a mouse click.
  const click = input.consumeClick();
  if (input.consumeSwitch() || click) {
    const mates = state.players.filter((q) => q.team === 'home');
    let next;
    if (click) {
      next = mates.reduce((a, b) => (dist(a.x, a.y, click.x, click.y) < dist(b.x, b.y, click.x, click.y) ? a : b));
    } else {
      next = mates.filter((q) => q !== p).sort((a, b) => dist(a.x, a.y, state.ball.x, state.ball.y) - dist(b.x, b.y, state.ball.x, state.ball.y))[0];
    }
    if (next && next !== p) {
      state.controlled = next;
      sounds.click();
    }
  }
}

function update(dt) {
  state.time += dt;
  state.crowdExcitement = Math.max(0, state.crowdExcitement - dt * 0.35);
  if (state.time > state.bannerUntil) hideBanner();

  if (input.consumeMute()) {
    sounds.ensure();
    sounds.toggleMute();
  }
  if (input.consumeRestart() && state.phase !== 'title') restartMatch();

  if (state.phase === 'title') {
    if (input.anyMoveKey || input.mouse.clicked) {
      input.consumeClick();
      startMatch();
    }
    return;
  }
  if (state.phase === 'over') return;

  if (state.phase === 'goal') {
    if (state.time >= state.goalPauseUntil) {
      hideBanner();
      resetKickoff(state.lastScorer);
    }
    return;
  }

  // Clock runs only while the ball is in play.
  state.clock -= dt;
  if (state.clock <= 0) {
    endMatch();
    return;
  }

  aiThink(state, dt);
  updatePlayerControl(dt);

  // Resolve the AI's kick decisions.
  if (state.shootRequest) {
    const { player, power } = state.shootRequest;
    state.shootRequest = null;
    if (dist(player.x, player.y, state.ball.x, state.ball.y) < TUNING.playerRadius + TUNING.ballRadius + 16) {
      const targetX = PITCH.left;
      const aimY = PITCH.centerY + (Math.random() - 0.5) * 90;
      kickBall(player, targetX, aimY, TUNING.shotSpeed * (0.55 + power * 0.45));
      sounds.kick(0.6);
    }
  }
  if (state.passRequest) {
    const { player, target } = state.passRequest;
    state.passRequest = null;
    if (dist(player.x, player.y, state.ball.x, state.ball.y) < TUNING.playerRadius + TUNING.ballRadius + 16) {
      kickBall(player, target.x, target.y, TUNING.passSpeed);
      sounds.pass();
    }
  }
  if (state.tackleRequest) {
    const { player } = state.tackleRequest;
    state.tackleRequest = null;
    if (state.ballOwner && state.ballOwner.team !== player.team) {
      const dx = state.ball.x - player.x;
      const dy = state.ball.y - player.y;
      const d = Math.hypot(dx, dy) || 1;
      state.ball.vx = (dx / d) * 260;
      state.ball.vy = (dy / d) * 260;
      state.ballOwner = null;
      sounds.kick(0.3);
    }
  }

  // Dribbling touches and separation.
  for (const p of state.players) dribbleTouch(p, state.ball, dt);
  separate(state.players);

  const goal = stepBall(state.ball, dt, state.time, sounds);
  if (goal === 'home' || goal === 'away') {
    state.lastScorer = goal;
    onGoal(goal);
  }
  state.uiDirty = true;
}

function render() {
  drawPitch(ctx, state);
  drawAim(ctx, state);
  drawPlayers(ctx, state);
  drawBall(ctx, state);
  if (state.uiDirty) {
    el.scoreHome.textContent = state.score.home;
    el.scoreAway.textContent = state.score.away;
    const total = Math.max(0, Math.ceil(state.clock));
    el.clock.textContent = `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
    el.phase.textContent = state.phase === 'play' ? (state.clock > MATCH_SECONDS - 1 ? 'KICK-OFF' : '1ST HALF') : state.phase === 'goal' ? 'GOAL!' : state.phase === 'over' ? 'FULL TIME' : 'SUNSET CUP';
    el.stamina.style.width = `${state.controlled ? state.controlled.stamina : 100}%`;
    state.uiDirty = false;
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  render();
  requestAnimationFrame(frame);
}

// Screenshot hook for the entry's own screenshots (also via ?shot=<name>).
window.__shot = (name) => {
  applyShot(state, name);
  render();
};
const shotParam = new URLSearchParams(window.location.search).get('shot');
if (shotParam) {
  state.phase = 'play';
  el.overlay.classList.add('hidden');
  applyShot(state, shotParam);
}
requestAnimationFrame(frame);
