// Bàn phím -> đối tượng điều khiển của Game. Dùng event.code (vị trí phím vật lý) nên không phụ thuộc
// bố cục bàn phím hay bộ gõ tiếng Việt.

export const KEYS = Object.freeze({
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  jump: ['ArrowUp', 'KeyW', 'Space'],
  rewind: ['KeyQ', 'ShiftLeft', 'ShiftRight'],
  echo: ['KeyE'],
  setAnchor: ['KeyF'],
  returnAnchor: ['KeyG'],
});

const GAME_CODES = new Set(Object.values(KEYS).flat());

export class Input {
  constructor() {
    this.held = new Set();
    this.pressed = new Set();
    /** Khi false, bàn phím không điều khiển game (đang ở menu). */
    this.enabled = true;
  }

  attach(target = window) {
    target.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (GAME_CODES.has(e.code) && this.enabled) e.preventDefault();
      if (!e.repeat && !this.held.has(e.code)) this.pressed.add(e.code);
      this.held.add(e.code);
    });
    target.addEventListener('keyup', (e) => {
      this.held.delete(e.code);
    });
    // Mất tiêu điểm thì thả mọi phím, tránh nhân vật "kẹt phím".
    target.addEventListener('blur', () => this.releaseAll());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.releaseAll();
    });
  }

  releaseAll() {
    this.held.clear();
    this.pressed.clear();
  }

  #down(name) {
    return KEYS[name].some((c) => this.held.has(c));
  }

  /** Có phím nào của `name` vừa được nhấn kể từ lần đọc trước không (rồi xóa cờ). */
  #consume(name) {
    let hit = false;
    for (const c of KEYS[name]) hit = this.pressed.delete(c) || hit;
    return hit;
  }

  /** Đọc điều khiển cho một lần cập nhật Game; xóa các cờ "vừa nhấn". */
  read() {
    if (!this.enabled) {
      this.pressed.clear();
      return {};
    }
    return {
      left: this.#down('left'),
      right: this.#down('right'),
      jump: this.#down('jump'),
      rewind: this.#down('rewind'),
      echo: this.#down('echo'),
      setAnchor: this.#consume('setAnchor'),
      returnAnchor: this.#consume('returnAnchor'),
    };
  }

  /** Nhấn một lần các phím hệ thống (không thuộc điều khiển game): trả true rồi xóa cờ. */
  takePressed(...codes) {
    let hit = false;
    for (const c of codes) hit = this.pressed.delete(c) || hit;
    return hit;
  }
}
