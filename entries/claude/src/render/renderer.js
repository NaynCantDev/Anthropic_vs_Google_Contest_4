// Renderer Canvas 2D: đọc trạng thái Game (chỉ đọc) và vẽ ra màn hình, kèm hiệu ứng theo sự kiện.
// Mọi trạng thái hình ảnh riêng (hạt, rung màn hình, độ mở cửa...) nằm ở đây, KHÔNG ảnh hưởng mô phỏng.

import { TILE, PLAYER_W, PLAYER_H } from '../core/constants.js';
import { THEME, VIEW_W, VIEW_H, HUD_H, MAP_H } from './theme.js';
import { Particles } from './particles.js';
import { drawStaticTiles } from './tiles.js';
import { drawBody, drawPlate, drawLever, drawDoor, drawExit, drawAnchor } from './sprites.js';
import { drawHud, drawCaption, drawIntro, drawRewindBanner, drawToast } from './hud.js';
import { lerp } from './draw-utils.js';

const PLAYER_LOOK = { body: THEME.player, dark: THEME.playerDark, glow: 'rgba(143,211,255,0.7)' };
const ECHO_LOOK = { body: THEME.echo, dark: '#6d4fc4', glow: 'rgba(199,168,255,0.8)', alpha: 0.62 };

/** Gom các ô cửa liền nhau theo chiều dọc cùng kênh thành một tấm cửa để vẽ/đóng mở như một khối. */
export function buildDoorSegments(level) {
  const segments = [];
  const sorted = [...level.doors].sort((a, b) => a.tx - b.tx || a.ty - b.ty);
  for (const d of sorted) {
    const last = segments[segments.length - 1];
    if (last && last.tx === d.tx && last.ch === d.ch && last.ty1 === d.ty - 1) last.ty1 = d.ty;
    else segments.push({ tx: d.tx, ty0: d.ty, ty1: d.ty, ch: d.ch });
  }
  return segments;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = new Particles();
    this.staticLayer = document.createElement('canvas');
    this.scale = 1;
    this.level = null;
    this.reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.#resetVisuals();
  }

  #resetVisuals() {
    this.time = 0;
    this.shake = 0;
    this.flash = 0;
    this.flashColor = '#fff';
    this.rewindAmt = 0;
    this.deniedFlash = 0;
    this.deniedReason = 'energy';
    this.toastText = '';
    this.toastTtl = 0;
    this.doorSegments = [];
    this.doorAmt = [];
    this.plateAmt = [];
    this.leverAmt = [];
    this.particles.clear();
  }

  setLevel(level) {
    this.#resetVisuals();
    this.level = level;
    this.doorSegments = buildDoorSegments(level);
    this.doorAmt = this.doorSegments.map(() => 0);
    this.plateAmt = level.plates.map(() => 0);
    this.leverAmt = level.levers.map(() => 0);
    this.#rebuildStatic();
  }

  /** Gọi khi kích thước khung hiển thị thay đổi. Giữ nét trên màn hình có DPR cao. */
  resize() {
    const dpr = window.devicePixelRatio || 1;
    const cssW = this.canvas.clientWidth || VIEW_W;
    const w = Math.max(320, Math.round(cssW * dpr));
    const h = Math.round((w * VIEW_H) / VIEW_W);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.scale = w / VIEW_W;
    if (this.level) this.#rebuildStatic();
  }

  #rebuildStatic() {
    const layer = this.staticLayer;
    layer.width = Math.ceil(VIEW_W * this.scale);
    layer.height = Math.ceil(MAP_H * this.scale);
    const g = layer.getContext('2d');
    g.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    drawStaticTiles(g, this.level);
  }

  toast(text, ttl = 150) {
    this.toastText = text;
    this.toastTtl = ttl;
  }

  /** Phản ứng hình ảnh trước các sự kiện mà Game phát ra. */
  handleEvents(game) {
    const p = game.state.player;
    const fx = p.x + PLAYER_W / 2;
    const fy = p.y + PLAYER_H;
    const shake = (n) => {
      if (!this.reducedMotion) this.shake = Math.max(this.shake, n);
    };
    const flash = (color, n) => {
      if (!this.reducedMotion) {
        this.flash = n;
        this.flashColor = color;
      }
    };
    for (const e of game.events) {
      switch (e.type) {
        case 'jump':
          this.particles.burst(fx, fy, 6, { color: '#aab6ee', speed: 1.4, life: 18, size: 2.5, angle: Math.PI / 2, spread: Math.PI * 0.9, gravity: 0.02 });
          break;
        case 'land':
          this.particles.burst(fx, fy, 8, { color: '#aab6ee', speed: 1.8, life: 20, size: 2.5, angle: -Math.PI / 2, spread: Math.PI * 1.2, gravity: 0.04 });
          break;
        case 'plate': {
          const pl = game.level.plates[e.index];
          this.particles.burst(pl.tx * TILE + 16, pl.ty * TILE + 26, 10, { color: THEME.channels[pl.ch], speed: 2.2, life: 26, glow: true, gravity: 0.06 });
          break;
        }
        case 'lever': {
          const lv = game.level.levers[e.index];
          const color = lv.amber ? THEME.amber : THEME.channels[lv.ch];
          this.particles.burst(lv.tx * TILE + 16, lv.ty * TILE + 12, 22, { color, speed: 3, life: 38, glow: true, gravity: 0.03 });
          this.particles.ring(lv.tx * TILE + 16, lv.ty * TILE + 14, { color, radius: 46 });
          shake(3);
          break;
        }
        case 'door': {
          const color = THEME.channels[e.ch];
          this.doorSegments.forEach((seg) => {
            if (seg.ch !== e.ch) return;
            this.particles.burst(seg.tx * TILE + 16, (seg.ty0 + (seg.ty1 - seg.ty0) / 2) * TILE + 16, 12, { color, speed: 2, life: 28, glow: true, gravity: 0 });
          });
          shake(2);
          break;
        }
        case 'death':
          this.particles.burst(fx, fy - 14, 36, { color: THEME.danger, speed: 4, life: 46, glow: true, gravity: 0.1 });
          shake(9);
          flash(THEME.danger, 14);
          break;
        case 'win':
          this.particles.burst(fx, fy - 14, 50, { color: THEME.exit, speed: 4.5, life: 56, glow: true, gravity: 0.02 });
          this.particles.ring(fx, fy - 14, { color: THEME.exit, radius: 120, life: 40 });
          flash('#bffcff', 10);
          break;
        case 'echoCreated':
          this.particles.ring(fx, fy - 14, { color: THEME.echo, radius: 60, life: 30, width: 3 });
          this.particles.burst(fx, fy - 14, 24, { color: THEME.echo, speed: 2.6, life: 40, glow: true, gravity: 0 });
          flash(THEME.echo, 8);
          break;
        case 'anchorSet':
          this.particles.ring(fx, fy - 14, { color: THEME.amber, radius: 54, life: 28, width: 3 });
          this.particles.burst(fx, fy - 14, 16, { color: THEME.amber, speed: 2, life: 36, glow: true, gravity: -0.02 });
          break;
        case 'anchorReturn':
          this.particles.ring(fx, fy - 14, { color: THEME.amber, radius: 90, life: 34, width: 4 });
          this.particles.burst(fx, fy - 14, 30, { color: THEME.amber, speed: 3.4, life: 40, glow: true, gravity: 0 });
          flash(THEME.amber, 12);
          shake(4);
          break;
        case 'rewindDenied':
          this.deniedFlash = 36;
          this.deniedReason = e.reason;
          shake(2);
          break;
        case 'locked':
          this.toast(e.feature === 'echo' ? 'Echo chưa được mở khóa ở màn này.' : 'Điểm neo chưa được mở khóa ở màn này.');
          break;
        case 'anchorNone':
          this.toast('Chưa có điểm neo. Nhấn F để đặt một điểm neo trước.');
          break;
        default:
          break;
      }
    }
  }

  /**
   * Vẽ một khung hình.
   * @param {import('../core/game.js').Game} game
   * @param {{ index: number, total: number, dt: number, caption: string }} view
   */
  draw(game, { index, total, dt = 16.7, caption = '' }) {
    if (!this.level) return;
    const k = dt / (1000 / 60);
    this.time += k;
    const g = this.ctx;
    const { state, level } = game;

    this.rewindAmt = lerp(this.rewindAmt, game.rewinding && game.rewoundThisFrame > 0 ? 1 : 0, Math.min(1, 0.25 * k));
    this.shake = Math.max(0, this.shake - 0.6 * k);
    this.flash = Math.max(0, this.flash - k);
    this.deniedFlash = Math.max(0, this.deniedFlash - k);
    this.toastTtl = Math.max(0, this.toastTtl - k);
    this.particles.update(k);

    const channels = game.channels();
    this.#animate(channels, state, k);

    g.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    g.globalAlpha = 1;
    g.shadowBlur = 0;
    this.#drawBackground(g, state.tick);

    // --- Bản đồ (có rung màn hình) ---
    g.save();
    const sx = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;
    const sy = this.shake > 0 ? (Math.random() - 0.5) * this.shake : 0;
    g.translate(sx, HUD_H + sy);
    g.beginPath();
    g.rect(-8, -8, VIEW_W + 16, MAP_H + 16);
    g.clip();
    g.drawImage(this.staticLayer, 0, 0, VIEW_W, MAP_H);

    drawExit(g, level.exit, this.time);
    level.plates.forEach((pl, i) => drawPlate(g, pl, this.plateAmt[i]));
    level.levers.forEach((lv, i) => drawLever(g, lv, this.leverAmt[i], this.time));
    this.doorSegments.forEach((seg, i) => drawDoor(g, seg, this.doorAmt[i], this.time));
    if (state.anchor) drawAnchor(g, state.anchor, this.time);
    for (const e of state.echoes) drawBody(g, e.body, ECHO_LOOK, this.time);
    const dead = state.status === 'dead';
    drawBody(g, state.player, dead ? { ...PLAYER_LOOK, alpha: 0.55 + 0.25 * Math.sin(this.time * 0.9), glow: 'rgba(255,93,115,0.8)' } : PLAYER_LOOK, this.time, { dead });
    this.particles.draw(g);
    g.restore();

    this.#drawTimeEffects(g);

    // --- Lớp phủ ---
    drawIntro(g, level, index, game.stats.frames);
    if (game.rewinding) {
      const denied = this.deniedFlash > 0;
      if (denied) drawRewindBanner(g, this.time, this.deniedReason === 'history' ? 'HẾT LỊCH SỬ' : 'HẾT NĂNG LƯỢNG');
      else drawRewindBanner(g, this.time, game.rewindEcho ? 'TUA NGƯỢC + ECHO' : 'TUA NGƯỢC');
    }
    drawHud(g, game, { index, total, deniedFlash: this.deniedFlash });
    drawCaption(g, caption, state.status === 'dead' ? 'danger' : 'info');
    drawToast(g, this.toastText, this.toastTtl);

    if (this.flash > 0) {
      g.globalAlpha = Math.min(0.35, this.flash / 30);
      g.fillStyle = this.flashColor;
      g.fillRect(0, HUD_H, VIEW_W, MAP_H);
      g.globalAlpha = 1;
    }
  }

  #animate(channels, state, k) {
    const ease = Math.min(1, 0.18 * k);
    this.doorSegments.forEach((seg, i) => {
      this.doorAmt[i] = lerp(this.doorAmt[i], channels.open[seg.ch] ? 1 : 0, ease);
    });
    this.plateAmt.forEach((_, i) => {
      this.plateAmt[i] = lerp(this.plateAmt[i], channels.plateDown[i] ? 1 : 0, Math.min(1, 0.35 * k));
    });
    this.leverAmt.forEach((_, i) => {
      this.leverAmt[i] = lerp(this.leverAmt[i], state.levers[i] ? 1 : 0, Math.min(1, 0.22 * k));
    });
  }

  #drawBackground(g, tick) {
    const grad = g.createLinearGradient(0, HUD_H, 0, VIEW_H);
    grad.addColorStop(0, THEME.bgTop);
    grad.addColorStop(1, THEME.bgBottom);
    g.fillStyle = grad;
    g.fillRect(0, 0, VIEW_W, VIEW_H);

    // Chiếc đồng hồ khổng lồ mờ phía sau: kim quay theo tick của dòng thời gian,
    // nên tự quay NGƯỢC khi tua ngược.
    g.save();
    g.translate(VIEW_W / 2, HUD_H + MAP_H / 2);
    g.globalAlpha = 0.07 + this.rewindAmt * 0.06;
    g.strokeStyle = THEME.rewind;
    g.lineWidth = 3;
    g.beginPath();
    g.arc(0, 0, 200, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(0, 0, 186, 0, Math.PI * 2);
    g.stroke();
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const len = i % 5 === 0 ? 16 : 7;
      g.beginPath();
      g.moveTo(Math.cos(a) * 186, Math.sin(a) * 186);
      g.lineTo(Math.cos(a) * (186 - len), Math.sin(a) * (186 - len));
      g.stroke();
    }
    g.lineWidth = 5;
    g.lineCap = 'round';
    const minute = tick * 0.0105;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.sin(minute) * 150, -Math.cos(minute) * 150);
    g.stroke();
    g.lineWidth = 7;
    const hour = tick * 0.0009;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.sin(hour) * 95, -Math.cos(hour) * 95);
    g.stroke();
    g.restore();
    g.globalAlpha = 1;
  }

  /** Hiệu ứng "băng tua": nhuốm xanh, đường quét, dải nhiễu dịch ngang, vignette. */
  #drawTimeEffects(g) {
    const a = this.rewindAmt;
    if (a < 0.02) return;
    g.save();
    g.globalAlpha = 0.14 * a;
    g.fillStyle = THEME.rewind;
    g.fillRect(0, HUD_H, VIEW_W, MAP_H);
    g.globalAlpha = 0.16 * a;
    g.fillStyle = '#000';
    const offset = (this.time * 1.5) % 4;
    for (let y = HUD_H + offset; y < HUD_H + MAP_H; y += 4) g.fillRect(0, y, VIEW_W, 1.2);

    if (!this.reducedMotion) {
      // Dải nhiễu dịch ngang: chép một dải ảnh sang trái/phải vài px.
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 0.9 * a;
      const s = this.scale;
      for (let i = 0; i < 3; i++) {
        const bandY = Math.floor((HUD_H + Math.random() * (MAP_H - 30)) * s);
        const bandH = Math.floor((4 + Math.random() * 14) * s);
        const shift = Math.round((Math.random() - 0.5) * 18 * s);
        g.drawImage(this.canvas, 0, bandY, this.canvas.width, bandH, shift, bandY, this.canvas.width, bandH);
      }
      g.setTransform(s, 0, 0, s, 0, 0);
    }

    g.globalAlpha = 0.5 * a;
    const v = g.createRadialGradient(VIEW_W / 2, HUD_H + MAP_H / 2, 180, VIEW_W / 2, HUD_H + MAP_H / 2, 560);
    v.addColorStop(0, 'rgba(0,0,0,0)');
    v.addColorStop(1, 'rgba(10,40,90,0.9)');
    g.fillStyle = v;
    g.fillRect(0, HUD_H, VIEW_W, MAP_H);
    g.restore();
  }
}
