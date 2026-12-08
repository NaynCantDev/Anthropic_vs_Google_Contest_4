// Phân tích bản đồ ASCII thành dữ liệu màn chơi bất biến, và kiểm tra tính hợp lệ.
//
// Bảng ký hiệu (mỗi ô một ký tự):
//   #        tường đặc                 .  (hoặc dấu cách)  ô trống
//   ^        gai nhọn (chết)           S  điểm xuất phát     X  cổng thoát
//   1 2 3 4  cánh cửa kênh 1..4        (đóng = chắn đường, mở khi MỌI công tắc cùng kênh đang bật)
//   a b c d  bàn đạp kênh 1..4         (bật khi có người/Echo đứng lên)
//   l m n o  cần gạt kênh 1..4         (chạm là bật, giữ nguyên; BỊ tua ngược cùng thời gian)
//   A B C D  cần gạt HỔ PHÁCH kênh 1..4 (như cần gạt, nhưng MIỄN NHIỄM: tua ngược không làm nó tắt)

import { TILE, COLS, ROWS, CHANNEL_COUNT, DEFAULT_RULES, PLAYER_W, PLAYER_H } from './constants.js';

const DOOR_GLYPHS = '1234';
const PLATE_GLYPHS = 'abcd';
const LEVER_GLYPHS = 'lmno';
const AMBER_GLYPHS = 'ABCD';
const VALID_GLYPHS = new Set(['#', '.', ' ', '^', 'S', 'X', ...DOOR_GLYPHS, ...PLATE_GLYPHS, ...LEVER_GLYPHS, ...AMBER_GLYPHS]);

const rect = (x, y, w, h) => ({ x, y, w, h });

/**
 * @param {object} def  { id, name, subtitle, map: string[], rules?, hints? }
 * @returns {object} màn chơi đã phân tích (xem các trường bên dưới)
 */
export function parseLevel(def) {
  const fail = (msg) => {
    throw new Error(`Màn "${def.id ?? '?'}": ${msg}`);
  };

  if (!Array.isArray(def.map) || def.map.length !== ROWS) {
    fail(`bản đồ phải có đúng ${ROWS} hàng (có ${def.map?.length ?? 0})`);
  }

  const solid = new Uint8Array(COLS * ROWS);
  const doorAt = new Uint8Array(COLS * ROWS);
  const spikes = [];
  const doors = [];
  const plates = [];
  const levers = [];
  let start = null;
  let exit = null;

  def.map.forEach((row, ty) => {
    if (row.length !== COLS) fail(`hàng ${ty} dài ${row.length}, cần ${COLS}`);
    for (let tx = 0; tx < COLS; tx++) {
      const g = row[tx];
      if (!VALID_GLYPHS.has(g)) fail(`ký hiệu lạ "${g}" tại (${tx},${ty})`);
      const idx = ty * COLS + tx;
      const px = tx * TILE;
      const py = ty * TILE;
      if (g === '#') solid[idx] = 1;
      else if (g === '^') spikes.push({ tx, ty, rect: rect(px + 4, py + 18, 24, 14) });
      else if (g === 'S') {
        if (start) fail('có nhiều hơn một điểm xuất phát (S)');
        start = { tx, ty };
      } else if (g === 'X') {
        if (exit) fail('có nhiều hơn một cổng thoát (X)');
        exit = { tx, ty, rect: rect(px + 4, py, 24, TILE) };
      } else if (DOOR_GLYPHS.includes(g)) {
        const ch = DOOR_GLYPHS.indexOf(g) + 1;
        doorAt[idx] = ch;
        doors.push({ tx, ty, ch, rect: rect(px, py, TILE, TILE) });
      } else if (PLATE_GLYPHS.includes(g)) {
        plates.push({ tx, ty, ch: PLATE_GLYPHS.indexOf(g) + 1, rect: rect(px + 2, py + 24, 28, 8) });
      } else if (LEVER_GLYPHS.includes(g)) {
        levers.push({ tx, ty, ch: LEVER_GLYPHS.indexOf(g) + 1, amber: false, rect: rect(px + 4, py + 4, 24, 28) });
      } else if (AMBER_GLYPHS.includes(g)) {
        levers.push({ tx, ty, ch: AMBER_GLYPHS.indexOf(g) + 1, amber: true, rect: rect(px + 4, py + 4, 24, 28) });
      }
    }
  });

  if (!start) fail('thiếu điểm xuất phát (S)');
  if (!exit) fail('thiếu cổng thoát (X)');

  // Mỗi cửa phải có công tắc, mỗi công tắc phải điều khiển ít nhất một cửa.
  for (let ch = 1; ch <= CHANNEL_COUNT; ch++) {
    const nDoors = doors.filter((d) => d.ch === ch).length;
    const nTriggers = plates.filter((p) => p.ch === ch).length + levers.filter((l) => l.ch === ch).length;
    if (nDoors > 0 && nTriggers === 0) fail(`cửa kênh ${ch} không có công tắc nào`);
    if (nDoors === 0 && nTriggers > 0) fail(`công tắc kênh ${ch} không điều khiển cửa nào`);
  }

  const rules = { ...DEFAULT_RULES, ...(def.rules ?? {}) };
  if (rules.maxEchoes < 1) fail('maxEchoes phải >= 1');

  const level = {
    id: def.id,
    name: def.name,
    subtitle: def.subtitle ?? '',
    map: def.map,
    solid,
    doorAt,
    spikes,
    doors,
    plates,
    levers,
    start,
    exit,
    rules,
    hints: def.hints ?? [],
    spawn: {
      x: start.tx * TILE + (TILE - PLAYER_W) / 2,
      y: (start.ty + 1) * TILE - PLAYER_H,
    },
  };
  return level;
}

/** Ô có chắn đường vĩnh viễn không (tường). Ngoài biên trái/phải/trên là tường; dưới đáy là hố. */
export function isWall(level, tx, ty) {
  if (tx < 0 || tx >= COLS || ty < 0) return true;
  if (ty >= ROWS) return false;
  return level.solid[ty * COLS + tx] === 1;
}
