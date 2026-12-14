// chain.test.mjs — 32 checks on the domino engine, pricing and ledger.
// Run: node tests/chain.test.mjs   (exits non-zero on any failure)
import assert from 'node:assert';
import { resolveChain, spendFall, TILE_EFFECTS } from '../game/src/chain.js';
import { priceEncounter, heroHeadline, longestOption, intentReport } from '../game/src/pricing.js';
import { generatePass, REGIONS, FOES, GEAR, CHAIN_TILES, QUESTS } from '../game/src/world.js';
import { sceneRun, ledgerAfter, RUN_EVENTS, applyOption, moveHero } from '../game/src/state.js';

let checks = 0;
const check = (name, fn) => { fn(); checks++; console.log('ok ' + checks + ' - ' + name); };
const foe = (id, x, y, hp = 20, weight = 2) =>
  ({ id, name: id, x, y, hp, maxHp: hp, weight, alive: true });
const board = (foes, tiles, extra = {}) =>
  ({ foes, tiles, hero: { x: 2, y: 8 }, mina: { x: 1, y: 8, hp: 12 }, gearIds: [], ...extra });

// 1-6: each tile kind fires with its priced damage and bank.
for (const kind of ['scree', 'bell', 'ice', 'rope', 'oil', 'keg']) {
  check(kind + ' tile damage+bank', () => {
    const r = resolveChain(board([foe('a', 10, 8)], [{ kind, x: 10, y: 8, spent: false }]), { foeId: 'a' });
    assert.equal(r.links[0].foeDamage, TILE_EFFECTS[kind].foe + 2);
    assert.equal(r.links[0].bank, TILE_EFFECTS[kind].bank);
    assert.equal(r.links.length, 2); // foe link + road link
    assert.equal(r.bank, TILE_EFFECTS[kind].bank + 1);
  });
}
// 7: chain jumps ahead in fall direction, numbered in order.
check('chain numbers 1-2-3-4 in fall order', () => {
  const r = resolveChain(board(
    [foe('a', 10, 8), foe('b', 13, 8), foe('c', 16, 8)],
    [{ kind: 'scree', x: 10, y: 8 }, { kind: 'bell', x: 13, y: 8 }, { kind: 'rope', x: 16, y: 8 }]),
    { foeId: 'a' });
  assert.deepEqual(r.links.map((l) => l.n), [1, 2, 3, 4]);
  assert.deepEqual(r.links.map((l) => l.kind), ['scree', 'bell', 'rope', 'road']);
});
// 8: toppling the middle foe buys a shorter chain (the tactical choice).
check('middle topple is shorter and cheaper', () => {
  const b = () => board([foe('a', 10, 8), foe('b', 13, 8), foe('c', 16, 8)],
    [{ kind: 'scree', x: 10, y: 8 }, { kind: 'bell', x: 13, y: 8 }, { kind: 'rope', x: 16, y: 8 }]);
  const first = resolveChain(b(), { foeId: 'a' });
  const middle = resolveChain(b(), { foeId: 'b' });
  assert.ok(middle.links.length < first.links.length);
  assert.ok(middle.foeDamage < first.foeDamage);
  assert.ok(middle.bank < first.bank);
});
// 9: a foe beyond reach does not fall.
check('out of reach foe stands', () => {
  const r = resolveChain(board([foe('a', 10, 8), foe('b', 20, 8)],
    [{ kind: 'scree', x: 10, y: 8 }]), { foeId: 'a' });
  assert.equal(r.foes.find((f) => f.id === 'b').hp, 20);
});
// 10: bare-rock fall stops the domino.
check('bare rock stops the chain', () => {
  const r = resolveChain(board([foe('a', 10, 8)], []), { foeId: 'a' });
  assert.equal(r.links.length, 1);
  assert.equal(r.foeDamage, 4);
  assert.equal(r.bank, 0);
});
// 11: keg ignores fall direction.
check('keg bursts both ways', () => {
  const r = resolveChain(board([foe('a', 13, 8), foe('b', 10, 8)],
    [{ kind: 'keg', x: 13, y: 8 }, { kind: 'oil', x: 10, y: 8 }]), { foeId: 'a' });
  assert.ok(r.links.length >= 2);
  assert.ok(r.foes.find((f) => f.id === 'b').hp < 20);
});
// 12: Mina shielded by @ takes no chain damage.
check('@ shields Mina', () => {
  const r = resolveChain(board([foe('a', 6, 8)], [{ kind: 'keg', x: 6, y: 8 }],
    { hero: { x: 5, y: 8 }, mina: { x: 4, y: 8, hp: 12 } }), { foeId: 'a' });
  assert.equal(r.minaDamage, 0);
});
// 13: unshielded Mina near a keg is hurt; shield gear halves it.
check('Mina unshielded / shield gear', () => {
  const mk = (gearIds) => resolveChain(board([foe('a', 6, 8)], [{ kind: 'keg', x: 6, y: 8 }],
    { hero: { x: 20, y: 8 }, mina: { x: 5, y: 8, hp: 12 }, gearIds }), { foeId: 'a' });
  assert.equal(mk([]).minaDamage, 4);
  assert.equal(mk(['shield']).minaDamage, 2);
  assert.equal(mk(['cloak']).minaDamage, 0);
});
// 14: gear changes prices (cleats, muffler, sand, hook, flint).
check('gear modifiers price in', () => {
  const one = (kind, gearIds) => resolveChain(board([foe('a', 10, 8)],
    [{ kind, x: 10, y: 8 }], { gearIds }), { foeId: 'a' }).links[0];
  assert.equal(one('ice', ['cleats']).foeDamage, one('ice', []).foeDamage + 1);
  assert.equal(one('bell', ['muffler']).bank, one('bell', []).bank + 1);
  assert.equal(one('oil', ['sand']).foeDamage, one('oil', []).foeDamage - 1);
  assert.equal(one('rope', ['hook']).foeDamage, one('rope', []).foeDamage + 2);
  assert.equal(one('keg', ['flint']).foeDamage, one('keg', []).foeDamage + 3);
});
// 15: standing beside a keg hurts @; cleats prevent the small backwash.
check('backwash prices you', () => {
  const near = resolveChain(board([foe('a', 6, 8)], [{ kind: 'keg', x: 6, y: 8 }],
    { hero: { x: 5, y: 8 } }), { foeId: 'a' });
  assert.equal(near.youDamage, 3);
  const scree = resolveChain(board([foe('a', 6, 8)], [{ kind: 'scree', x: 6, y: 8 }],
    { hero: { x: 5, y: 8 }, gearIds: ['cleats'] }), { foeId: 'a' });
  assert.equal(scree.youDamage, 0);
});
// 16: spendFall bookkeeping.
check('spend FALL: trap/rescue/wedge/insufficient', () => {
  assert.deepEqual(spendFall(10, 'trap'), { ok: true, bank: 6, cost: 4, note: 'tile rigged as a trap' });
  assert.equal(spendFall(10, 'rescue').bank, 4);
  assert.equal(spendFall(10, 'wedge').bank, 5);
  assert.equal(spendFall(3, 'trap').ok, false);
});
// 17: world content depth.
check('content: 9 regions 12 foes 10 gear 6 tiles 3 quests', () => {
  assert.equal(REGIONS.length, 9);
  assert.equal(FOES.length, 12);
  assert.equal(GEAR.length, 10);
  assert.equal(CHAIN_TILES.length, 6);
  assert.equal(QUESTS.length, 3);
  const pass = generatePass('domino-1412');
  assert.equal(pass.regions.length, 9);
  for (const r of pass.regions) { assert.equal(r.foes.length, 3); assert.equal(r.tiles.length, 6); }
});
// 18: seeded generation is deterministic, different seeds differ.
check('seeded pass deterministic', () => {
  const a = JSON.stringify(generatePass('seed-1').regions.map((r) => r.grid));
  const b = JSON.stringify(generatePass('seed-1').regions.map((r) => r.grid));
  const c = JSON.stringify(generatePass('seed-2').regions.map((r) => r.grid));
  assert.equal(a, b); assert.notEqual(a, c);
});
// 19: cover pricing — A is the 4-link ram chain, and it is NOT free:
// scree backwash Mina-3, wedge 5 on the return. Headline prints the price.
check('cover A foe-21 mina-3 bank+7, wedge 5, headline priced', () => {
  const run = sceneRun('cover');
  const a = run.encounter[0];
  assert.equal(a.key, 'A'); assert.equal(a.linkCount, 4); assert.equal(a.tag, 'LONGEST');
  assert.equal(a.price, 'foe-21 you-0 mina-3 bank+7');
  assert.equal(a.minaDamage, 3); assert.equal(a.wedgeCost, 5);
  assert.equal(heroHeadline(run.encounter, 7),
    'RAM: 4-LINK CHAIN foe-21 mina-3 bank+7 — GATE 7 OPENS');
  assert.equal(longestOption(run.encounter).key, 'A');
});
// 20: cover trade-off — B safest now, C cheapest gate, D spends the pouch.
// No answer dominates: A costs Mina, D costs gear+bank, B/C leave intents.
check('cover A-E real trade-off, tags not BEST', () => {
  const run = sceneRun('cover');
  const [a, b, c, d, e] = run.encounter;
  assert.deepEqual(run.encounter.map((o) => o.tag),
    ['LONGEST', 'SAFEST NOW', 'CHEAPEST', 'GEAR PRICE', 'NO DOMINO']);
  assert.equal(b.price, 'foe-11 you-0 mina-0 bank+5');
  assert.equal(c.price, 'foe-7 you-0 mina-0 bank+3');
  assert.equal(c.wedgeCost, 0); assert.ok(c.consequence.includes('gate opens'));
  assert.equal(d.kind, 'gear-topple'); assert.deepEqual(d.gearSpent, ['sand']);
  assert.equal(d.price, 'foe-21 you-0 mina-0 bank+6');
  assert.ok(d.bank < a.bank && d.minaDamage < a.minaDamage && d.foeDamage === a.foeDamage);
  assert.ok(b.minaDamage === 0 && b.bank > c.bank && b.foeDamage < a.foeDamage);
  assert.equal(e.youDamage, 2);
  assert.equal(new Set(run.encounter.map((o) => o.price)).size, 5);
});
// 21: climax pricing — 5-link bear chain foe-34, backwash Mina-2 through
// her shield (4 halved); D spends sand for Mina-0 at bank+7.
check('climax A foe-34 mina-2 bank+8, D sand mina-0 bank+7', () => {
  const run = sceneRun('climax');
  const [a, b, c, d] = run.encounter;
  assert.equal(a.linkCount, 5);
  assert.equal(a.price, 'foe-34 you-0 mina-2 bank+8');
  assert.equal(b.price, 'foe-21 you-0 mina-0 bank+8');
  assert.equal(c.wedgeCost, 0);
  assert.deepEqual(d.gearSpent, ['sand']);
  assert.equal(d.price, 'foe-34 you-0 mina-0 bank+7');
});
// 22: ledger arithmetic at every scene snapshot.
check('ledger sums at 4 scenes', () => {
  const expect = [[3, 164], [6, 416], [7, 574], [8, 677]];
  for (const [k, total] of expect) {
    const L = ledgerAfter(k);
    assert.equal(L.total, total);
    assert.equal(L.total, L.quest + L.foes + L.chain + L.gear + L.fall);
  }
});
// 23: ledger is monotonic and chain log sums to CHAIN.
check('monotonic ledger, chain log sums', () => {
  let prev = -1;
  for (let k = 0; k <= RUN_EVENTS.length; k++) {
    const L = ledgerAfter(k);
    assert.ok(L.total >= prev); prev = L.total;
  }
  const linkSum = RUN_EVENTS.flatMap((e) => e.links).reduce((s, [, p]) => s + p, 0);
  assert.equal(linkSum, ledgerAfter(8).chain);
  assert.equal(ledgerAfter(8).links, 21);
});
// 24: priced cover fall equals the next ledger event (screen = engine).
check('cover price = next ledger event', () => {
  const a = sceneRun('cover').encounter[0];
  const next = RUN_EVENTS[3];
  assert.equal(a.foeDamage, next.foes);
  assert.equal(a.bank, next.fall);
  const climax = sceneRun('climax').encounter[0];
  assert.equal(climax.foeDamage, RUN_EVENTS[6].foes);
  assert.equal(climax.bank, RUN_EVENTS[6].fall);
});


// 25: intent now/then — topple first cancels, chain fall cancels "then",
// standing foes stay pending. Cover B leaves ram @-3; climax B leaves bear.
check('intent cancel / now-only / pending', () => {
  const cover = sceneRun('cover');
  const st = (o) => o.intents.map((i) => i.name + ':' + i.status);
  assert.deepEqual(st(cover.encounter[0]),
    ['Crag Ram:cancelled', 'Oil Boar:now-only', 'Old Ibex:now-only']);
  assert.equal(cover.encounter[1].intents[0].status, 'pending');
  assert.ok(cover.encounter[1].consequence.includes('ram @-3 pending'));
  assert.ok(cover.encounter[2].consequence.includes('ram+boar pending'));
  const climax = sceneRun('climax');
  assert.equal(climax.encounter[1].intents[0].name, 'Shrine Bear');
  assert.equal(climax.encounter[1].intents[0].status, 'pending');
  assert.ok(climax.encounter[1].consequence.includes('bear Mina-4 pending'));
  for (const f of FOES) { assert.ok(f.now && f.then && f.thenEffect); }
});
// 26: gear spend in the engine — sand cancels backwash at bank-1 and is
// consumed; spending gear you do not carry does nothing; cleats anchor.
check('gear spend: sand / unowned / cleats anchor', () => {
  const mk = (gearIds, gearSpend) => resolveChain(board(
    [foe('a', 14, 8), foe('b', 17, 8)],
    [{ kind: 'scree', x: 14, y: 8 }, { kind: 'bell', x: 17, y: 8 }],
    { hero: { x: 9, y: 8 }, mina: { x: 7, y: 8, hp: 12 }, gearIds }),
    { foeId: 'a', gearSpend });
  const plain = mk(['sand'], null);
  assert.equal(plain.minaDamage, 3);
  const spent = mk(['sand'], 'sand');
  assert.equal(spent.minaDamage, 0);
  assert.equal(spent.bank, plain.bank - 1);
  assert.deepEqual(spent.gearSpent, ['sand']);
  assert.equal(spent.links.reduce((t, l) => t + l.bank, 0), spent.bank);
  assert.equal(mk([], 'sand').minaDamage, 3);
  assert.deepEqual(mk([], 'sand').gearSpent, []);
  const anchored = mk(['cleats'], 'cleats');
  assert.equal(anchored.fallenIds.length, 1);
  assert.deepEqual(anchored.gearSpent, ['cleats']);
});
// 27: backwash rules — shield halves, cloak cancels, @ beside Mina shields.
check('backwash shield / cloak / @ adjacent', () => {
  const mk = (extra) => resolveChain(board([foe('a', 14, 8)],
    [{ kind: 'scree', x: 14, y: 8 }],
    { hero: { x: 9, y: 8 }, mina: { x: 7, y: 8, hp: 12 }, ...extra }),
    { foeId: 'a' }).minaDamage;
  assert.equal(mk({}), 3);
  assert.equal(mk({ gearIds: ['shield'] }), 1);
  assert.equal(mk({ gearIds: ['cloak'] }), 0);
  assert.equal(mk({ hero: { x: 8, y: 8 } }), 0);
  // Bell-first chains send no backwash at all (why B/C are safe).
  const bell = resolveChain(board([foe('a', 14, 8)], [{ kind: 'bell', x: 14, y: 8 }],
    { hero: { x: 9, y: 8 }, mina: { x: 7, y: 8, hp: 12 } }), { foeId: 'a' });
  assert.equal(bell.minaDamage, 0);
});
// 28: pending intent lands after the next action if the foe still stands.
check('pending ram intent lands @-3 next turn', () => {
  const run = sceneRun('cover');
  applyOption(run, run.encounter[1]); // B: boar chain, ram pending
  assert.equal(run.hero.hp, 18);
  assert.equal(run.pendingIntents.length, 1);
  moveHero(run, 1, 0);
  assert.equal(run.hero.hp, 15);
  assert.equal(run.pendingIntents.length, 0);
});
// 29: toppling the pending foe first next turn cancels its intent.
check('toppling pending foe first cancels then', () => {
  const run = sceneRun('cover');
  const [a, b] = run.encounter;
  applyOption(run, b);
  applyOption(run, a); // ram toppled first: @-3 cancelled, backwash Mina-3
  assert.equal(run.hero.hp, 18);
  assert.equal(run.mina.hp, 9);
});
// 30: applying D consumes the Sand Pouch and keeps Mina whole.
check('apply D spends sand, Mina safe, bank+6', () => {
  const run = sceneRun('cover');
  const bank0 = run.bank;
  applyOption(run, run.encounter[3]);
  assert.deepEqual(run.gearIds, ['cleats']);
  assert.equal(run.mina.hp, 12);
  assert.equal(run.bank, bank0 + 6);
});
// 31: Mina HP audit across scenes: 12 -3 (cover A) = 9, 9 -2 (climax A) = 7
// on the return, healed home to 12 at the trophy. One monotonic run.
check('Mina hp audit 12->9->7->12', () => {
  assert.equal(sceneRun('cover').mina.hp, 12);
  assert.equal(sceneRun('cover').mina.hp - sceneRun('cover').encounter[0].minaDamage,
    sceneRun('climax').mina.hp);
  assert.equal(sceneRun('climax').mina.hp - sceneRun('climax').encounter[0].minaDamage,
    sceneRun('return').mina.hp);
  assert.equal(sceneRun('trophy').mina.hp, 12);
});
// 32: every priced answer shows mina- and a tag; wedge priced where road lost.
check('all prices show mina-, wedge priced', () => {
  for (const scene of ['cover', 'climax']) {
    for (const o of sceneRun(scene).encounter) {
      assert.ok(o.tag && o.tag !== 'BEST');
      if (o.kind !== 'trap') assert.ok(o.price.includes('mina-'), o.price);
    }
  }
  assert.equal(sceneRun('cover').encounter[1].wedgeCost, 0);
  assert.equal(sceneRun('climax').encounter[2].wedgeCost, 0);
});

console.log(checks + '/' + checks + ' chain checks pass');
assert.equal(checks, 32);
