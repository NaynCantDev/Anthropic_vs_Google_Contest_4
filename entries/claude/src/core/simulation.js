// Một tick mô phỏng thế giới (thời gian chảy xuôi).

import { COLS, ROWS, CHANNEL_COUNT, FALL_DEATH_Y } from './constants.js';
import { overlaps, stepBody } from './physics.js';
import { isWall } from './level.js';

/**
 * Tính trạng thái công tắc/cửa từ vị trí hiện tại của các thân và cần gạt.
 * Cửa kênh `ch` mở khi kênh có ít nhất một công tắc và MỌI công tắc đều đang bật.
 * @returns {{ plateDown: boolean[], open: boolean[] }}  `open` đánh chỉ số theo kênh (1..4).
 */
export function deriveChannels(level, state) {
  const bodies = [state.player];
  for (const e of state.echoes) bodies.push(e.body);

  const total = new Array(CHANNEL_COUNT + 1).fill(0);
  const active = new Array(CHANNEL_COUNT + 1).fill(0);

  const plateDown = level.plates.map((plate) => {
    const down = bodies.some((b) => overlaps(b, plate.rect));
    total[plate.ch]++;
    if (down) active[plate.ch]++;
    return down;
  });
  level.levers.forEach((lever, i) => {
    total[lever.ch]++;
    if (state.levers[i]) active[lever.ch]++;
  });

  const open = total.map((t, ch) => ch > 0 && t > 0 && active[ch] === t);
  return { plateDown, open };
}

function makeSolid(level, open) {
  return (tx, ty) => {
    if (isWall(level, tx, ty)) return true;
    if (ty >= ROWS) return false; // dưới đáy bản đồ: hố, không có cửa
    const ch = level.doorAt[ty * COLS + tx];
    return ch > 0 && !open[ch];
  };
}

/** Lý do thân bị loại: 'pit' | 'spikes' | 'crushed' | null. */
export function hazardOf(level, body, open) {
  if (body.y > FALL_DEATH_Y) return 'pit';
  for (const s of level.spikes) if (overlaps(body, s.rect)) return 'spikes';
  for (const d of level.doors) if (!open[d.ch] && overlaps(body, d.rect)) return 'crushed';
  return null;
}

/**
 * Tiến thế giới một tick. Không làm gì nếu `state.status !== 'playing'`.
 * @param {number} bits  mặt nạ phím của người chơi (xem INPUT)
 * @param {(type: string, data?: object) => void} [emit]  nhận sự kiện cho âm thanh/hiệu ứng
 */
export function stepWorld(level, state, bits, emit = () => {}) {
  if (state.status !== 'playing') return;

  const before = deriveChannels(level, state);
  const solid = makeSolid(level, before.open);

  const p = state.player;
  const res = stepBody(p, bits, solid);
  if (res.jumped) emit('jump', { x: p.x, y: p.y });
  if (res.landed) emit('land', { x: p.x, y: p.y });

  for (const e of state.echoes) {
    const input = e.cursor < e.inputs.length ? e.inputs[e.cursor] : 0;
    e.cursor++;
    stepBody(e.body, input, solid);
  }

  // Cần gạt: chạm là bật (người chơi hoặc Echo).
  level.levers.forEach((lever, i) => {
    if (state.levers[i]) return;
    const touched = overlaps(p, lever.rect) || state.echoes.some((e) => overlaps(e.body, lever.rect));
    if (touched) {
      state.levers[i] = true;
      emit('lever', { index: i, amber: lever.amber });
    }
  });

  state.tick++;

  const after = deriveChannels(level, state);
  before.plateDown.forEach((was, i) => {
    if (was !== after.plateDown[i]) emit('plate', { index: i, down: after.plateDown[i] });
  });
  for (let ch = 1; ch <= CHANNEL_COUNT; ch++) {
    if (before.open[ch] !== after.open[ch]) emit('door', { ch, open: after.open[ch] });
  }

  // Echo chỉ là ký ức: gặp nguy hiểm thì tan biến.
  for (let i = state.echoes.length - 1; i >= 0; i--) {
    if (hazardOf(level, state.echoes[i].body, after.open)) {
      state.echoes.splice(i, 1);
      emit('echoLost');
    }
  }

  const reason = hazardOf(level, p, after.open);
  if (reason) {
    state.status = 'dead';
    state.deathReason = reason;
    emit('death', { reason });
    return;
  }
  if (overlaps(p, level.exit.rect)) {
    state.status = 'won';
    emit('win');
  }
}
