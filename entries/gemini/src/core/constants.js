export const TILE = Object.freeze({
  WALL: '#',
  FLOOR: '.',
  PIT: '~',
  CRUMBLE: 'C',
  EXIT: 'O',
  PLATE_A: '1',
  PLATE_B: '2',
  SWITCH_A: 's',
  SWITCH_B: 't',
  CHRONO_SWITCH: 'k',
  DOOR_A: 'A',
  DOOR_B: 'B',
  DOOR_V: 'V',
  CHRONO_LOCK_DOOR: 'X',
});

export const CHANNEL_FOR_DOOR = Object.freeze({
  [TILE.DOOR_A]: 'A',
  [TILE.DOOR_B]: 'B',
  [TILE.DOOR_V]: 'V',
});

export const CHANNEL_FOR_TRIGGER = Object.freeze({
  [TILE.PLATE_A]: { channel: 'A', kind: 'plate' },
  [TILE.PLATE_B]: { channel: 'B', kind: 'plate' },
  [TILE.SWITCH_A]: { channel: 'A', kind: 'switch' },
  [TILE.SWITCH_B]: { channel: 'B', kind: 'switch' },
  [TILE.CHRONO_SWITCH]: { channel: 'V', kind: 'chrono_switch' },
});

export const ENERGY = Object.freeze({
  REWIND_STEP: 1,
  ANCHOR_SET: 0,
  ANCHOR_RECALL_MAX: 2,
  ECHO_SPAWN: 3,
  CRYSTAL_GAIN: 6,
});

export const MAX_HISTORY_STEPS = 600;

export const DIRS = Object.freeze({
  UP: Object.freeze({ dx: 0, dy: -1, name: 'up' }),
  DOWN: Object.freeze({ dx: 0, dy: 1, name: 'down' }),
  LEFT: Object.freeze({ dx: -1, dy: 0, name: 'left' }),
  RIGHT: Object.freeze({ dx: 1, dy: 0, name: 'right' }),
  WAIT: Object.freeze({ dx: 0, dy: 0, name: 'wait' }),
});

export function posKey(x, y) {
  return `${x},${y}`;
}

export function parsePosKey(key) {
  const [x, y] = key.split(',').map(Number);
  return { x, y };
}
