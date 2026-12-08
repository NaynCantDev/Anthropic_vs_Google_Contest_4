import test from 'node:test';
import assert from 'node:assert/strict';

import { ReverseFlowEngine } from '../src/core/engine.js';
import { LEVELS } from '../src/levels/levels.js';

/**
 * Executes a compact sequence of scripted commands on a ReverseFlowEngine:
 *   U / D / L / R / W : step up / down / left / right / wait
 *   Z                 : rewind 1 step
 *   Q                 : set temporal anchor
 *   F                 : recall temporal anchor
 *   E                 : spawn echo
 *   Prefix a number like "3R" or "4W" to repeat.
 */
function runScript(engine, script) {
  const tokens = script.trim().split(/\s+/);
  for (const raw of tokens) {
    const match = /^(\d*)([UDLRWZQFE])$/.exec(raw);
    assert.ok(match, `Invalid script token: ${raw}`);
    const count = match[1] ? Number(match[1]) : 1;
    const cmd = match[2];

    for (let i = 0; i < count; i += 1) {
      let res;
      if (cmd === 'U') res = engine.step(0, -1);
      else if (cmd === 'D') res = engine.step(0, 1);
      else if (cmd === 'L') res = engine.step(-1, 0);
      else if (cmd === 'R') res = engine.step(1, 0);
      else if (cmd === 'W') res = engine.step(0, 0);
      else if (cmd === 'Z') res = engine.rewindStep();
      else if (cmd === 'Q') res = engine.setAnchor();
      else if (cmd === 'F') res = engine.recallAnchor();
      else if (cmd === 'E') res = engine.spawnEcho();

      assert.equal(
        res.ok,
        true,
        `Level ${engine.level.id} failed at token "${raw}" (iter ${i + 1}/${count}, tick=${engine.state.tick}, pos=${engine.state.player.x},${engine.state.player.y}, energy=${engine.energy}): reason=${res.reason}`,
      );
    }
  }
}

/**
 * Breadth-First Search WITHOUT any time mechanics (no Z, Q, F, E)
 * to prove puzzle levels 2..8 genuinely require time manipulation!
 */
function isSolvableWithoutTimeMechanics(levelDef, maxStates = 6000) {
  const initial = new ReverseFlowEngine(levelDef);
  const visited = new Set();

  function stateSig(eng) {
    const nc = eng.state.normalCrates.map((c) => `${c.x},${c.y}`).join(';');
    const cc = eng.chrono.chronoCrates.map((c) => `${c.x},${c.y}`).join(';');
    const col = [...eng.state.collapsedTiles].sort().join(';');
    const np = [...eng.state.filledNormalPits].sort().join(';');
    const cb = [...eng.chrono.chronoBridges].sort().join(';');
    const ts = [...eng.state.toggleSwitches].sort().join(';');
    const cs = [...eng.chrono.chronoSwitches].sort().join(';');
    const ul = [...eng.chrono.unlockedChronoDoors].sort().join(';');
    return `${eng.state.player.x},${eng.state.player.y}|${nc}|${cc}|${col}|${np}|${cb}|${ts}|${cs}|${eng.chrono.keyCount}|${ul}`;
  }

  // BFS storing action sequences from scratch (clean and side-effect free)
  const queue = [''];
  visited.add(stateSig(initial));
  const dirs = [
    ['U', 0, -1],
    ['D', 0, 1],
    ['L', -1, 0],
    ['R', 1, 0],
  ];

  let explored = 0;
  while (queue.length > 0 && explored < maxStates) {
    const path = queue.shift();
    explored += 1;

    for (const [ch, dx, dy] of dirs) {
      const eng = new ReverseFlowEngine(levelDef);
      for (const stepCh of path) {
        if (stepCh === 'U') eng.step(0, -1);
        else if (stepCh === 'D') eng.step(0, 1);
        else if (stepCh === 'L') eng.step(-1, 0);
        else if (stepCh === 'R') eng.step(1, 0);
      }
      const res = eng.step(dx, dy);
      if (!res.ok) continue;
      if (eng.status === 'won') return true;
      if (eng.status !== 'playing') continue;
      const sig = stateSig(eng);
      if (!visited.has(sig)) {
        visited.add(sig);
        queue.push(path + ch);
      }
    }
  }
  return false;
}

const SOLUTIONS = {
  // Level 1: Push crate onto plate 1, flip switch t, reach exit O
  'level-1': '2R D U L 2D R U 2R D 3R U D 2R',

  // Level 2: Cross crumbling tile to Chrono-Switch k, rewind 5 steps back to (1,4), exit via V
  'level-2': '3D 3R D R 5Z 3U 4R D 5R',

  // Level 3: Stand on plate 1 (wait), stand on plate 2 (wait), spawn Echo, walk through A->airlock->B->O
  'level-3': '3R 2U 3W 4D 3W E 4R W 2R 4W 2R',

  // Level 4: Place Anchor in hub, grab Chrono-Switch k -> Recall, grab Chrono-Key * -> Recall, exit V->X->O
  'level-4': '2R D Q 3U 9R F 3D 9R F 9R',

  // Level 5: Enter vault via C, push Chrono-Crate m onto plate 1, rewind out, push normal crate b into pit, cross bridge, exit via A
  'level-5': '2D R 2D 3R 5Z 2U R D U L 2D 2R 2R U 5R',

  // Level 6: Push b1 onto plate 1, enter Room 2, push b2 onto plate 2a, set Anchor at (7,3), stand on plate 2b -> Echo -> exit B
  'level-6': 'U 2R D R D 3R U R D R U L D L Q 2R D 5W E 5R',

  // Level 7: Cross C, push Chrono-Crate m into pit (permanent Chrono-Bridge!), cross & set Anchor, record Echo to plate 1, exit A
  'level-7': '2D 3R 2R Q 2D 3R 5W E U 2R W 3R',

  // Level 8: Grab +6 crystal, push m into pit (Chrono-Bridge), set Anchor at (7,3), north C-run to k -> Recall,
  // south C-run to * -> Recall, record Echo to plate 2 -> Echo -> dash V -> X -> B -> O!
  'level-8': '2D 2R 2U 4R Q 2U 6L F 4D 6L F 2R 4D 7W E 6R 4D',
};

test('All 8 levels parse cleanly and have unique IDs', () => {
  assert.equal(LEVELS.length, 8);
  const ids = new Set(LEVELS.map((l) => l.id));
  assert.equal(ids.size, 8);
});

for (const levelDef of LEVELS) {
  test(`Playthrough verification: ${levelDef.id} (${levelDef.title}) is 100% solvable`, () => {
    const engine = new ReverseFlowEngine(levelDef);
    const script = SOLUTIONS[levelDef.id];
    assert.ok(script, `Missing solution script for ${levelDef.id}`);
    runScript(engine, script);
    assert.equal(engine.status, 'won', `Expected ${levelDef.id} to reach 'won' status`);
  });
}

test('Time-puzzle levels (Levels 2 through 8) CANNOT be solved without time mechanics', () => {
  for (const levelDef of LEVELS.slice(1)) {
    const solvableNormally = isSolvableWithoutTimeMechanics(levelDef);
    assert.equal(
      solvableNormally,
      false,
      `Level ${levelDef.id} (${levelDef.title}) was unexpectedly solvable without time mechanics!`,
    );
  }
});
