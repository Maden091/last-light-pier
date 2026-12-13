# Build log — Last Light Pier

Entry for make.fun bounty `best-fishing-game-20261213-1200` ("Make the best
fishing game"), built by an AI coding agent in one session on 2026-12-13,
started after the competition opened (2026-12-13 12:00 UTC). Deadline
2026-12-14 12:00 UTC / 19:00 WIB.

## Design

Original concept: one pier, one rod, and the hour before dark. The proven
fishing loop (cast, wait for the bite cue, reaction hook, tension reel)
was dissected and rebuilt with its own skin and twists: cast *accuracy*
decides the depth zone and therefore the species table; the day clock
(16:00–20:00, eight casts) is visible in the sky itself; the final two
casts are "last light", the only window where the legendary Moonfish
feeds; and the creel is sold item by item at dark so the log/shop shows
exactly what the day was worth, funding four three-level upgrades.

Visual direction: warm, patient, a little salty. One bright moment — the
dusk water and the pier lantern — with quiet navy chrome around it, a
single amber accent, no gradients on UI surfaces, no emoji. All art is
code-drawn on canvas; all sound is procedural WebAudio.

## Implementation

- Copied the official kit starter contract: `main.ts` (header comment
  retitled only), `vendor/makefun-game.ts` unchanged, `serve.ts`, MIT
  `LICENSE`.
- Wrote the game as dependency-free ES modules under `game/src/`, one job
  per file: `species.js` (fish table, zones, catch roll, upgrades),
  `main.js` (phase machine aim→charge→cast→wait→bite→reel→catch, day
  loop, input, shop), `render.js` (dusk sky, pier, angler, parametric
  fish, HUD, catch card, log/shop/day-end panels), `audio.js`
  (synthesized cast/plop/bite/reel/snap/jingles), `random.js` (seeded
  RNG), `shots.js` (deterministic `?shot=play|title|catch|dayend&seed=1`).
- No external assets, fonts, libraries or network requests.

## Verification

- Bounty re-verified on make.fun before building: $100, 50 places paid,
  opens 2026-12-13 12:00 UTC, ends 2026-12-14 12:00 UTC, no entry fee
  (kit CLI `entry_fee: null`, `can_submit: true`). Kit files hash-checked
  24/24 against `kit.json`.
- `node --check` passes on every `game/src/*.js`.
- Catch-roll tested in Node over 20,000 rolls per scenario: Moonfish
  never appears before last light; rarity weights behave as tabled
  (legendary/epic weights tuned down after the first measurement).
- Reel math simulated for fight 2–10: a player who eases off during
  surges lands every fish; holding through surges snaps the line.
- Headless-Chrome smoke test over CDP drove the real game: title → start
  → charge → cast → wait → bite → hook → reel resolution → log/shop
  overlays → day end sale, with zero JS console errors.
- Screenshots are real headless-Chromium renders of the game served
  locally (`node serve.ts`), 1280×800 JPEG under the 256 KiB cap, each
  inspected visually; one iteration fixed a HUD overlap, a catch-card
  label hidden behind the fish, and a shop header collision. The cover
  shows water, a taut line, a fish on the end of it and the creel count;
  the day-end shot shows the itemised catch log and the shop.
- `MAKEFUN_OUTPUT_DIR=out node main.ts` run locally to confirm
  `dossier.json` is written without refusal; kit local check run where
  possible (see SUBMIT-CHECKLIST.md, kept out of the upload zip).
