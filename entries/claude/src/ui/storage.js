// Lưu tiến trình (màn đã mở khóa, thời gian tốt nhất, tắt tiếng) vào localStorage.
// Mọi truy cập đều bọc try/catch: chế độ riêng tư/chặn lưu trữ thì game vẫn chạy bình thường (chỉ không nhớ).

const KEY = 'reverse-flow.claude.v1';

export const DEFAULT_PROGRESS = Object.freeze({ unlocked: 0, best: {}, muted: false });

/** Chuẩn hóa dữ liệu đọc được (có thể bị hỏng/sửa tay) về dạng hợp lệ. */
export function sanitizeProgress(raw, levelCount) {
  const out = { unlocked: 0, best: {}, muted: false };
  if (!raw || typeof raw !== 'object') return out;
  if (Number.isInteger(raw.unlocked)) out.unlocked = Math.min(Math.max(raw.unlocked, 0), levelCount - 1);
  if (raw.best && typeof raw.best === 'object') {
    for (const [id, v] of Object.entries(raw.best)) if (typeof v === 'number' && Number.isFinite(v) && v > 0) out.best[id] = v;
  }
  out.muted = raw.muted === true;
  return out;
}

export function loadProgress(levelCount) {
  try {
    const text = globalThis.localStorage?.getItem(KEY);
    return sanitizeProgress(text ? JSON.parse(text) : null, levelCount);
  } catch {
    return sanitizeProgress(null, levelCount);
  }
}

export function saveProgress(progress) {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(progress));
  } catch {
    /* không lưu được: bỏ qua */
  }
}
