// Hạt hiệu ứng thuần trang trí (không ảnh hưởng mô phỏng, nên dùng Math.random thoải mái).

export class Particles {
  constructor(max = 500) {
    this.max = max;
    this.items = [];
  }

  clear() {
    this.items.length = 0;
  }

  /** Bắn `count` hạt tại (x, y). */
  burst(x, y, count, { color = '#fff', speed = 2, life = 30, size = 2, gravity = 0.05, angle = -Math.PI / 2, spread = Math.PI * 2, glow = false } = {}) {
    for (let i = 0; i < count; i++) {
      if (this.items.length >= this.max) this.items.shift();
      const a = angle + (Math.random() - 0.5) * spread;
      const s = speed * (0.4 + Math.random() * 0.8);
      this.items.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        gravity,
        life: life * (0.6 + Math.random() * 0.6),
        age: 0,
        size: size * (0.7 + Math.random() * 0.6),
        color,
        glow,
      });
    }
  }

  /** Vòng sóng nở dần. */
  ring(x, y, { color = '#fff', radius = 40, life = 24, width = 2 } = {}) {
    this.items.push({ ring: true, x, y, radius, life, age: 0, color, width });
  }

  /** @param {number} k  hệ số thời gian (1 = một khung hình 60 Hz) */
  update(k = 1) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const p = this.items[i];
      p.age += k;
      if (p.age >= p.life) {
        this.items.splice(i, 1);
        continue;
      }
      if (!p.ring) {
        p.x += p.vx * k;
        p.y += p.vy * k;
        p.vy += p.gravity * k;
      }
    }
  }

  draw(ctx) {
    for (const p of this.items) {
      const t = p.age / p.life;
      ctx.globalAlpha = Math.max(0, 1 - t);
      if (p.ring) {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.width * (1 - t) + 0.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * t, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        if (p.glow) {
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 8;
        }
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        ctx.shadowBlur = 0;
      }
    }
    ctx.globalAlpha = 1;
  }
}
