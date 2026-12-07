# ROAR LEAGUE — Build Contract

Game: **ROAR LEAGUE**, an original 2D top-down soccer game. Canvas 960x600,
plain static files under `game/`, no library, no network, ES modules only.
Repo root: `/home/hatch/workspace/soccer-game-bounty/entry/`.
Working directory for every build command: that repo root.

Anchor (kit init, session started after competition opened 2026-12-07 23:00 WIB):
`makefun anchor 5dfe225a1bab7e0481401bf6ddaf77955df603f5 round 34618764`

## Named mechanic (one sentence)

**THE ROAR METER**: goals scored from outside the penalty box fill the crowd's
Roar Meter; when the meter is full, ROAR TIME starts and the next goal counts
double. Implemented for real in `game/src/roar.js`, visible in the HUD.

## Submission title (final numbers must match the code)

`ROAR LEAGUE: long-range goals fill the Roar Meter — 16 clubs, 8 stadiums, 5 weathers, 3 modes, 60 feats`

## Scale targets (must be real)

- 55+ files in `game/`, 4,000+ lines of our own code (excluding vendor).
- 16 clubs (one file each), 8 stadiums (one file each), 5 weathers (one file each).
- 3 modes: Quick Match, Cup (16-team knockout), Season (16-team league).
- 60 feats/medals, economy (purse + ticket income + prizes), progression that
  carries across matches (localStorage, guarded try/catch).

## Pitch & constants (`game/src/config.js` — Owner A)

- Canvas 960x600. Field rect: x 40..920, y 60..540. Goals at x=40 (home defends
  left) and x=920 (away defends right). Goal mouth y 250..350 (100 tall).
  Penalty box: 130 deep, y 170..430. Centre circle radius 70 at (480,300).
- Match: 90 game-minutes, 1 game-minute = 100 fixed sim steps of 1/60s
  (a full match is ~150 real seconds). Halves at 45:00. Clock shown MM:SS.
- 11v11, formation 4-4-2. Players are circles radius 11 (GK 12), ball radius 7.
- Player top speed ~150 px/s, sprint x1.35 draining stamina. Ball friction 0.985
  per step (weather multiplies it). Shot power 380..620 px/s by hold/charge.

## Shared state shape (defined in `game/src/state.js` — Owner A)

```js
state = {
  screen: 'title'|'select'|'match'|'half'|'over'|'cup'|'season'|'trophy'|'help',
  mode: 'quick'|'cup'|'season',
  seed: 7, rng: fn, // mulberry32 from random.js
  home: Club, away: Club, stadium: Stadium, weather: Weather,
  clock: { minute: 0, second: 0, half: 1, status: 'kickoff'|'playing'|'paused'|'ended' },
  score: { home: 0, away: 0 },
  ball: { x, y, z, vx, vy, vz, owner: player|null, lastTouch: 'home'|'away' },
  players: [ { id, team, role:'GK'|'DF'|'MF'|'FW', num, x, y, vx, vy,
               spot:{x,y}, stamina:100, speed, hasBall:false, controlled:false } ], // 22
  roar: { meter: 0, timeLeft: 0, active: false }, // meter 0..100, timeLeft in game-minutes
  stats: { shots:{home,away}, onTarget:{home,away}, poss:{home,away}, fouls:{home,away},
           corners:{home,away}, saves:{home,away}, passes:{home,away} },
  cards: [ { playerId, team, kind:'yellow'|'red', minute } ],
  events: [ { minute, text, kind:'goal'|'card'|'feat'|'info' } ], // commentary, newest last, max 40
  feats: { unlocked: [], fresh: [] }, // ids from feats.js
  purse: 1000, tickets: 0,
  // Career counters (persist across matches, feed the 60 feats) and
  // per-match counters (rebuilt by resetMatch).
  career: { goals, wins, draws, matches, cleanSheets, saves, roarGoals,
            roarFills, cupWins, seasonGoals, seasonConceded, cupConceded,
            unbeatenRun },
  match: { goals, longRangeGoals, saves, roarFills, conceded, wasDownTwo, minDiff },
  fixtureAway: false, // the real fixture had the player's club away
  selectMode: 'quick', // which mode the select screen will start
  boost: false, boostActive: false, // training boost, spent at kickoff
  menuIndex: 0, // menu cursor (synced by main.js each frame)
  toast: null | { text, t, life },
  trophy: null | { kind: 'cup'|'season', champion?, position? },
  seasonPosition: 0,
  currentTie: null, currentFixture: null,
  cup: null | { round: 1..4, bracket: [ {home, away, scoreH, scoreA, played} ... ], playerClub },
  season: null | { round: 1..15, table: [ {club, p,w,d,l,gf,ga,pts} ... ], fixtures: [...] },
  effects: [ { kind:'confetti'|'ring'|'splash', x, y, t, life, color } ],
  result: null | { scoreH, scoreA, scorers:[{minute, team, name}], motm },
  selected: { homeId:'ember', awayId:'northgate', stadiumId:'ember-park', weatherId:'clear' },
  muted: false, paused: false,
}
```

Rules for every module:
- No network, no fetch, no eval, no `new Function`, no cookies, no service worker.
- Only relative ES imports inside `game/`. No bare specifiers, no import map.
- Every file: one clear job, descriptive name, JSDoc header saying what it does.
- All club/stadium/weather/feat names ORIGINAL — never a real club, stadium,
  player, or commercial game name.
- Write each file in TWO passes: first a full draft write, then a revision pass
  with edits (fix, tighten, add a comment or a guard). Never write a file once
  and leave it.
- Determinism: all randomness through `state.rng` (seeded). Never `Math.random`
  in sim/render code (only in audio noise, which is fine).

## Module map & owners

### Owner A — core sim + boot
- `game/src/config.js` — constants above + COLORS palette (retro poster style:
  grass #2e7d46 / #359452 stripes, chalk white, navy #14264d, cream #f5efe0,
  accent gold #ffd166, home kit red #c0392b, away kit blue #2471a3).
- `game/src/random.js` — mulberry32(seed), range/pick/shuffle using an rng fn.
- `game/src/state.js` — createState(seed), createPlayers(home, away), resetMatch(state).
- `game/src/ball.js` — updateBall(state, dt): friction, bounce off field edge,
  out-of-bounds -> throw-in/corner/goal-kick via match.js callback, z (height)
  for shots, goal detection (crosses goal line inside mouth, z < 28).
- `game/src/players.js` — formation spots, updatePlayers: controlled player
  follows input; teammates hold shape / support; opponents press ball carrier;
  keeper positioning + dive; stamina drain/regen.
- `game/src/actions.js` — tryPass(state, dir), tryShoot(state, power),
  tryTackle(state), sprint handling; sets ball.owner, fires audio + stats.
- `game/src/match.js` — updateMatch(state, input, dt): clock advance, kickoff
  reset after goal, half-time, full-time -> result + feats + economy; set
  pieces (throw-in/corner/goal-kick placement); goal handling incl. roar
  scoring (long-range check: shot from outside box) and double-goal in ROAR TIME.
- `game/src/roar.js` — addRoar(state, amount, why), updateRoar (decay, ROAR
  TIME countdown), isRoarTime(state).
- `game/src/stats.js` — recordShot/recordPass/recordSave/recordPossession,
  possessionTicks, matchSummary(state).
- `game/src/cards.js` — foulChance on tackle, issueCard, sendOff (red -> player
  removed from field, team plays short).
- `game/src/input.js` — keyboard state (WASD/arrows, J or Space shoot,
  K pass, L tackle, Shift sprint, B boost, P pause, M mute, Enter confirm,
  Esc back) + mouse (click = pass toward point, right-click = shoot toward
  point); exports readInput() -> {mx,my,pass,shoot,sprint,up,down,left,right,
  boost, ...} and mouse position. The up/down/left/right edge flags drive
  menu navigation.
- `game/src/main.js` — boot: canvas setup, load clubs/stadiums/weather, screen
  state machine, fixed-step loop, photo-mode hook (reads ?shot= & ?seed=,
  calls stageShot from shots.js, renders one frozen frame), exposes no globals
  except for debugging. Imports render + ui + audio + sim.

### Owner B — data & systems
- `game/src/clubs/<id>.js` x16 — each exports `export const CLUB = { id, name,
  short, colors:{primary,secondary,trim}, style:'attack'|'balanced'|'defence',
  rating: 68..86, stadiumId, motto }`. Clubs: ember (Ember Rovers), northgate
  (Northgate Falcons), coral (Coral Bay United), ironwood (Ironwood Athletic),
  silverlake (Silverlake City), harbor (Harbor Lights), maplewood (Maplewood
  Town), stormpeak (Stormpeak FC), velvet (Velvet Quays), copperfield
  (Copperfield Rovers), juniper (Juniper Athletic), tidepool (Tidepool United),
  foxglove (Foxglove City), marble (Marble Arch FC), willowbend (Willowbend
  Town), cinderford (Cinderford Athletic).
- `game/src/clubs/index.js` — imports all 16, exports CLUBS array + byId(id).
- `game/src/stadiums/<id>.js` x8 — each exports `export const STADIUM = { id,
  name, capacity, surface:'grass'|'artificial'|'muddy', ticketPrice, crowd,
  colors:{stand, roof}, desc }`. Ids: ember-park (12,000), falcons-nest
  (28,000), coral-arena (18,500), ironwood-bowl (32,000), silverlake-dome
  (41,000), harbor-quay (9,500), maplewood-field (15,000), stormpeak-arena
  (52,000).
- `game/src/stadiums/index.js` — STADIUMS + byId.
- `game/src/weather/<id>.js` x5 — each exports `export const WEATHER = { id,
  name, ballFriction, playerSpeed, staminaDrain, visibility, desc }`. Ids:
  clear, rain, wind, heat, fog.
- `game/src/weather/index.js` — WEATHERS + byId.
- `game/src/feats.js` — `export const FEATS` array of exactly 60 entries:
  { id, name, desc, on:'goal'|'win'|'save'|'matchEnd'|'roar'|'season'|'cup',
  check(state, ctx) } — check returns true when earned. Plus
  checkFeats(state, eventName, ctx) -> newly unlocked ids (updates
  state.feats, pushes events, plays sound via callback param).
- `game/src/economy.js` — ticketIncome(state) from stadium capacity x
  attendance x ticketPrice; awardMatch(state) win/draw/loss purse; buyBoost
  (cost 300, +20 stamina next match); seasonPrize(position).
- `game/src/progress.js` — save(state)/load() via localStorage key
  'roar-league-save-v1' (try/catch everywhere); stores purse, feats.unlocked,
  cup/season snapshots, club records.
- `game/src/cup.js` — makeCup(clubs, playerClubId), simCupRound(cup, rng)
  (simulates non-player ties with ratings), advanceCup(cup, result).
- `game/src/season.js` — makeSeason(clubs, playerClubId), simSeasonRound
  (simulates other fixtures), applyResult, leagueTable sorted.
- `game/src/modes.js` — startQuickMatch(state, sel), startCup(state, sel),
  startSeason(state, sel), nextCupMatch(state), nextSeasonMatch(state).

### Owner C — render + UI
- `game/src/render/pitch.js` — drawPitch(ctx, state): stripes, lines, boxes,
  centre circle, goals + nets, corner flags.
- `game/src/render/players.js` — drawPlayers: kit circles, numbers, direction
  ticks, controlled-player ring, stamina bar under controlled player.
- `game/src/render/ball.js` — drawBall with shadow by z, motion trail.
- `game/src/render/crowd.js` — drawCrowd: stands around pitch, dots that jump
  when roar high, flags.
- `game/src/render/effects.js` — drawEffects: confetti, goal rings, rain
  streaks (weather), fog overlay.
- `game/src/render/stadium.js` — drawStadiumFrame: stands, roof line, stadium
  name board, ad boards with original slogans.
- `game/src/render/hud.js` — drawHUD: scoreboard top-centre (short codes,
  score, clock, half), Roar Meter bar + "ROAR TIME" banner, weather/stadium
  label, stats strip (shots, possession), event feed bottom-left.
- `game/src/ui/menu.js` — drawTitle, drawSelect (club/stadium/weather pickers
  driven by selected + arrow keys), drawHelp.
- `game/src/ui/screens.js` — drawCupScreen, drawSeasonScreen, drawTrophyScreen,
  drawMatchOver (result, scorers, stats, feats unlocked, purse), drawHalfTime.
- `game/src/ui/toasts.js` — feat-unlock toast + big event banner ("GOAL!",
  "ROAR TIME!", "FULL TIME").
- `game/style.css` — page chrome: dark navy page, centred canvas, retro poster
  title above canvas, small footer with controls. No external fonts.
- `game/index.html` — `<!DOCTYPE html>`, canvas#game width=960 height=600,
  `<script type="module" src="./src/main.js">`, title "ROAR LEAGUE".

### Owner D — audio + photo mode
- `game/src/audio/whistle.js`, `kick.js`, `crowd.js`, `goal.js`, `ui.js`,
  `ambient.js` — each exports one function `(ctx, opts)` building WebAudio
  nodes (oscillator/noise, no assets). crowd.js: looping crowd bed with
  swell(amount); goal.js: roar swell + whistle; ambient.js: pre-match murmur.
- `game/src/audio/index.js` — ensureAudio(), sfx(name, opts) dispatch,
  setMuted(m), names: whistle, kick, pass, save, goal, roar, click, tackle.
- `game/src/autopilot.js` — autopilot(state, dt): drives the controlled player
  toward the ball and shoots when in range; used by photo mode and demo.
- `game/src/shots.js` — stageShot(state, name, seed): 'cover' (67', home 2-1,
  roar 96, ball mid-shot, confetti), 'kickoff' (0-0, 00:00, formations),
  'cup' (screen='cup', quarter-final bracket, one tie played), 'trophy'
  (screen='trophy', cup won, stats + confetti). Each runs the real sim from
  the seed to the staged moment, then freezes. Exports SHOT_NAMES.

## Photo mode contract

`?shot=cover|kickoff|cup|trophy&seed=7` stages deterministically and renders
one frozen frame. Screenshots (1280x800, JPG <= 256 KiB):
- `1-cover.jpg` — ?shot=cover — goal moment + full HUD.
- `2-kickoff.jpg` — ?shot=kickoff — full pitch + scoreboard + clock.
- `3-cup.jpg` — ?shot=cup — cup bracket screen.
- `4-trophy.jpg` — ?shot=trophy — trophy + match stats.

## Cross-owner rules

- A defines the state shape; B/C/D must use it exactly, never invent fields.
  If a field is missing, add it to state.js via Owner A only — ask the parent.
- Render functions take `(ctx, state)` and draw only; sim functions mutate
  state and never draw; audio never touches state except reading roar/meter.
- Every module imports only what it needs, by relative path. No circular
  imports: render/* may import config only; ui/* may import render/* + config;
  sim may import data (clubs/stadiums/weather/feats/economy) but never render.
- Keep every file under ~250 lines. Prefer many small files over few big ones.
- The human always plays as the HOME side. Cup/season fixtures stage the
  player's club at home even when the real fixture has them away (modes.js
  swaps the sides and records state.fixtureAway + the real tie on
  state.currentTie / state.currentFixture, so results map back).
- The cup bracket is CUMULATIVE: every round's ties stay in cup.bracket
  with a `round` field, so the bracket screen can draw R16 / QF / SF / F
  columns from the one array. simCupRound only simulates the current round.
- Ticket income is attendance x ticket price / 100 (price is coins per 100
  seats), so a full house pays low five figures — in the same league as
  the win bonus (500) and a boost (300).
- A training boost makes stamina drain 40% slower for one match
  (state.boostActive, spent by resetMatch at kickoff).
- At the end of your work, report: files written, total lines, and any contract
  deviation you had to make (with reason).
