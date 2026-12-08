import test from 'node:test';
import assert from 'node:assert/strict';

import { ReverseFlowEngine } from '../src/core/engine.js';
import { DIRS, ENERGY } from '../src/core/constants.js';

function makeEngine(grid, maxEnergy = 20) {
  return new ReverseFlowEngine({
    id: 'test-level',
    title: 'Test',
    maxEnergy,
    grid,
  });
}

test('Basic movement, wall blocking does not advance tick, and snapshot rewind restores exact state', () => {
  const engine = makeEngine([
    '#####',
    '#@.O#',
    '#####',
  ]);

  // Bump into wall left: should not advance tick or consume history
  const bump = engine.step(DIRS.LEFT.dx, DIRS.LEFT.dy);
  assert.equal(bump.ok, false);
  assert.equal(engine.state.tick, 0);
  assert.equal(engine.history.length, 1);

  // Move right to (2,1)
  const move = engine.step(DIRS.RIGHT.dx, DIRS.RIGHT.dy);
  assert.equal(move.ok, true);
  assert.equal(engine.state.tick, 1);
  assert.deepEqual({ x: engine.state.player.x, y: engine.state.player.y }, { x: 2, y: 1 });

  // Rewind 1 step back to (1,1)
  const rw = engine.rewindStep();
  assert.equal(rw.ok, true);
  assert.equal(engine.state.tick, 0);
  assert.deepEqual({ x: engine.state.player.x, y: engine.state.player.y }, { x: 1, y: 1 });
  assert.equal(engine.energy, 20 - ENERGY.REWIND_STEP);

  // Rewind at start fails cleanly
  const rw2 = engine.rewindStep();
  assert.equal(rw2.ok, false);
  assert.equal(rw2.reason, 'at_start');
});

test('Falling into a pit enters fallen state and rewind cleanly revives the player', () => {
  const engine = makeEngine([
    '#####',
    '#@~O#',
    '#####',
  ]);

  const fall = engine.step(1, 0);
  assert.equal(fall.ok, true);
  assert.equal(engine.status, 'fallen');
  assert.equal(engine.state.player.alive, false);

  // Cannot move while fallen
  const blocked = engine.step(1, 0);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'fallen');

  // Rewind revives player cleanly
  const rw = engine.rewindStep();
  assert.equal(rw.ok, true);
  assert.equal(engine.status, 'playing');
  assert.equal(engine.state.player.alive, true);
  assert.equal(engine.state.player.x, 1);
});

test('Crumbling floor collapses when stepped off and reforms on rewind, while Chrono-Switch persists', () => {
  const engine = makeEngine([
    '#######',
    '#@Ck.VO',
    '#######',
  ]);

  // Step onto C (2,1)
  assert.equal(engine.step(1, 0).ok, true);
  assert.equal(engine.state.collapsedTiles.has('2,1'), false);

  // Step onto k (3,1) -> C(2,1) collapses, Chrono-Switch k activates, Door V opens
  assert.equal(engine.step(1, 0).ok, true);
  assert.equal(engine.state.collapsedTiles.has('2,1'), true);
  assert.equal(engine.chrono.chronoSwitches.has('3,1'), true);
  assert.equal(engine.computeChannelStatus().V.open, true);

  // Rewind 2 steps back to start (1,1)
  assert.equal(engine.rewindStep().ok, true);
  assert.equal(engine.rewindStep().ok, true);
  assert.equal(engine.state.player.x, 1);
  // Crumbling floor reformed
  assert.equal(engine.state.collapsedTiles.has('2,1'), false);
  // Chrono-Switch and Door V stay active!
  assert.equal(engine.chrono.chronoSwitches.has('3,1'), true);
  assert.equal(engine.computeChannelStatus().V.open, true);
});

test('Chrono-Crate persists across rewind and prevents spatial paradox without corrupting state', () => {
  const engine = makeEngine([
    '#######',
    '#@.m.O#',
    '#######',
  ]);

  // Push chrono-crate from (3,1) to (4,1): player moves (1,1)->(2,1)->(3,1)
  assert.equal(engine.step(1, 0).ok, true); // player at (2,1)
  assert.equal(engine.step(1, 0).ok, true); // player at (3,1), m at (4,1)
  assert.deepEqual(engine.chrono.chronoCrates[0], { id: 'm0', x: 4, y: 1 });

  // Rewind 2 steps: player returns to (1,1), chrono-crate stays at (4,1)
  assert.equal(engine.rewindStep().ok, true);
  assert.equal(engine.rewindStep().ok, true);
  assert.equal(engine.state.player.x, 1);
  assert.deepEqual(engine.chrono.chronoCrates[0], { id: 'm0', x: 4, y: 1 });

  // Now deliberately engineer a spatial paradox: walk to (3,1), walk around crate (impossible in 1-row, use 2-row map)
  const pEngine = makeEngine([
    '######',
    '#@...#',
    '#..mO#',
    '######',
  ]);
  // Walk to (2,1)->(3,1)->(4,1) then down? Wait put player on (3,1) at t=2, then go around and push m(3,2) UP onto (3,1)!
  const p2 = makeEngine([
    '#######',
    '#@....#',
    '#..m..#',
    '#....O#',
    '#######',
  ]);
  // Visit (3,1) at tick 2
  assert.equal(p2.step(1, 0).ok, true); // (2,1) t=1
  assert.equal(p2.step(1, 0).ok, true); // (3,1) t=2  <-- player was here!
  assert.equal(p2.step(1, 0).ok, true); // (4,1) t=3
  assert.equal(p2.step(0, 1).ok, true); // (4,2) t=4
  assert.equal(p2.step(0, 1).ok, true); // (4,3) t=5
  assert.equal(p2.step(-1, 0).ok, true); // (3,3) t=6
  assert.equal(p2.step(0, -1).ok, true); // (3,2) t=7, pushes Chrono-Crate m onto (3,1)!
  assert.deepEqual(p2.chrono.chronoCrates[0], { id: 'm0', x: 3, y: 1 });

  // Rewind step-by-step back toward t=2: t=7->6->5->4->3 succeed, t=3->2 MUST trigger PARADOX!
  assert.equal(p2.rewindStep().ok, true); // t=6
  assert.equal(p2.rewindStep().ok, true); // t=5
  assert.equal(p2.rewindStep().ok, true); // t=4
  assert.equal(p2.rewindStep().ok, true); // t=3
  const energyBeforeParadox = p2.energy;
  const paradoxRes = p2.rewindStep(); // tries to put player at (3,1) where m sits!
  assert.equal(paradoxRes.ok, false);
  assert.equal(paradoxRes.reason, 'paradox');
  assert.equal(p2.energy, energyBeforeParadox); // 0 energy lost
  assert.equal(p2.state.tick, 3); // state untouched
  assert.equal(p2.state.player.x, 4); // no overlap!
  assert.equal(p2.stats.paradoxesBlocked, 1);
});

test('Temporal Anchor recall caps energy cost at 2 regardless of distance and preserves Chrono-Key', () => {
  const engine = makeEngine([
    '###########',
    '#@.......*#',
    '#X.O#######',
    '###########',
  ], 4);

  // Set anchor at (1,1) tick 0
  assert.equal(engine.setAnchor().ok, true);
  assert.equal(engine.energy, 4);

  // Walk 8 steps to collect Chrono-Key at (9,1)
  for (let i = 0; i < 8; i += 1) {
    assert.equal(engine.step(1, 0).ok, true);
  }
  assert.equal(engine.chrono.keyCount, 1);
  assert.equal(engine.state.tick, 8);

  // Manual rewind back 8 steps would fail due to energy=4 < 8
  assert.equal(engine.rewindToTick(0).reason, 'no_energy');

  // Anchor recall costs only 2 energy!
  const recall = engine.recallAnchor();
  assert.equal(recall.ok, true);
  assert.equal(recall.cost, ENERGY.ANCHOR_RECALL_MAX);
  assert.equal(engine.energy, 2);
  assert.equal(engine.state.tick, 0);
  assert.equal(engine.state.player.x, 1);
  assert.equal(engine.chrono.keyCount, 1); // Chrono-Key preserved!

  // Unlock Door X and reach Exit O
  assert.equal(engine.step(0, 1).ok, true); // (1,2) unlocks X
  assert.equal(engine.step(1, 0).ok, true); // (2,2)
  assert.equal(engine.step(1, 0).ok, true); // (3,2) Exit O!
  assert.equal(engine.status, 'won');
});

test('Echo replays recorded moves, holds pressure plates, and rewinds in lockstep with player', () => {
  const engine = makeEngine([
    '#########',
    '#...1...#',
    '#@...A.O#',
    '#########',
  ]);

  // Record: go up-right to plate 1 (4,1) and wait 3 ticks
  assert.equal(engine.step(1, 0).ok, true); // (2,2)
  assert.equal(engine.step(1, 0).ok, true); // (3,2)
  assert.equal(engine.step(1, 0).ok, true); // (4,2)
  assert.equal(engine.step(0, -1).ok, true); // (4,1) plate 1
  assert.equal(engine.step(0, 0).ok, true); // wait
  assert.equal(engine.step(0, 0).ok, true); // wait
  assert.equal(engine.step(0, 0).ok, true); // wait

  // Spawn echo (costs 3 energy)
  const sp = engine.spawnEcho();
  assert.equal(sp.ok, true);
  assert.equal(engine.state.tick, 0);
  assert.equal(engine.state.echo.active, true);
  assert.equal(engine.state.echo.tape.length, 7);

  // Walk player toward Door A while Echo mirrors past actions onto Plate 1
  assert.equal(engine.step(1, 0).ok, true); // t=1 player (2,2), echo (2,2)
  assert.equal(engine.step(1, 0).ok, true); // t=2 player (3,2), echo (3,2)
  assert.equal(engine.step(1, 0).ok, true); // t=3 player (4,2), echo (4,2)
  // On t=4, Echo steps onto (4,1) Plate 1 opening Door A(5,2), so Player can step straight onto A(5,2)!
  assert.equal(engine.step(1, 0).ok, true); // t=4 player (5,2), echo (4,1)
  assert.equal(engine.state.echo.x, 4);
  assert.equal(engine.state.echo.y, 1);

  // Test rewinding 1 step while Echo is active: Echo must also step back to (4,2)!
  assert.equal(engine.rewindStep().ok, true);
  assert.equal(engine.state.tick, 3);
  assert.equal(engine.state.player.x, 4);
  assert.equal(engine.state.echo.x, 4);
  assert.equal(engine.state.echo.y, 2);

  // Step forward through Door A to Exit O!
  assert.equal(engine.step(1, 0).ok, true); // t=4 (5,2) A
  assert.equal(engine.step(1, 0).ok, true); // t=5 (6,2)
  assert.equal(engine.step(1, 0).ok, true); // t=6 (7,2) O!
  assert.equal(engine.status, 'won');
});

test('Chrono Crystal cannot be infinitely farmed by rewinding', () => {
  const engine = makeEngine([
    '#####',
    '#@+O#',
    '#####',
  ], 5);

  assert.equal(engine.step(1, 0).ok, true); // collects + (+6 -> 11)
  assert.equal(engine.energy, 11);

  assert.equal(engine.rewindStep().ok, true); // costs 1 -> 10
  assert.equal(engine.energy, 10);

  // Step onto (2,1) again: crystal already absorbed, no extra energy!
  assert.equal(engine.step(1, 0).ok, true);
  assert.equal(engine.energy, 10);
});

test('History buffer respects bounded max capacity without breaking tick lookups', () => {
  const engine = new ReverseFlowEngine(
    {
      id: 'cap-test',
      title: 'Cap',
      maxEnergy: 50,
      grid: [
        '#####',
        '#@.O#',
        '#####',
      ],
    },
    { maxHistory: 5 },
  );

  for (let i = 0; i < 8; i += 1) {
    assert.equal(engine.step(0, 0).ok, true);
  }
  assert.equal(engine.state.tick, 8);
  assert.equal(engine.history.length, 6); // maxHistory + 1 snapshots
  assert.equal(engine.history.oldestTick, 3);

  // Rewind 5 times reaches oldestTick=3 cleanly
  for (let i = 0; i < 5; i += 1) {
    assert.equal(engine.rewindStep().ok, true);
  }
  assert.equal(engine.state.tick, 3);
  assert.equal(engine.rewindStep().reason, 'at_start');
});

test('Echo can push a normal crate onto a pressure plate to open a door for the player', () => {
  const engine = makeEngine([
    '########',
    '#@b1...#',
    '#....AO#',
    '########',
  ]);

  // Timeline 1: push crate b from (2,1) onto plate 1 at (3,1)
  assert.equal(engine.step(1, 0).ok, true);
  assert.equal(engine.computeChannelStatus().A.open, true);

  // Spawn Echo: crate resets to (2,1), Echo replays pushing it onto (3,1)!
  assert.equal(engine.spawnEcho().ok, true);
  assert.equal(engine.computeChannelStatus().A.open, false);

  // Player walks down instead of pushing; Echo pushes crate onto plate 1 at tick 1!
  assert.equal(engine.step(0, 1).ok, true);
  assert.equal(engine.computeChannelStatus().A.open, true);

  // Player walks through open Door A to Exit O!
  assert.equal(engine.step(1, 0).ok, true);
  assert.equal(engine.step(1, 0).ok, true);
  assert.equal(engine.step(1, 0).ok, true);
  assert.equal(engine.step(1, 0).ok, true); // Door A
  assert.equal(engine.step(1, 0).ok, true); // Exit O
  assert.equal(engine.status, 'won');
});

test('Rewinding earlier than Temporal Anchor clears the Anchor cleanly', () => {
  const engine = makeEngine([
    '######',
    '#@..O#',
    '######',
  ]);

  assert.equal(engine.step(1, 0).ok, true); // t=1
  assert.equal(engine.setAnchor().ok, true);
  assert.equal(engine.anchor.tick, 1);

  assert.equal(engine.step(1, 0).ok, true); // t=2
  assert.equal(engine.rewindStep().ok, true); // t=1 -> Anchor still exists
  assert.equal(engine.anchor.tick, 1);

  assert.equal(engine.rewindStep().ok, true); // t=0 < anchor.tick -> Anchor cleared
  assert.equal(engine.anchor, null);
});

test('Door closing while player stands inside triggers fallen door state and rewind revives cleanly', () => {
  const engine = makeEngine([
    '########',
    '#..1...#',
    '#@..A.O#',
    '########',
  ]);

  // Record Echo stepping onto Plate 1 at t=3, then stepping OFF at t=4!
  assert.equal(engine.step(1, 0).ok, true); // t=1 (2,2)
  assert.equal(engine.step(1, 0).ok, true); // t=2 (3,2)
  assert.equal(engine.step(0, -1).ok, true); // t=3 (3,1) Plate 1
  assert.equal(engine.step(0, 1).ok, true); // t=4 (3,2) leaves Plate 1!
  assert.equal(engine.spawnEcho().ok, true);

  // Player walks to Door A(4,2) at t=3 when Echo hits Plate 1, then WAITS inside doorway at t=4!
  assert.equal(engine.step(1, 0).ok, true); // t=1 (2,2)
  assert.equal(engine.step(1, 0).ok, true); // t=2 (3,2)
  assert.equal(engine.step(1, 0).ok, true); // t=3 (4,2) inside open Door A
  assert.equal(engine.step(0, 0).ok, true); // t=4 Echo leaves Plate 1 -> Door A slams shut on player!
  assert.equal(engine.status, 'fallen');
  assert.equal(engine.state.player.failReason, 'door');

  // Rewind 1 step restores player safely
  assert.equal(engine.rewindStep().ok, true);
  assert.equal(engine.status, 'playing');
  assert.equal(engine.state.player.alive, true);
});
