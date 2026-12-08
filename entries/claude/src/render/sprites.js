// Vẽ các đối tượng động bằng mã (không dùng ảnh): nhân vật, Echo, công tắc, cửa, cổng thoát, điểm neo.

import { TILE, PLAYER_W, PLAYER_H } from '../core/constants.js';
import { THEME } from './theme.js';
import { clamp, roundRectPath } from './draw-utils.js';

/** Vẽ một thân (người chơi hoặc Echo). `look`: { body, dark, glow, alpha }. */
export function drawBody(g, b, look, time, { dead = false } = {}) {
  const speed = Math.abs(b.vx);
  const stretchY = clamp(1 - b.vy * 0.011, 0.88, 1.16);
  const stretchX = 1 / stretchY;
  const cycle = time * 0.4;
  const running = b.grounded && speed > 0.6;
  const bob = running ? Math.abs(Math.sin(cycle)) * 1.4 : Math.sin(time * 0.08) * 0.5;

  g.save();
  g.globalAlpha = look.alpha ?? 1;
  g.translate(b.x + PLAYER_W / 2, b.y + PLAYER_H);
  g.scale(stretchX, stretchY);

  if (look.glow) {
    g.shadowColor = look.glow;
    g.shadowBlur = 14;
  }

  // Chân
  const legSwing = running ? Math.sin(cycle) * 3 : 0;
  g.fillStyle = look.dark;
  g.fillRect(-6 + legSwing, -6, 4, 6);
  g.fillRect(2 - legSwing, -6, 4, 6);

  // Thân
  const top = -PLAYER_H + 2 - bob * 0.5;
  roundRectPath(g, -PLAYER_W / 2, top, PLAYER_W, PLAYER_H - 7, 6);
  const grad = g.createLinearGradient(0, top, 0, top + PLAYER_H);
  grad.addColorStop(0, look.body);
  grad.addColorStop(1, look.dark);
  g.fillStyle = grad;
  g.fill();
  g.shadowBlur = 0;

  // Kính che mặt + mắt (nhìn theo hướng di chuyển)
  const f = b.facing >= 0 ? 1 : -1;
  g.fillStyle = '#0b1230';
  roundRectPath(g, -7 + f * 1.5, top + 4, 14, 8, 3);
  g.fill();
  g.fillStyle = dead ? THEME.danger : '#e9fbff';
  if (dead) {
    g.fillRect(-4 + f * 1.5, top + 6, 3, 1.5);
    g.fillRect(1 + f * 1.5, top + 6, 3, 1.5);
  } else {
    g.fillRect(-4 + f * 2.5, top + 6, 3, 3);
    g.fillRect(1 + f * 2.5, top + 6, 3, 3);
  }

  // Lõi thời gian trước ngực
  g.fillStyle = THEME.amber;
  g.shadowColor = THEME.amber;
  g.shadowBlur = 8;
  g.beginPath();
  g.arc(0, top + 17, 2.4 + Math.sin(time * 0.12) * 0.4, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

export function drawPlate(g, plate, amt) {
  const x = plate.tx * TILE;
  const y = plate.ty * TILE;
  const color = THEME.channels[plate.ch];
  g.fillStyle = '#0d1230';
  g.fillRect(x + 1, y + 26, 30, 6);
  const drop = amt * 4;
  g.fillStyle = color;
  if (amt > 0.5) {
    g.shadowColor = color;
    g.shadowBlur = 12;
  }
  roundRectPath(g, x + 4, y + 24 + drop, 24, 7 - drop, 2);
  g.fill();
  g.shadowBlur = 0;
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.fillRect(x + 6, y + 25 + drop, 20, 1.5);
}

export function drawLever(g, lever, amt, time) {
  const x = lever.tx * TILE;
  const y = lever.ty * TILE;
  const color = THEME.channels[lever.ch];
  const pivotX = x + 16;
  const pivotY = y + 25;

  if (lever.amber) {
    // Hào quang hổ phách: dấu hiệu "miễn nhiễm với thời gian".
    const pulse = 0.5 + 0.5 * Math.sin(time * 0.07);
    const aura = g.createRadialGradient(pivotX, pivotY - 6, 2, pivotX, pivotY - 6, 24);
    aura.addColorStop(0, `rgba(255,178,63,${0.28 + pulse * 0.18})`);
    aura.addColorStop(1, 'rgba(255,178,63,0)');
    g.fillStyle = aura;
    g.fillRect(x - 8, y - 8, TILE + 16, TILE + 16);
  }

  g.fillStyle = '#0d1230';
  roundRectPath(g, x + 7, y + 23, 18, 9, 3);
  g.fill();
  g.fillStyle = lever.amber ? '#6b4a14' : '#26305f';
  g.fillRect(x + 9, y + 25, 14, 2);

  const angle = -0.75 + amt * 1.5;
  const len = 17;
  const kx = pivotX + Math.sin(angle) * len;
  const ky = pivotY - Math.cos(angle) * len;
  g.strokeStyle = lever.amber ? '#ffd28a' : '#b9c5ff';
  g.lineWidth = 3;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(pivotX, pivotY);
  g.lineTo(kx, ky);
  g.stroke();

  const fill = lever.amber ? THEME.amber : color;
  g.fillStyle = fill;
  g.shadowColor = fill;
  g.shadowBlur = amt > 0.5 ? 14 : 6;
  g.beginPath();
  g.arc(kx, ky, lever.amber ? 5.5 : 4.5, 0, Math.PI * 2);
  g.fill();
  g.shadowBlur = 0;

  if (lever.amber) {
    // Chấm nhỏ màu kênh để biết cần gạt này điều khiển cửa nào.
    g.fillStyle = color;
    g.beginPath();
    g.arc(kx, ky, 2, 0, Math.PI * 2);
    g.fill();
  }
}

/** `seg` = { tx, ty0, ty1, ch }; `amt` = mức mở 0 (đóng) .. 1 (mở hẳn). */
export function drawDoor(g, seg, amt, time) {
  const color = THEME.channels[seg.ch];
  const x = seg.tx * TILE;
  const y0 = seg.ty0 * TILE;
  const fullH = (seg.ty1 - seg.ty0 + 1) * TILE;
  const h = fullH * (1 - amt);

  if (h > 1) {
    g.fillStyle = '#121838';
    g.fillRect(x + 2, y0, TILE - 4, h);
    // Sọc chéo màu kênh
    g.save();
    g.beginPath();
    g.rect(x + 2, y0, TILE - 4, h);
    g.clip();
    g.strokeStyle = color;
    g.globalAlpha = 0.28;
    g.lineWidth = 3;
    for (let k = -fullH; k < fullH + TILE; k += 12) {
      g.beginPath();
      g.moveTo(x, y0 + k);
      g.lineTo(x + TILE, y0 + k + TILE);
      g.stroke();
    }
    g.restore();
    g.strokeStyle = color;
    g.lineWidth = 2;
    g.shadowColor = color;
    g.shadowBlur = 8 + 4 * Math.sin(time * 0.1);
    g.strokeRect(x + 2, y0 + 1, TILE - 4, h - 2);
    g.shadowBlur = 0;
    g.fillStyle = color;
    g.fillRect(x + 2, y0 + h - 4, TILE - 4, 4);
  }
  // Bệ trên cố định + đèn báo trạng thái
  g.fillStyle = '#0d1230';
  g.fillRect(x, y0 - 2, TILE, 5);
  g.fillStyle = amt > 0.5 ? THEME.good : color;
  g.fillRect(x + 12, y0 - 1, 8, 3);
}

export function drawExit(g, exit, time) {
  const cx = exit.tx * TILE + TILE / 2;
  const cy = exit.ty * TILE + TILE / 2;
  const pulse = 1 + 0.07 * Math.sin(time * 0.08);
  g.save();
  g.translate(cx, cy);
  const grad = g.createRadialGradient(0, 0, 2, 0, 0, 28);
  grad.addColorStop(0, 'rgba(125,249,255,0.6)');
  grad.addColorStop(1, 'rgba(125,249,255,0)');
  g.fillStyle = grad;
  g.fillRect(-32, -32, 64, 64);
  g.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const dir = i % 2 ? -1 : 1;
    const a0 = time * 0.05 * dir + i;
    g.strokeStyle = `rgba(125,249,255,${0.95 - i * 0.25})`;
    g.beginPath();
    g.ellipse(0, 0, (9 + i * 3) * pulse, (14 + i * 2.5) * pulse, 0, a0, a0 + Math.PI * 1.5);
    g.stroke();
  }
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.beginPath();
  g.ellipse(0, 0, 3 * pulse, 6 * pulse, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/** Điểm neo thời gian: bóng mờ của nhân vật lúc đặt neo + đồng hồ cát hổ phách lơ lửng. */
export function drawAnchor(g, anchor, time) {
  const p = anchor.snap.player;
  const cx = p.x + PLAYER_W / 2;
  g.save();
  const beam = g.createLinearGradient(0, p.y - 70, 0, p.y + PLAYER_H);
  beam.addColorStop(0, 'rgba(255,178,63,0)');
  beam.addColorStop(1, 'rgba(255,178,63,0.35)');
  g.fillStyle = beam;
  g.fillRect(cx - 5, p.y - 70, 10, 70 + PLAYER_H);

  g.setLineDash([4, 3]);
  g.strokeStyle = 'rgba(255,178,63,0.8)';
  g.lineWidth = 1.5;
  g.strokeRect(p.x + 0.5, p.y + 0.5, PLAYER_W - 1, PLAYER_H - 1);
  g.setLineDash([]);

  const hy = p.y - 18 + Math.sin(time * 0.06) * 3;
  g.translate(cx, hy);
  g.rotate(Math.sin(time * 0.03) * 0.15);
  g.fillStyle = THEME.amber;
  g.shadowColor = THEME.amber;
  g.shadowBlur = 12;
  g.beginPath();
  g.moveTo(-6, -7);
  g.lineTo(6, -7);
  g.lineTo(1, 0);
  g.lineTo(6, 7);
  g.lineTo(-6, 7);
  g.lineTo(-1, 0);
  g.closePath();
  g.fill();
  g.restore();
}
