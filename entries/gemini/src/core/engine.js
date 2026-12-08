import {
  CHANNEL_FOR_DOOR,
  ENERGY,
  MAX_HISTORY_STEPS,
  TILE,
  posKey,
} from './constants.js';
import { HistoryBuffer } from './historyBuffer.js';
import { parseLevel } from './levelParser.js';

function dirToFacing(dx, dy, fallback = 'right') {
  if (dx > 0) return 'right';
  if (dx < 0) return 'left';
  if (dy < 0) return 'up';
  if (dy > 0) return 'down';
  return fallback;
}

function cloneEcho(echo) {
  if (!echo) return null;
  return {
    active: echo.active,
    x: echo.x,
    y: echo.y,
    facing: echo.facing,
    stepIndex: echo.stepIndex,
    alive: echo.alive,
    finished: echo.finished,
    originTick: echo.originTick,
    tape: echo.tape.map((a) => ({ ...a })),
    previewPath: echo.previewPath.map((p) => ({ ...p })),
  };
}

/**
 * Pure deterministic simulation & time-manipulation engine for Reverse Flow.
 * Zero browser/DOM dependencies: runs identically in Browser and Node.js tests.
 */
export class ReverseFlowEngine {
  constructor(levelDef, options = {}) {
    this.levelDef = levelDef;
    this.level = parseLevel(levelDef);
    this.maxHistory = options.maxHistory ?? MAX_HISTORY_STEPS;
    this.history = new HistoryBuffer(this.maxHistory);
    this.reset();
  }

  reset() {
    this.history.clear();

    this.chrono = {
      chronoCrates: this.level.chronoCrates.map((c) => ({ ...c })),
      chronoBridges: new Set(),
      chronoSwitches: new Set(),
      collectedKeys: new Set(),
      keyCount: 0,
      unlockedChronoDoors: new Set(),
      absorbedCrystals: new Set(),
    };

    this.energy = this.level.maxEnergy;
    this.maxEnergy = this.level.maxEnergy;
    this.anchor = null;
    this.status = 'playing'; // 'playing' | 'fallen' | 'won'
    this.stats = {
      totalStepsTaken: 0,
      rewindsUsed: 0,
      anchorRecallsUsed: 0,
      echoesSpawned: 0,
      paradoxesBlocked: 0,
    };

    this.state = {
      tick: 0,
      player: {
        x: this.level.playerStart.x,
        y: this.level.playerStart.y,
        facing: 'right',
        alive: true,
        failReason: null,
      },
      normalCrates: this.level.normalCrates.map((c) => ({ ...c })),
      collapsedTiles: new Set(),
      filledNormalPits: new Set(),
      toggleSwitches: new Set(),
      actionFromPrev: null,
      echo: null,
    };

    this.history.push(this._serializeCurrentState());
    return this.getRenderState();
  }

  _serializeCurrentState() {
    return {
      tick: this.state.tick,
      player: { ...this.state.player },
      normalCrates: this.state.normalCrates.map((c) => ({ ...c })),
      collapsedTiles: [...this.state.collapsedTiles],
      filledNormalPits: [...this.state.filledNormalPits],
      toggleSwitches: [...this.state.toggleSwitches],
      actionFromPrev: this.state.actionFromPrev ? { ...this.state.actionFromPrev } : null,
      echo: cloneEcho(this.state.echo),
    };
  }

  _hydrateState(snap) {
    this.state = {
      tick: snap.tick,
      player: { ...snap.player },
      normalCrates: snap.normalCrates.map((c) => ({ ...c })),
      collapsedTiles: new Set(snap.collapsedTiles),
      filledNormalPits: new Set(snap.filledNormalPits),
      toggleSwitches: new Set(snap.toggleSwitches),
      actionFromPrev: snap.actionFromPrev ? { ...snap.actionFromPrev } : null,
      echo: cloneEcho(snap.echo),
    };
  }

  _inBounds(x, y) {
    return x >= 0 && y >= 0 && x < this.level.width && y < this.level.height;
  }

  _tileAt(x, y) {
    if (!this._inBounds(x, y)) return TILE.WALL;
    return this.level.tiles[y][x];
  }

  _isPitNow(x, y, state = this.state, chrono = this.chrono) {
    const key = posKey(x, y);
    if (chrono.chronoBridges.has(key) || state.filledNormalPits.has(key)) {
      return false;
    }
    const base = this._tileAt(x, y);
    if (base === TILE.PIT) return true;
    if (base === TILE.CRUMBLE && state.collapsedTiles.has(key)) return true;
    return false;
  }

  _findCrateAt(x, y, state = this.state, chrono = this.chrono) {
    const normalIdx = state.normalCrates.findIndex((c) => c.x === x && c.y === y);
    if (normalIdx !== -1) {
      return { kind: 'normal', index: normalIdx, crate: state.normalCrates[normalIdx] };
    }
    const chronoIdx = chrono.chronoCrates.findIndex((c) => c.x === x && c.y === y);
    if (chronoIdx !== -1) {
      return { kind: 'chrono', index: chronoIdx, crate: chrono.chronoCrates[chronoIdx] };
    }
    return null;
  }

  computeChannelStatus(state = this.state, chrono = this.chrono) {
    const result = {};
    for (const channel of ['A', 'B', 'V']) {
      const triggers = this.level.triggersByChannel[channel];
      let activeCount = 0;

      for (const trig of triggers) {
        if (trig.kind === 'plate') {
          const occupiedByPlayer =
            state.player.alive && state.player.x === trig.x && state.player.y === trig.y;
          const occupiedByEcho =
            Boolean(
              state.echo &&
                state.echo.active &&
                state.echo.alive &&
                !state.echo.finished &&
                state.echo.x === trig.x &&
                state.echo.y === trig.y,
            );
          const occupiedByCrate = Boolean(this._findCrateAt(trig.x, trig.y, state, chrono));
          if (occupiedByPlayer || occupiedByEcho || occupiedByCrate) {
            activeCount += 1;
          }
        } else if (trig.kind === 'switch') {
          if (state.toggleSwitches.has(trig.key)) {
            activeCount += 1;
          }
        } else if (trig.kind === 'chrono_switch') {
          if (chrono.chronoSwitches.has(trig.key)) {
            activeCount += 1;
          }
        }
      }

      result[channel] = {
        activeCount,
        totalCount: triggers.length,
        open: triggers.length > 0 && activeCount === triggers.length,
      };
    }
    return result;
  }

  _isDoorOpenAt(x, y, channels, state = this.state, chrono = this.chrono) {
    const base = this._tileAt(x, y);
    if (base === TILE.CHRONO_LOCK_DOOR) {
      return chrono.unlockedChronoDoors.has(posKey(x, y));
    }
    const chan = CHANNEL_FOR_DOOR[base];
    if (!chan) return true;
    // A crate physically sitting inside a doorway keeps that tile propped open.
    if (this._findCrateAt(x, y, state, chrono)) return true;
    return Boolean(channels[chan] && channels[chan].open);
  }

  _canPushCrateInto(x, y, channels, state, chrono, blockerPos = null) {
    if (!this._inBounds(x, y)) return false;
    const base = this._tileAt(x, y);
    if (base === TILE.WALL || base === TILE.EXIT) return false;
    if (base === TILE.CHRONO_LOCK_DOOR && !chrono.unlockedChronoDoors.has(posKey(x, y))) {
      return false;
    }
    const chan = CHANNEL_FOR_DOOR[base];
    if (chan && !this._isDoorOpenAt(x, y, channels, state, chrono)) {
      return false;
    }
    if (this._findCrateAt(x, y, state, chrono)) return false;
    if (blockerPos && blockerPos.x === x && blockerPos.y === y) return false;
    return true;
  }

  _pushCrate(crateHit, destX, destY, state, chrono, events) {
    const destIsPit = this._isPitNow(destX, destY, state, chrono);
    const destKey = posKey(destX, destY);

    if (destIsPit) {
      if (crateHit.kind === 'normal') {
        state.normalCrates.splice(crateHit.index, 1);
        state.filledNormalPits.add(destKey);
        state.collapsedTiles.delete(destKey);
        events.push({ type: 'bridge_pit', x: destX, y: destY, chrono: false });
      } else {
        chrono.chronoCrates.splice(crateHit.index, 1);
        chrono.chronoBridges.add(destKey);
        state.collapsedTiles.delete(destKey);
        events.push({ type: 'bridge_pit', x: destX, y: destY, chrono: true });
      }
    } else {
      crateHit.crate.x = destX;
      crateHit.crate.y = destY;
      events.push({ type: 'push_crate', x: destX, y: destY, chrono: crateHit.kind === 'chrono' });
    }
  }

  _cloneWorkingState() {
    return {
      state: {
        tick: this.state.tick,
        player: { ...this.state.player },
        normalCrates: this.state.normalCrates.map((c) => ({ ...c })),
        collapsedTiles: new Set(this.state.collapsedTiles),
        filledNormalPits: new Set(this.state.filledNormalPits),
        toggleSwitches: new Set(this.state.toggleSwitches),
        actionFromPrev: this.state.actionFromPrev ? { ...this.state.actionFromPrev } : null,
        echo: cloneEcho(this.state.echo),
      },
      chrono: {
        chronoCrates: this.chrono.chronoCrates.map((c) => ({ ...c })),
        chronoBridges: new Set(this.chrono.chronoBridges),
        chronoSwitches: new Set(this.chrono.chronoSwitches),
        collectedKeys: new Set(this.chrono.collectedKeys),
        keyCount: this.chrono.keyCount,
        unlockedChronoDoors: new Set(this.chrono.unlockedChronoDoors),
        absorbedCrystals: new Set(this.chrono.absorbedCrystals),
      },
    };
  }

  /**
   * Advances simulation by 1 deterministic step.
   * Pass (0, 0) to Wait 1 beat (letting Echo act while Player stands still).
   */
  step(dx, dy) {
    if (this.status !== 'playing') {
      return { ok: false, reason: this.status, events: [] };
    }

    const ndx = Math.sign(dx);
    const ndy = Math.sign(dy);
    if (ndx !== 0 && ndy !== 0) {
      return { ok: false, reason: 'invalid_direction', events: [] };
    }

    const events = [];
    const channelsBefore = this.computeChannelStatus(this.state, this.chrono);

    // Work on a tentative clone so a blocked player bump never mutates Echo or world state.
    const work = this._cloneWorkingState();
    const wState = work.state;
    const wChrono = work.chrono;

    // 1. Advance Echo (if active)
    if (wState.echo && wState.echo.active && wState.echo.alive && !wState.echo.finished) {
      const echo = wState.echo;
      if (echo.stepIndex >= echo.tape.length) {
        echo.finished = true;
        events.push({ type: 'echo_fade', x: echo.x, y: echo.y });
      } else {
        const act = echo.tape[echo.stepIndex];
        echo.stepIndex += 1;
        if (act.dx !== 0 || act.dy !== 0) {
          echo.facing = dirToFacing(act.dx, act.dy, echo.facing);
          const enx = echo.x + act.dx;
          const eny = echo.y + act.dy;
          const curChannels = this.computeChannelStatus(wState, wChrono);
          const targetBase = this._tileAt(enx, eny);

          let echoCanEnter = this._inBounds(enx, eny) && targetBase !== TILE.WALL;
          if (echoCanEnter && targetBase === TILE.CHRONO_LOCK_DOOR) {
            echoCanEnter = wChrono.unlockedChronoDoors.has(posKey(enx, eny));
          }
          if (echoCanEnter && CHANNEL_FOR_DOOR[targetBase]) {
            echoCanEnter = this._isDoorOpenAt(enx, eny, curChannels, wState, wChrono);
          }

          if (echoCanEnter) {
            const crateHit = this._findCrateAt(enx, eny, wState, wChrono);
            if (crateHit) {
              const bx = enx + act.dx;
              const by = eny + act.dy;
              if (
                this._canPushCrateInto(bx, by, curChannels, wState, wChrono, wState.player)
              ) {
                this._pushCrate(crateHit, bx, by, wState, wChrono, events);
              } else {
                echoCanEnter = false;
              }
            }
          }

          if (echoCanEnter) {
            const prevEx = echo.x;
            const prevEy = echo.y;
            echo.x = enx;
            echo.y = eny;

            const prevKey = posKey(prevEx, prevEy);
            if (
              this._tileAt(prevEx, prevEy) === TILE.CRUMBLE &&
              !wState.collapsedTiles.has(prevKey) &&
              !wState.filledNormalPits.has(prevKey) &&
              !wChrono.chronoBridges.has(prevKey)
            ) {
              wState.collapsedTiles.add(prevKey);
              events.push({ type: 'crumble', x: prevEx, y: prevEy });
            }

            if (this._isPitNow(enx, eny, wState, wChrono)) {
              echo.alive = false;
              events.push({ type: 'echo_fall', x: enx, y: eny });
            } else {
              const eTile = this._tileAt(enx, eny);
              const eKey = posKey(enx, eny);
              if (
                (eTile === TILE.SWITCH_A || eTile === TILE.SWITCH_B) &&
                !wState.toggleSwitches.has(eKey)
              ) {
                wState.toggleSwitches.add(eKey);
                events.push({
                  type: 'switch',
                  channel: eTile === TILE.SWITCH_A ? 'A' : 'B',
                  x: enx,
                  y: eny,
                });
              } else if (
                eTile === TILE.CHRONO_SWITCH &&
                !wChrono.chronoSwitches.has(eKey)
              ) {
                wChrono.chronoSwitches.add(eKey);
                events.push({ type: 'chrono_switch', x: enx, y: eny });
              }
            }
          }
        }
      }
    }

    // Recompute doors after Echo's move so Player can immediately walk through an Echo-opened door.
    const channelsMid = this.computeChannelStatus(wState, wChrono);

    // 2. Validate & execute Player's action
    const isWait = ndx === 0 && ndy === 0;
    if (!isWait) {
      wState.player.facing = dirToFacing(ndx, ndy, wState.player.facing);
      const nx = wState.player.x + ndx;
      const ny = wState.player.y + ndy;

      if (!this._inBounds(nx, ny)) {
        return { ok: false, reason: 'blocked', events: [{ type: 'bump', x: nx, y: ny }] };
      }

      const targetBase = this._tileAt(nx, ny);
      if (targetBase === TILE.WALL) {
        return { ok: false, reason: 'blocked', events: [{ type: 'bump', x: nx, y: ny }] };
      }

      if (targetBase === TILE.CHRONO_LOCK_DOOR) {
        const doorKey = posKey(nx, ny);
        if (!wChrono.unlockedChronoDoors.has(doorKey)) {
          if (wChrono.keyCount > 0) {
            wChrono.unlockedChronoDoors.add(doorKey);
            wChrono.keyCount -= 1;
            events.push({ type: 'unlock_door', x: nx, y: ny });
          } else {
            return {
              ok: false,
              reason: 'locked_door',
              events: [{ type: 'locked_bump', x: nx, y: ny }],
            };
          }
        }
      } else if (CHANNEL_FOR_DOOR[targetBase]) {
        if (!this._isDoorOpenAt(nx, ny, channelsMid, wState, wChrono)) {
          return {
            ok: false,
            reason: 'closed_door',
            events: [{ type: 'bump', x: nx, y: ny }],
          };
        }
      }

      const crateHit = this._findCrateAt(nx, ny, wState, wChrono);
      if (crateHit) {
        const bx = nx + ndx;
        const by = ny + ndy;
        const echoBlocker =
          wState.echo && wState.echo.active && wState.echo.alive && !wState.echo.finished
            ? { x: wState.echo.x, y: wState.echo.y }
            : null;
        if (!this._canPushCrateInto(bx, by, channelsMid, wState, wChrono, echoBlocker)) {
          return { ok: false, reason: 'blocked', events: [{ type: 'bump', x: nx, y: ny }] };
        }
        this._pushCrate(crateHit, bx, by, wState, wChrono, events);
      }

      const prevPx = wState.player.x;
      const prevPy = wState.player.y;
      wState.player.x = nx;
      wState.player.y = ny;
      events.push({ type: 'step', x: nx, y: ny });

      const prevKey = posKey(prevPx, prevPy);
      if (
        this._tileAt(prevPx, prevPy) === TILE.CRUMBLE &&
        !wState.collapsedTiles.has(prevKey) &&
        !wState.filledNormalPits.has(prevKey) &&
        !wChrono.chronoBridges.has(prevKey)
      ) {
        wState.collapsedTiles.add(prevKey);
        events.push({ type: 'crumble', x: prevPx, y: prevPy });
      }
    } else {
      events.push({ type: 'wait', x: wState.player.x, y: wState.player.y });
    }

    // 3. Post-move tile effects for Player
    const px = wState.player.x;
    const py = wState.player.y;
    const pKey = posKey(px, py);
    const pTile = this._tileAt(px, py);
    let nextStatus = 'playing';
    let energyBonus = 0;

    if (this._isPitNow(px, py, wState, wChrono)) {
      wState.player.alive = false;
      wState.player.failReason = 'pit';
      nextStatus = 'fallen';
      events.push({ type: 'fall', x: px, y: py, reason: 'pit' });
    } else {
      if ((pTile === TILE.SWITCH_A || pTile === TILE.SWITCH_B) && !wState.toggleSwitches.has(pKey)) {
        wState.toggleSwitches.add(pKey);
        events.push({
          type: 'switch',
          channel: pTile === TILE.SWITCH_A ? 'A' : 'B',
          x: px,
          y: py,
        });
      } else if (pTile === TILE.CHRONO_SWITCH && !wChrono.chronoSwitches.has(pKey)) {
        wChrono.chronoSwitches.add(pKey);
        events.push({ type: 'chrono_switch', x: px, y: py });
      }

      const keyObj = this.level.keys.find((k) => k.key === pKey);
      if (keyObj && !wChrono.collectedKeys.has(pKey)) {
        wChrono.collectedKeys.add(pKey);
        wChrono.keyCount += 1;
        events.push({ type: 'collect_key', x: px, y: py });
      }

      const crystalObj = this.level.crystals.find((c) => c.key === pKey);
      if (crystalObj && !wChrono.absorbedCrystals.has(pKey)) {
        wChrono.absorbedCrystals.add(pKey);
        energyBonus += ENERGY.CRYSTAL_GAIN;
        events.push({ type: 'collect_crystal', x: px, y: py, amount: ENERGY.CRYSTAL_GAIN });
      }
    }

    // 4. Final door evaluation & door-closure safety check
    const channelsAfter = this.computeChannelStatus(wState, wChrono);
    for (const ch of ['A', 'B', 'V']) {
      if (channelsBefore[ch].open !== channelsAfter[ch].open) {
        events.push({
          type: channelsAfter[ch].open ? 'door_open' : 'door_close',
          channel: ch,
        });
      }
    }

    if (wState.player.alive && CHANNEL_FOR_DOOR[pTile]) {
      if (!this._isDoorOpenAt(px, py, channelsAfter, wState, wChrono)) {
        wState.player.alive = false;
        wState.player.failReason = 'door';
        nextStatus = 'fallen';
        events.push({ type: 'fall', x: px, y: py, reason: 'door' });
      }
    }

    if (
      wState.echo &&
      wState.echo.active &&
      wState.echo.alive &&
      !wState.echo.finished
    ) {
      const eTile = this._tileAt(wState.echo.x, wState.echo.y);
      if (
        CHANNEL_FOR_DOOR[eTile] &&
        !this._isDoorOpenAt(wState.echo.x, wState.echo.y, channelsAfter, wState, wChrono)
      ) {
        wState.echo.alive = false;
        events.push({ type: 'echo_fall', x: wState.echo.x, y: wState.echo.y });
      }
    }

    // 5. Victory check
    if (wState.player.alive && pTile === TILE.EXIT) {
      nextStatus = 'won';
      events.push({ type: 'win', x: px, y: py });
    }

    // Commit tentative state!
    wState.tick += 1;
    wState.actionFromPrev = { dx: ndx, dy: ndy };
    this.state = wState;
    this.chrono = wChrono;
    this.status = nextStatus;
    if (energyBonus > 0) {
      this.energy += energyBonus;
      this.maxEnergy = Math.max(this.maxEnergy, this.energy);
    }
    this.stats.totalStepsTaken += 1;
    this.history.push(this._serializeCurrentState());

    return { ok: true, tick: this.state.tick, status: this.status, events };
  }

  _checkParadox(targetSnap) {
    for (const cc of this.chrono.chronoCrates) {
      if (cc.x === targetSnap.player.x && cc.y === targetSnap.player.y) {
        return {
          hasParadox: true,
          x: cc.x,
          y: cc.y,
          reason: 'Nghịch lý không gian: Hộp Khóa Thời Gian đang chiếm vị trí quá khứ!',
        };
      }
      for (const nc of targetSnap.normalCrates) {
        if (cc.x === nc.x && cc.y === nc.y) {
          return {
            hasParadox: true,
            x: cc.x,
            y: cc.y,
            reason: 'Nghịch lý không gian: Hộp Khóa Thời Gian trùng vị trí hộp thường!',
          };
        }
      }
    }
    return { hasParadox: false };
  }

  rewindStep() {
    if (this.status === 'won') {
      return { ok: false, reason: 'already_won', events: [] };
    }
    if (this.history.length <= 1) {
      return { ok: false, reason: 'at_start', events: [] };
    }
    if (this.energy < ENERGY.REWIND_STEP) {
      return {
        ok: false,
        reason: 'no_energy',
        needed: ENERGY.REWIND_STEP,
        events: [{ type: 'no_energy' }],
      };
    }

    const fromTick = this.state.tick;
    const targetSnap = this.history.getByTick(fromTick - 1);
    if (!targetSnap) {
      return { ok: false, reason: 'at_start', events: [] };
    }

    const paradox = this._checkParadox(targetSnap);
    if (paradox.hasParadox) {
      this.stats.paradoxesBlocked += 1;
      return {
        ok: false,
        reason: 'paradox',
        paradox,
        events: [{ type: 'paradox', x: paradox.x, y: paradox.y, message: paradox.reason }],
      };
    }

    this.history.pop();
    this._hydrateState(targetSnap);
    this.energy -= ENERGY.REWIND_STEP;
    this.stats.rewindsUsed += 1;
    this.status = this.state.player.alive ? 'playing' : 'fallen';

    if (this.anchor && this.state.tick < this.anchor.tick) {
      this.anchor = null;
    }

    return {
      ok: true,
      fromTick,
      toTick: this.state.tick,
      cost: ENERGY.REWIND_STEP,
      events: [{ type: 'rewind', fromTick, toTick: this.state.tick }],
    };
  }

  rewindToTick(targetTick) {
    if (this.status === 'won') {
      return { ok: false, reason: 'already_won', events: [] };
    }
    if (targetTick >= this.state.tick || targetTick < this.history.oldestTick) {
      return { ok: false, reason: 'invalid_tick', events: [] };
    }

    const steps = this.state.tick - targetTick;
    const cost = steps * ENERGY.REWIND_STEP;
    if (this.energy < cost) {
      return {
        ok: false,
        reason: 'no_energy',
        needed: cost,
        events: [{ type: 'no_energy', needed: cost }],
      };
    }

    const targetSnap = this.history.getByTick(targetTick);
    if (!targetSnap) {
      return { ok: false, reason: 'invalid_tick', events: [] };
    }

    const paradox = this._checkParadox(targetSnap);
    if (paradox.hasParadox) {
      this.stats.paradoxesBlocked += 1;
      return {
        ok: false,
        reason: 'paradox',
        paradox,
        events: [{ type: 'paradox', x: paradox.x, y: paradox.y, message: paradox.reason }],
      };
    }

    const fromTick = this.state.tick;
    this.history.truncateToTick(targetTick);
    this._hydrateState(targetSnap);
    this.energy -= cost;
    this.stats.rewindsUsed += steps;
    this.status = this.state.player.alive ? 'playing' : 'fallen';

    if (this.anchor && this.state.tick < this.anchor.tick) {
      this.anchor = null;
    }

    return {
      ok: true,
      fromTick,
      toTick: targetTick,
      cost,
      events: [{ type: 'rewind', fromTick, toTick: targetTick, steps }],
    };
  }

  setAnchor() {
    if (this.status !== 'playing' || !this.state.player.alive) {
      return { ok: false, reason: 'cannot_anchor', events: [] };
    }

    this.anchor = {
      tick: this.state.tick,
      x: this.state.player.x,
      y: this.state.player.y,
    };

    return {
      ok: true,
      anchor: { ...this.anchor },
      events: [{ type: 'anchor_set', x: this.anchor.x, y: this.anchor.y, tick: this.anchor.tick }],
    };
  }

  recallAnchor() {
    if (this.status === 'won') {
      return { ok: false, reason: 'already_won', events: [] };
    }
    if (!this.anchor) {
      return { ok: false, reason: 'no_anchor', events: [{ type: 'no_anchor' }] };
    }
    if (this.state.tick <= this.anchor.tick) {
      return { ok: false, reason: 'already_at_anchor', events: [] };
    }
    if (this.anchor.tick < this.history.oldestTick) {
      this.anchor = null;
      return { ok: false, reason: 'anchor_expired', events: [] };
    }

    const steps = this.state.tick - this.anchor.tick;
    const cost = Math.min(ENERGY.ANCHOR_RECALL_MAX, steps);
    if (this.energy < cost) {
      return {
        ok: false,
        reason: 'no_energy',
        needed: cost,
        events: [{ type: 'no_energy', needed: cost }],
      };
    }

    const targetSnap = this.history.getByTick(this.anchor.tick);
    if (!targetSnap) {
      return { ok: false, reason: 'anchor_expired', events: [] };
    }

    const paradox = this._checkParadox(targetSnap);
    if (paradox.hasParadox) {
      this.stats.paradoxesBlocked += 1;
      return {
        ok: false,
        reason: 'paradox',
        paradox,
        events: [{ type: 'paradox', x: paradox.x, y: paradox.y, message: paradox.reason }],
      };
    }

    const fromTick = this.state.tick;
    this.history.truncateToTick(this.anchor.tick);
    this._hydrateState(targetSnap);
    this.state.echo = null;
    // Ensure the top snapshot in history reflects cleared echo as well.
    const topRef = this.history.peekCurrent();
    if (topRef) topRef.echo = null;

    this.energy -= cost;
    this.stats.anchorRecallsUsed += 1;
    this.status = 'playing';

    return {
      ok: true,
      fromTick,
      toTick: this.anchor.tick,
      cost,
      events: [
        {
          type: 'anchor_recall',
          x: this.state.player.x,
          y: this.state.player.y,
          stepsRewound: steps,
          cost,
        },
      ],
    };
  }

  spawnEcho() {
    if (this.status === 'won') {
      return { ok: false, reason: 'already_won', events: [] };
    }

    const originTick =
      this.anchor && this.anchor.tick >= this.history.oldestTick
        ? this.anchor.tick
        : this.history.oldestTick;

    if (this.state.tick <= originTick) {
      return {
        ok: false,
        reason: 'no_actions_to_echo',
        events: [{ type: 'no_actions_to_echo' }],
      };
    }

    const cost = ENERGY.ECHO_SPAWN;
    if (this.energy < cost) {
      return {
        ok: false,
        reason: 'no_energy',
        needed: cost,
        events: [{ type: 'no_energy', needed: cost }],
      };
    }

    const segment = this.history.sliceTicks(originTick, this.state.tick);
    if (segment.length < 2) {
      return { ok: false, reason: 'no_actions_to_echo', events: [] };
    }

    const targetSnap = segment[0];
    const paradox = this._checkParadox(targetSnap);
    if (paradox.hasParadox) {
      this.stats.paradoxesBlocked += 1;
      return {
        ok: false,
        reason: 'paradox',
        paradox,
        events: [{ type: 'paradox', x: paradox.x, y: paradox.y, message: paradox.reason }],
      };
    }

    const tape = segment.slice(1).map((s) =>
      s.actionFromPrev ? { dx: s.actionFromPrev.dx, dy: s.actionFromPrev.dy } : { dx: 0, dy: 0 },
    );
    const previewPath = segment.map((s) => ({ x: s.player.x, y: s.player.y }));

    const fromTick = this.state.tick;
    this.history.truncateToTick(originTick);
    this._hydrateState(targetSnap);

    this.state.echo = {
      active: true,
      x: targetSnap.player.x,
      y: targetSnap.player.y,
      facing: targetSnap.player.facing,
      stepIndex: 0,
      alive: true,
      finished: false,
      originTick,
      tape,
      previewPath,
    };

    const topRef = this.history.peekCurrent();
    if (topRef) {
      topRef.echo = cloneEcho(this.state.echo);
    }

    this.energy -= cost;
    this.stats.echoesSpawned += 1;
    this.status = 'playing';

    return {
      ok: true,
      fromTick,
      toTick: originTick,
      cost,
      tapeLength: tape.length,
      events: [
        {
          type: 'echo_spawn',
          x: this.state.echo.x,
          y: this.state.echo.y,
          tapeLength: tape.length,
          originTick,
        },
      ],
    };
  }

  getRenderState() {
    const channels = this.computeChannelStatus(this.state, this.chrono);
    const historyMeta = this.history.allSnapshots().map((s) => ({
      tick: s.tick,
      alive: s.player.alive,
      hasEcho: Boolean(s.echo && s.echo.active && !s.echo.finished),
      isAnchor: Boolean(this.anchor && this.anchor.tick === s.tick),
    }));

    return {
      level: this.level,
      tick: this.state.tick,
      oldestTick: this.history.oldestTick,
      historyLength: this.history.length,
      historyMeta,
      status: this.status,
      energy: this.energy,
      maxEnergy: this.maxEnergy,
      anchor: this.anchor ? { ...this.anchor } : null,
      player: { ...this.state.player },
      echo: cloneEcho(this.state.echo),
      normalCrates: this.state.normalCrates.map((c) => ({ ...c })),
      chronoCrates: this.chrono.chronoCrates.map((c) => ({ ...c })),
      collapsedTiles: new Set(this.state.collapsedTiles),
      filledNormalPits: new Set(this.state.filledNormalPits),
      chronoBridges: new Set(this.chrono.chronoBridges),
      toggleSwitches: new Set(this.state.toggleSwitches),
      chronoSwitches: new Set(this.chrono.chronoSwitches),
      collectedKeys: new Set(this.chrono.collectedKeys),
      keyCount: this.chrono.keyCount,
      unlockedChronoDoors: new Set(this.chrono.unlockedChronoDoors),
      absorbedCrystals: new Set(this.chrono.absorbedCrystals),
      channels,
      stats: { ...this.stats },
    };
  }
}
