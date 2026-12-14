// chain.test.mjs — 24 checks on the domino engine, pricing and ledger.
// Run: node tests/chain.test.mjs   (exits non-zero on any failure)
import assert from 'node:assert';
import { resolveChain, spendFall, TILE_EFFECTS } from '../game/src/chain.js';
import { priceEncounter, heroHeadline, bestOption } from '../game/src/pricing.js';
import { generatePass, REGIONS, FOES, GEAR, CHAIN_TILES, QUESTS } from '../game/src/world.js';
import { sceneRun, ledgerAfter, RUN_EVENTS } from '../game/src/state.js';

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
// 19: cover pricing — A is the 4-link ram chain, priced foe-21 you-0 bank+7.
check('cover A priced foe-21 you-0 bank+7, 4 links', () => {
  const run = sceneRun('cover');
  const a = run.encounter[0];
  assert.equal(a.key, 'A'); assert.equal(a.linkCount, 4);
  assert.equal(a.price, 'foe-21 you-0 bank+7');
  assert.equal(a.minaDamage, 0);
  assert.equal(heroHeadline(run.encounter, 7),
    'TOPPLE THE RAM — 4-LINK CHAIN: foe-21 you-0 bank+7, GATE 7 OPENS');
});
// 20: cover A/B/C prices all differ (real tactical choice).
check('cover A/B/C/D/E all priced differently', () => {
  const run = sceneRun('cover');
  const prices = run.encounter.map((o) => o.price);
  assert.equal(new Set(prices).size, 5);
  assert.equal(bestOption(run.encounter).key, 'A');
});
// 21: climax pricing — 5-link bear chain foe-34 bank+8.
check('climax A priced foe-34 you-0 bank+8, 5 links', () => {
  const run = sceneRun('climax');
  const a = run.encounter[0];
  assert.equal(a.linkCount, 5);
  assert.equal(a.price, 'foe-34 you-0 bank+8');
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

console.log(checks + '/' + checks + ' chain checks pass');
assert.equal(checks, 24);
