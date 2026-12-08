import { test } from 'node:test';
import assert from 'node:assert/strict';
import { History } from '../src/core/history.js';

test('History: push/pop theo thứ tự LIFO', () => {
  const h = new History(5);
  [1, 2, 3].forEach((n) => h.push(n));
  assert.equal(h.length, 3);
  assert.equal(h.peek(), 3);
  assert.equal(h.pop(), 3);
  assert.equal(h.pop(), 2);
  assert.equal(h.pop(), 1);
  assert.equal(h.pop(), undefined);
  assert.equal(h.length, 0);
});

test('History: đầy thì loại ảnh cũ nhất, giữ đúng dung lượng', () => {
  const h = new History(3);
  for (let i = 1; i <= 7; i++) h.push(i);
  assert.equal(h.length, 3);
  assert.deepEqual([h.pop(), h.pop(), h.pop(), h.pop()], [7, 6, 5, undefined]);
});

test('History: peek không gỡ phần tử; clear làm rỗng và dùng lại được', () => {
  const h = new History(2);
  h.push('a');
  assert.equal(h.peek(), 'a');
  assert.equal(h.length, 1);
  h.clear();
  assert.equal(h.length, 0);
  assert.equal(h.peek(), undefined);
  h.push('b');
  assert.equal(h.pop(), 'b');
});

test('History: dung lượng không hợp lệ bị từ chối', () => {
  for (const bad of [0, -1, 1.5, NaN, undefined]) assert.throws(() => new History(bad), RangeError);
});

test('History: vòng đệm hoạt động đúng sau nhiều lần quay vòng và pop xen kẽ', () => {
  const h = new History(4);
  for (let i = 0; i < 10; i++) h.push(i);
  assert.equal(h.pop(), 9); // còn 6,7,8
  h.push(100); // 6,7,8,100
  assert.deepEqual([h.pop(), h.pop(), h.pop(), h.pop(), h.pop()], [100, 8, 7, 6, undefined]);
});
