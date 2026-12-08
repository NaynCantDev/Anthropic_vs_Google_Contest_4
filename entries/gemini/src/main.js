import { DIRS } from './core/constants.js';
import { ReverseFlowEngine } from './core/engine.js';
import { LEVELS } from './levels/levels.js';
import { ParticleSystem } from './render/particles.js';
import { GameRenderer } from './render/renderer.js';
import { SoundEngine } from './audio/sound.js';
import { HudController } from './ui/hud.js';

const STORAGE_KEY = 'reverse-flow-gemini-completed-v1';

function loadCompletedLevels() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function saveCompletedLevels(set) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...set]));
  } catch {
    // Ignore storage errors in private browsing mode.
  }
}

class ReverseFlowApp {
  constructor() {
    this.completedIds = loadCompletedLevels();
    this.levelIndex = 0;

    this.particles = new ParticleSystem();
    this.sound = new SoundEngine();
    this.canvas = document.getElementById('game-canvas');
    this.renderer = new GameRenderer(this.canvas, this.particles);

    this.hud = new HudController(LEVELS, {
      onSelectLevel: (idx) => this.loadLevel(idx),
      onRewind: () => this.doRewind(),
      onRewindToTick: (tick) => this.doRewindToTick(tick),
      onSetAnchor: () => this.doSetAnchor(),
      onRecallAnchor: () => this.doRecallAnchor(),
      onSpawnEcho: () => this.doSpawnEcho(),
      onWait: () => this.doStep(DIRS.WAIT.dx, DIRS.WAIT.dy),
      onRestart: () => this.doRestart(),
      onNextLevel: () => this.nextLevel(),
      onToggleMute: () => {
        const muted = this.sound.toggleMute();
        this.hud.updateMuteButton(muted);
      },
    });

    this.hud.updateMuteButton(false);

    // Held-key continuous input state
    this.heldMoveKey = null;
    this.heldMoveDelay = 0;
    this.heldRewind = false;
    this.heldRewindDelay = 0;

    this.engine = null;
    this.renderState = null;

    this._bindEvents();
    this.renderer.resize();
    this.loadLevel(0);

    this.lastFrameTime = performance.now();
    requestAnimationFrame((t) => this._loop(t));
  }

  loadLevel(index) {
    this.levelIndex = ((index % LEVELS.length) + LEVELS.length) % LEVELS.length;
    this.engine = new ReverseFlowEngine(LEVELS[this.levelIndex]);
    this.renderState = this.engine.getRenderState();
    this.particles.clear();
    this.renderer.snapToState(this.renderState);
    this.hud.update(this.renderState, this.levelIndex, this.completedIds);
  }

  nextLevel() {
    this.loadLevel((this.levelIndex + 1) % LEVELS.length);
  }

  doRestart() {
    this.sound.unlock();
    this.engine.reset();
    this.renderState = this.engine.getRenderState();
    this.particles.clear();
    this.renderer.snapToState(this.renderState);
    this.renderer.triggerRewindFX(0.5);
    this.sound.play('anchor_set');
    this.hud.showToast('Đã đặt lại màn chơi', 'info');
    this.hud.update(this.renderState, this.levelIndex, this.completedIds);
  }

  doStep(dx, dy) {
    this.sound.unlock();
    const res = this.engine.step(dx, dy);
    if (!res.ok) {
      if (res.reason === 'locked_door') {
        this.sound.play('locked_bump');
        this.renderer.triggerShake(0.12, 3);
        this.hud.showToast('Cần Chìa khóa Thời gian (Tím) để mở cửa này!', 'warn');
      } else if (res.reason === 'closed_door') {
        this.sound.play('bump');
        this.renderer.triggerShake(0.1, 2.5);
        if (
          this.renderState.echo &&
          this.renderState.echo.active &&
          this.renderState.echo.alive &&
          !this.renderState.echo.finished
        ) {
          this.hud.showToast('Cửa đang đóng — nhấn [Space] để chờ Dư Ảnh di chuyển!', 'info');
        }
      } else if (res.reason === 'blocked') {
        this.sound.play('bump');
      } else if (res.reason === 'fallen') {
        this.hud.showToast('Đang rơi! Nhấn [Z] tua ngược hoặc [F] về Điểm Neo.', 'danger');
      }
      return;
    }

    this._processEvents(res.events);
    this.renderState = this.engine.getRenderState();
    this.renderer.transitionToState(this.renderState, false);

    if (this.renderState.status === 'won') {
      this.completedIds.add(this.renderState.level.id);
      saveCompletedLevels(this.completedIds);
    }

    this.hud.update(this.renderState, this.levelIndex, this.completedIds);
  }

  doRewind() {
    this.sound.unlock();
    const res = this.engine.rewindStep();
    if (!res.ok) {
      this._handleTimeError(res);
      return;
    }

    this.sound.play('rewind');
    this.renderer.triggerRewindFX(0.75);
    this.renderState = this.engine.getRenderState();
    this.renderer.transitionToState(this.renderState, true);
    this.particles.burst(this.renderState.player.x, this.renderState.player.y, '#38bdf8', 7, {
      inward: true,
      speedMax: 1.5,
      life: 0.35,
    });
    this.hud.update(this.renderState, this.levelIndex, this.completedIds);
  }

  doRewindToTick(tick) {
    this.sound.unlock();
    const res = this.engine.rewindToTick(tick);
    if (!res.ok) {
      this._handleTimeError(res);
      return;
    }

    this.sound.play('rewind');
    this.renderer.triggerRewindFX(1);
    this.renderState = this.engine.getRenderState();
    this.renderer.transitionToState(this.renderState, true);
    this.particles.burst(this.renderState.player.x, this.renderState.player.y, '#38bdf8', 16, {
      inward: true,
    });
    this.hud.showToast(`Đã tua về mốc t=${tick} (-${res.cost} NL)`, 'info');
    this.hud.update(this.renderState, this.levelIndex, this.completedIds);
  }

  doSetAnchor() {
    this.sound.unlock();
    const res = this.engine.setAnchor();
    if (!res.ok) {
      this.hud.showToast('Không thể đặt Điểm Neo lúc này.', 'warn');
      return;
    }

    this.sound.play('anchor_set');
    this.renderState = this.engine.getRenderState();
    this.particles.burst(res.anchor.x, res.anchor.y, '#fbbf24', 18, { speedMax: 2.2 });
    this.particles.callout(res.anchor.x, res.anchor.y, `NEO t=${res.anchor.tick}`, '#fbbf24');
    this.hud.showToast(`Đã đặt Điểm Neo tại t=${res.anchor.tick} (nhấn [F] để quay về)`, 'anchor');
    this.hud.update(this.renderState, this.levelIndex, this.completedIds);
  }

  doRecallAnchor() {
    this.sound.unlock();
    const res = this.engine.recallAnchor();
    if (!res.ok) {
      this._handleTimeError(res);
      return;
    }

    this.sound.play('anchor_recall');
    this.renderer.triggerRewindFX(1);
    this.renderState = this.engine.getRenderState();
    this.renderer.transitionToState(this.renderState, true);
    this.particles.burst(this.renderState.player.x, this.renderState.player.y, '#fbbf24', 22, {
      inward: true,
    });
    this.particles.callout(
      this.renderState.player.x,
      this.renderState.player.y,
      `-${res.cost} NL`,
      '#fbbf24',
    );
    this.hud.showToast(
      `Quay về Điểm Neo t=${res.toTick} (tua ${res.fromTick - res.toTick} bước, tốn ${res.cost} NL)`,
      'anchor',
    );
    this.hud.update(this.renderState, this.levelIndex, this.completedIds);
  }

  doSpawnEcho() {
    this.sound.unlock();
    const res = this.engine.spawnEcho();
    if (!res.ok) {
      this._handleTimeError(res);
      return;
    }

    this.sound.play('echo_spawn');
    this.renderer.triggerRewindFX(0.95);
    this.renderState = this.engine.getRenderState();
    this.renderer.snapToState(this.renderState);
    this.particles.burst(this.renderState.player.x, this.renderState.player.y, '#38bdf8', 24);
    this.particles.callout(
      this.renderState.player.x,
      this.renderState.player.y,
      `DƯ ẢNH (${res.tapeLength} nhịp)`,
      '#38bdf8',
    );
    this.hud.showToast(
      `Đã tạo Bóng Dư Ảnh dài ${res.tapeLength} nhịp từ t=${res.toTick} (-${res.cost} NL)`,
      'info',
    );
    this.hud.update(this.renderState, this.levelIndex, this.completedIds);
  }

  _handleTimeError(res) {
    if (res.reason === 'paradox') {
      this.sound.play('paradox');
      this.renderer.triggerParadoxFX();
      this.particles.burst(res.paradox.x, res.paradox.y, '#d8b4fe', 20);
      this.particles.callout(res.paradox.x, res.paradox.y, 'NGHỊCH LÝ!', '#f43f5e');
      this.hud.showToast(res.paradox.reason, 'danger');
    } else if (res.reason === 'no_energy') {
      this.sound.play('no_energy');
      this.renderer.triggerShake(0.14, 3.5);
      this.hud.showToast('Không đủ Năng lượng Thời gian! Nhấn [R] để chơi lại màn.', 'danger');
    } else if (res.reason === 'no_anchor') {
      this.sound.play('bump');
      this.hud.showToast('Chưa có Điểm Neo! Nhấn [Q] để đặt Điểm Neo trước.', 'warn');
    } else if (res.reason === 'no_actions_to_echo') {
      this.sound.play('bump');
      this.hud.showToast('Hãy di chuyển hoặc chờ [Space] trước khi tạo Dư Ảnh!', 'warn');
    } else if (res.reason === 'at_start') {
      this.hud.showToast('Đã ở đầu dòng thời gian (t = 0).', 'info');
    }
  }

  _processEvents(events) {
    for (const ev of events) {
      if (ev.type === 'step' || ev.type === 'wait') {
        this.sound.play(ev.type);
      } else if (ev.type === 'push_crate') {
        this.sound.play('push_crate', ev);
        this.particles.burst(ev.x, ev.y, ev.chrono ? '#c084fc' : '#f59e0b', 8, { speedMax: 1.4 });
      } else if (ev.type === 'bridge_pit') {
        this.sound.play('bridge_pit', ev);
        this.particles.burst(ev.x, ev.y, ev.chrono ? '#c084fc' : '#d97706', 18);
        if (ev.chrono) {
          this.particles.callout(ev.x, ev.y, 'CẦU BẤT BIẾN!', '#e9d5ff');
        }
      } else if (ev.type === 'crumble') {
        this.sound.play('crumble');
        this.particles.burst(ev.x, ev.y, '#f59e0b', 12, { speedMax: 1.8 });
      } else if (ev.type === 'switch') {
        this.sound.play('switch');
        this.particles.burst(ev.x, ev.y, ev.channel === 'A' ? '#f59e0b' : '#10b981', 12);
      } else if (ev.type === 'chrono_switch') {
        this.sound.play('chrono_switch');
        this.particles.burst(ev.x, ev.y, '#c084fc', 20);
        this.particles.callout(ev.x, ev.y, 'KHÓA THỜI GIAN!', '#e9d5ff');
      } else if (ev.type === 'door_open' || ev.type === 'door_close') {
        this.sound.play(ev.type);
      } else if (ev.type === 'unlock_door') {
        this.sound.play('unlock_door');
        this.particles.burst(ev.x, ev.y, '#d8b4fe', 20);
        this.particles.callout(ev.x, ev.y, 'ĐÃ MỞ KHÓA', '#e9d5ff');
      } else if (ev.type === 'collect_key') {
        this.sound.play('collect_key');
        this.particles.burst(ev.x, ev.y, '#d8b4fe', 22);
        this.particles.callout(ev.x, ev.y, '+CHÌA KHÓA TÍM', '#e9d5ff');
      } else if (ev.type === 'collect_crystal') {
        this.sound.play('collect_crystal');
        this.particles.burst(ev.x, ev.y, '#2dd4bf', 20);
        this.particles.callout(ev.x, ev.y, `+${ev.amount} NĂNG LƯỢNG`, '#5eead4');
      } else if (ev.type === 'fall') {
        this.sound.play('fall');
        this.renderer.triggerShake(0.26, 7);
        this.particles.burst(ev.x, ev.y, '#f43f5e', 24);
      } else if (ev.type === 'echo_fade') {
        this.sound.play('echo_fade');
        this.particles.burst(ev.x, ev.y, '#38bdf8', 14);
      } else if (ev.type === 'win') {
        this.sound.play('win');
        this.particles.burst(ev.x, ev.y, '#fbbf24', 32, { speedMax: 3.6, life: 0.9 });
        this.particles.burst(ev.x, ev.y, '#38bdf8', 24, { speedMax: 2.8, life: 0.8 });
      }
    }
  }

  _keyToDir(code) {
    switch (code) {
      case 'ArrowUp':
      case 'KeyW':
        return DIRS.UP;
      case 'ArrowDown':
      case 'KeyS':
        return DIRS.DOWN;
      case 'ArrowLeft':
      case 'KeyA':
        return DIRS.LEFT;
      case 'ArrowRight':
      case 'KeyD':
        return DIRS.RIGHT;
      default:
        return null;
    }
  }

  _bindEvents() {
    window.addEventListener('resize', () => this.renderer.resize());

    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.code === 'Escape' && this.hud.isHelpVisible()) {
        this.hud.setHelpVisible(false);
        return;
      }

      if (e.code === 'KeyH') {
        e.preventDefault();
        this.hud.toggleHelp();
        return;
      }

      if (this.hud.isHelpVisible()) return;

      if (e.code === 'KeyM') {
        e.preventDefault();
        const muted = this.sound.toggleMute();
        this.hud.updateMuteButton(muted);
        return;
      }

      if (e.code === 'BracketLeft') {
        e.preventDefault();
        this.loadLevel(this.levelIndex - 1);
        return;
      }
      if (e.code === 'BracketRight') {
        e.preventDefault();
        this.loadLevel(this.levelIndex + 1);
        return;
      }

      if (this.renderState.status === 'won') {
        if (e.code === 'Enter' || e.code === 'KeyN') {
          e.preventDefault();
          this.nextLevel();
        } else if (e.code === 'KeyR') {
          e.preventDefault();
          this.doRestart();
        }
        return;
      }

      const dir = this._keyToDir(e.code);
      if (dir) {
        e.preventDefault();
        if (!e.repeat) {
          this.doStep(dir.dx, dir.dy);
          this.heldMoveKey = e.code;
          this.heldMoveDelay = 0.17;
        }
        return;
      }

      if (e.code === 'Space' || e.code === 'Period') {
        e.preventDefault();
        if (document.activeElement && document.activeElement.tagName === 'BUTTON') {
          document.activeElement.blur();
        }
        if (!e.repeat) this.doStep(0, 0);
        return;
      }

      if (e.code === 'KeyZ' || e.code === 'Backspace') {
        e.preventDefault();
        if (!e.repeat) {
          this.doRewind();
          this.heldRewind = true;
          this.heldRewindDelay = 0.17;
        }
        return;
      }

      if (e.repeat) return;

      if (e.code === 'KeyQ') {
        e.preventDefault();
        this.doSetAnchor();
      } else if (e.code === 'KeyF') {
        e.preventDefault();
        this.doRecallAnchor();
      } else if (e.code === 'KeyE') {
        e.preventDefault();
        this.doSpawnEcho();
      } else if (e.code === 'KeyR') {
        e.preventDefault();
        this.doRestart();
      }
    });

    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
      }
      if (e.code === this.heldMoveKey) {
        this.heldMoveKey = null;
      }
      if (e.code === 'KeyZ' || e.code === 'Backspace') {
        this.heldRewind = false;
      }
    });

    window.addEventListener('blur', () => {
      this.heldMoveKey = null;
      this.heldRewind = false;
    });
  }

  _loop(now) {
    const dt = Math.min(0.05, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;

    // Smooth continuous hold-to-move
    if (this.heldMoveKey && this.renderState.status === 'playing' && !this.hud.isHelpVisible()) {
      this.heldMoveDelay -= dt;
      if (this.heldMoveDelay <= 0) {
        const dir = this._keyToDir(this.heldMoveKey);
        if (dir) this.doStep(dir.dx, dir.dy);
        this.heldMoveDelay = 0.125;
      }
    }

    // Smooth continuous hold-to-rewind
    if (this.heldRewind && this.renderState.status !== 'won' && !this.hud.isHelpVisible()) {
      this.heldRewindDelay -= dt;
      if (this.heldRewindDelay <= 0) {
        this.doRewind();
        this.heldRewindDelay = 0.085;
      }
    }

    this.renderer.update(dt);
    this.renderer.render(this.renderState);

    requestAnimationFrame((t) => this._loop(t));
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__reverseFlowApp = new ReverseFlowApp();
});
