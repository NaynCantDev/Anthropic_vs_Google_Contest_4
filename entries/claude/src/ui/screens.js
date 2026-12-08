// Quản lý các màn hình menu dạng DOM phủ lên canvas (tiêu đề, chọn màn, hướng dẫn, tạm dừng...).

export class Screens {
  /** @param {HTMLElement} root  phần tử chứa các <section data-screen="..."> */
  constructor(root) {
    this.root = root;
    this.sections = new Map([...root.querySelectorAll('[data-screen]')].map((el) => [el.dataset.screen, el]));
    this.current = null;
    root.addEventListener('keydown', (e) => this.#onKey(e));
  }

  get isOpen() {
    return this.current !== null;
  }

  show(name) {
    if (!this.sections.has(name)) throw new Error(`Không có màn hình menu "${name}"`);
    for (const [key, el] of this.sections) el.hidden = key !== name;
    this.current = name;
    // Đưa tiêu điểm vào nút đầu tiên để dùng được bằng bàn phím ngay.
    const first = this.#buttons().find((b) => b.classList.contains('primary')) ?? this.#buttons()[0];
    first?.focus({ preventScroll: true });
  }

  hide() {
    for (const el of this.sections.values()) el.hidden = true;
    this.current = null;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }

  #buttons() {
    const section = this.sections.get(this.current);
    return section ? [...section.querySelectorAll('button:not(:disabled)')] : [];
  }

  #onKey(e) {
    const dir = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!dir || e.ctrlKey || e.altKey || e.metaKey) return;
    const buttons = this.#buttons();
    if (buttons.length === 0) return;
    e.preventDefault();
    const i = buttons.indexOf(document.activeElement);
    buttons[(i + dir + buttons.length) % buttons.length].focus();
  }
}
