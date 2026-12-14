# Every Foe Is a Domino — When the Mountain Calls

[![make.fun competition](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/fouroneadoa/mountain-calls-roguelike-03/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/fouroneadoa/mountain-calls-roguelike-03/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original ASCII roguelike for desktop browsers. One adventurer (`@`) crosses a
seeded mountain pass of **nine connected regions** with **Mina**, a young guide
(`M`) whose HP is her own. Each seed sets exactly one quest — recover a relic,
break a curse, or drive out a beast — and a true clue points to region 9.
Death ends the run.

## The one rule

**Every foe is a domino.** In every ordinary encounter, three foes stand on
chain tiles — scree slope, toll bell, cracked ice, rope anchor, oil slick,
powder keg. Each answer A–E is priced before you choose, by running the real
chain engine: `foe-21 you-0 mina-3 bank+7`, the number of links (drawn 1-2-3-4
with arrows on the map), and what the last link does to the road. No answer is
free, and none is labelled best — each carries its trade-off tag. The LONGEST
chain starts on scree or a keg, and its backwash runs back down the road to
Mina (`mina-3`; her shield halves it, `@` beside her blocks it) and buries the
old road, a 5-FALL wedge on the return. SAFEST NOW starts mid-chain on the
bell: Mina untouched, medium bank, but the first foe still stands. CHEAPEST
topples the last foe: the gate opens for the smallest bank and no wedge.
GEAR PRICE spends the Sand Pouch inside the longest chain — grit stops the
backwash, Mina safe, bank-1, pouch gone for the run. Every foe shows intent
`now → then`: topple a foe first and its intent is cancelled; foes the chain
fells lose their `then`; standing foes land their `then` next turn unless
they fall first. FALL points bank from every fall; spend 6 to rescue Mina,
5 to wedge a sealed road open (with no pouch to spend, D rigs a trap for 4).

Gear found in the pass gates named dangers: Rope Cleats stop scree and ice
sliding you, the Bell Muffler stops the toll bell calling foes, the Sand Pouch
stops oil spreading — or is spent to grit a backwash safe — Mina's Shield
halves her chain damage, and six more. On the way back, the pass is the one
your dominoes built: old roads sealed, new roads open.

## Play

Open `game/index.html` in a desktop browser (offline, no network), or serve it:

```
node serve.ts        # http://localhost:8080
```

Keys: arrows / WASD / HJKL move one turn, **A–E** price the fall in an
encounter, **R** starts a new seeded run. `?seed=<text>` chooses the pass;
`?shot=cover|climax|return|trophy` renders the four story scenes.

Score is one ledger, shown in every frame:
`SCORE = QUEST + FOES + CHAIN + GEAR + FALL BANKED`.

## Source layout (one job per file)

- `game/src/world.js` — seeded pass: 9 regions, 12 foe kinds with intents,
  10 gear pieces with gates, 6 chain tiles, 3 quest types, deterministic RNG.
- `game/src/chain.js` — the domino engine: a foe falls on a tile, the tile
  fires, the fire travels in the fall direction, links numbered, the last
  link rewrites the road. Pure and testable.
- `game/src/pricing.js` — five priced answers A–E per encounter with trade-off
  tags (LONGEST / SAFEST NOW / CHEAPEST / GEAR PRICE), foe intent now→then,
  hero headline with the full price.
- `game/src/state.js` — one run: @, Mina, HP, gear, FALL bank, score ledger,
  movement, encounters, the four story scenes.
- `game/src/render.js` — the red-rock canyon at noon: white summit band,
  turquoise river, black pine foreground, hand grain, ASCII board with the
  numbered chain drawn on it.
- `game/src/input.js` — keyboard turns.
- `game/src/main.js` — boot; `?shot=` scenes or free play.
- `main.ts` — hand-in: copies `game/` + `screenshots/` to
  `MAKEFUN_OUTPUT_DIR` (fallback `OUT_DIR`) and writes `dossier.json` with
  make.fun's vendored library in `vendor/makefun-game.ts`, unchanged.
- `tests/chain.test.mjs` — 32 checks: every tile kind, fall direction, Mina
  shielding, backwash pricing, gear spends, intent cancel/pending, trade-off
  tags, ledger arithmetic, priced fall = ledger event.
  Run `node tests/chain.test.mjs`.

## Art credit

All art is original ASCII drawn in code (Canvas 2D) for this entry — no
external asset packs, no fork or port of an existing roguelike. The dossier
library `vendor/makefun-game.ts` is make.fun's, copied unchanged from the
competition kit. License: MIT (see `LICENSE`).
