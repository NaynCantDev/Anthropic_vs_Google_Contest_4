// Vật lý AABB trên lưới ô. Tất định: cùng trạng thái + cùng đầu vào => cùng kết quả.
// Echo dựa vào tính chất này để phát lại đúng hành động đã ghi.

import { TILE, PLAYER_W, PLAYER_H, INPUT, PHYSICS } from './constants.js';

const EPS = 1e-4;

export function createBody(x, y) {
  return { x, y, vx: 0, vy: 0, grounded: false, coyote: 0, buffer: 0, prevJump: false, facing: 1 };
}

export function cloneBody(b) {
  return {
    x: b.x,
    y: b.y,
    vx: b.vx,
    vy: b.vy,
    grounded: b.grounded,
    coyote: b.coyote,
    buffer: b.buffer,
    prevJump: b.prevJump,
    facing: b.facing,
  };
}

/** Hộp va chạm của thân (người chơi hoặc Echo) giao với hình chữ nhật `r` (giao thật sự, không tính chạm mép). */
export function overlaps(b, r) {
  return b.x < r.x + r.w && b.x + PLAYER_W > r.x && b.y < r.y + r.h && b.y + PLAYER_H > r.y;
}

const approach = (value, target, step) =>
  value < target ? Math.min(value + step, target) : Math.max(value - step, target);

function moveX(b, solid) {
  b.x += b.vx;
  if (b.vx === 0) return;
  const top = Math.floor(b.y / TILE);
  const bottom = Math.floor((b.y + PLAYER_H - EPS) / TILE);
  if (b.vx > 0) {
    const tx = Math.floor((b.x + PLAYER_W - EPS) / TILE);
    for (let ty = top; ty <= bottom; ty++) {
      if (solid(tx, ty)) {
        b.x = tx * TILE - PLAYER_W;
        b.vx = 0;
        return;
      }
    }
  } else {
    const tx = Math.floor(b.x / TILE);
    for (let ty = top; ty <= bottom; ty++) {
      if (solid(tx, ty)) {
        b.x = (tx + 1) * TILE;
        b.vx = 0;
        return;
      }
    }
  }
}

function moveY(b, solid) {
  b.y += b.vy;
  b.grounded = false;
  const left = Math.floor(b.x / TILE);
  const right = Math.floor((b.x + PLAYER_W - EPS) / TILE);
  if (b.vy > 0) {
    const ty = Math.floor((b.y + PLAYER_H - EPS) / TILE);
    for (let tx = left; tx <= right; tx++) {
      if (solid(tx, ty)) {
        b.y = ty * TILE - PLAYER_H;
        b.vy = 0;
        b.grounded = true;
        return;
      }
    }
  } else if (b.vy < 0) {
    const ty = Math.floor(b.y / TILE);
    for (let tx = left; tx <= right; tx++) {
      if (solid(tx, ty)) {
        b.y = (ty + 1) * TILE;
        b.vy = 0;
        return;
      }
    }
  }
}

/**
 * Tiến thân `b` một tick theo mặt nạ phím `bits`.
 * `solid(tx, ty)` cho biết ô có chắn đường hay không.
 * Trả về `{ jumped, landed }` để lớp trên phát sự kiện âm thanh/hiệu ứng.
 */
export function stepBody(b, bits, solid) {
  const left = (bits & INPUT.LEFT) !== 0;
  const right = (bits & INPUT.RIGHT) !== 0;
  const jump = (bits & INPUT.JUMP) !== 0;
  const wasGrounded = b.grounded;

  const dir = (right ? 1 : 0) - (left ? 1 : 0);
  if (dir !== 0) b.facing = dir;
  const accel =
    dir !== 0
      ? b.grounded ? PHYSICS.accelGround : PHYSICS.accelAir
      : b.grounded ? PHYSICS.decelGround : PHYSICS.decelAir;
  b.vx = approach(b.vx, dir * PHYSICS.runSpeed, accel);

  const pressed = jump && !b.prevJump;
  b.prevJump = jump;
  b.coyote = b.grounded ? PHYSICS.coyoteTicks : Math.max(0, b.coyote - 1);
  b.buffer = pressed ? PHYSICS.jumpBufferTicks : Math.max(0, b.buffer - 1);

  let jumped = false;
  if (b.buffer > 0 && b.coyote > 0) {
    b.vy = -PHYSICS.jumpSpeed;
    b.coyote = 0;
    b.buffer = 0;
    b.grounded = false;
    jumped = true;
  }
  if (!jump && b.vy < -PHYSICS.jumpCut) b.vy = -PHYSICS.jumpCut;

  b.vy = Math.min(b.vy + PHYSICS.gravity, PHYSICS.maxFall);

  moveX(b, solid);
  moveY(b, solid);

  return { jumped, landed: !wasGrounded && b.grounded };
}
