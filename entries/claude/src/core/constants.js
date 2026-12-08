// Hằng số dùng chung cho toàn bộ lõi mô phỏng.
// Đơn vị: pixel logic và "tick" (1 tick = 1/60 giây). Mọi vận tốc tính theo px/tick.

export const TILE = 32;
export const COLS = 30;
export const ROWS = 15;
export const FPS = 60;

export const PLAYER_W = 20;
export const PLAYER_H = 28;

/** Mặt nạ bit của phím điều khiển, được ghi vào nhật ký đầu vào (để Echo phát lại). */
export const INPUT = Object.freeze({ LEFT: 1, RIGHT: 2, JUMP: 4 });

export const PHYSICS = Object.freeze({
  runSpeed: 3,
  accelGround: 0.6,
  accelAir: 0.35,
  decelGround: 0.8,
  decelAir: 0.15,
  gravity: 0.45,
  maxFall: 10,
  jumpSpeed: 8.8,
  /** Thả phím nhảy khi đang bay lên: vận tốc bị cắt xuống mức này (nhảy thấp hơn). */
  jumpCut: 3.2,
  coyoteTicks: 6,
  jumpBufferTicks: 6,
});

export const TIME = Object.freeze({
  /** Số tick được tua ngược trong mỗi khung hình (tua nhanh gấp đôi thời gian thực). */
  rewindTicksPerFrame: 2,
  /** Đoạn tương lai bị xóa phải dài ít nhất ngần này tick mới sinh ra Echo. */
  minEchoTicks: 20,
});

/** Giá trị mặc định cho luật của một màn chơi (màn có thể ghi đè). */
export const DEFAULT_RULES = Object.freeze({
  /** Cho phép Echo (giữ E để tua ngược và để lại bóng). */
  echo: false,
  maxEchoes: 1,
  /** Cho phép điểm neo thời gian (F đặt, G quay về). */
  anchor: false,
  anchorCost: 100,
  /** Số tick tối đa của bộ đệm lịch sử (tối đa có thể tua ngược). */
  historyTicks: 600,
  energyMax: 300,
  /** Năng lượng hồi lại mỗi tick thời gian chảy xuôi. */
  regen: 0.5,
});

/** Người chơi rơi quá điểm này (px) thì coi như rơi xuống hố. */
export const FALL_DEATH_Y = ROWS * TILE + 48;

/** Số kênh công tắc/cửa (đánh số 1..CHANNEL_COUNT). */
export const CHANNEL_COUNT = 4;
