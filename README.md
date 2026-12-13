[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/Maden091/last-light-pier/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/Maden091/last-light-pier/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

# Last Light Pier

[![make.fun bounty](https://img.shields.io/badge/make.fun-best--fishing--game-orange)](https://make.fun/bounty/best-fishing-game-20261213-1200)

A dusk fishing game for the [make.fun "best fishing game" bounty](https://make.fun/bounty/best-fishing-game-20261213-1200).
One pier, one rod, and the hour before dark. **Hold, release in the green,
strike on the !, reel — then ease off when it surges.** Earn 600 coins
before dark (the Pier Legend bar tracks it) or land the Moonfish in The
Deep at last light. Sell the creel, upgrade your gear, come back tomorrow.
Your first cast is coached on screen and bites fast, so you are holding a
fish inside ten seconds.

![Last Light Pier gameplay](screenshots/1-play.jpg)

## How to play

- **Aim** with the mouse or ← →; a dotted arc previews the cast. Where the
  bobber lands decides what can bite: The Shallows for sprats, Midwater for
  bream and mullet, The Deep for amberjack. A stock rod only reaches
  Midwater — the Longer Rod upgrade opens The Deep in stages, and a dashed
  marker on the water shows where your reach runs out.
- **Rig depth** (F) is a tactical choice: float the bait for surface
  feeders, or sink it to the heavy deep fish in the same zone.
- **Cast** by holding Space or the mouse button to charge, then releasing
  in the green zone. Underpowered casts fall short, overpowered ones sail
  long, so the zone you aimed for is earned, not given.
- **Hook** the instant the bobber dives and the "!" appears. A strike
  within a blink is a *perfect hook* and starts the reel ahead; striking
  at a nibble spooks the fish and wastes the cast.
- **Reel** by holding, and **ease off when the fish surges** — the warning
  is telegraphed, the tension meter is honest, and the line snaps if you
  bully it. Every species fights in its own rhythm: small fish dart in
  quick bursts, Amberjack lean on the line in one long heavy pull, and the
  Moonfish surges twice with a breath between. Let the progress bar empty
  and the fish slips away.
- **The day** runs 16:00 to 20:00, eight casts (more with a better
  lantern). The sky, sun and stars track the light, lantern light ripples
  on the water, and from 19:30 a pale glow gathers in The Deep — the
  Moonfish window.
- **At dark** the creel is sold item by item — that is what the day was
  worth — and the pier shop sells a longer rod (cast reach into The Deep),
  braided line (more tension), bright bait (rarer fish) and a pier lantern
  (more casts). Four upgrades, three levels each.
- **Log** (L) records every species caught and its best weight; catch cards
  call out NEW SPECIES and PERSONAL BEST with a line on where each fish
  lives. Earn 600 coins or land the Moonfish and the Pier Legend victory
  screen tallies your run — then Endless Mode keeps the pier open.
- **Mute** with M. Sound is procedural WebAudio — no audio files.

## The fish

| Fish | Rarity | Where | Fight |
|---|---|---|---|
| Soggy Boot | Junk | anywhere | 1 |
| Silver Sprat | Common | Shallows | 2 |
| Mackerel | Common | Midwater | 4 |
| Sea Bream | Uncommon | Midwater | 5 |
| Red Mullet | Uncommon | Shallows / Midwater | 5 |
| Amberjack | Rare | The Deep | 8 |
| Golden Koi | Epic | anywhere, rarely | 7 |
| Moonfish | Legendary | The Deep, last light only | 10 |

Weights skew small, value is per kilo, and bait tilts the odds toward the
rare end of the table.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Or serve `game/` with any static file server. The game is plain HTML/CSS/JS
ES modules with **no build step, no libraries, no external assets and no
network requests** — every pixel and sound is generated in code. (Opening
`game/index.html` via `file://` will not work in Chrome because ES modules
require HTTP; use `serve.ts`.) A `?seed=N` query parameter reproduces a
session.

To hand the entry in exactly as the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json`
via the vendored make.fun library.

Deterministic screenshot states: `?shot=play|title|cast|catch|dayend&seed=1`
(see `shots.json`).

## Structure

```
main.ts                  entry program: copies game/ + screenshots/, writes dossier.json
serve.ts                 tiny static server for local play
vendor/makefun-game.ts   make.fun kit library, unchanged
game/index.html          page shell and canvas
game/src/main.js         game flow: phase machine, day loop, input, shop
game/src/render.js       all canvas art: dusk sky, pier, angler, fish, HUD, panels
game/src/species.js      fish table, depth zones, catch roll, upgrades
game/src/audio.js        procedural WebAudio sound effects
game/src/random.js       seeded RNG
game/src/shots.js        deterministic screenshot states
screenshots/             1-play (cover), 2-title, 3-cast, 4-catch
```
