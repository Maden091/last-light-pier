# Build log — Last Light Pier v3

Entry for make.fun bounty `best-fishing-game-20261213-1200` ("Make the best
fishing game"), iterated by an AI coding agent inside the bounty window.
Deadline 2026-12-14 12:00 UTC / 19:00 WIB.

## Iteration notes

Round 1 finished mid-pack; round 2 (Golden Koi cover, coached first cast,
fairer reel) climbed thousands of places. The entries around it in round 2
shared a pattern worth learning from: a named place plus a small system
that gives each catch a reason — a dock order, a dusk ledger, a lantern
tide. V3 improvises that pattern in our own skin rather than copying any
of it:

- **Tonight's order**: a cream paper ticket pinned over the water, visible
  from the title screen, naming the next fish the harbour kitchen wants.
  Filling it pays a bonus immediately and stamps the dusk ledger; three
  stamps light a lantern festival bonus.
- **First ten seconds**: one button ("Cast the first line"), one
  instruction line, a wide green zone, a bite inside a second, an eager
  strike that teaches instead of punishing, and a first fish guaranteed
  to fill order #1 so the stamp slams in during the opening catch.
- **Fair reel**: surges are warned (fish shakes, on-screen cue), holding
  through calm water is always safe, tension falls fast when released,
  and the line only snaps after sustained over-tension — one late release
  is a scare, not a lost fish.
- **Quieter chrome**: one slim HUD bar, a thin goal bar, the ticket as the
  single bright element, a slim tension meter that only exists while
  reeling. No text walls; the title is scene, ticket, one button.

## Implementation

- `vendor/makefun-game.ts` is the official kit library, unchanged.
- `main.ts`, `serve.ts`, `game/index.html` and `game/src/main.js` were
  written for this iteration: orders and ledger, the phase machine
  (aim → charge → cast → wait → bite → reel → catch), all canvas art
  (dusk sky, pier, angler, parametric fish, ticket, HUD) and procedural
  WebAudio in one dependency-free ES module.
- No external assets, fonts, libraries or network requests.
- Deterministic screenshot states: `?shot=play|title|cast|catch&seed=1`.
