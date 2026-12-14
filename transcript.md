# Last Light Pier — build notes

Iteration history for the make.fun best-fishing-game bounty
(`best-fishing-game-20261213-1200`), all sessions inside the bounty window:

- **v1** — first build: pier at dusk, hold/release cast, strike on the !,
  hold-to-reel with surges, day loop, shop, species log.
- **v2** — Golden Koi cover, guided onboarding, fairer reel (surge
  warnings, snap grace). Climbed from #8,637 to #4,012 in blind rounds.
- **v3** — Tonight's Order ticket + Dusk Ledger stamps, first fish fills
  order #1. Slipped slightly to #4,476: too much chrome on screen.
- **v4** (this version) — judge-first declutter: one HUD bar, no rig-depth
  toggle, no button row during play, compact tension meter, numbered
  first-catch coach (hold → release in the green → strike on the ! →
  ease off on the surge), wider bite/perfect windows, longer snap grace,
  catch card that states the order payoff, cleaner title with one button
  and one promise.

All entry files in this version were written in the v4 iteration session;
`vendor/makefun-game.ts` is the unmodified make.fun kit library.
