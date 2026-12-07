// Sunset Cup Soccer — deterministic screenshot scenes. The maker calls
// window.__shot('kickoff' | 'attack' | 'goal' | 'fulltime') (or loads
// ?shot=<name>) to stage a real render of the game's own code for the
// entry's screenshots. Every scene is a legal game state: real players on
// the real pitch, a real score and a real clock.

import { PITCH, TEAMS, formationSpot } from './config.js';

function placePlayers(state) {
  for (const p of state.players) {
    const spot = formationSpot(TEAMS[p.team], p.index);
    p.x = spot.x;
    p.y = spot.y;
    p.vx = 0;
    p.vy = 0;
  }
}

export function applyShot(state, name) {
  const { ball } = state;
  state.crowdExcitement = 0;
  hideBanner();
  hideOverlay(state);

  if (name === 'kickoff') {
    state.phase = 'play';
    state.score = { home: 0, away: 0 };
    state.clock = 120;
    placePlayers(state);
    ball.x = PITCH.centerX;
    ball.y = PITCH.centerY;
    ball.vx = 0;
    ball.vy = 0;
    state.controlled = state.players.find((p) => p.team === 'home' && p.index === 4);
    state.overlayText = 'KICK-OFF';
    showBanner(state, 'KICK-OFF');
  } else if (name === 'attack') {
    state.phase = 'play';
    state.score = { home: 1, away: 0 };
    state.clock = 72;
    placePlayers(state);
    // Striker on the ball at the edge of the box, defenders closing in.
    const striker = state.players.find((p) => p.team === 'home' && p.index === 4);
    striker.x = 742;
    striker.y = 318;
    const mid = state.players.find((p) => p.team === 'home' && p.index === 3);
    mid.x = 640;
    mid.y = 240;
    const back = state.players.find((p) => p.team === 'away' && p.index === 1);
    back.x = 790;
    back.y = 290;
    const back2 = state.players.find((p) => p.team === 'away' && p.index === 2);
    back2.x = 800;
    back2.y = 372;
    const gk = state.players.find((p) => p.team === 'away' && p.index === 0);
    gk.x = 872;
    gk.y = 312;
    ball.x = 756;
    ball.y = 322;
    ball.vx = 60;
    ball.vy = 10;
    state.controlled = striker;
    state.ballOwner = striker;
  } else if (name === 'goal') {
    state.phase = 'goal';
    state.score = { home: 2, away: 1 };
    state.clock = 34;
    placePlayers(state);
    const striker = state.players.find((p) => p.team === 'home' && p.index === 4);
    striker.x = 830;
    striker.y = 300;
    const gk = state.players.find((p) => p.team === 'away' && p.index === 0);
    gk.x = 880;
    gk.y = 360;
    ball.x = PITCH.right + 12;
    ball.y = 300;
    ball.vx = 0;
    ball.vy = 0;
    state.crowdExcitement = 1;
    state.controlled = striker;
    // Hold the celebration: the goal pause never elapses while staged.
    state.goalPauseUntil = state.time + 3600;
    state.lastScorer = 'home';
    showBanner(state, 'GOAL!');
  } else if (name === 'fulltime') {
    state.phase = 'over';
    state.score = { home: 3, away: 2 };
    state.clock = 0;
    placePlayers(state);
    ball.x = PITCH.centerX;
    ball.y = PITCH.centerY;
    ball.vx = 0;
    ball.vy = 0;
    showFullTime(state, 'Ember Foxes win the Sunset Cup!');
  }
  state.uiDirty = true;
}

function showBanner(state, text) {
  const el = document.getElementById('banner');
  if (!el) return;
  el.textContent = text;
  el.classList.remove('hidden');
  // A staged banner stays up for the screenshot; real play sets its own timer.
  state.bannerUntil = state.time + 3600;
}

function hideOverlay(state) {
  const el = document.getElementById('overlay');
  if (el) el.classList.add('hidden');
}

export function showFullTime(state, line) {
  const el = document.getElementById('overlay');
  if (!el) return;
  const { home, away } = state.score;
  const winner = home > away ? 'Ember Foxes win the Sunset Cup!' : home < away ? 'Azure Herons take the Sunset Cup.' : 'A Sunset Cup draw — honours shared.';
  el.innerHTML = `<h1>FULL TIME</h1>`
    + `<div class="big-score"><span class="fox">${home}</span> &ndash; <span class="heron">${away}</span></div>`
    + `<h2>${line || winner}</h2>`
    + `<p>Ember Foxes ${home} &ndash; ${away} Azure Herons &middot; 2 minutes, ${home + away} goals, one sunset. Press R or the button to play it again.</p>`
    + `<button id="again-btn" type="button">PLAY AGAIN</button>`;
  el.classList.remove('hidden');
  const btn = document.getElementById('again-btn');
  if (btn) btn.addEventListener('click', () => state.requestRestart());
}

export function hideBanner() {
  const el = document.getElementById('banner');
  if (el) el.classList.add('hidden');
}
