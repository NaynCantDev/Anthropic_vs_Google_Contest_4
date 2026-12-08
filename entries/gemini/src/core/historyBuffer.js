import { MAX_HISTORY_STEPS } from './constants.js';

/**
 * Deterministic bounded snapshot buffer for time history.
 * Preserves global tick numbers even if older snapshots roll off beyond capacity.
 */
export class HistoryBuffer {
  constructor(maxCapacity = MAX_HISTORY_STEPS) {
    this.maxCapacity = maxCapacity;
    this.snapshots = [];
  }

  clear() {
    this.snapshots = [];
  }

  get length() {
    return this.snapshots.length;
  }

  get oldestTick() {
    return this.snapshots.length > 0 ? this.snapshots[0].tick : 0;
  }

  get latestTick() {
    return this.snapshots.length > 0 ? this.snapshots[this.snapshots.length - 1].tick : 0;
  }

  push(snapshot) {
    this.snapshots.push(cloneSnapshot(snapshot));
    if (this.snapshots.length > this.maxCapacity + 1) {
      this.snapshots.shift();
    }
  }

  current() {
    if (this.snapshots.length === 0) return null;
    return cloneSnapshot(this.snapshots[this.snapshots.length - 1]);
  }

  peekCurrent() {
    return this.snapshots.length > 0 ? this.snapshots[this.snapshots.length - 1] : null;
  }

  getByTick(tick) {
    const idx = this.indexOfTick(tick);
    if (idx === -1) return null;
    return cloneSnapshot(this.snapshots[idx]);
  }

  indexOfTick(tick) {
    if (this.snapshots.length === 0) return -1;
    const baseTick = this.snapshots[0].tick;
    const idx = tick - baseTick;
    if (idx < 0 || idx >= this.snapshots.length) return -1;
    return idx;
  }

  pop() {
    if (this.snapshots.length <= 1) return null;
    this.snapshots.pop();
    return this.current();
  }

  truncateToTick(tick) {
    const idx = this.indexOfTick(tick);
    if (idx === -1) return null;
    this.snapshots.length = idx + 1;
    return this.current();
  }

  /**
   * Returns slices of snapshots from [fromTick .. toTick] inclusive.
   */
  sliceTicks(fromTick, toTick) {
    const startIdx = this.indexOfTick(fromTick);
    const endIdx = this.indexOfTick(toTick);
    if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) return [];
    return this.snapshots.slice(startIdx, endIdx + 1).map(cloneSnapshot);
  }

  allSnapshots() {
    return this.snapshots;
  }
}

export function cloneSnapshot(snap) {
  return {
    tick: snap.tick,
    player: { ...snap.player },
    normalCrates: snap.normalCrates.map((c) => ({ ...c })),
    collapsedTiles: [...snap.collapsedTiles],
    filledNormalPits: [...snap.filledNormalPits],
    toggleSwitches: [...snap.toggleSwitches],
    actionFromPrev: snap.actionFromPrev ? { ...snap.actionFromPrev } : null,
    echo: snap.echo
      ? {
          active: snap.echo.active,
          x: snap.echo.x,
          y: snap.echo.y,
          facing: snap.echo.facing,
          stepIndex: snap.echo.stepIndex,
          alive: snap.echo.alive,
          finished: snap.echo.finished,
          originTick: snap.echo.originTick,
          tape: snap.echo.tape.map((a) => ({ ...a })),
          previewPath: snap.echo.previewPath.map((p) => ({ ...p })),
        }
      : null,
  };
}
