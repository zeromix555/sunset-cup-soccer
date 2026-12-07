# Sunset Cup Soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/zeromix555/sunset-cup-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/zeromix555/sunset-cup-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

An original arcade soccer game, played in a desktop browser from static files with no network requests. The Ember Foxes (you, orange) meet the Azure Herons (AI, blue) in a 2-minute final under the floodlights: a striped pitch, two goals with nets, a crowd that jumps when the ball crosses the line, a scoreboard and a match clock, and a full-time whistle that ends it.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

WASD or arrow keys move the ringed player, SPACE shoots (hold to charge), X passes to the best open teammate, SHIFT sprints (watch the stamina bar), TAB or a mouse click switches control to another Fox. R restarts the match, M mutes. No network requests, no build step — `game/` is plain static files.

## The game

- A complete 5-a-side match: kick-off, goals with a celebration banner and crowd roar, a 2:00 clock, and a full-time screen with the result and a play-again button.
- Ball physics: friction, bounce off the touchlines, goal-post deflections, and goal detection only inside the mouth.
- Passing, pressing, shooting and stamina that reward shaping a move rather than chasing the ball: the Herons chase, tackle, pass and shoot, and their goalkeeper guards the line.
- Feel and polish: charged shots with an aim line, a ball that lifts and leaves a trail at speed, and a crowd that reacts to every goal.
- WebAudio synth sound effects (kick, whistle, goal cheer) — no audio files.

## Layout

- `game/index.html` — the page and scoreboard; `game/style.css` — page chrome.
- `game/src/config.js` — pitch geometry, teams, formations and tuning.
- `game/src/audio.js` — WebAudio synth sound effects.
- `game/src/input.js` — keyboard + mouse input.
- `game/src/physics.js` — ball physics, dribbling and collisions.
- `game/src/ai.js` — the Azure Herons: chase, press, pass, shoot, goalkeeper.
- `game/src/render.js` — pitch, goals, crowd, players and ball.
- `game/src/shots.js` — deterministic screenshot scenes.
- `game/src/main.js` — the match: state machine, loop, shooting, goals, clock.
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
