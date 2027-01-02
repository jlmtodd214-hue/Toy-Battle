// Run with: node tests/engine.test.mjs
import { LESSON, opening } from '../js/lesson.js';
import { botAction } from '../js/bot.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MAP_LIST, MAPS } from '../js/maps.js';
import * as E from '../js/engine.js';
import { lay } from '../js/board.js';
import { between } from '../js/record.js';
import * as Msg from '../js/msg.js';
import { pack, unpack } from '../js/link.js';
import * as T from '../js/trophies.js';
import * as Avatar from '../js/avatar.js';
import { lastTurn } from '../js/replay.js';
import { makeRound, flight, PATHS } from '../js/show.js';
import { botTurnActions, expertAction } from '../js/bot.js';
import { toSim, dealer, SKIP } from '../js/bot-sim.js';
import { search, decide, toAction } from '../js/bot-mind.js';

let passed = 0;
const test = (name, fn) => {
  try { fn(); passed++; } catch (e) { console.error('FAIL', name, '\n', e); process.exitCode = 1; }
};

// Build a bare state with chosen racks for targeted rule tests.
function bare(mapId, { red = [], blue = [], current = 'red' } = {}) {
  const s = E.newGame({ mapId, seed: 1, first: current });
  s.players.red.rack = [...red];
  s.players.blue.rack = [...blue];
  s.players.red.reserve = ['r7a', 'r7b', 'r6a', 'r6b', 'r5a'];
  s.players.blue.reserve = ['b7a', 'b7b', 'b6a', 'b6b', 'b5a'];
  return s;
}

test('maps are well formed', () => {
  for (const m of MAP_LIST) {
    for (const [u, v] of m.edges) assert.ok(m.nodes[u] && m.nodes[v], `${m.id} edge ${u}-${v}`);
    for (const r of m.regions) {
      for (let i = 0; i < r.ring.length; i++) {
        const a = r.ring[i], b = r.ring[(i + 1) % r.ring.length];
        assert.ok(m.adj[a].includes(b), `${m.id} region ring ${a}-${b} is not a path`);
      }
    }
    assert.ok(m.hqs.red.length && m.hqs.blue.length, m.id + ' has HQs');
    assert.ok(m.objective <= m.totalMedals, m.id + ' objective reachable');
  }
});

test('setup: 20 troops each, 3/4 on racks', () => {
  const s = E.newGame({ mapId: 'fort', seed: 42, first: 'red' });
  assert.equal(s.players.red.rack.length, 3);
  assert.equal(s.players.blue.rack.length, 4);
  assert.equal(s.players.red.rack.length + s.players.red.reserve.length, 20);
  assert.equal(s.players.blue.rack.length + s.players.blue.reserve.length, 20);
});

test('connection rule and covering', () => {
  let s = bare('fort', { red: ['r3a', 'r5a'], blue: ['b4a'] });
  assert.ok(E.canPlaceType(s, 'red', 3, 'L4'));
  assert.ok(!E.canPlaceType(s, 'red', 3, 'L3'), 'not connected');
  assert.ok(!E.canPlaceType(s, 'red', 3, 'HR'), 'own HQ');
  s = E.apply(s, { type: 'place', id: 'r3a', node: 'L4' });
  assert.equal(s.current, 'blue');
  // blue paper plane (4) ignores connection, covers red 3
  assert.ok(E.canPlaceType(s, 'blue', 4, 'L4'));
  s = E.apply(s, { type: 'place', id: 'b4a', node: 'L4' });
  assert.equal(E.topOf(s, 'L4'), 'b4a');
  // red 5 can cover blue 4; red 3 could not
  assert.ok(!E.canPlaceType(s, 'red', 3, 'L4'));
  assert.ok(E.canPlaceType(s, 'red', 5, 'L4'));
  // enemy-occupied base cuts connection: red cannot reach L3 through L4
  assert.ok(!E.canPlaceType(s, 'red', 5, 'L3'));
});

test('joker covers anything and is covered by anything', () => {
  const s = bare('fort', { red: ['r0a', 'r1a'] });
  s.stacks.L4 = ['b7a'];
  assert.ok(E.canPlaceType(s, 'red', 0, 'L4'));
  assert.ok(!E.canPlaceType(s, 'red', 1, 'L4'));
  s.stacks.L4 = ['b0a'];
  assert.ok(E.canPlaceType(s, 'red', 1, 'L4'));
});

test('plane cannot jump onto a force field, and effects do not trigger there', () => {
  const s = bare('rocket', { red: ['r4a', 'r6a'] });
  assert.ok(!E.canPlaceType(s, 'red', 4, 'x2'));
  assert.ok(E.canPlaceType(s, 'red', 4, 'c'));
  s.stacks.i = ['r7c']; s.stacks.f = ['r7a'];
  const s2 = E.apply(s, { type: 'place', id: 'r6a', node: 'x2' });
  assert.equal(s2.pending, null, 'teddy draw suppressed on force field');
  assert.equal(s2.current, 'blue');
});

test('restricted bases and HQ', () => {
  const s = bare('pool', { red: ['r1a', 'r3a', 'r0a'] });
  assert.ok(!E.canPlaceType(s, 'red', 1, 'j')); // no path from either H.Q.
  s.stacks.m = ['r2a'];
  assert.ok(!E.canPlaceType(s, 'red', 3, 'j'));
  assert.ok(E.canPlaceType(s, 'red', 1, 'j'));
  assert.ok(E.canPlaceType(s, 'red', 0, 'j'));
});

test('HQ capture wins immediately', () => {
  const s = bare('attic', { red: ['r2a'] });
  s.stacks.g = ['r1a']; s.stacks.e = ['r1b']; s.stacks.M = ['r1c']; s.stacks.d = ['r3a']; s.stacks.b = ['r3b'];
  const s2 = E.apply(s, { type: 'place', id: 'r2a', node: 'HB' });
  assert.equal(s2.winner, 'red');
  assert.equal(s2.reason, 'hq');
});

test('regions award medals once', () => {
  let s = bare('attic', { red: ['r7a'], blue: ['b1a'] });
  s.stacks.j = ['r1a']; s.stacks.g = ['r1b']; s.stacks.e = ['r1c'];
  s = E.apply(s, { type: 'place', id: 'r7a', node: 'f' });
  assert.equal(s.players.red.medals, 2);
  assert.equal(s.taken[8], 'red');
});

test('drummer extra placement resolves troop effects before base effects', () => {
  let s = bare('clouds', { red: ['r2a', 'r6a'] });
  s.stacks.L4 = ['r1a'];
  s = E.apply(s, { type: 'place', id: 'r2a', node: 'S4' });
  assert.equal(s.pending.kind, 'extra');
  s = E.apply(s, { type: 'choose', id: 'r6a', node: 'L3' });
  assert.equal(s.pending.kind, 'draw');
  assert.equal(s.pending.src, 6, 'teddy first');
  s = E.apply(s, { type: 'choose', use: true });
  assert.equal(s.pending.src, 'draw', 'then cupcake stand');
  s = E.apply(s, { type: 'choose', skip: true });
  assert.equal(s.current, 'blue');
});

test('bricks smashes an adjacent enemy', () => {
  let s = bare('fort', { red: ['r3a'] });
  s.stacks.L4 = ['r1a']; s.stacks.M3 = ['r1b']; s.stacks.L2 = []; s.stacks.L3 = ['b2a'];
  s = E.apply(s, { type: 'place', id: 'r3a', node: 'L2' });
  assert.equal(s.pending.kind, 'smash');
  s = E.apply(s, { type: 'choose', node: 'L3' });
  assert.deepEqual(s.discard, ['b2a']);
});

test("a character's ability always goes before the special base's", () => {
  const begin = () => { const s = bare('trenches', { red: ['r5a', 'r1a'], blue: ['b7a', 'b6a'] }); s.stacks.k = ['r3a']; s.stacks.i = ['r7a']; return s; };
  let s = E.apply(begin(), { type: 'place', id: 'r5a', node: 's2' }); assert.equal(s.pending.kind, 'steal');
  s = E.apply(s, { type: 'choose', use: true }); assert.equal(s.pending.kind, 'snipe');
  s = E.apply(s, { type: 'choose', index: 0 }); assert.equal(s.current, 'blue');
  // never a question which goes first, on any map
  for (const { id } of MAP_LIST) for (let seed = 1; seed <= 4; seed++) { let g = E.newGame({ mapId: id, seed }), n = 0; while (g.phase !== 'over' && n++ < 400) { g = E.apply(g, botAction(g, 'easy')); assert.notEqual(g.pending?.kind, 'order'); assert.equal(g.free, undefined); } }
});

test('turns from when a player chose which goes first can still be gone through', () => {
  const s0 = bare('trenches', { red: ['r5a', 'r1a'], blue: ['b7a', 'b6a'] }); s0.stacks.k = ['r3a']; s0.stacks.i = ['r7a'];
  const s = E.apply(s0, { type: 'place', id: 'r5a', node: 's2', old: true }); assert.equal(s.pending.kind, 'order');
  let b = E.apply(s, { type: 'choose', first: 'base' }); assert.equal(b.pending.kind, 'snipe');
  b = E.apply(b, { type: 'choose', index: 0 }); assert.equal(b.pending.kind, 'steal', 'and then the character');
  b = E.apply(b, { type: 'choose', use: true }); assert.equal(b.current, 'blue'); assert.equal(b.free, undefined, 'the next turn is played by the rules of now');
  assert.ok(between(s0, b)?.[0].old, 'a friend on an older version'); 
  let t = E.apply(s0, { type: 'place', id: 'r5a', node: 's2' }); t = E.apply(t, { type: 'choose', use: true }); t = E.apply(t, { type: 'choose', index: 0 });
  assert.equal(between(s0, t)?.[0].old, undefined);
});

test('the Ice Castle freezes a card picked by luck', () => {
  const hit = new Set();
  for (let rng = 1; rng < 60; rng++) {
    let s = bare('princess2d', { red: ['r7a', 'r1a'], blue: ['b7a', 'b6a', 'b4a'] }); s.rng = rng * 7919;
    Object.assign(s.stacks, { R4: ['r2a'], N3: ['r3a'], R3: ['r0a'], R2: ['r6a'] });
    s = E.apply(s, { type: 'place', id: 'r7a', node: 'R1' }); assert.equal(s.pending.kind, 'snipe');
    assert.throws(() => E.apply(s, { type: 'choose', skip: true }));
    const a = E.apply(s, { type: 'choose', use: true }), b = E.apply(s, { type: 'choose', index: 0 }); assert.deepEqual(a, b); // no choosing
    assert.equal(a.players.blue.locked.length, 1); assert.equal(E.placeableRack(a, 'blue').length, 2); hit.add(a.players.blue.locked[0]);
    assert.equal(a.players.blue.rack[a.log.find((e) => e.kind === 'snipe').index], a.players.blue.locked[0]);
  }
  assert.equal(hit.size, 3);
});

test('Rapunzel\'s Tower keeps a card for one turn', async () => {
  const { lastTurn } = await import('../js/replay.js'), hit = new Set();
  for (let rng = 1; rng < 60; rng++) {
    let s = bare('princess2d', { red: ['r7a', 'r1a'], blue: ['b7a', 'b6a', 'b4a'] }); s.rng = rng * 7919;
    Object.assign(s.stacks, { L4: ['r2a'], M3: ['r3a'] }); s.players.blue.reserve = ['b0a', 'b0b', 'b1a'];
    s = E.apply(s, { type: 'place', id: 'r7a', node: 'L3' }); assert.equal(s.pending.kind, 'snipe');
    s = E.apply(s, { type: 'choose', use: true }); const [id] = s.players.blue.locked; hit.add(id);
    assert.deepEqual(E.heldCards(s, 'blue'), [id]); assert.equal(E.placeableRack(s, 'blue').length, 2); assert.equal(s.current, 'blue');
    s = E.apply(s, { type: 'draw' }); assert.deepEqual(E.heldCards(s, 'blue'), []); assert.equal(E.placeableRack(s, 'blue').length, 5);
    assert.deepEqual(E.heldCards(lastTurn(s).start, 'blue'), [id]); // seen again, it is in there
  }
  assert.equal(hit.size, 3);
});

test('the Golden Palace and the castle with the rose bring back a card of your choice', () => {
  for (const mapId of ['princess', 'princess2d']) {
    let s = bare(mapId, { red: ['r7a'], blue: ['b7a'] }); Object.assign(s.stacks, { R4: ['r2a'], N3: ['r3a'] }); s.discard = ['r6a', 'b4a', 'r1a'];
    const t = E.apply(s, { type: 'place', id: 'r7a', node: 'R3' }); assert.equal(t.pending.kind, 'revive'); assert.deepEqual(t.pending.targets, ['r6a', 'r1a']);
    assert.throws(() => E.apply(t, { type: 'choose', id: 'b4a' }));
    const a = E.apply(t, { type: 'choose', id: 'r1a' }); assert.deepEqual(a.players.red.rack, ['r1a']); assert.deepEqual(a.discard, ['r6a', 'b4a']);
    assert.deepEqual(E.apply(t, { type: 'choose', skip: true }).players.red.rack, []);
    s.discard = ['b4a']; assert.equal(E.apply(s, { type: 'place', id: 'r7a', node: 'R3' }).pending, null); // nothing to bring back
    // the castle with the rose does the same, and each says which of them it was
    const l = bare(mapId, { red: ['r7a'], blue: ['b7a'] }); Object.assign(l.stacks, { L4: ['r2a'], M3: ['r3a'], L2: ['r0a'], M1: ['r0b'] }); l.discard = ['r6a', 'b4a'];
    const q = E.apply(l, { type: 'place', id: 'r7a', node: 'L1' }); assert.equal(q.pending.kind, 'revive'); assert.deepEqual(q.pending.targets, ['r6a']);
    const e = (x) => x.log.findLast((y) => y.kind === 'revive').node; assert.equal(e(E.apply(q, { type: 'choose', id: 'r6a' })), 'L1'); assert.equal(e(a), 'R3');
  }
});

test('magnet steals from rack, lookout pins a troop', () => {
  let s = bare('trenches', { red: ['r5a', 'r1a'], blue: ['b7a', 'b6a'] });
  s.stacks.k = ['r3a']; s.stacks.i = ['r7a'];
  s = E.apply(s, { type: 'place', id: 'r5a', node: 's2' });
  assert.equal(s.pending.kind, 'steal');
  s = E.apply(s, { type: 'choose', use: true });
  assert.equal(s.players.blue.rack.length, 1);
  assert.equal(s.pending.kind, 'snipe');
  assert.throws(() => E.apply(s, { type: 'choose', skip: true }), 'lookout is mandatory');
  s = E.apply(s, { type: 'choose', index: 0 });
  assert.equal(s.current, 'blue');
  assert.equal(s.players.blue.locked.length, 1);
  assert.equal(E.placeableRack(s, 'blue').length, 0);
  s = E.apply(s, { type: 'draw' });
  assert.equal(s.players.blue.locked.length, 0, 'unpinned at end of their turn');
});

test('fort tower retreat and ghost trunk revive and volcano push', () => {
  let s = bare('fort', { red: ['r6a'] });
  s.stacks.L4 = ['r1a']; s.stacks.M3 = ['r1b']; s.stacks.L2 = ['r2b'];
  s = E.apply(s, { type: 'place', id: 'r6a', node: 'L1' });
  s = E.apply(s, { type: 'choose', skip: true }); // teddy draw
  assert.equal(s.pending.kind, 'retreat');
  s = E.apply(s, { type: 'choose', node: 'L2' });
  assert.ok(s.players.red.rack.includes('r2b'));

  s = bare('attic', { red: ['r7a'] });
  s.discard = ['r3a', 'b3a'];
  s.stacks.g = ['r1a'];
  s = E.apply(s, { type: 'place', id: 'r7a', node: 'p3' });
  assert.deepEqual(s.pending.targets, ['r3a']);
  s = E.apply(s, { type: 'choose', id: 'r3a' });
  assert.ok(s.players.red.rack.includes('r3a'));

  s = bare('lava', { red: ['r7a'] });
  s.stacks.j = ['r1a']; s.stacks.k = ['r1b']; s.stacks.i = ['b2a'];
  s = E.apply(s, { type: 'place', id: 'r7a', node: 'p2' });
  assert.equal(s.pending.kind, 'push');
  assert.deepEqual(s.pending.targets, ['i']);
  s = E.apply(s, { type: 'choose', node: 'i', dest: 'f' });
  assert.equal(E.topOf(s, 'f'), 'b2a');
});

test('random bot games always terminate without errors', () => {
  for (const m of MAP_LIST) {
    for (let g = 0; g < 25; g++) {
      let s = E.newGame({ mapId: m.id, seed: g * 7919 + 3 });
      let steps = 0;
      while (s.phase !== 'over' && steps < 2000) {
        for (const a of botTurnActions(s, s.current, g % 2 ? 'easy' : 'normal')) {
          s = E.apply(s, a);
          steps++;
          if (s.phase === 'over' || (!s.pending && s.phase === 'action')) break;
        }
      }
      assert.equal(s.phase, 'over', `${m.id} game ${g} ended`);
    }
  }
});

test('stadium mystery towers: revive, pick, jinx', () => {
  const roll = (want) => {
    for (let r = 0; r < 200; r++) {
      let s = bare('stadium', { red: ['r7a', 'r4a'], blue: ['b3a', 'b6a', 'b2a'] });
      s.stacks.k = ['r7c']; s.discard = ['r5b', 'b1a']; s.rng = r;
      s = E.apply(s, { type: 'place', id: 'r7a', node: 'f' });
      if (s.log.some((e) => e.kind === 'mystery' && e.ability === want)) return s;
    }
    throw new Error('never rolled ' + want);
  };
  let s = roll('revive');
  assert.equal(s.pending.kind, 'revive'); assert.deepEqual(s.pending.targets, ['r5b']);
  s = E.apply(s, { type: 'choose', id: 'r5b' });
  assert.ok(s.players.red.rack.includes('r5b')); assert.equal(s.current, 'blue');

  s = roll('pick');
  assert.equal(s.pending.kind, 'pick');
  const i = s.players.blue.rack.indexOf('b6a');
  s = E.apply(s, { type: 'choose', index: i });
  assert.ok(!s.players.blue.rack.includes('b6a')); assert.ok(s.discard.includes('b6a'));

  s = roll('jam');
  assert.equal(s.pending.kind, 'jam'); assert.ok(!s.players.blue.jam, 'not until it is cast'); assert.throws(() => E.apply(s, { type: 'choose', skip: true }));
  s = E.apply(s, { type: 'choose', use: true });
  assert.equal(s.players.blue.jam, true); assert.equal(s.current, 'blue');
  s.stacks.j = ['b7c']; s.stacks.a = ['b7d']; // give blue a connected spot
  s = E.apply(s, { type: 'place', id: 'b6a', node: 'c' });
  assert.equal(s.pending, null, 'jinx cancels the character ability');
  assert.equal(s.players.blue.jam, false);
  assert.ok(s.log.some((e) => e.kind === 'jammed'));
});

test('jinx also stops the 4 from ignoring connections', () => {
  let s = bare('stadium', { red: ['r4a', 'r4b'], blue: ['b7a'] });
  const far = E.legalNodesForType(s, 'red', 4);
  assert.ok(far.includes('a'), 'a 4 can normally land far away');
  s.players.red.jam = true;
  const near = E.legalNodesForType(s, 'red', 4);
  assert.ok(!near.includes('a'), 'jinxed 4 must be connected');
  s = E.apply(s, { type: 'place', id: 'r4a', node: near[0] });
  assert.equal(s.players.red.jam, false, 'jinx used up');
  assert.ok(s.log.some((e) => e.kind === 'jammed' && e.id === 'r4a'));
});

test('bots finish games on the stadium', () => {
  for (let g = 0; g < 30; g++) {
    let s = E.newGame({ mapId: 'stadium', seed: g + 7 });
    let n = 0;
    while (s.phase !== 'over' && n++ < 2000) s = E.apply(s, botAction(s));
    assert.equal(s.phase, 'over', 'game ' + g + ' ended');
  }
});

test('expert bot plays legal moves to the end of a game', () => {
  for (const mapId of ['fort', 'pool', 'stadium']) {
    let s = E.newGame({ mapId, seed: 99 });
    let n = 0;
    while (s.phase !== 'over' && n++ < 400) s = E.apply(s, s.current === 'red' ? expertAction(s, { budgetMs: 20 }) : botAction(s));
    assert.equal(s.phase, 'over', mapId + ' ended');
  }
});

// everything both players can see or count, in one line
const facts = (x) => JSON.stringify([x.st.map((l) => { const o = []; for (; l; l = l.u) o.push(l.c); return o; }), x.own0, x.own1, x.rack, x.dis, x.rn0, x.rn1, x.p0, x.p1, x.m0, x.m1, x.jam, x.taken, x.cur, x.win, x.win < 0 ? x.pk : 0]);

test('the bot\'s packed rules agree with the real ones on every map', () => {
  for (const id in MAPS) for (let g = 0; g < 25; g++) {
    let s = E.newGame({ mapId: id, seed: g * 31 + 5 }), n = 0;
    while (!s.winner && n++ < 600) {
      const x = toSim(s), mv = x.moves(), a = mv[Math.floor(Math.random() * mv.length)], act = toAction(s, a);
      const next = E.apply(s, act); // throws if the real rules do not allow it
      // which hidden card a watchtower pins is luck too: with an empty reserve it can decide whether that side is stuck
      const pinned = s.pending?.kind === 'snipe' && !s.players[s.current === 'red' ? 'blue' : 'red'].reserve.length;
      const luck = pinned || s.pending?.kind === 'steal' || next.log.some((e) => e.kind === 'mystery' && e.turn === s.turn);
      if (!luck) assert.equal(facts(x.play(a)), facts(toSim(next)), `${id}: ${JSON.stringify(act)}`);
      s = next;
    }
  }
});

test('the ring of the Shire: see the hand, discard the card you choose, or leave it', () => {
  let s = bare('hills', { red: ['r7a'], blue: ['b1a', 'b6a', 'b0a'] }); s.stacks.l = ['r3a'];
  s = E.apply(s, { type: 'place', id: 'r7a', node: 'i' });
  assert.equal(s.pending.kind, 'pick'); assert.equal(s.pending.src, 'pick'); assert.deepEqual(s.pending.cards, ['b1a', 'b6a', 'b0a']);
  const t = E.apply(s, { type: 'choose', index: 1 });
  assert.deepEqual(t.players.blue.rack, ['b1a', 'b0a']); assert.ok(t.discard.includes('b6a')); assert.equal(t.current, 'blue');
  assert.deepEqual(E.apply(s, { type: 'choose', skip: true }).players.blue.rack.length, 3);
  let none = bare('hills', { red: ['r7a', 'r1a'], blue: [] }); none.stacks.l = ['r3a'];
  none = E.apply(none, { type: 'place', id: 'r7a', node: 'i' }); assert.equal(none.pending, null);
  let two = bare('hills', { red: ['r5a'], blue: ['b1a', 'b6a'] }); two.stacks.l = ['r3a'];
  two = E.apply(two, { type: 'place', id: 'r5a', node: 'i' }); assert.equal(two.pending.kind, 'steal'); two = E.apply(two, { type: 'choose', use: true }); assert.equal(two.pending.kind, 'pick');
});

test('games begun on a 3D board carry on on its 2D one', () => {
  for (const id of ['fort', 'attic', 'winter', 'trenches', 'rocket', 'bay', 'pool', 'hills', 'stadium', 'clouds', 'lava', 'princess']) {
    assert.equal(MAPS[id].id, id + '2d'); assert.ok(MAP_LIST.includes(MAPS[id]));
    let s = E.newGame({ mapId: id, seed: 8 }), n = 0; s.mapId = id; // as saved before the change
    while (s.phase !== 'over' && n++ < 400) s = E.apply(s, botAction(s));
    assert.equal(s.phase, 'over'); assert.equal(E.mapOf(s).flat, true);
  }
  assert.equal(new Set(MAP_LIST).size, 12);
});

test('the bot never reads hidden Troops', () => {
  const s = E.newGame({ mapId: 'fort', seed: 4, first: 'red' }), z = JSON.parse(JSON.stringify(s)), p = z.players.blue;
  const all = [...p.rack, ...p.reserve].sort(); p.rack = all.slice(-4); p.reserve = all.slice(0, -4); // now holds its strongest
  const sevens = (st) => { const deal = dealer(st, 'red'); let n = 0; for (let i = 0; i < 20000; i++) n += deal().rack[15]; return n / 20000; };
  assert.ok(Math.abs(sevens(s) - sevens(z)) < .05);
});

test('the bot uses its abilities unless leaving them is clearly better', () => {
  assert.equal(decide([{ a: SKIP, n: 90, q: .52 }, { a: 2, n: 80, q: .5 }]), 2);
  assert.equal(decide([{ a: SKIP, n: 90, q: .8 }, { a: 2, n: 10, q: .5 }]), SKIP);
  let asked = 0, used = 0;
  for (const id of ['fort', 'clouds', 'lava', 'attic', 'stadium']) {
    let s = E.newGame({ mapId: id, seed: 12 });
    while (!s.winner) { const a = toAction(s, decide(search(s, { budgetMs: 1e9, maxSims: 60 }))); if (s.pending) { asked++; if (!a.skip) used++; } s = E.apply(s, a); }
  }
  assert.ok(asked > 20 && used / asked > .9, `${used} of ${asked}`);
});

test('a link brings every move to a phone that missed some, and both phones grade alike', async () => {
  const { record, tale, fillIn } = await import('../js/record.js'), { pack, unpack } = await import('../js/link.js'), { botAction } = await import('../js/bot.js'), { grade } = await import('../js/weigh.js');
  let most = 0, n = 0, last;
  for (const [i, mapId] of Object.keys(MAPS).filter((k) => MAPS[k].hidden).entries()) for (let seed = 1; seed < 4; seed++) {
    const mine = { state: E.newGame({ mapId, seed: seed * 977 + i }) }; record(mine, null, mine.state); let theirs = null;
    while (mine.state.phase !== 'over') {
      let s = mine.state; const c = s.current; do s = E.apply(s, botAction(s, 'easy')); while (s.phase !== 'over' && s.current === c);
      record(mine, mine.state, s); mine.state = s;
      const h = tale(mine); assert.ok(h, mapId); most = Math.max(most, h.length); n++;
      const none = { red: null, blue: null }, env = { v: 1, id: 'abc', n: { red: 'A', blue: 'B' }, f: c, s, c: none, t: none, a: none, r: [null, null], h }, got = unpack(pack(env)); assert.deepEqual(got.h, h); assert.equal(got.q, undefined);
      if (!theirs && s.turn < 6) continue; // (this phone comes in late)
      const was = theirs?.state; theirs ||= {}; theirs.state = got.s; record(theirs, was || null, got.s); fillIn(theirs, got.h);
      assert.deepEqual(theirs.acts, mine.acts); assert.deepEqual(theirs.start.players, mine.start.players); last = [mine, theirs];
    }
  }
  const at = ({ start, acts }, k) => { let s = start; for (const a of acts.slice(0, k)) s = E.apply(s, a); return [s, acts[k]]; }, [a, b] = last;
  for (const k of [1, 4]) assert.deepEqual(grade(...at(a, k)), grade(...at(b, k)));
  console.log(`   every move: up to ${Math.ceil(most * 16 / 5.95)} more characters, ${n} links`);
});

test('link pages match index.html apart from their preview', () => {
  const strip = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8').split('\n').filter((l) => !/og:(title|description|image)"|name="description"/.test(l)).join('\n');
  for (const f of ['challenge.html', 'result.html']) assert.equal(strip(f), strip('index.html'), `${f}: run python3 tools/pages.py`);
  for (const f of ['turn', 'new', 'end', 'move', 'challenged', 'over']) assert.equal(strip(`${f}.html`).replace(/<script type="module">.*<\/script>/, '<script type="module" src="js/app.js"></script>'), strip('index.html'), `${f}: run python3 tools/pages.py`);
});

// links: small, letters and digits only, nothing lost, read whatever was stuck on behind them; the older kinds still open
globalThis.location = { href: 'https://toys.test/play/' };
const b64u = (o) => Msg.encode(o), linkResults = [];
for (const [k, map] of MAP_LIST.entries()) for (let i = 0, s = E.newGame({ mapId: map.id, seed: 5 + k }); i < 160 && s.phase !== 'over'; i++) {
  const was = s.current; s = E.apply(s, botAction(s, 'normal')); if (s.current === was && s.phase !== 'over') continue;
  const g = { id: Msg.newId(), myColor: was, names: { red: 'Zoë 🦆', blue: 'Somebody Longer' }, state: s }, url = await Msg.linkFor(g, was), code = url.split('#')[1];
  const opens = (c) => Msg.decodeLink(c).then((o) => JSON.stringify([o.id, o.n.red, o.f, o.s.players, o.s.turn, o.s.rng, o.s.discard, o.s.taken, o.s.winner]) === JSON.stringify([g.id, g.names.red, was, s.players, s.turn, s.rng, s.discard, s.taken, s.winner]) && Object.keys(s.stacks).every((n) => (o.s.stacks[n] || []).join() === s.stacks[n].join()), () => false);
  const old = await b64u({ v: 1, id: g.id, n: g.names, f: was, s }), nine = old.replace(/[-_Q]/g, (c) => `Q${'-_Q'.indexOf(c)}`);
  linkResults.push({ url, good: await Promise.all([code, `${code}.`, `${code} hey`, `${code}hey`, `${old}.${old.length.toString(36)}z`, `${old}.${old.length.toString(36)}zhey`, old, `9${nine.length.toString(36).padStart(3, '0')}${nine}`].map(opens)), cut: await Promise.all([code.slice(0, -1), code.slice(0, -40), 'T', '', code.slice(0, 60) + (code[60] === 'a' ? 'b' : 'a') + code.slice(61)].map(opens)) });
}
test('game links are short, hold only letters and digits, lose nothing, and a cut one is refused', () => {
  assert.ok(linkResults.length > 150);
  for (const { url, good, cut } of linkResults) { assert.match(url, /\/turn\.html#T[A-Za-z0-9]+$/); assert.ok(url.length < 300, `${url.length}`); assert.deepEqual([good, cut], [Array(8).fill(true), Array(5).fill(false)]); }
  console.log(`   links: ${Math.min(...linkResults.map((r) => r.url.length))} to ${Math.max(...linkResults.map((r) => r.url.length))} characters, ${linkResults.length} of them`);
});

// games won against each friend: two phones, results that never get opened, lost storage, games from before the count
test('both phones keep the same count of games won, whatever goes missing', () => {
  const phone = () => { const d = {}; return { getItem: (k) => d[k] ?? null, setItem: (k, v) => { d[k] = v; }, wipe: () => Object.keys(d).forEach((k) => delete d[k]) }; };
  const ann = phone(), bob = phone(), on = (p, f) => { globalThis.localStorage = p; return f(); };
  const copy = (id, my, winner, names = { red: 'Ann', blue: 'Bob' }) => ({ id, myColor: my, names, state: { phase: winner ? 'over' : 'play', winner } });
  // Ann finishes (or plays) a game as red and sends it; Bob opens it, unless it is lost
  const send = (id, winner, { lost, names } = {}) => {
    const w = on(ann, () => { const g = copy(id, 'red', winner, names); Msg.save(g); return Msg.linkTally(g); });
    if (!lost) on(bob, () => { const g = copy(id, 'blue', winner, names); Msg.save(g); Msg.catchUp(g, w); Msg.save(g); Msg.catchUp(g, w); });
  };
  const same = (red, blue) => { for (const [p, c] of [[ann, 'red'], [bob, 'blue']]) assert.deepEqual(on(p, () => Msg.tally(copy('x', c))), red + blue ? { red, blue } : null); };
  same(0, 0); send('a', 'red'); same(1, 0); send('b', 'blue'); same(1, 1);
  send('c', 'red', { lost: true }); send('d', null); same(2, 1); // the next game's link brings it
  send('c', 'red'); same(2, 1); // opened late: not counted twice
  bob.wipe(); send('e', 'blue'); same(2, 2);
  send('f', 'red', { lost: true, names: { red: 'Ann', blue: 'Cat' } }); same(2, 2); // somebody else
  send('g', 'red', { lost: true, names: { red: 'Ann', blue: 'Friend' } }); same(2, 2); // no name yet
  const old = phone(); old.setItem('tt.msg.games', JSON.stringify({ p: { ...copy('p', 'red', 'red'), updated: 1 }, q: { ...copy('q', 'red', 'blue'), updated: 2 }, r: { ...copy('r', 'red'), updated: 3 } }));
  assert.deepEqual(on(old, () => Msg.tally(copy('x', 'red'))), { red: 1, blue: 1 });
  // the other way round in the next game: the colors swap, the count follows the player
  assert.deepEqual(on(ann, () => Msg.tally(copy('y', 'blue', null, { red: 'Bob', blue: 'Ann' }))), { blue: 2, red: 2 });
  // Ann becomes Annie during game h: Bob's count goes with her, even when her link brings none, and nothing is counted twice
  const was = { red: 'Ann', blue: 'Bob' }, now = { red: 'Annie', blue: 'Bob' }, his = (names) => on(bob, () => Msg.tally(copy('x', 'blue', null, names)));
  on(bob, () => { const g = copy('h', 'blue', 'red', now); Msg.renamed(g, was); Msg.save(g); });
  assert.deepEqual([his(now), his(was)], [{ red: 3, blue: 2 }, null]);
  on(bob, () => { Msg.save(copy('e', 'blue', 'blue', now)); Msg.renamed(copy('h', 'blue', 'red', now), now); Msg.renamed(copy('h', 'blue', 'red', now), { red: 'Friend', blue: 'Bob' }); });
  assert.deepEqual(his(now), { red: 3, blue: 2 });
  // she had already won a game under the new name on Bob's phone before the old game brought the news
  on(bob, () => { Msg.save(copy('i', 'blue', 'red', { red: 'Ann B', blue: 'Bob' })); Msg.renamed(copy('j', 'blue', null, { red: 'Ann B', blue: 'Bob' }), now); });
  assert.deepEqual(his({ red: 'Ann B', blue: 'Bob' }), { red: 3, blue: 2 });
});

test('every Quidditch show has both riders and the snitch, and opens differently from the last', () => {
  for (let i = 0, last = ''; i < 300; i++) {
    const r = makeRound(Math.random, last), a = r[0], first = `${a.kind} ${a.red || a.blue} ${a.riders.red ?? a.riders.blue}`;
    assert.ok(r.some((x) => x.red) && r.some((x) => x.blue) && r.some((x) => x.spots));
    assert.ok(!last || (first.split(' ')[0] !== last.split(' ')[0] && first.split(' ')[1] !== last.split(' ')[1]), `${last} / ${first}`);
    last = first; for (const c of ['red', 'blue']) assert.equal(new Set(r.filter((x) => x[c]).map((x) => x.riders[c])).size, 2, `both ${c} riders`);
  }
  for (const way of Object.keys(PATHS)) for (const left of [false, true]) {
    const f = flight(way, [-130, 1730], left), xs = f.at.map((p) => p.x);
    assert.ok(f.secs > 2.5 && f.secs < 9, `${way} ${f.secs}`); assert.ok(f.at.every((p) => [p.x, p.y, p.a, p.s].every(Number.isFinite)));
    assert.ok(left ? xs[0] > 1600 && xs.at(-1) < 0 : xs[0] < 0 && xs.at(-1) > 1600);
    for (let i = 1; i < f.at.length; i++) assert.ok(Math.abs(f.at[i].a - f.at[i - 1].a) < .4, `${way}: jerky turn`);
  }
});

test('the last turn can be undone and played again, on every map and through a link', () => {
  const count = {}, flat = (s) => ({ st: Object.fromEntries(Object.entries(s.stacks).filter(([, v]) => v.length)), m: ['red', 'blue'].map((c) => [s.players[c].medals, s.players[c].rack.length, s.players[c].reserve.length, !!s.players[c].jam]), d: [...s.discard].sort(), t: Object.fromEntries(Object.entries(s.taken).filter(([, c]) => c)) });
  let rnd = 5; const pick = (l) => l[(rnd = (rnd * 1103515245 + 12345) % 2147483648) % l.length];
  for (const mapId of Object.keys(MAPS)) for (let seed = 1; seed <= 6; seed++) {
    let s = E.newGame({ mapId, seed, first: 'red' }), before = s;
    for (let n = 0; n < 160 && s.phase !== 'over'; n++) {
      const c = s.current, pd = s.pending, acts = [];
      if (!pd) { before = s; if (E.canDraw(s, c)) acts.push({ type: 'draw' }); for (const id of E.placeableRack(s, c)) for (const node of E.legalNodesForType(s, c, E.typeOf(id))) acts.push({ type: 'place', id, node }, { type: 'place', id, node }); }
      else {
        if (['draw', 'steal', 'jam'].includes(pd.kind)) acts.push({ use: true });
        if (pd.kind === 'extra') for (const id of E.placeableRack(s, c)) for (const node of E.legalNodesForType(s, c, E.typeOf(id))) acts.push({ id, node });
        if (pd.kind === 'smash' || pd.kind === 'retreat') for (const node of pd.targets) acts.push({ node });
        if (pd.kind === 'push') for (const node of pd.targets) for (const dest of E.pushDestinations(s, node)) acts.push({ node, dest });
        if (pd.kind === 'revive') for (const id of pd.targets) acts.push({ id });
        if (pd.kind === 'pick' || pd.kind === 'snipe') s.players[c === 'red' ? 'blue' : 'red'].rack.forEach((_, index) => acts.push({ index }));
        acts.forEach((a) => { a.type = 'choose'; });
      }
      let next = null; while (!next && acts.length) { const a = pick(acts); try { next = E.apply(s, a); } catch { acts.splice(acts.indexOf(a), 1); } }
      if (!next) break; const turned = next.current !== c || next.phase === 'over'; s = next; if (!turned || s.reason === 'stuck') continue;
      const code = pack({ v: 1, id: 'a1', n: { red: 'A', blue: 'B' }, f: c, s });
      for (const v of [s, ...(code ? [unpack(code).s] : [])]) {
        const t = lastTurn(v); assert.ok(t, `${mapId} ${JSON.stringify(s.log.slice(-6))}`); assert.equal(t.color, c);
        const was = flat(before), now = flat(t.start); if (s.log.some((e) => e.kind === 'jam' && e.turn === before.turn)) for (const f of [was, now]) f.m.forEach((x) => x.pop()); // a jinx on somebody already jinxed leaves no trace
        assert.deepEqual(now, was); assert.deepEqual(flat(t.steps.at(-1).after), flat(v));
        for (const { events } of t.steps) for (const e of events) count[e.kind] = (count[e.kind] || 0) + 1;
      }
    }
  }
  for (const k of ['place', 'draw', 'smash', 'steal', 'retreat', 'push', 'revive', 'region', 'snipe', 'mystery', 'pick', 'jam', 'jammed']) assert.ok(count[k] > 3, `${k}: ${count[k]}`);
});

test('every coin is drawn inside its own region, from both sides', () => {
  for (const m of new Set(Object.values(MAPS))) for (const flip of [false, true]) {
    const L = lay(m, flip), mid = m.regions.map((r) => [0, 1].map((k) => r.ring.reduce((n, id) => n + L.nodes[id][k], 0) / r.ring.length));
    m.regions.forEach((r, i) => {
      assert.equal(L.medals[i].length, r.medals, `${m.id} region ${i}: coins`);
      for (const [x, y] of L.medals[i]) {
        const far = mid.map(([a, b]) => Math.hypot(a - x, b - y));
        assert.ok(far[i] <= Math.min(...far) * 1.5 + 40, `${m.id} ${flip ? 'blue' : 'red'} view: the coin of ${r.bases} is drawn elsewhere`);
      }
    });
  }
});

test('the bot does not take two Troops back for ever in one turn', () => {
  const s = bare('fort2d', { red: [], blue: ['b7c'] }), [one, two] = Object.keys(E.mapOf(s).nodes).filter((n) => E.mapOf(s).nodes[n].special === 'retreat');
  s.stacks[one] = ['r2a']; s.stacks[two] = ['r2b']; s.phase = 'resolving'; s.pending = { kind: 'retreat', src: 'retreat', node: two, targets: [one] };
  for (let i = 0; i < 3; i++) s.log.push({ turn: s.turn, kind: 'retreat', color: 'red', id: 'r2a', node: one });
  for (const l of ['easy', 'medium', 'hard', 'expert', 'master']) assert.deepEqual(botAction(s, l), { type: 'choose', skip: true });
  assert.notEqual(E.apply(s, { type: 'choose', skip: true }).current, 'red');
});

// trophies: both players' counts travel with the link, and each game counts once
test('trophies go with the link and are won and lost by the same two counts', () => {
  const kept = {}, was = globalThis.localStorage; globalThis.localStorage = { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = String(v); }, removeItem: (k) => { delete kept[k]; } };
  const set = (n, g = 10) => { kept['tt.trophies'] = JSON.stringify({ n, g, done: [] }); };
  const env = { v: 1, id: 'abc', n: { red: 'A', blue: 'B' }, f: 'red', s: E.newGame({ mapId: 'fort2d' }), c: { red: 'red', blue: null } };
  for (const t of [{ red: [1016, 3], blue: null }, { red: [100, 0], blue: [2430, 10] }]) assert.deepEqual(unpack(pack({ ...env, t })).t, t);
  assert.equal(unpack(pack(env)).t, undefined);
  for (const a of [{ red: 0, blue: null }, { red: 399, blue: 16 }]) assert.deepEqual(unpack(pack({ ...env, t: { red: null, blue: null }, a })).a, a);
  for (let p = 0; p <= Avatar.LAST; p++) assert.equal(Avatar.pack(Avatar.unpack(p)), p < 16 ? 16 + (p % 8) + 56 * (p >> 3) : p);
  assert.equal(Avatar.LAST, 399);
  for (const [a, b, up, down] of [[1000, 1000, 16, 16], [1000, 1200, 24, 8], [1000, 800, 8, 24]]) {
    set(a); assert.deepEqual(T.settleFriend('w', [a, 10], [b, 10], true), { n: a + up, d: up }); assert.equal(T.settleFriend('w', [a, 10], [b, 10], true).n, a + up); assert.equal(T.total(), a + up);
    set(a); assert.equal(T.settleFriend('l', [a, 10], [b, 10], false).d, -down);
  }
  set(1000, 0); assert.equal(T.settleFriend('n', [1000, 0], [1000, 10], true).d, 32);
  set(105); assert.deepEqual(T.settleFriend('f', [105, 10], [105, 10], false), { n: 100, d: -5 });
  delete kept['tt.trophies']; const g = { myColor: 'red' }; T.join(g, { red: [1234, 10], blue: [900, 10] }); assert.equal(T.total(), 1234);
  T.join(g, { red: [1, 0], blue: [2000, 10] }); assert.deepEqual(g.tr, { red: [1234, 10], blue: [900, 10] });
  globalThis.localStorage = was;
});

test('the tutorial can be played to its end, and does what the Coach says', () => {
  let s = opening(); const did = (kind) => s.log.filter((e) => e.kind === kind);
  for (const c of ['red', 'blue']) { const all = [...s.players[c].rack, ...s.players[c].reserve, ...Object.values(s.stacks).flat().filter((id) => E.ownerOf(id) === c)]; assert.equal(new Set(all).size, 20); }
  for (const x of LESSON()) {
    if (x.talk) { assert.equal(s.current, 'red'); continue; }
    assert.equal(s.current, x.foe ? 'blue' : 'red');
    if (x.foe) for (const a of x.foe) s = E.apply(s, a);
    else if (x.draw) s = E.apply(s, { type: 'draw' });
    else {
      s = E.apply(s, { type: 'place', id: x.put[0], node: x.put[1] });
      if (x.more) { assert.equal(s.pending.kind, 'extra'); s = E.apply(s, { type: 'choose', id: x.more[0], node: x.more[1] }); assert.equal(s.players.red.medals, 3); }
      assert.equal(!!s.pending, !!x.use); if (x.use) s = E.apply(s, { type: 'choose', use: true });
    }
  }
  assert.equal(s.winner, 'red'); assert.equal(s.reason, 'hq'); assert.equal(did('retreat').length, 1);
});

console.log(`${passed} tests passed`);
void MAPS;
