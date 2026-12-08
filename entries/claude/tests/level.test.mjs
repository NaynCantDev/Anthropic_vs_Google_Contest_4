import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../src/core/levels.js';
import { parseLevel, isWall } from '../src/core/level.js';
import { Game } from '../src/core/game.js';
import { COLS, ROWS, TILE } from '../src/core/constants.js';
import { makeMap } from './helpers/levels.mjs';

const def = (edits, extra = {}) => ({ id: 't', name: 't', map: makeMap([[2, 12, 'S'], [27, 12, 'X'], ...edits]), ...extra });

test('bản đồ: phân tích đúng các thực thể và tọa độ xuất phát', () => {
  const level = parseLevel(def([[5, 12, 'a'], [6, 12, 'l'], [7, 12, 'B'], [20, 12, '1'], [21, 12, '2'], [9, 12, '^']]));
  assert.deepEqual(level.start, { tx: 2, ty: 12 });
  assert.equal(level.exit.tx, 27);
  assert.deepEqual(level.plates.map((p) => p.ch), [1]);
  assert.deepEqual(level.levers.map((l) => [l.ch, l.amber]), [[1, false], [2, true]]);
  assert.equal(level.spikes.length, 1);
  assert.equal(level.doors.length, 2);
  assert.equal(level.spawn.x, 2 * TILE + 6);
  assert.equal(level.spawn.y, 13 * TILE - 28);
});

test('bản đồ: các lỗi định dạng bị từ chối với thông báo rõ ràng', () => {
  const good = makeMap([[2, 12, 'S'], [27, 12, 'X']]);
  assert.throws(() => parseLevel({ id: 'x', map: good.slice(1) }), /đúng 15 hàng/);
  assert.throws(() => parseLevel({ id: 'x', map: good.map((r, i) => (i === 3 ? `${r}.` : r)) }), /hàng 3 dài 31/);
  assert.throws(() => parseLevel({ id: 'x', map: makeMap([[27, 12, 'X']]) }), /thiếu điểm xuất phát/);
  assert.throws(() => parseLevel({ id: 'x', map: makeMap([[2, 12, 'S']]) }), /thiếu cổng thoát/);
  assert.throws(() => parseLevel(def([[5, 12, 'S']])), /nhiều hơn một điểm xuất phát/);
  assert.throws(() => parseLevel(def([[5, 12, 'X']])), /nhiều hơn một cổng thoát/);
  assert.throws(() => parseLevel(def([[5, 12, '?']])), /ký hiệu lạ/);
  assert.throws(() => parseLevel(def([[5, 12, '1']])), /cửa kênh 1 không có công tắc/);
  assert.throws(() => parseLevel(def([[5, 12, 'l']])), /công tắc kênh 1 không điều khiển cửa nào/);
  assert.throws(() => parseLevel(def([[5, 12, 'b'], [6, 12, '1']])), /kênh/);
});

test('bản đồ: ngoài biên trái/phải/trên là tường, dưới đáy là hố', () => {
  const level = parseLevel(def([]));
  assert.equal(isWall(level, -1, 5), true);
  assert.equal(isWall(level, COLS, 5), true);
  assert.equal(isWall(level, 5, -1), true);
  assert.equal(isWall(level, 5, ROWS), false);
  assert.equal(isWall(level, 5, 13), true);
  assert.equal(isWall(level, 5, 5), false);
});

test('năm màn chơi của bài thi đều hợp lệ và có id duy nhất', () => {
  assert.equal(LEVELS.length, 5);
  assert.equal(new Set(LEVELS.map((l) => l.id)).size, LEVELS.length);
  for (const level of LEVELS) {
    assert.ok(level.name && level.subtitle, `${level.id} thiếu tên/phụ đề`);
    // Nhân vật xuất phát phải đứng trên nền đặc.
    assert.equal(isWall(level, level.start.tx, level.start.ty + 1), true, `${level.id}: S không đứng trên nền`);
    // Bản đồ có biên kín: hàng trên cùng và hai cột ngoài cùng là tường.
    for (let tx = 0; tx < COLS; tx++) assert.equal(isWall(level, tx, 0), true, `${level.id}: hàng 0 hở tại ${tx}`);
    for (let ty = 0; ty < ROWS; ty++) {
      assert.equal(isWall(level, 0, ty), true, `${level.id}: cột 0 hở tại ${ty}`);
      assert.equal(isWall(level, COLS - 1, ty), true, `${level.id}: cột cuối hở tại ${ty}`);
    }
  }
});

test('gợi ý: luôn có ít nhất một dòng hiển thị được ở mọi thời điểm', () => {
  for (const level of LEVELS) {
    const game = new Game(level);
    assert.ok(level.hints.length > 0, `${level.id} không có gợi ý`);
    assert.ok(level.hints.at(-1).show(game), `${level.id}: gợi ý cuối phải luôn đúng`);
    const first = level.hints.find((h) => h.show(game));
    assert.ok(first && first.text.length > 5);
  }
});

test('độ khó tăng dần: màn càng về sau càng mở thêm cơ chế', () => {
  const [l1, l2, l3, l4, l5] = LEVELS;
  assert.deepEqual([l1, l2].map((l) => l.rules.echo || l.rules.anchor), [false, false]);
  assert.equal(l2.levers.some((l) => l.amber), true, 'màn 2 dạy vật hổ phách');
  assert.equal(l3.rules.echo, true);
  assert.equal(l4.rules.anchor, true);
  assert.ok(l4.rules.historyTicks < LEVELS[0].rules.historyTicks, 'màn 4 giới hạn lịch sử để buộc dùng điểm neo');
  assert.equal(l5.rules.echo && l5.rules.anchor, true);
  assert.ok(l5.rules.maxEchoes >= 2);
  assert.ok(l5.rules.historyTicks <= l4.rules.historyTicks);
});
