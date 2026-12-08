// Bot điều khiển vòng kín: chơi một Game không đầu (headless) như người chơi thật,
// chỉ qua Game.update(controls). Dùng để chứng minh mỗi màn giải được.

import { PLAYER_W, PLAYER_H } from '../../src/core/constants.js';

export class Bot {
  constructor(game, { maxFrames = 20000 } = {}) {
    this.game = game;
    this.maxFrames = maxFrames;
    this.frames = 0;
  }

  get p() {
    return this.game.state.player;
  }

  /** Tâm ngang của người chơi (px). */
  get cx() {
    return this.p.x + PLAYER_W / 2;
  }

  /** Chân của người chơi (px, y cạnh dưới). */
  get feet() {
    return this.p.y + PLAYER_H;
  }

  get status() {
    return this.game.state.status;
  }

  step(controls = {}) {
    if (++this.frames > this.maxFrames) throw new Error(`Bot: vượt quá ${this.maxFrames} khung hình`);
    this.game.update(controls);
  }

  hold(n, controls = {}) {
    for (let i = 0; i < n; i++) this.step(controls);
  }

  /**
   * Lặp với `controls` (đối tượng hoặc hàm của game) cho tới khi `pred(game)` đúng.
   * Khi màn đã thắng thì mô phỏng dừng hẳn nên không chờ thêm.
   */
  until(pred, controls = {}, { max = 1500, label = 'điều kiện' } = {}) {
    for (let i = 0; !pred(this.game) && this.status !== 'won'; i++) {
      if (i >= max) {
        const p = this.p;
        throw new Error(`Bot kẹt khi chờ ${label} (x=${p.x.toFixed(1)}, y=${p.y.toFixed(1)}, tick=${this.game.state.tick}, status=${this.status})`);
      }
      this.step(typeof controls === 'function' ? controls(this.game) : controls);
    }
  }

  /** Chạy theo hướng `dir` (+1 phải, -1 trái) tới khi tâm vượt x. */
  runTo(x, dir = 1) {
    const c = dir > 0 ? { right: true } : { left: true };
    this.until(() => (dir > 0 ? this.cx >= x : this.cx <= x), c, { label: `chạy tới x=${x}` });
  }

  /** Đi tới x rồi dừng hẳn (không lố quá 4 px). */
  walkTo(x, tol = 2) {
    this.until(
      () => Math.abs(this.cx - x) <= tol,
      () => ({ right: this.cx < x - tol, left: this.cx > x + tol }),
      { label: `đi tới x=${x}` },
    );
    this.hold(8);
  }

  /** Giữ phải + nhảy tới khi đáp xuống đất (đứng yên trên một mặt phẳng) thỏa `landed(game)`. */
  jumpRight(landed, dir = 1) {
    const c = { right: dir > 0, left: dir < 0, jump: true };
    this.until(landed, c, { label: 'đáp xuống sau cú nhảy' });
  }
}

/** Tạo bot với Game mới cho màn `level`. */
export async function botFor(level) {
  const { Game } = await import('../../src/core/game.js');
  return new Bot(new Game(level));
}
