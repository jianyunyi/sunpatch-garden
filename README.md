[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/jianyunyi/sunpatch-garden/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/jianyunyi/sunpatch-garden/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

# Sunpatch Garden

A little patch, a watering can, and twenty-eight days to grow something lovely. Sunpatch Garden is an original, cosy canvas gardening game made for the [make.fun best gardening game bounty](https://make.fun/c/best-gardening-game-20261201-2200).

Tend twenty-four beds through a seeded season of sunshine, cloud, rain, and heatwaves. Grow five peculiar crops, fill your harvest basket, and take your produce to the market. Everything in the garden is drawn with code, including the plants, gardener, tools, weather, and tiny bursts of water and sparkles. Soft sounds are synthesized after your first gesture. The game has no downloaded assets, dependencies, account, saved data, or network requests.

## Play locally

Use Node 22.18 or newer, which can run these small TypeScript entry files directly:

```sh
node serve.ts
```

Open **http://localhost:8080**. The game is static HTML and ES modules, so any static HTTP server rooted at `game/` also works. Once served, play is fully offline; no build step or internet connection is needed.

## In the garden

- **1** selects the watering can. Click a bed to fill its moisture to three. The can holds six charges; click the pump or press **R** to refill.
- **2–6** select the five seed pouches. Click an empty bed to plant. A pouch's **Buy** chip buys one seed; **Alt-clicking** a pouch also buys one.
- **7** selects Harvest Hands. Click a mature plant to put the crop in your basket.
- Click **Market Stall** to sell the whole basket for coins.
- Click **End Day** or press **Space** to finish the day. Click the summary or press **Space** again to continue.

The toolbar also works entirely with the mouse. Each pouch shows your seed count and the price to buy one. You begin with 30 coins, four Puddle Pea seeds, and two Sun Cob seeds.

| Crop | Seed price | Harvest value | Growth days | Preferred moisture |
| --- | ---: | ---: | ---: | ---: |
| Puddle Pea | 2 | 5 | 2 | 1 |
| Sun Cob | 5 | 14 | 4 | 2 |
| Ember Pepper | 7 | 22 | 5 | 2 |
| Moon Melon | 9 | 30 | 6 | 3 |
| Star Root | 14 | 48 | 8 | 1 |

Every crop passes through a mound, sprout, growing plant, and mature plant. Preferred moisture is a care cue shown for each crop; every crop grows with at least one moisture at the start of the day. Soil keeps its moisture between days, loses one overnight, and loses two on heatwave days. Rain adds two to every bed. Darker soil means more water. Mature crops stay ready until you harvest them.

The calendar always shows the season's twenty-eight days. After the last day, your score is your coins plus the value of everything still in the harvest basket. **Play Again** starts fresh with the same seed and weather sequence.

## Deterministic scenes

The default seed is 7. Choose another integer with `?seed=42`. The same seed always produces the same weather sequence. Screenshot scenes are playable game states rendered by the ordinary game renderer:

- `http://localhost:8080/?seed=7&shot=cover` — day 9, a mixed patch at several stages.
- `http://localhost:8080/?seed=7&shot=mid` — day 16, a growing garden with the can in the patch.
- `http://localhost:8080/?seed=7&shot=late` — day 24, a lush patch and a full basket.

## How it is built

`game/index.html` loads `game/src/main.js` as an ES module. The game uses only Canvas 2D, browser input events, and procedural WebAudio. The modules split the catalogue (`crops.js`), in-memory state and seeded RNG (`state.js`), rules (`garden.js`), garden artwork (`render.js`), interface (`ui.js`), sounds (`audio.js`), and screenshot states (`scenes.js`). There is no persistence, service worker, dynamic code evaluation, or external runtime library.

`serve.ts` is a small standard-library static server for local play. `main.ts` is the hand-in program; it copies the game and real screenshots beside itself into the output directory and asks the unchanged vendor library to build the dossier:

```sh
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts
```

The default output directory is `/output`. Screenshots belong in `screenshots/` as actual PNG or JPEG game renders, up to four images of at most 262,144 bytes each, with the cover first in filename order. An empty screenshot directory is deliberately refused by the dossier library; the program prints that refusal and exits with status 1 rather than fabricating an image.

All game and packaging code is original to this entry. `vendor/makefun-game.ts` is the supplied, unmodified submission library. Licensed under the [MIT license](./LICENSE).

## Checks

```sh
for file in game/src/*.js; do node --input-type=module --check < "$file" || exit 1; done
node --test tests/garden.test.mjs
CHROMIUM_PATH=/path/to/chromium node --test tests/browser.test.mjs
```

The rule tests need only Node. The optional browser integration test uses Chromium's DevTools protocol directly, without a test framework dependency, and covers mouse and keyboard play, the demo scenes, a full season, and replay. Its temporary files stay in the ignored `.tmp/` directory.
