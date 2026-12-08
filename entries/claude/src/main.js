// Điểm vào của game: nối Game (lõi) với Renderer, âm thanh, bàn phím và các màn hình menu.

import { LEVELS } from './core/levels.js';
import { Game } from './core/game.js';
import { FPS } from './core/constants.js';
import { Renderer } from './render/renderer.js';
import { Sound } from './audio/sound.js';
import { Input } from './ui/input.js';
import { Screens } from './ui/screens.js';
import { loadProgress, saveProgress } from './ui/storage.js';

const STEP_MS = 1000 / FPS;
const MAX_STEPS_PER_FRAME = 6;
const WIN_DELAY_FRAMES = 55;

const $ = (id) => document.getElementById(id);

class App {
  constructor() {
    this.canvas = $('game');
    this.renderer = new Renderer(this.canvas);
    this.sound = new Sound();
    this.input = new Input();
    this.screens = new Screens($('screens'));
    this.progress = loadProgress(LEVELS.length);

    /** 'menu' | 'playing' | 'paused' | 'won' */
    this.mode = 'menu';
    this.levelIndex = 0;
    this.game = new Game(LEVELS[0]);
    this.returnTo = 'title';
    this.acc = 0;
    this.last = null;
    this.winDelay = 0;
    /** Kết quả của lần thắng gần nhất: { seconds, record }. */
    this.lastWin = { seconds: 0, record: false };
  }

  init() {
    this.input.attach();
    this.sound.setMuted(this.progress.muted);
    this.renderer.setLevel(LEVELS[0]);
    this.renderer.resize();
    new ResizeObserver(() => this.renderer.resize()).observe(this.canvas);

    $('screens').addEventListener('click', (e) => {
      const button = e.target.closest('[data-action]');
      if (!button || button.disabled) return;
      this.sound.unlock();
      this.sound.play('ui');
      this.#onAction(button.dataset.action, button.dataset);
    });
    window.addEventListener('keydown', (e) => this.#onKeyDown(e));

    this.#refreshMenuLabels();
    this.#openScreen('title');
    requestAnimationFrame(this.#frame);
  }

  // ---------------------------------------------------------------- vòng lặp

  #frame = (now) => {
    const dt = Math.min(100, this.last === null ? STEP_MS : now - this.last);
    this.last = now;
    if (this.mode === 'playing') this.#simulate(dt);
    else this.acc = 0;

    this.renderer.draw(this.game, {
      index: this.levelIndex,
      total: LEVELS.length,
      dt,
      caption: this.#caption(),
    });

    if (this.mode === 'won' && --this.winDelay <= 0) this.#showComplete();
    requestAnimationFrame(this.#frame);
  };

  #simulate(dt) {
    this.acc += dt;
    let steps = 0;
    while (this.acc >= STEP_MS && steps < MAX_STEPS_PER_FRAME) {
      this.#stepOnce();
      this.acc -= STEP_MS;
      steps++;
      if (this.mode !== 'playing') break;
    }
    if (steps >= MAX_STEPS_PER_FRAME) this.acc = 0; // tab bị treo lâu: không chạy bù
  }

  #stepOnce() {
    const { game } = this;
    game.update(this.input.read());
    this.renderer.handleEvents(game);
    this.sound.handleEvents(game.events);
    this.sound.setRewinding(game.rewinding && game.rewoundThisFrame > 0);
    if (game.status === 'won') {
      this.mode = 'won';
      this.winDelay = WIN_DELAY_FRAMES;
      this.sound.setRewinding(false);
      this.#recordWin();
    }
  }

  #caption() {
    if (this.mode === 'menu') return '';
    return this.game.level.hints.find((h) => h.show(this.game))?.text ?? '';
  }

  // ---------------------------------------------------------------- phím hệ thống

  #onKeyDown(e) {
    this.sound.unlock();
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyM') {
      this.#toggleSound();
      return;
    }
    if (this.mode === 'playing') {
      if (e.code === 'KeyR') this.#restart();
      else if (e.code === 'KeyP' || e.code === 'Escape') this.#pause();
    } else if (this.mode === 'paused' && this.screens.current === 'pause') {
      if (e.code === 'KeyP' || e.code === 'Escape') this.#resume();
    } else if (e.code === 'Escape' && (this.screens.current === 'levels' || this.screens.current === 'help')) {
      this.#onAction('back');
    }
  }

  // ---------------------------------------------------------------- hành động menu

  #onAction(action, data = {}) {
    switch (action) {
      case 'play':
        this.#startLevel(this.progress.unlocked);
        break;
      case 'levels':
        this.returnTo = this.screens.current === 'pause' ? 'pause' : 'title';
        this.#buildLevelGrid();
        this.#openScreen('levels');
        break;
      case 'help':
        this.returnTo = this.screens.current === 'pause' ? 'pause' : 'title';
        this.#openScreen('help');
        break;
      case 'back':
        this.#openScreen(this.returnTo);
        break;
      case 'start-level':
        this.#startLevel(Number(data.level));
        break;
      case 'resume':
        this.#resume();
        break;
      case 'restart':
        this.#restart();
        break;
      case 'next':
        this.#startLevel(this.levelIndex + 1);
        break;
      case 'menu':
        this.#refreshMenuLabels();
        this.#openScreen('title');
        break;
      case 'toggle-sound':
        this.#toggleSound();
        break;
      default:
        break;
    }
  }

  /**
   * Mở một màn hình menu và dừng game. Chế độ 'paused' được giữ khi mở Chọn màn/Cách chơi từ menu tạm dừng
   * (để quay lại đúng chỗ); mọi trường hợp còn lại là 'menu'.
   */
  #openScreen(name) {
    this.input.enabled = false;
    this.input.releaseAll();
    this.sound.setRewinding(false);
    const subScreenOfPause = (name === 'levels' || name === 'help') && this.mode === 'paused';
    if (name === 'pause') this.mode = 'paused';
    else if (!subScreenOfPause) this.mode = 'menu';
    this.screens.show(name);
  }

  #startLevel(index) {
    const i = Math.min(Math.max(index, 0), LEVELS.length - 1);
    if (i > this.progress.unlocked) return;
    this.levelIndex = i;
    this.game = new Game(LEVELS[i]);
    this.renderer.setLevel(LEVELS[i]);
    this.#enterPlaying();
  }

  #restart() {
    this.game.reset();
    this.renderer.setLevel(this.game.level);
    this.#enterPlaying();
  }

  #enterPlaying() {
    this.mode = 'playing';
    this.acc = 0;
    this.input.releaseAll();
    this.input.enabled = true;
    this.screens.hide();
  }

  #pause() {
    this.mode = 'paused';
    this.returnTo = 'pause';
    this.sound.setRewinding(false);
    this.#openScreen('pause');
  }

  #resume() {
    this.#enterPlaying();
  }

  #toggleSound() {
    this.progress.muted = !this.progress.muted;
    this.sound.setMuted(this.progress.muted);
    saveProgress(this.progress);
    this.#refreshMenuLabels();
    if (!this.progress.muted) this.sound.play('ui');
  }

  // ---------------------------------------------------------------- tiến trình

  #recordWin() {
    const { level, stats } = this.game;
    const seconds = stats.frames / FPS;
    this.lastWin = { seconds, record: false };
    const best = this.progress.best[level.id];
    if (best === undefined || seconds < best) {
      this.progress.best[level.id] = seconds;
      this.lastWin.record = best !== undefined;
    }
    this.progress.unlocked = Math.max(this.progress.unlocked, Math.min(this.levelIndex + 1, LEVELS.length - 1));
    saveProgress(this.progress);
  }

  #showComplete() {
    this.mode = 'menu';
    const last = this.levelIndex >= LEVELS.length - 1;
    if (last) {
      const done = LEVELS.filter((l) => this.progress.best[l.id] !== undefined);
      const total = done.reduce((sum, l) => sum + this.progress.best[l.id], 0);
      this.#fillStats($('final-stats'), [
        ['Tổng thời gian (kỷ lục từng màn)', formatSeconds(total)],
        ['Số màn đã hoàn thành', `${done.length} / ${LEVELS.length}`],
      ]);
      this.#openScreen('final');
      return;
    }
    const { stats, level } = this.game;
    $('complete-eyebrow').textContent = `Màn ${this.levelIndex + 1} / ${LEVELS.length} hoàn thành`;
    $('complete-title').textContent = level.name;
    this.#fillStats($('complete-stats'), [
      ['Thời gian', formatSeconds(this.lastWin.seconds)],
      ['Thời gian tua ngược', formatSeconds(stats.rewindTicks / FPS)],
      ['Số lần tua', String(stats.rewinds)],
      ['Echo đã tạo', String(stats.echoes)],
      ['Lần quay về điểm neo', String(stats.anchorReturns)],
      ['Số lần ngã', String(stats.deaths)],
    ]);
    $('complete-record').hidden = !this.lastWin.record;
    this.#openScreen('complete');
  }

  #fillStats(list, rows) {
    list.replaceChildren(
      ...rows.map(([name, value]) => {
        const li = document.createElement('li');
        const a = document.createElement('span');
        const b = document.createElement('span');
        a.textContent = name;
        b.textContent = value;
        li.append(a, b);
        return li;
      }),
    );
  }

  #refreshMenuLabels() {
    $('sound-toggle').textContent = `Âm thanh: ${this.progress.muted ? 'Tắt' : 'Bật'}`;
    $('play-button').textContent = this.progress.unlocked > 0 ? `Tiếp tục (màn ${this.progress.unlocked + 1})` : 'Chơi';
  }

  #buildLevelGrid() {
    const grid = $('level-grid');
    grid.replaceChildren(
      ...LEVELS.map((level, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.action = 'start-level';
        button.dataset.level = String(i);
        button.disabled = i > this.progress.unlocked;
        const num = document.createElement('span');
        num.className = 'num';
        num.textContent = String(i + 1);
        const name = document.createElement('span');
        name.className = 'name';
        name.textContent = level.name;
        const meta = document.createElement('span');
        meta.className = 'meta';
        const best = this.progress.best[level.id];
        meta.textContent = button.disabled ? 'Chưa mở khóa' : best !== undefined ? `Tốt nhất ${formatSeconds(best)}` : 'Chưa hoàn thành';
        button.append(num, name, meta);
        button.setAttribute('role', 'listitem');
        return button;
      }),
    );
  }
}

function formatSeconds(s) {
  return `${s.toFixed(1)} s`;
}

const app = new App();
app.init();
// Móc gỡ lỗi/kiểm thử trình duyệt (chỉ đọc trạng thái, không có phụ thuộc nào vào nó).
window.__reverseFlow = app;
