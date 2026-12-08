/**
 * Lightweight particle and floating callout system in tile-space coordinates.
 */
export class ParticleSystem {
  constructor() {
    this.particles = [];
    this.callouts = [];
  }

  clear() {
    this.particles = [];
    this.callouts = [];
  }

  burst(tx, ty, color, count = 14, options = {}) {
    const speedMin = options.speedMin ?? 0.6;
    const speedMax = options.speedMax ?? 2.6;
    const life = options.life ?? 0.55;
    const size = options.size ?? 3.2;
    const inward = options.inward ?? false;

    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const speed = speedMin + Math.random() * (speedMax - speedMin);
      const startOffset = inward ? 0.55 : 0.05;
      const dir = inward ? -1 : 1;

      this.particles.push({
        x: tx + 0.5 + Math.cos(angle) * startOffset,
        y: ty + 0.5 + Math.sin(angle) * startOffset,
        vx: Math.cos(angle) * speed * dir,
        vy: Math.sin(angle) * speed * dir,
        color,
        life,
        maxLife: life,
        size: size * (0.7 + Math.random() * 0.6),
      });
    }
  }

  callout(tx, ty, text, color = '#38bdf8') {
    this.callouts.push({
      x: tx + 0.5,
      y: ty + 0.15,
      vy: -0.9,
      text,
      color,
      life: 1.05,
      maxLife: 1.05,
    });
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.92;
      p.vy *= 0.92;
    }

    for (let i = this.callouts.length - 1; i >= 0; i -= 1) {
      const c = this.callouts[i];
      c.life -= dt;
      if (c.life <= 0) {
        this.callouts.splice(i, 1);
        continue;
      }
      c.y += c.vy * dt;
    }
  }

  render(ctx, offsetX, offsetY, tileSize) {
    ctx.save();
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(
        offsetX + p.x * tileSize,
        offsetY + p.y * tileSize,
        p.size * alpha,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.max(11, Math.round(tileSize * 0.27))}px "Segoe UI", system-ui, sans-serif`;
    for (const c of this.callouts) {
      const alpha = Math.max(0, Math.min(1, (c.life / c.maxLife) * 1.3));
      const sx = offsetX + c.x * tileSize;
      const sy = offsetY + c.y * tileSize;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(7, 11, 20, 0.85)';
      ctx.fillText(c.text, sx + 1, sy + 1);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, sx, sy);
    }
    ctx.restore();
  }
}
