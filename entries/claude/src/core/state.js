// Trạng thái thế giới (phần bị tua ngược) và các thao tác sao chép/khôi phục.
//
// Quy ước: mọi thứ thay đổi theo thời gian và cần được tua ngược đều nằm trong `state`.
// Phần "ngoài dòng thời gian" (năng lượng, thống kê, bộ đệm lịch sử) nằm ở lớp Game.

import { createBody, cloneBody } from './physics.js';

/**
 * state = {
 *   tick,          // chỉ số tick hiện tại của dòng thời gian
 *   status,        // 'playing' | 'dead' | 'won'
 *   deathReason,   // null | 'spikes' | 'pit' | 'crushed'
 *   player,        // thân của người chơi
 *   echoes,        // [{ body, inputs: Uint8Array, cursor }]  bóng phát lại hành động cũ
 *   levers,        // boolean[] song song với level.levers
 *   anchor,        // null | { tick, snap }  điểm neo thời gian (bất biến, chia sẻ tham chiếu)
 * }
 */
export function createState(level) {
  return {
    tick: 0,
    status: 'playing',
    deathReason: null,
    player: createBody(level.spawn.x, level.spawn.y),
    echoes: [],
    levers: level.levers.map(() => false),
    anchor: null,
  };
}

export function cloneEcho(e) {
  // `inputs` là Uint8Array không bao giờ bị sửa sau khi tạo nên được chia sẻ tham chiếu.
  return { body: cloneBody(e.body), inputs: e.inputs, cursor: e.cursor };
}

export function cloneState(s) {
  return {
    tick: s.tick,
    status: s.status,
    deathReason: s.deathReason,
    player: cloneBody(s.player),
    echoes: s.echoes.map(cloneEcho),
    levers: s.levers.slice(),
    anchor: s.anchor,
  };
}

/**
 * Khôi phục ảnh chụp `snap` thành trạng thái sống, trừ các vật thể MIỄN NHIỄM:
 * cần gạt hổ phách giữ nguyên trạng thái hiện tại nếu đang bật.
 */
export function restoreState(level, live, snap) {
  const next = cloneState(snap);
  level.levers.forEach((lever, i) => {
    if (lever.amber && live.levers[i]) next.levers[i] = true;
  });
  return next;
}
