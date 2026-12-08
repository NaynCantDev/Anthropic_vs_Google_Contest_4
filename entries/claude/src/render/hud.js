// HUD và các lớp chữ phủ lên màn chơi: thanh năng lượng, lịch sử, Echo, điểm neo, gợi ý, tiêu đề màn.

import { FPS } from '../core/constants.js';
import { THEME, FONT, VIEW_W, HUD_H, MAP_H, CAPTION_H, VIEW_H } from './theme.js';
import { clamp, roundRectPath, wrapText } from './draw-utils.js';

const label = (g, text, x, y, { size = 11, color = THEME.muted, align = 'left', weight = 600 } = {}) => {
  g.font = `${weight} ${size}px ${FONT}`;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = 'alphabetic';
  g.fillText(text, x, y);
};

function drawBar(g, x, y, w, h, ratio, { fill, back = 'rgba(255,255,255,0.08)', border = null, radius = 4 }) {
  roundRectPath(g, x, y, w, h, radius);
  g.fillStyle = back;
  g.fill();
  const fw = clamp(ratio, 0, 1) * w;
  if (fw > 0.5) {
    g.save();
    roundRectPath(g, x, y, w, h, radius);
    g.clip();
    g.fillStyle = fill;
    g.fillRect(x, y, fw, h);
    g.restore();
  }
  if (border) {
    roundRectPath(g, x, y, w, h, radius);
    g.strokeStyle = border;
    g.lineWidth = 1.5;
    g.stroke();
  }
}

export function drawHud(g, game, { index, total, deniedFlash }) {
  const { rules } = game.level;

  const bg = g.createLinearGradient(0, 0, 0, HUD_H);
  bg.addColorStop(0, '#0d1330');
  bg.addColorStop(1, '#0a0f27');
  g.fillStyle = bg;
  g.fillRect(0, 0, VIEW_W, HUD_H);
  g.fillStyle = 'rgba(114,131,224,0.35)';
  g.fillRect(0, HUD_H - 1, VIEW_W, 1);

  // Trái: tên màn
  label(g, `MÀN ${index + 1} / ${total}`, 18, 22, { size: 11, color: THEME.rewind });
  label(g, game.level.name, 18, 46, { size: 20, color: THEME.ink, weight: 700 });

  // Giữa: năng lượng + lịch sử
  const bx = 330;
  const bw = 310;
  const low = game.energy / rules.energyMax < 0.2;
  label(g, 'NĂNG LƯỢNG TUA', bx, 17);
  label(g, `${(game.energy / FPS).toFixed(1)} s`, bx + bw, 17, { align: 'right', color: low ? THEME.danger : THEME.ink });
  const flash = deniedFlash > 0 && Math.floor(deniedFlash / 4) % 2 === 0;
  drawBar(g, bx, 22, bw, 13, game.energy / rules.energyMax, {
    fill: low ? THEME.danger : THEME.rewind,
    border: flash ? THEME.danger : 'rgba(114,131,224,0.5)',
  });
  g.fillStyle = 'rgba(8,12,31,0.55)';
  for (let s = 1; s * FPS < rules.energyMax; s++) g.fillRect(bx + (s * FPS / rules.energyMax) * bw - 0.5, 23, 1, 11);

  drawBar(g, bx, 41, bw, 5, game.history.length / game.history.capacity, { fill: '#8a7cff', radius: 2 });
  label(g, `LỊCH SỬ ${(game.history.length / FPS).toFixed(1)} / ${(game.history.capacity / FPS).toFixed(1)} s`, bx, 59, { size: 10 });

  // Phải: Echo, điểm neo, phím
  const rx = 672;
  if (rules.echo) {
    label(g, 'ECHO', rx, 22, { size: 11 });
    for (let i = 0; i < rules.maxEchoes; i++) {
      const cx = rx + 48 + i * 20;
      g.beginPath();
      g.arc(cx, 18, 6, 0, Math.PI * 2);
      if (i < game.echoCount) {
        g.fillStyle = THEME.echo;
        g.shadowColor = THEME.echo;
        g.shadowBlur = 8;
        g.fill();
        g.shadowBlur = 0;
      } else {
        g.strokeStyle = 'rgba(199,168,255,0.5)';
        g.lineWidth = 1.5;
        g.stroke();
      }
    }
  }
  if (rules.anchor) {
    label(g, 'NEO', rx, 42, { size: 11 });
    const ax = rx + 48;
    g.beginPath();
    g.moveTo(ax, 34);
    g.lineTo(ax + 7, 41);
    g.lineTo(ax, 48);
    g.lineTo(ax - 7, 41);
    g.closePath();
    if (game.hasAnchor) {
      g.fillStyle = THEME.amber;
      g.shadowColor = THEME.amber;
      g.shadowBlur = 8;
      g.fill();
      g.shadowBlur = 0;
    } else {
      g.strokeStyle = 'rgba(255,178,63,0.55)';
      g.lineWidth = 1.5;
      g.stroke();
    }
    label(g, `quay về −${(rules.anchorCost / FPS).toFixed(1)} s`, ax + 14, 45, { size: 10 });
  }
  const keys = ['Q: tua'];
  if (rules.echo) keys.push('E: tua + Echo');
  if (rules.anchor) keys.push('F: neo', 'G: về neo');
  keys.push('R: lại', 'P: dừng');
  label(g, keys.join('  ·  '), VIEW_W - 16, 59, { size: 10, align: 'right' });
}

/**
 * Dải gợi ý bên dưới bản đồ (cao CAPTION_H, không đè lên gameplay). `tone` = 'info' | 'danger'.
 * Tự thu nhỏ chữ để vừa tối đa hai dòng.
 */
export function drawCaption(g, text, tone = 'info') {
  const top = HUD_H + MAP_H;
  const bg = g.createLinearGradient(0, top, 0, VIEW_H);
  bg.addColorStop(0, '#0a0f27');
  bg.addColorStop(1, '#0d1330');
  g.fillStyle = bg;
  g.fillRect(0, top, VIEW_W, CAPTION_H);
  g.fillStyle = tone === 'danger' ? 'rgba(255,93,115,0.8)' : 'rgba(114,131,224,0.35)';
  g.fillRect(0, top, VIEW_W, 1.5);
  if (!text) return;

  let size = 17;
  let lines;
  for (; size >= 13; size--) {
    g.font = `500 ${size}px ${FONT}`;
    lines = wrapText(g, text, VIEW_W - 64);
    if (lines.length <= 2) break;
  }
  const lineH = size + 5;
  const blockH = lines.length * lineH;
  g.fillStyle = tone === 'danger' ? '#ffd3da' : THEME.ink;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  const firstBaseline = top + (CAPTION_H - blockH) / 2 + size;
  lines.forEach((line, i) => g.fillText(line, VIEW_W / 2, firstBaseline + i * lineH));
}

/** Thẻ tiêu đề màn hiện lên rồi mờ dần ở những giây đầu. `frames` = số khung hình đã chơi. */
export function drawIntro(g, level, index, frames) {
  const total = 190;
  if (frames >= total) return;
  const alpha = Math.min(1, frames / 20, (total - frames) / 40);
  if (alpha <= 0) return;
  g.save();
  g.globalAlpha = alpha;
  const cy = HUD_H + 120;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.shadowColor = 'rgba(0,0,0,0.6)';
  g.shadowBlur = 14;
  g.font = `700 13px ${FONT}`;
  g.fillStyle = THEME.rewind;
  g.fillText(`MÀN ${index + 1}`, VIEW_W / 2, cy - 38);
  g.font = `800 38px ${FONT}`;
  g.fillStyle = THEME.ink;
  g.fillText(level.name, VIEW_W / 2, cy + 2);
  g.font = `italic 500 18px ${FONT}`;
  g.fillStyle = THEME.muted;
  g.fillText(level.subtitle, VIEW_W / 2, cy + 34);
  g.restore();
}

/** Biểu ngữ "TUA NGƯỢC" (hai tam giác ngược + chữ) hiện khi đang tua. */
export function drawRewindBanner(g, time, text = 'TUA NGƯỢC') {
  const cx = VIEW_W / 2;
  const y = HUD_H + 34;
  const flicker = 0.75 + 0.25 * Math.sin(time * 0.5);
  g.save();
  g.globalAlpha = flicker;
  g.font = `800 20px ${FONT}`;
  const tw = g.measureText(text).width;
  const x0 = cx - tw / 2 - 44;
  g.fillStyle = THEME.rewind;
  g.shadowColor = THEME.rewind;
  g.shadowBlur = 14;
  for (let i = 0; i < 2; i++) {
    const ox = x0 + i * 16 + ((time * 0.4) % 6);
    g.beginPath();
    g.moveTo(ox + 12, y - 11);
    g.lineTo(ox, y - 1);
    g.lineTo(ox + 12, y + 9);
    g.closePath();
    g.fill();
  }
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.fillText(text, cx - tw / 2 + 4, y + 8);
  g.restore();
}

export function drawToast(g, text, ttl) {
  if (!text || ttl <= 0) return;
  g.save();
  g.globalAlpha = Math.min(1, ttl / 20);
  g.font = `600 15px ${FONT}`;
  const w = g.measureText(text).width + 36;
  const x = (VIEW_W - w) / 2;
  const y = HUD_H + 14;
  roundRectPath(g, x, y, w, 32, 10);
  g.fillStyle = 'rgba(8,12,31,0.88)';
  g.fill();
  g.strokeStyle = THEME.amber;
  g.lineWidth = 1.5;
  g.stroke();
  g.fillStyle = THEME.ink;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.fillText(text, VIEW_W / 2, y + 21);
  g.restore();
}
