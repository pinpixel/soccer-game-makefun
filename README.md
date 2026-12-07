[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/pinpixel/soccer-game-makefun/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/pinpixel/soccer-game-makefun/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# ROAR LEAGUE

ROAR LEAGUE is an original 2D soccer game: pick one of 16 original clubs, play
at 8 original stadiums, in 5 kinds of weather, across 3 modes — Quick Match, a
16-team Cup, and a 16-team Season. Its one named mechanic is **THE ROAR
METER**: goals scored from outside the penalty box fill the crowd's Roar
Meter, and when the meter is full ROAR TIME starts and the next goal counts
double. Passing, pressing, shooting and stamina reward shaping a move rather
than chasing the ball; fouls earn cards, great saves and long-range goals feed
the crowd, and 60 feats, a purse with ticket income, and a league table carry
across matches.

The game is plain static files under `game/` (canvas, no library, no network),
played with keyboard and mouse: WASD or arrows to move, J or Space to shoot,
K to pass, L to tackle, Shift to sprint, mouse click to pass toward a point, right-click to
shoot toward it, P to pause, M to mute. `main.ts` hands it in by copying
`game/` and `screenshots/` to the output directory and writing the dossier.

## Play it

Serve `game/` with any static server (or `node serve.ts`, then open
http://localhost:8080) and play in desktop Chrome. Photo mode stages
deterministic scenes for screenshots: `?shot=cover|kickoff|cup|trophy&seed=7`.

## Structure

- `game/src/config.js`, `random.js`, `state.js` — constants, seeded RNG, state
- `game/src/ball.js`, `players.js`, `actions.js`, `match.js`, `roar.js`,
  `stats.js`, `cards.js`, `input.js`, `main.js` — simulation and boot
- `game/src/clubs/`, `game/src/stadiums/`, `game/src/weather/` — 16 clubs,
  8 stadiums, 5 weathers (one file each)
- `game/src/feats.js`, `economy.js`, `progress.js`, `cup.js`, `season.js`,
  `modes.js` — 60 feats, purse and tickets, saves, cup and season systems
- `game/src/render/`, `game/src/ui/` — pitch, players, ball, crowd, effects,
  stadium, HUD, menus and screens
- `game/src/audio/` — synthesized WebAudio whistle, kicks, crowd and goal roar
- `game/src/shots.js`, `game/src/autopilot.js` — photo mode and autopilot
- `docs/CONTRACT.md` — the build contract the game was written against

## License

MIT — see `LICENSE`.
