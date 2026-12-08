// Lớp Game: điều phối dòng thời gian của một màn chơi.
// Không phụ thuộc DOM nên chạy được trong Node (kiểm thử, lời giải tự động).
//
// QUY TẮC THỜI GIAN (được README mô tả lại cho người chơi):
//  * Mô phỏng chạy ở 60 tick/giây. Trước mỗi tick chảy xuôi, trạng thái thế giới được chụp vào
//    bộ đệm lịch sử (tối đa `historyTicks` ảnh), và đầu vào của tick đó được ghi vào nhật ký.
//  * TUA NGƯỢC (giữ Q hoặc E): mỗi khung hình lùi `rewindTicksPerFrame` tick theo từng khung hình,
//    mỗi tick tốn 1 năng lượng. Dừng khi hết năng lượng hoặc hết lịch sử.
//  * ECHO (giữ E): đoạn tương lai vừa bị xóa được phát lại như một bóng từ thời điểm đã lùi tới.
//    Bóng lặp lại chính xác các phím bạn từng bấm (không phải vị trí) và đứng yên khi hết nhật ký.
//  * ĐIỂM NEO (F đặt, G quay về): lưu hẳn một ảnh chụp ngoài bộ đệm nên quay về được dù đã quá xa.
//  * MIỄN NHIỄM: cần gạt hổ phách đang bật không bị tua ngược/quay về điểm neo làm tắt.
//  * Năng lượng, bộ đệm lịch sử và thống kê nằm NGOÀI dòng thời gian (không bị tua).

import { INPUT, TIME } from './constants.js';
import { History } from './history.js';
import { cloneState, createState, restoreState } from './state.js';
import { cloneBody } from './physics.js';
import { deriveChannels, stepWorld } from './simulation.js';

export function controlsToBits(c) {
  return (c.left ? INPUT.LEFT : 0) | (c.right ? INPUT.RIGHT : 0) | (c.jump ? INPUT.JUMP : 0);
}

export class Game {
  /** @param {object} level  kết quả của parseLevel() */
  constructor(level) {
    this.level = level;
    this.reset();
  }

  reset() {
    const { rules } = this.level;
    this.state = createState(this.level);
    this.history = new History(rules.historyTicks);
    /** inputLog[t] = mặt nạ phím áp dụng ở tick t. Luôn có độ dài = state.tick (ngoài lúc đang tua). */
    this.inputLog = [];
    this.energy = rules.energyMax;
    this.rewinding = false;
    this.rewindFromTick = 0;
    this.rewindEcho = false;
    this.rewindDenied = false;
    /** Số tick thật sự lùi được trong khung hình vừa rồi (để UI biết có đang trôi ngược không). */
    this.rewoundThisFrame = 0;
    this.events = [];
    this.stats = { frames: 0, rewindTicks: 0, rewinds: 0, echoes: 0, anchors: 0, anchorReturns: 0, deaths: 0 };
  }

  get status() {
    return this.state.status;
  }

  get echoCount() {
    return this.state.echoes.length;
  }

  get hasAnchor() {
    return this.state.anchor !== null;
  }

  get canRewind() {
    return this.state.status !== 'won' && this.history.length > 0 && this.energy >= 1;
  }

  channels() {
    return deriveChannels(this.level, this.state);
  }

  emit(type, data = {}) {
    this.events.push({ type, ...data });
  }

  /**
   * Chạy một khung hình (1/60 giây thực).
   * @param {{left?:boolean,right?:boolean,jump?:boolean,rewind?:boolean,echo?:boolean,setAnchor?:boolean,returnAnchor?:boolean}} c
   */
  update(c = {}) {
    this.events.length = 0;
    this.rewoundThisFrame = 0;
    if (this.state.status === 'won') return;
    this.stats.frames++;

    const { rules } = this.level;
    let wantsEcho = !!c.echo;
    if (wantsEcho && !rules.echo) {
      this.emit('locked', { feature: 'echo' });
      wantsEcho = false;
    }
    const wantsRewind = !!c.rewind || wantsEcho;

    if (wantsRewind) {
      if (!this.rewinding) this.#beginRewind();
      if (wantsEcho) this.rewindEcho = true;
      this.#rewindFrame();
      return;
    }
    if (this.rewinding) this.#endRewind();

    if (c.setAnchor) this.#setAnchor();
    if (c.returnAnchor) {
      if (this.#returnToAnchor()) return;
    }

    this.#forwardTick(controlsToBits(c));
  }

  #forwardTick(bits) {
    const { state } = this;
    if (state.status !== 'playing') return;
    this.history.push(cloneState(state));
    this.inputLog[state.tick] = bits;
    stepWorld(this.level, state, bits, (type, data) => this.emit(type, data));
    const { rules } = this.level;
    this.energy = Math.min(rules.energyMax, this.energy + rules.regen);
    if (state.status === 'dead') this.stats.deaths++;
  }

  #beginRewind() {
    this.rewinding = true;
    this.rewindFromTick = this.state.tick;
    this.rewindEcho = false;
    this.rewindDenied = false;
    this.stats.rewinds++;
    this.emit('rewindStart');
  }

  #rewindFrame() {
    let popped = 0;
    for (let i = 0; i < TIME.rewindTicksPerFrame; i++) {
      if (this.history.length === 0 || this.energy < 1) {
        if (!this.rewindDenied) {
          this.rewindDenied = true;
          this.emit('rewindDenied', { reason: this.history.length === 0 ? 'history' : 'energy' });
        }
        break;
      }
      const snap = this.history.pop();
      this.state = restoreState(this.level, this.state, snap);
      this.energy -= 1;
      popped++;
    }
    this.rewoundThisFrame = popped;
    this.stats.rewindTicks += popped;
  }

  #endRewind() {
    this.rewinding = false;
    const to = this.state.tick;
    const from = this.rewindFromTick;
    const segment = this.inputLog.slice(to, from);
    this.inputLog.length = to; // tương lai đã bị xóa

    if (this.rewindEcho && segment.length >= TIME.minEchoTicks && this.state.status === 'playing') {
      const { echoes } = this.state;
      echoes.push({ body: cloneBody(this.state.player), inputs: Uint8Array.from(segment), cursor: 0 });
      while (echoes.length > this.level.rules.maxEchoes) echoes.shift();
      this.stats.echoes++;
      this.emit('echoCreated', { ticks: segment.length });
    }
    this.emit('rewindEnd', { ticks: from - to });
  }

  #setAnchor() {
    if (!this.level.rules.anchor) {
      this.emit('locked', { feature: 'anchor' });
      return;
    }
    const { state } = this;
    if (state.status !== 'playing') return;
    const snap = cloneState(state);
    snap.anchor = null;
    state.anchor = { tick: state.tick, snap };
    this.stats.anchors++;
    this.emit('anchorSet');
  }

  /** @returns {boolean} true nếu đã quay về (khung hình này không chạy thêm tick xuôi). */
  #returnToAnchor() {
    const { rules } = this.level;
    if (!rules.anchor) {
      this.emit('locked', { feature: 'anchor' });
      return false;
    }
    const anchor = this.state.anchor;
    if (!anchor) {
      this.emit('anchorNone');
      return false;
    }
    if (this.energy < rules.anchorCost) {
      this.emit('rewindDenied', { reason: 'energy' });
      return false;
    }
    this.energy -= rules.anchorCost;
    this.state = restoreState(this.level, this.state, anchor.snap);
    this.state.anchor = anchor;
    while (this.history.length > 0 && this.history.peek().tick >= anchor.tick) this.history.pop();
    this.inputLog.length = anchor.tick;
    this.stats.anchorReturns++;
    this.emit('anchorReturn');
    return true;
  }
}
