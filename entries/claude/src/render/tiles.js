// Vẽ phần tĩnh của màn chơi (tường, gai) vào một lớp ngoài màn hình để dùng lại mỗi khung hình.

import { TILE, COLS, ROWS } from '../core/constants.js';
import { isWall } from '../core/level.js';
import { THEME } from './theme.js';
import { tileHash } from './draw-utils.js';

function drawWall(g, level, tx, ty) {
  const solid = (x, y) => isWall(level, x, y);
  const x = tx * TILE;
  const y = ty * TILE;
  g.fillStyle = THEME.wall;
  g.fillRect(x, y, TILE, TILE);

  const h = tileHash(tx, ty);
  g.fillStyle = `rgba(255,255,255,${0.015 + (h % 4) * 0.012})`;
  g.fillRect(x + (h % 7), y + ((h >>> 3) % 9) + 4, 10 + (h % 9), 5);
  g.fillStyle = 'rgba(0,0,0,0.12)';
  g.fillRect(x + ((h >>> 5) % 12) + 4, y + ((h >>> 9) % 14) + 8, 7, 3);

  if (!solid(tx, ty - 1)) {
    g.fillStyle = THEME.wallEdge;
    g.fillRect(x, y, TILE, 3);
    g.fillStyle = 'rgba(114,131,224,0.22)';
    g.fillRect(x, y + 3, TILE, 4);
  }
  if (!solid(tx, ty + 1)) {
    g.fillStyle = THEME.wallDark;
    g.fillRect(x, y + TILE - 3, TILE, 3);
  }
  if (!solid(tx - 1, ty)) {
    g.fillStyle = THEME.wallLight;
    g.fillRect(x, y, 2, TILE);
  }
  if (!solid(tx + 1, ty)) {
    g.fillStyle = THEME.wallDark;
    g.fillRect(x + TILE - 2, y, 2, TILE);
  }
}

function drawSpikes(g, tx, ty) {
  const x = tx * TILE;
  const base = ty * TILE + TILE;
  const top = ty * TILE + 16;
  for (let i = 0; i < 3; i++) {
    const x0 = x + 1 + i * 10.3;
    const grad = g.createLinearGradient(0, top, 0, base);
    grad.addColorStop(0, '#ffb0bb');
    grad.addColorStop(0.35, THEME.spike);
    grad.addColorStop(1, '#a3243a');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(x0, base);
    g.lineTo(x0 + 5.2, top);
    g.lineTo(x0 + 10.4, base);
    g.closePath();
    g.fill();
  }
}

/** Vẽ toàn bộ phần tĩnh của `level` lên ngữ cảnh `g` (gốc tọa độ ở góc trên trái bản đồ). */
export function drawStaticTiles(g, level) {
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      if (level.solid[ty * COLS + tx]) drawWall(g, level, tx, ty);
    }
  }
  for (const s of level.spikes) drawSpikes(g, s.tx, s.ty);
}
