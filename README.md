# Lentera Kota — Pinball

[![make.fun](https://make.fun/badge/best-pinball-game-20261208-1600.svg)](https://make.fun/c/best-pinball-game-20261208-1600)
[![rank](https://make.fun/badge/best-pinball-game-20261208-1600/adeputra403/pinball-game/rank.svg)](https://make.fun/c/best-pinball-game-20261208-1600)
[![reward](https://make.fun/badge/best-pinball-game-20261208-1600/adeputra403/pinball-game/reward.svg)](https://make.fun/c/best-pinball-game-20261208-1600)

A complete, original pinball game for the make.fun bounty
**"Make the best pinball game"** (`best-pinball-game-20261208-1600`).
It runs offline in a desktop browser from static files, played with keyboard and mouse.

## Premise

**Lentera kota padam satu per satu — nyalakan kembali 12 lentera sebelum bola
terakhir jatuh ke drain, dan menangkan jackpot festival.**

A night festival on a riverside town. The portrait table stands in the middle of a
1280×720 canvas, a score panel on the left, a controls panel on the right — no bar
underneath, so the flippers and the drain are always fully visible.

## What is in the game

- **12 lanterns** — 3 pop bumpers, 3 standup targets (L-E-N), 4 rollover lanes
  (K-O-T-A), and the Jembatan and Menara ramp mouths. Every lantern lights once
  per cycle and is counted in the HUD, so the number you see is the number lit.
- **3 ramps** — Jembatan (left), Menara (right) and Sungai, a twin-rail ramp in the
  middle. Each is a pass shot: the ball rides the rails to the top and comes out
  towards the opposite flipper. Each ramp is worth 1.000 points.
- **3 chained missions** — M1 GERBANG KOTA (light the seven KOTA + LEN letters,
  +5.000, ×2), M2 ARAK-ARAKAN (ride all 3 ramps, +15.000, ×3), M3 SERIBU LENTERA
  (light all 12 lanterns) which opens **FESTIVAL AGUNG**: a 50.000 jackpot that
  grows by 25.000 every cycle, plus a **3-ball multiball**.
- **3 balls per game**, ball save for 12 seconds after every launch, extra ball for
  lighting both inlanes, skill shot (+2.500, once per launch, for a launch in the
  gold power window that drops through lane O), combo multiplier ×2/×3/×5, nudge
  with tilt (3 nudges in 4 seconds), and a plunger lane on the right of the table.
- **Synthesised gamelan sound** (WebAudio, no audio files): bells, taiko-style
  bumper thumps, ramp whooshes, a jackpot fanfare and a quiet pentatonic pluck loop.
  M mutes.

## Controls

| Key / pointer | Action |
| --- | --- |
| Z / Shift kiri (or ←) | Left flipper |
| / / Shift kanan (or →) | Right flipper |
| Hold Space, release | Charge and launch the plunger |
| N | Nudge the table (3× = TILT, flippers dead 5 s) |
| Enter | Start / play again |
| P / Esc | Pause |
| M | Sound on / off |
| Mouse | Click the lower left/right of the table for the flippers; hold the launch lane to charge |

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network request, no CDN. The game is plain Canvas 2D with ES
modules under `game/`.

## Screenshots

Four real renders of the game's own code, all gameplay, seed 44 (see `shots.json`):

1. `01-cover.jpg` — open play: ball, bumpers, all three ramps, flippers, drain and score at once.
2. `02-multiball.jpg` — FESTIVAL AGUNG: 3 balls, 12/12 lanterns, jackpot 50.000.
3. `03-jackpot.jpg` — a ball riding the Jembatan ramp, jackpot banner.
4. `04-mission3.jpg` — Mission 3 SERIBU LENTERA at dusk, a different light from the cover.

## Source layout

| File | Job |
| --- | --- |
| `game/src/config.js` | Every tuning number, colour and piece of geometry |
| `game/src/random.js` | Seeded RNG (mulberry32) — one seed, one replay |
| `game/src/physics.js` | Ball, gravity, wall/bumper collisions, ramp rides |
| `game/src/table.js` | Wall segments, bumpers, lanes, targets, ramps, slingshots |
| `game/src/flippers.js` | Flipper swing and the surface velocity that throws the ball |
| `game/src/missions.js` | Lanterns, chained missions, jackpot, multiball, combo, statistics |
| `game/src/particles.js` | Sparks, floating score text (never stacked), confetti |
| `game/src/audio.js` | Synthesised WebAudio sound on a gamelan scale |
| `game/src/input.js` | Keyboard and pointer input, plus the autopilot override |
| `game/src/world.js` | State machine, balls, plunger, drain, ball save, nudge, tilt |
| `game/src/render.js` | Everything drawn: portrait table, side panels, screens |
| `game/src/shots.js` | The four screenshot scenes and the autopilot that plays them |
| `game/src/main.js` | Boot, the fixed-step loop, deterministic test hooks |

`main.ts` (Node 22) copies `game/` and `screenshots/` to `/output` and writes
`/output/dossier.json`. Run it twice — the two dossiers must be byte-identical:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`.
