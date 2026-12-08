// Kiểm thử các phần giao diện không cần DOM: lưu trữ tiến trình, ánh xạ phím, gom ô cửa để vẽ.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeProgress, loadProgress, saveProgress, DEFAULT_PROGRESS } from '../src/ui/storage.js';
import { Input, KEYS } from '../src/ui/input.js';
import { buildDoorSegments } from '../src/render/renderer.js';
import { LEVELS } from '../src/core/levels.js';
import { makeLevel } from './helpers/levels.mjs';

// ------------------------------------------------------------------ lưu trữ

test('tiến trình: dữ liệu hỏng/độc hại được chuẩn hóa về giá trị hợp lệ', () => {
  assert.deepEqual(sanitizeProgress(null, 5), DEFAULT_PROGRESS);
  assert.deepEqual(sanitizeProgress('rác', 5), DEFAULT_PROGRESS);
  assert.deepEqual(sanitizeProgress([], 5), DEFAULT_PROGRESS);
  const out = sanitizeProgress({ unlocked: 99, best: { a: 12.5, b: -1, c: 'x', d: NaN, e: Infinity, f: 3 }, muted: 'true' }, 5);
  assert.equal(out.unlocked, 4, 'không vượt quá màn cuối');
  assert.deepEqual(out.best, { a: 12.5, f: 3 }, 'chỉ giữ thời gian là số dương hữu hạn');
  assert.equal(out.muted, false, 'muted chỉ nhận đúng boolean true');
  assert.equal(sanitizeProgress({ unlocked: -3 }, 5).unlocked, 0);
  assert.equal(sanitizeProgress({ unlocked: 1.5 }, 5).unlocked, 0);
});

test('tiến trình: lưu rồi đọc lại; localStorage lỗi/không có thì vẫn chạy', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  try {
    const store = new Map();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) },
    });
    saveProgress({ unlocked: 2, best: { x: 9.9 }, muted: true });
    assert.deepEqual(loadProgress(5), { unlocked: 2, best: { x: 9.9 }, muted: true });

    store.set([...store.keys()][0], '{không phải json');
    assert.deepEqual(loadProgress(5), DEFAULT_PROGRESS, 'JSON hỏng thì dùng mặc định');

    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem() {
          throw new Error('bị chặn');
        },
        setItem() {
          throw new Error('bị chặn');
        },
      },
    });
    assert.deepEqual(loadProgress(5), DEFAULT_PROGRESS);
    assert.doesNotThrow(() => saveProgress({ unlocked: 1, best: {}, muted: false }));
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  }
});

// ------------------------------------------------------------------ bàn phím

test('bàn phím: ánh xạ phím nhiều bố cục (mũi tên, WASD, Space, Shift) sang điều khiển', () => {
  const input = new Input();
  const read = (...codes) => {
    input.held = new Set(codes);
    return input.read();
  };
  assert.equal(read('ArrowLeft').left, true);
  assert.equal(read('KeyA').left, true);
  assert.equal(read('ArrowRight').right, true);
  assert.equal(read('KeyD').right, true);
  for (const jump of ['ArrowUp', 'KeyW', 'Space']) assert.equal(read(jump).jump, true, jump);
  for (const rewind of ['KeyQ', 'ShiftLeft', 'ShiftRight']) assert.equal(read(rewind).rewind, true, rewind);
  assert.equal(read('KeyE').echo, true);
  assert.deepEqual(Object.keys(KEYS).sort(), ['echo', 'jump', 'left', 'returnAnchor', 'rewind', 'right', 'setAnchor']);
  const none = read();
  assert.equal(none.left || none.right || none.jump || none.rewind || none.echo, false);
});

test('bàn phím: F/G là phím bấm một lần (cờ bị xóa sau khi đọc); tắt đầu vào thì không điều khiển', () => {
  const input = new Input();
  input.pressed.add('KeyF');
  input.held.add('KeyF');
  assert.equal(input.read().setAnchor, true);
  assert.equal(input.read().setAnchor, false, 'đọc lần hai: đã tiêu thụ');
  input.pressed.add('KeyG');
  assert.equal(input.read().returnAnchor, true);

  input.enabled = false;
  input.pressed.add('KeyF');
  input.held.add('ArrowRight');
  assert.deepEqual(input.read(), {});
  assert.equal(input.pressed.size, 0, 'khi tắt đầu vào, cờ nhấn tồn đọng bị xóa');
  input.enabled = true;
  assert.equal(input.read().setAnchor, false, 'không rò cờ cũ sang khi bật lại');
});

test('bàn phím: releaseAll thả mọi phím; takePressed tiêu thụ phím hệ thống', () => {
  const input = new Input();
  input.held.add('ArrowRight');
  input.pressed.add('KeyR');
  assert.equal(input.takePressed('KeyR', 'KeyP'), true);
  assert.equal(input.takePressed('KeyR'), false);
  input.releaseAll();
  assert.equal(input.read().right, false);
});

// ------------------------------------------------------------------ gom cửa

test('gom cửa: các ô liền nhau theo chiều dọc cùng kênh thành một tấm', () => {
  const l3 = LEVELS.find((l) => l.id === 'hai-cong-tac');
  assert.deepEqual(buildDoorSegments(l3), [
    { tx: 12, ty0: 8, ty1: 12, ch: 1 },
    { tx: 24, ty0: 8, ty1: 12, ch: 2 },
  ]);
  for (const level of LEVELS) {
    const covered = buildDoorSegments(level).reduce((n, s) => n + (s.ty1 - s.ty0 + 1), 0);
    assert.equal(covered, level.doors.length, `${level.id}: mọi ô cửa đều thuộc một tấm`);
  }
});

test('gom cửa: ô cách quãng hoặc khác kênh không bị gộp', () => {
  const level = makeLevel([[10, 8, '1'], [10, 9, '1'], [10, 11, '1'], [11, 8, '2'], [3, 12, 'a'], [4, 12, 'b']]);
  assert.deepEqual(buildDoorSegments(level), [
    { tx: 10, ty0: 8, ty1: 9, ch: 1 },
    { tx: 10, ty0: 11, ty1: 11, ch: 1 },
    { tx: 11, ty0: 8, ty1: 8, ch: 2 },
  ]);
});
