import { CHANNEL_FOR_DOOR, CHANNEL_FOR_TRIGGER, TILE, posKey } from './constants.js';

const ENTITY_CHARS = new Set(['@', 'b', 'm', '*', '+']);

/**
 * Parses a declarative level definition into normalized immutable LevelData.
 */
export function parseLevel(def) {
  if (!def || !Array.isArray(def.grid) || def.grid.length === 0) {
    throw new Error(`Level "${def?.id ?? 'unknown'}" has an invalid or empty grid.`);
  }

  const height = def.grid.length;
  const width = Math.max(...def.grid.map((row) => row.length));
  const tiles = [];

  let playerStart = null;
  let exitPos = null;
  const normalCrates = [];
  const chronoCrates = [];
  const keys = [];
  const crystals = [];
  const triggersByChannel = { A: [], B: [], V: [] };
  const doorsByChannel = { A: [], B: [], V: [] };
  const chronoLockDoors = [];

  let normalCrateSeq = 0;
  let chronoCrateSeq = 0;

  for (let y = 0; y < height; y += 1) {
    const rawRow = def.grid[y];
    const row = [];
    for (let x = 0; x < width; x += 1) {
      const ch = x < rawRow.length ? rawRow[x] : TILE.WALL;
      let baseTile = ch;

      if (ENTITY_CHARS.has(ch)) {
        baseTile = TILE.FLOOR;
        if (ch === '@') {
          if (playerStart) {
            throw new Error(`Level "${def.id}" defines multiple player starts.`);
          }
          playerStart = { x, y };
        } else if (ch === 'b') {
          normalCrates.push({ id: `b${normalCrateSeq++}`, x, y });
        } else if (ch === 'm') {
          chronoCrates.push({ id: `m${chronoCrateSeq++}`, x, y });
        } else if (ch === '*') {
          keys.push({ x, y, key: posKey(x, y) });
        } else if (ch === '+') {
          crystals.push({ x, y, key: posKey(x, y) });
        }
      }

      if (baseTile === TILE.EXIT) {
        if (exitPos) {
          throw new Error(`Level "${def.id}" defines multiple exits.`);
        }
        exitPos = { x, y };
      }

      const trig = CHANNEL_FOR_TRIGGER[baseTile];
      if (trig) {
        triggersByChannel[trig.channel].push({ x, y, kind: trig.kind, key: posKey(x, y) });
      }

      const doorChan = CHANNEL_FOR_DOOR[baseTile];
      if (doorChan) {
        doorsByChannel[doorChan].push({ x, y, channel: doorChan, key: posKey(x, y) });
      }

      if (baseTile === TILE.CHRONO_LOCK_DOOR) {
        chronoLockDoors.push({ x, y, key: posKey(x, y) });
      }

      row.push(baseTile);
    }
    tiles.push(row);
  }

  if (!playerStart) {
    throw new Error(`Level "${def.id}" is missing a player start (@).`);
  }
  if (!exitPos) {
    throw new Error(`Level "${def.id}" is missing an exit portal (O).`);
  }

  // Build visual conduit links between triggers and doors on the same channel.
  const conduits = [];
  for (const channel of ['A', 'B', 'V']) {
    for (const trig of triggersByChannel[channel]) {
      for (const door of doorsByChannel[channel]) {
        conduits.push({
          channel,
          from: { x: trig.x, y: trig.y },
          to: { x: door.x, y: door.y },
        });
      }
    }
  }

  return Object.freeze({
    id: def.id,
    index: def.index ?? 0,
    title: def.title,
    subtitle: def.subtitle || '',
    hint: def.hint || '',
    mechanicTag: def.mechanicTag || '',
    maxEnergy: def.maxEnergy ?? 20,
    parSteps: def.parSteps ?? null,
    width,
    height,
    tiles,
    playerStart,
    exitPos,
    normalCrates,
    chronoCrates,
    keys,
    crystals,
    triggersByChannel,
    doorsByChannel,
    chronoLockDoors,
    conduits,
  });
}
