/**
 * Bộ đệm lịch sử trạng thái (Time History / Snapshot Buffer).
 *
 * Vòng đệm dung lượng cố định: khi đầy, ảnh chụp cũ nhất bị loại bỏ.
 * Chỉ truy cập ở đầu "mới nhất" (push/pop/peek), nên mọi thao tác là O(1).
 */
export class History {
  #buf;
  #start = 0;
  #length = 0;

  constructor(capacity) {
    if (!Number.isInteger(capacity) || capacity < 1) {
      throw new RangeError(`History: dung lượng phải là số nguyên >= 1 (nhận ${capacity})`);
    }
    this.capacity = capacity;
    this.#buf = new Array(capacity);
  }

  get length() {
    return this.#length;
  }

  push(item) {
    if (this.#length === this.capacity) {
      this.#buf[this.#start] = item;
      this.#start = (this.#start + 1) % this.capacity;
    } else {
      this.#buf[(this.#start + this.#length) % this.capacity] = item;
      this.#length++;
    }
  }

  /** Lấy và gỡ ảnh chụp mới nhất; `undefined` nếu rỗng. */
  pop() {
    if (this.#length === 0) return undefined;
    const index = (this.#start + this.#length - 1) % this.capacity;
    const item = this.#buf[index];
    this.#buf[index] = undefined;
    this.#length--;
    return item;
  }

  /** Xem ảnh chụp mới nhất mà không gỡ; `undefined` nếu rỗng. */
  peek() {
    if (this.#length === 0) return undefined;
    return this.#buf[(this.#start + this.#length - 1) % this.capacity];
  }

  clear() {
    this.#buf = new Array(this.capacity);
    this.#start = 0;
    this.#length = 0;
  }
}
