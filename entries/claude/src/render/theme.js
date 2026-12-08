// Bảng màu và kích thước khung nhìn dùng chung cho phần vẽ.

import { COLS, ROWS, TILE } from '../core/constants.js';

export const VIEW_W = COLS * TILE; // 960
export const HUD_H = 64;
export const MAP_H = ROWS * TILE; // 480
/** Dải gợi ý bên dưới bản đồ: tách riêng để chữ không bao giờ che gameplay. */
export const CAPTION_H = 56;
export const VIEW_H = HUD_H + MAP_H + CAPTION_H; // 600 (tỉ lệ 16:10)

export const THEME = {
  bgTop: '#080c1f',
  bgBottom: '#151c3f',
  ink: '#e8edff',
  muted: '#8f9bc9',
  wall: '#222a4d',
  wallLight: '#34407a',
  wallEdge: '#7283e0',
  wallDark: '#141a35',
  spike: '#ff5d73',
  plate: '#ffd166',
  player: '#8fd3ff',
  playerDark: '#3f7fc0',
  echo: '#c7a8ff',
  amber: '#ffb23f',
  rewind: '#4cc9f0',
  danger: '#ff5d73',
  good: '#6ee7a8',
  exit: '#7df9ff',
  /** Màu theo kênh công tắc/cửa (chỉ số 1..4). */
  channels: [null, '#2ec4b6', '#ff6b9d', '#b8e986', '#9b7bff'],
};

export const FONT = '"Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif';
