// Tạo màn thử nghiệm nhỏ cho kiểm thử đơn vị.

import { COLS, ROWS } from '../../src/core/constants.js';
import { parseLevel } from '../../src/core/level.js';

/** Bản đồ trống: tường bao quanh, sàn ở hàng 13-14. `edits` = [[cột, hàng, ký hiệu], ...]. */
export function makeMap(edits = []) {
  const rows = Array.from({ length: ROWS }, (_, r) =>
    (r === 0 || r >= 13 ? '#'.repeat(COLS) : `#${'.'.repeat(COLS - 2)}#`).split(''),
  );
  for (const [col, row, glyph] of edits) rows[row][col] = glyph;
  return rows.map((r) => r.join(''));
}

/** Màn thử nghiệm với S ở (2,12) và X ở (27,12) cộng thêm `edits`. */
export function makeLevel(edits = [], rules = {}) {
  return parseLevel({
    id: 'test',
    name: 'Thử nghiệm',
    map: makeMap([[2, 12, 'S'], [27, 12, 'X'], ...edits]),
    rules,
  });
}
