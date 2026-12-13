# Lantern Estuary — The Night-Market Catch

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/Mumet69/best-fishing-game-20261213-1200/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/Mumet69/best-fishing-game-20261213-1200/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

A complete, original fishing game that runs offline in desktop Chrome from
static files — no build step, no network requests, no libraries.

One evening on a lantern-lit canal beside the night market. Charge a cast
into a glowing feeding ring, read the nibbles, strike on the plunge, then
play each fish against the tension meter — green reels it in, red snaps
the line, slack lets it shake free. Sell the creel, upgrade your bait and
rod, fill the journal of twelve species, and see what the day was worth
before the last lantern dims.

![The Lantern Leviathan on the line](screenshots/01-cover-leviathan.jpg)
![A shadow circles the bobber](screenshots/02-nibble.jpg)
![Catch card](screenshots/03-catch-card.jpg)
![Ledger and night market](screenshots/04-ledger-market.jpg)

## How to play

Serve the `game/` folder with any static server and open `index.html`:

```sh
python3 -m http.server -d game   # then open http://localhost:8000
```

- **Cast** — hold mouse or **SPACE** to charge (power swings), release to
  throw. Land in a ✦ feeding ring for rarer fish.
- **Strike** — nibbles (`…` and a dip) are a trap; click / **SPACE** only
  when the bobber plunges with a **!**.
- **Fight** — hold to reel, release when the fish lunges. Keep tension in
  the green: blue slack lets it escape, red snaps the line.
- **Market & ledger** — **B** opens the stall (bait, rods, storm lantern,
  woven creel), **L** the journal of species, weights and takings.
- **H** help · **M** mute · **P** pause · **R** new evening.
- Market quest: catch 8 fish, earn 500 coins, land a Rare or better (+200).
- Deeper into the night, rarer fish cruise the canal. Seeds via `?seed=`.

## Features

- **12 species** in 5 rarity tiers — Lantern Sprat to the legendary
  Lantern Leviathan — each with its own portrait, behaviour, fight
  stamina, surge strength, cruising depth and market price.
- **A living cutaway canal**: dusk melts into night over the evening,
  lantern strings sway, reflections shimmer, caustics drift, fish shadows
  cruise under the surface and turn to investigate your bobber.
- **Tension-meter fights** with lunges, leaps, slack escapes and line
  snaps; streak bonuses for consecutive landings.
- **Economy**: sell every catch, spend on bait tiers, better rods, a storm
  lantern and a bigger creel; journal tracks counts, best weights and
  lifetime value per species; day-end summary totals what the day was worth.
- **Synthesized sound** (WebAudio, no files): casts, splashes, nibbles,
  bites, reel clicks, coin chimes and rarity fanfares.
- **Structure** — one job per module under `game/src/`: `rng.js` (seeded
  runs), `species.js` (fish + shop as data), `audio.js` (synthesized
  sound), `art.js` (every painted scene and fish portrait), `main.js`
  (state, input, HUD, market, ledger).

## Hand-in

`main.ts` (Node 22) copies `game/` and `screenshots/` to the output
directory and writes `dossier.json` with the kit's vendored
`vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
