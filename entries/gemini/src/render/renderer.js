import { CHANNEL_FOR_DOOR, TILE, posKey } from '../core/constants.js';

const CHANNEL_COLORS = {
  A: { main: '#f59e0b', glow: 'rgba(245, 158, 11, 0.48)', dim: 'rgba(245, 158, 11, 0.22)' },
  B: { main: '#10b981', glow: 'rgba(16, 185, 129, 0.48)', dim: 'rgba(16, 185, 129, 0.22)' },
  V: { main: '#c084fc', glow: 'rgba(192, 132, 252, 0.55)', dim: 'rgba(192, 132, 252, 0.24)' },
};

function easeOutCubic(t) {
  return 1 - (1 - t) ** 3;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * HiDPI Canvas 2D renderer with smooth entity tweening, glowing floor conduits,
 * Chrono-Locked visual language, Echo ghost trails, and Rewind wave FX.
 */
export class GameRenderer {
  constructor(canvas, particles) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = particles;

    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.tileSize = 48;
    this.offsetX = 0;
    this.offsetY = 0;

    this.time = 0;
    this.rewindFlash = 0;
    this.paradoxFlash = 0;
    this.shakeTimer = 0;
    this.shakeIntensity = 0;

    // Tween snapshots for smooth movement transitions
    this.tweenDuration = 0.095;
    this.tweenElapsed = 1;
    this.prevVisual = null;
    this.currVisual = null;
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const rawDpr = typeof window !== 'undefined' ? window.devicePixelRatio : 1;
    this.dpr = Math.min(rawDpr || 1, 2);
    this.width = Math.max(320, Math.floor(rect.width));
    this.height = Math.max(240, Math.floor(rect.height));
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
  }

  snapToState(renderState) {
    const visual = this._extractVisualPositions(renderState);
    this.prevVisual = visual;
    this.currVisual = visual;
    this.tweenElapsed = this.tweenDuration;
  }

  transitionToState(renderState, isRewind = false) {
    this.prevVisual = this.currVisual || this._extractVisualPositions(renderState);
    this.currVisual = this._extractVisualPositions(renderState);
    this.tweenDuration = isRewind ? 0.075 : 0.095;
    this.tweenElapsed = 0;
  }

  triggerRewindFX(intensity = 1) {
    this.rewindFlash = Math.min(1, Math.max(this.rewindFlash, intensity));
  }

  triggerParadoxFX() {
    this.paradoxFlash = 1;
    this.triggerShake(0.24, 6);
  }

  triggerShake(duration = 0.16, intensity = 4) {
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  _extractVisualPositions(rs) {
    const crates = new Map();
    for (const c of rs.normalCrates) crates.set(c.id, { x: c.x, y: c.y });
    for (const c of rs.chronoCrates) crates.set(c.id, { x: c.x, y: c.y });
    return {
      player: { x: rs.player.x, y: rs.player.y },
      echo: rs.echo && rs.echo.active ? { x: rs.echo.x, y: rs.echo.y } : null,
      crates,
    };
  }

  _interpPoint(prevPt, currPt, t) {
    if (!prevPt) return currPt;
    // Skip long interpolation jumps (e.g. instant anchor warp > 3 tiles) with faster snap feel
    const dist = Math.hypot(currPt.x - prevPt.x, currPt.y - prevPt.y);
    if (dist > 6) {
      const fastT = easeOutCubic(Math.min(1, t * 1.4));
      return { x: lerp(prevPt.x, currPt.x, fastT), y: lerp(prevPt.y, currPt.y, fastT) };
    }
    return { x: lerp(prevPt.x, currPt.x, t), y: lerp(prevPt.y, currPt.y, t) };
  }

  update(dt) {
    this.time += dt;
    this.tweenElapsed = Math.min(this.tweenDuration, this.tweenElapsed + dt);
    this.rewindFlash = Math.max(0, this.rewindFlash - dt * 2.4);
    this.paradoxFlash = Math.max(0, this.paradoxFlash - dt * 2.2);
    this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    this.particles.update(dt);
  }

  render(rs) {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Background observatory atmosphere
    const bgGrad = ctx.createRadialGradient(
      this.width * 0.5,
      this.height * 0.45,
      40,
      this.width * 0.5,
      this.height * 0.5,
      Math.max(this.width, this.height) * 0.72,
    );
    bgGrad.addColorStop(0, '#121b30');
    bgGrad.addColorStop(0.65, '#0a0f1e');
    bgGrad.addColorStop(1, '#060912');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, this.width, this.height);

    // Subtle background astronomical clock rings
    this._drawBackgroundAstrolabe(ctx);

    // Compute board scaling (leave dedicated clearance above bottom legend strip)
    const padX = 32;
    const padTop = 20;
    const padBottom = 42;
    const availW = Math.max(160, this.width - padX * 2);
    const availH = Math.max(140, this.height - padTop - padBottom);
    this.tileSize = Math.floor(
      Math.min(availW / rs.level.width, availH / rs.level.height, 74),
    );
    const boardW = this.tileSize * rs.level.width;
    const boardH = this.tileSize * rs.level.height;
    this.offsetX = Math.floor((this.width - boardW) / 2);
    this.offsetY = Math.floor(padTop + (availH - boardH) / 2);

    // Apply micro screen shake
    if (this.shakeTimer > 0) {
      const mag = this.shakeIntensity * (this.shakeTimer / 0.25);
      ctx.translate((Math.random() - 0.5) * mag * 2, (Math.random() - 0.5) * mag * 2);
    }

    // Board outer frame glow
    ctx.save();
    ctx.shadowColor = 'rgba(56, 189, 248, 0.16)';
    ctx.shadowBlur = 28;
    ctx.fillStyle = '#090e1c';
    roundRectPath(ctx, this.offsetX - 6, this.offsetY - 6, boardW + 12, boardH + 12, 14);
    ctx.fill();
    ctx.restore();

    // 1. Base tiles (floor, pits, crumbling floors, bridges, walls)
    this._drawTiles(ctx, rs);

    // 2. Glowing floor conduits connecting triggers to doors
    this._drawConduits(ctx, rs);

    // 3. Interactive floor fixtures (plates, switches, doors, exit portal, keys, crystals)
    this._drawFixtures(ctx, rs);

    // 4. Temporal Anchor floor beacon
    if (rs.anchor) {
      this._drawAnchor(ctx, rs.anchor);
    }

    // 5. Echo preview trail
    if (rs.echo && rs.echo.active && !rs.echo.finished) {
      this._drawEchoTrail(ctx, rs.echo);
    }

    const rawT = this.tweenDuration > 0 ? this.tweenElapsed / this.tweenDuration : 1;
    const smoothT = easeOutCubic(Math.min(1, Math.max(0, rawT)));

    // 6. Crates (normal & chrono)
    for (const c of rs.normalCrates) {
      const prev = this.prevVisual?.crates?.get(c.id);
      const pos = this._interpPoint(prev, c, smoothT);
      this._drawCrate(ctx, pos.x, pos.y, false);
    }
    for (const c of rs.chronoCrates) {
      const prev = this.prevVisual?.crates?.get(c.id);
      const pos = this._interpPoint(prev, c, smoothT);
      this._drawCrate(ctx, pos.x, pos.y, true);
    }

    // 7. Echo avatar
    if (rs.echo && rs.echo.active && rs.echo.alive && !rs.echo.finished) {
      const prevE = this.prevVisual?.echo;
      const posE = this._interpPoint(prevE, rs.echo, smoothT);
      const remaining = Math.max(0, rs.echo.tape.length - rs.echo.stepIndex);
      this._drawEchoAvatar(ctx, posE.x, posE.y, rs.echo.facing, remaining);
    }

    // 8. Player avatar
    const prevP = this.prevVisual?.player;
    const posP = this._interpPoint(prevP, rs.player, smoothT);
    this._drawPlayer(ctx, posP.x, posP.y, rs.player, rs.keyCount);

    // 9. Particles & callouts
    this.particles.render(ctx, this.offsetX, this.offsetY, this.tileSize);

    // 10. Screen-space temporal FX (rewind wave / fallen vignette / paradox flash)
    this._drawScreenFX(ctx, rs);

    ctx.restore();
  }

  _drawBackgroundAstrolabe(ctx) {
    const cx = this.width / 2;
    const cy = this.height / 2;
    const r = Math.min(this.width, this.height) * 0.44;
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.05)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.78, 0, Math.PI * 2);
    ctx.stroke();

    // Slowly rotating dial ticks
    ctx.translate(cx, cy);
    ctx.rotate(this.time * 0.04);
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (r * 0.78), Math.sin(a) * (r * 0.78));
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawTiles(ctx, rs) {
    const ts = this.tileSize;
    const { width, height, tiles } = rs.level;

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const sx = this.offsetX + x * ts;
        const sy = this.offsetY + y * ts;
        const tile = tiles[y][x];
        const key = posKey(x, y);

        if (tile === TILE.WALL) {
          this._drawWallTile(ctx, sx, sy, ts, x, y, tiles, height);
          continue;
        }

        const isChronoBridge = rs.chronoBridges.has(key);
        const isNormalBridge = rs.filledNormalPits.has(key);
        const isCollapsed = rs.collapsedTiles.has(key);

        if (isChronoBridge) {
          this._drawPitTile(ctx, sx, sy, ts, x, y);
          this._drawBridgeTile(ctx, sx, sy, ts, true);
          continue;
        }
        if (isNormalBridge) {
          this._drawPitTile(ctx, sx, sy, ts, x, y);
          this._drawBridgeTile(ctx, sx, sy, ts, false);
          continue;
        }
        if (tile === TILE.PIT || (tile === TILE.CRUMBLE && isCollapsed)) {
          this._drawPitTile(ctx, sx, sy, ts, x, y);
          continue;
        }

        // Standard stone floor
        this._drawFloorTile(ctx, sx, sy, ts, x, y);

        // Crumbling sandstone overlay
        if (tile === TILE.CRUMBLE) {
          this._drawCrumbleOverlay(ctx, sx, sy, ts);
        }
      }
    }
  }

  _drawFloorTile(ctx, sx, sy, ts, gx, gy) {
    const checker = (gx + gy) % 2 === 0;
    ctx.fillStyle = checker ? '#141d31' : '#11192b';
    ctx.fillRect(sx, sy, ts, ts);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.07)';
    ctx.lineWidth = 1;
    ctx.strokeRect(sx + 0.5, sy + 0.5, ts - 1, ts - 1);
  }

  _drawWallTile(ctx, sx, sy, ts, gx, gy, tiles, height) {
    // Base wall shadow
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(sx, sy, ts, ts);

    // Top raised bevel face
    const topH = Math.max(4, Math.floor(ts * 0.16));
    const hasFloorBelow = gy + 1 < height && tiles[gy + 1][gx] !== TILE.WALL;
    ctx.fillStyle = '#28354d';
    ctx.fillRect(sx + 1, sy + 1, ts - 2, hasFloorBelow ? ts - topH : ts - 2);

    if (hasFloorBelow) {
      ctx.fillStyle = '#162033';
      ctx.fillRect(sx, sy + ts - topH, ts, topH);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
      ctx.fillRect(sx + 2, sy + ts - topH, ts - 4, 1);
    }

    // Subtle stone highlight border
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.08)';
    ctx.lineWidth = 1;
    ctx.strokeRect(sx + 1.5, sy + 1.5, ts - 3, ts - 3);
  }

  _drawPitTile(ctx, sx, sy, ts, gx, gy) {
    ctx.fillStyle = '#04060d';
    ctx.fillRect(sx, sy, ts, ts);

    // Inner depth rim
    const grad = ctx.createLinearGradient(sx, sy, sx, sy + ts);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.92)');
    grad.addColorStop(0.28, 'rgba(4, 6, 13, 0.2)');
    grad.addColorStop(1, 'rgba(30, 27, 75, 0.35)');
    ctx.fillStyle = grad;
    ctx.fillRect(sx + 1, sy + 1, ts - 2, ts - 2);

    // Subtle void diagonal hatches
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.12)';
    ctx.lineWidth = 1;
    ctx.strokeRect(sx + 1.5, sy + 1.5, ts - 3, ts - 3);

    // Floating abyss mote
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 2.1 + gx * 1.7 + gy * 2.3);
    ctx.fillStyle = `rgba(99, 102, 241, ${0.12 + pulse * 0.14})`;
    ctx.beginPath();
    ctx.arc(
      sx + ts * (0.35 + 0.3 * Math.sin(gx * 3.1 + this.time * 0.4)),
      sy + ts * (0.35 + 0.3 * Math.cos(gy * 2.7 + this.time * 0.35)),
      1.6,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  _drawCrumbleOverlay(ctx, sx, sy, ts) {
    const inset = ts * 0.08;
    ctx.save();
    ctx.fillStyle = 'rgba(217, 119, 6, 0.2)';
    roundRectPath(ctx, sx + inset, sy + inset, ts - inset * 2, ts - inset * 2, 5);
    ctx.fill();

    ctx.strokeStyle = 'rgba(245, 158, 11, 0.65)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Fracture cracks across the tile
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(sx + ts * 0.22, sy + ts * 0.25);
    ctx.lineTo(sx + ts * 0.48, sy + ts * 0.5);
    ctx.lineTo(sx + ts * 0.78, sy + ts * 0.34);
    ctx.moveTo(sx + ts * 0.48, sy + ts * 0.5);
    ctx.lineTo(sx + ts * 0.34, sy + ts * 0.78);
    ctx.moveTo(sx + ts * 0.52, sy + ts * 0.54);
    ctx.lineTo(sx + ts * 0.74, sy + ts * 0.75);
    ctx.stroke();
    ctx.restore();
  }

  _drawBridgeTile(ctx, sx, sy, ts, isChrono) {
    const inset = ts * 0.09;
    ctx.save();
    if (isChrono) {
      ctx.fillStyle = 'rgba(139, 92, 246, 0.34)';
      ctx.strokeStyle = '#c084fc';
      ctx.shadowColor = 'rgba(192, 132, 252, 0.55)';
      ctx.shadowBlur = 10;
    } else {
      ctx.fillStyle = 'rgba(180, 120, 56, 0.55)';
      ctx.strokeStyle = '#d97706';
    }
    ctx.lineWidth = 1.8;
    roundRectPath(ctx, sx + inset, sy + inset, ts - inset * 2, ts - inset * 2, 6);
    ctx.fill();
    ctx.stroke();

    // Planks / rune cross
    ctx.shadowBlur = 0;
    ctx.strokeStyle = isChrono ? 'rgba(233, 213, 255, 0.75)' : 'rgba(254, 243, 199, 0.4)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(sx + ts * 0.28, sy + ts * 0.5);
    ctx.lineTo(sx + ts * 0.72, sy + ts * 0.5);
    ctx.moveTo(sx + ts * 0.5, sy + ts * 0.28);
    ctx.lineTo(sx + ts * 0.5, sy + ts * 0.72);
    ctx.stroke();
    ctx.restore();
  }

  _drawConduits(ctx, rs) {
    const ts = this.tileSize;
    ctx.save();
    ctx.lineCap = 'round';
    for (const link of rs.level.conduits) {
      const chStatus = rs.channels[link.channel];
      const palette = CHANNEL_COLORS[link.channel] || CHANNEL_COLORS.A;
      const x1 = this.offsetX + (link.from.x + 0.5) * ts;
      const y1 = this.offsetY + (link.from.y + 0.5) * ts;
      const x2 = this.offsetX + (link.to.x + 0.5) * ts;
      const y2 = this.offsetY + (link.to.y + 0.5) * ts;

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      // Orthogonal clean conduit bend
      ctx.lineTo(x2, y1);
      ctx.lineTo(x2, y2);

      if (chStatus && chStatus.open) {
        ctx.strokeStyle = palette.glow;
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 6]);
        ctx.lineDashOffset = -this.time * 28;
      } else {
        ctx.strokeStyle = palette.dim;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 6]);
        ctx.lineDashOffset = 0;
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawFixtures(ctx, rs) {
    const ts = this.tileSize;
    const { width, height, tiles } = rs.level;

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const tile = tiles[y][x];
        const sx = this.offsetX + x * ts;
        const sy = this.offsetY + y * ts;
        const key = posKey(x, y);

        if (tile === TILE.PLATE_A || tile === TILE.PLATE_B) {
          const ch = tile === TILE.PLATE_A ? 'A' : 'B';
          const pressed = this._isOccupied(x, y, rs);
          this._drawPressurePlate(ctx, sx, sy, ts, ch, pressed);
        } else if (tile === TILE.SWITCH_A || tile === TILE.SWITCH_B) {
          const ch = tile === TILE.SWITCH_A ? 'A' : 'B';
          const active = rs.toggleSwitches.has(key);
          this._drawSwitch(ctx, sx, sy, ts, ch, active, false);
        } else if (tile === TILE.CHRONO_SWITCH) {
          const active = rs.chronoSwitches.has(key);
          this._drawSwitch(ctx, sx, sy, ts, 'V', active, true);
        } else if (CHANNEL_FOR_DOOR[tile]) {
          const ch = CHANNEL_FOR_DOOR[tile];
          const chInfo = rs.channels[ch];
          this._drawDoor(ctx, sx, sy, ts, ch, chInfo);
        } else if (tile === TILE.CHRONO_LOCK_DOOR) {
          const unlocked = rs.unlockedChronoDoors.has(key);
          this._drawChronoLockDoor(ctx, sx, sy, ts, unlocked);
        } else if (tile === TILE.EXIT) {
          this._drawExitPortal(ctx, sx, sy, ts);
        }
      }
    }

    // Collectible Chrono-Keys
    for (const k of rs.level.keys) {
      if (!rs.collectedKeys.has(k.key)) {
        this._drawChronoKey(ctx, this.offsetX + k.x * ts, this.offsetY + k.y * ts, ts);
      }
    }

    // Collectible Chrono Crystals
    for (const c of rs.level.crystals) {
      if (!rs.absorbedCrystals.has(c.key)) {
        this._drawChronoCrystal(ctx, this.offsetX + c.x * ts, this.offsetY + c.y * ts, ts);
      }
    }
  }

  _isOccupied(x, y, rs) {
    if (rs.player.alive && rs.player.x === x && rs.player.y === y) return true;
    if (rs.echo && rs.echo.active && rs.echo.alive && !rs.echo.finished && rs.echo.x === x && rs.echo.y === y) {
      return true;
    }
    if (rs.normalCrates.some((c) => c.x === x && c.y === y)) return true;
    if (rs.chronoCrates.some((c) => c.x === x && c.y === y)) return true;
    return false;
  }

  _drawPressurePlate(ctx, sx, sy, ts, channel, pressed) {
    const palette = CHANNEL_COLORS[channel];
    const pad = ts * (pressed ? 0.16 : 0.13);
    ctx.save();
    ctx.fillStyle = pressed ? palette.glow : 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = palette.main;
    ctx.lineWidth = pressed ? 2.4 : 1.6;
    if (pressed) {
      ctx.shadowColor = palette.main;
      ctx.shadowBlur = 12;
    }
    roundRectPath(ctx, sx + pad, sy + pad, ts - pad * 2, ts - pad * 2, 7);
    ctx.fill();
    ctx.stroke();

    // Inner concentric ring + label
    ctx.shadowBlur = 0;
    ctx.strokeStyle = pressed ? '#ffffff' : palette.dim;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(sx + ts / 2, sy + ts / 2, ts * 0.19, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = pressed ? '#ffffff' : palette.main;
    ctx.font = `700 ${Math.max(10, Math.round(ts * 0.24))}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(channel === 'A' ? '1' : '2', sx + ts / 2, sy + ts / 2 + 0.5);
    ctx.restore();
  }

  _drawSwitch(ctx, sx, sy, ts, channel, active, isChrono) {
    const palette = CHANNEL_COLORS[channel];
    const cx = sx + ts / 2;
    const cy = sy + ts / 2;
    const r = ts * 0.29;

    ctx.save();
    // Diamond base
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r, cy);
    ctx.closePath();

    ctx.fillStyle = active ? palette.main : 'rgba(15, 23, 42, 0.9)';
    ctx.strokeStyle = palette.main;
    ctx.lineWidth = 2;
    if (active || isChrono) {
      ctx.shadowColor = palette.main;
      ctx.shadowBlur = active ? 15 : 7;
    }
    ctx.fill();
    ctx.stroke();

    // Hourglass icon for Chrono-Switch, dot for normal switch
    ctx.shadowBlur = 0;
    if (isChrono) {
      ctx.strokeStyle = active ? '#0f172a' : '#e9d5ff';
      ctx.lineWidth = 1.6;
      const hs = ts * 0.11;
      ctx.beginPath();
      ctx.moveTo(cx - hs, cy - hs);
      ctx.lineTo(cx + hs, cy - hs);
      ctx.lineTo(cx - hs, cy + hs);
      ctx.lineTo(cx + hs, cy + hs);
      ctx.closePath();
      ctx.stroke();
    } else {
      ctx.fillStyle = active ? '#0f172a' : palette.main;
      ctx.beginPath();
      ctx.arc(cx, cy, ts * 0.08, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawDoor(ctx, sx, sy, ts, channel, chInfo) {
    const palette = CHANNEL_COLORS[channel];
    const open = Boolean(chInfo && chInfo.open);
    ctx.save();

    if (open) {
      // Retracted open threshold
      ctx.strokeStyle = palette.dim;
      ctx.lineWidth = 2;
      ctx.strokeRect(sx + 3, sy + 3, ts - 6, ts - 6);

      ctx.fillStyle = palette.main;
      ctx.fillRect(sx + 2, sy + 2, 5, 5);
      ctx.fillRect(sx + ts - 7, sy + 2, 5, 5);
      ctx.fillRect(sx + 2, sy + ts - 7, 5, 5);
      ctx.fillRect(sx + ts - 7, sy + ts - 7, 5, 5);
    } else {
      // Active glowing energy barrier
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      roundRectPath(ctx, sx + 3, sy + 3, ts - 6, ts - 6, 6);
      ctx.fill();

      ctx.fillStyle = palette.dim;
      roundRectPath(ctx, sx + 5, sy + 5, ts - 10, ts - 10, 4);
      ctx.fill();

      // Animated energy bars
      ctx.strokeStyle = palette.main;
      ctx.shadowColor = palette.main;
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2;
      ctx.strokeRect(sx + 4, sy + 4, ts - 8, ts - 8);

      ctx.shadowBlur = 0;
      const pulse = 0.65 + 0.35 * Math.sin(this.time * 4.5);
      ctx.strokeStyle = palette.main;
      ctx.globalAlpha = pulse;
      for (let i = 1; i <= 3; i += 1) {
        const y = sy + (ts * i) / 4;
        ctx.beginPath();
        ctx.moveTo(sx + 8, y);
        ctx.lineTo(sx + ts - 8, y);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Channel label + progress pips if multiple triggers
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 ${Math.max(10, Math.round(ts * 0.25))}px "Segoe UI", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(channel, sx + ts / 2, sy + ts * 0.44);

      if (chInfo && chInfo.totalCount > 1) {
        const spacing = 8;
        const startX = sx + ts / 2 - ((chInfo.totalCount - 1) * spacing) / 2;
        for (let i = 0; i < chInfo.totalCount; i += 1) {
          ctx.beginPath();
          ctx.arc(startX + i * spacing, sy + ts * 0.74, 2.7, 0, Math.PI * 2);
          ctx.fillStyle = i < chInfo.activeCount ? palette.main : 'rgba(148, 163, 184, 0.35)';
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }

  _drawChronoLockDoor(ctx, sx, sy, ts, unlocked) {
    ctx.save();
    if (unlocked) {
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.28)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(sx + 4, sy + 4, ts - 8, ts - 8);
      ctx.restore();
      return;
    }

    ctx.fillStyle = 'rgba(46, 16, 101, 0.85)';
    ctx.strokeStyle = '#d8b4fe';
    ctx.shadowColor = 'rgba(192, 132, 252, 0.55)';
    ctx.shadowBlur = 12;
    ctx.lineWidth = 2.2;
    roundRectPath(ctx, sx + 4, sy + 4, ts - 8, ts - 8, 7);
    ctx.fill();
    ctx.stroke();

    // Keyhole emblem
    ctx.shadowBlur = 0;
    const cx = sx + ts / 2;
    const cy = sy + ts * 0.45;
    ctx.fillStyle = '#f3e8ff';
    ctx.beginPath();
    ctx.arc(cx, cy, ts * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - ts * 0.06, cy + ts * 0.06);
    ctx.lineTo(cx + ts * 0.06, cy + ts * 0.06);
    ctx.lineTo(cx + ts * 0.09, cy + ts * 0.24);
    ctx.lineTo(cx - ts * 0.09, cy + ts * 0.24);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  _drawExitPortal(ctx, sx, sy, ts) {
    const cx = sx + ts / 2;
    const cy = sy + ts / 2;
    const maxR = ts * 0.39;

    ctx.save();
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, maxR * 1.15);
    glow.addColorStop(0, 'rgba(254, 249, 195, 0.95)');
    glow.addColorStop(0.45, 'rgba(56, 189, 248, 0.55)');
    glow.addColorStop(0.8, 'rgba(245, 158, 11, 0.22)');
    glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * 1.15, 0, Math.PI * 2);
    ctx.fill();

    // Outer rotating dashed ring
    ctx.translate(cx, cy);
    ctx.rotate(this.time * 1.6);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.arc(0, 0, maxR * 0.85, 0, Math.PI * 2);
    ctx.stroke();

    // Counter-rotating inner ring
    ctx.rotate(-this.time * 3.4);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, maxR * 0.54, 0, Math.PI * 2);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.arc(0, 0, maxR * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawChronoKey(ctx, sx, sy, ts) {
    const cx = sx + ts / 2;
    const bob = Math.sin(this.time * 3.6) * 2.5;
    const cy = sy + ts / 2 + bob;

    ctx.save();
    ctx.shadowColor = '#c084fc';
    ctx.shadowBlur = 14;
    ctx.strokeStyle = '#e9d5ff';
    ctx.fillStyle = '#a855f7';
    ctx.lineWidth = 2.2;

    // Key ring head
    ctx.beginPath();
    ctx.arc(cx - ts * 0.12, cy, ts * 0.13, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Key shaft & teeth
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + ts * 0.24, cy);
    ctx.moveTo(cx + ts * 0.15, cy);
    ctx.lineTo(cx + ts * 0.15, cy + ts * 0.11);
    ctx.moveTo(cx + ts * 0.23, cy);
    ctx.lineTo(cx + ts * 0.23, cy + ts * 0.11);
    ctx.stroke();
    ctx.restore();
  }

  _drawChronoCrystal(ctx, sx, sy, ts) {
    const cx = sx + ts / 2;
    const bob = Math.sin(this.time * 4.1 + 1) * 2.5;
    const cy = sy + ts / 2 + bob;
    const r = ts * 0.24;

    ctx.save();
    ctx.shadowColor = '#2dd4bf';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.72, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r * 0.72, cy);
    ctx.closePath();
    const grad = ctx.createLinearGradient(cx, cy - r, cx, cy + r);
    grad.addColorStop(0, '#99f6e4');
    grad.addColorStop(0.5, '#14b8a6');
    grad.addColorStop(1, '#0284c7');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = '#f0fdfa';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ccfbf1';
    ctx.font = `700 ${Math.max(9, Math.round(ts * 0.2))}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('+6', cx, sy + ts * 0.87);
    ctx.restore();
  }

  _drawAnchor(ctx, anchor) {
    const ts = this.tileSize;
    const cx = this.offsetX + (anchor.x + 0.5) * ts;
    const cy = this.offsetY + (anchor.y + 0.5) * ts;
    const r = ts * 0.4;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-this.time * 1.4);
    ctx.strokeStyle = '#fbbf24';
    ctx.shadowColor = 'rgba(251, 191, 36, 0.75)';
    ctx.shadowBlur = 12;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();

    // 4 gold compass ticks
    ctx.setLineDash([]);
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (r * 0.65), Math.sin(a) * (r * 0.65));
      ctx.lineTo(Math.cos(a) * (r * 1.12), Math.sin(a) * (r * 1.12));
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawEchoTrail(ctx, echo) {
    if (!echo.previewPath || echo.previewPath.length < 2) return;
    const ts = this.tileSize;
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
    ctx.lineWidth = 2.4;
    ctx.setLineDash([5, 5]);
    ctx.lineDashOffset = -this.time * 22;
    ctx.beginPath();
    const startIdx = Math.min(echo.stepIndex, echo.previewPath.length - 1);
    for (let i = startIdx; i < echo.previewPath.length; i += 1) {
      const pt = echo.previewPath[i];
      const px = this.offsetX + (pt.x + 0.5) * ts;
      const py = this.offsetY + (pt.y + 0.5) * ts;
      if (i === startIdx) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Final target marker of Echo
    const last = echo.previewPath[echo.previewPath.length - 1];
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.beginPath();
    ctx.arc(
      this.offsetX + (last.x + 0.5) * ts,
      this.offsetY + (last.y + 0.5) * ts,
      4,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    ctx.restore();
  }

  _drawCrate(ctx, gx, gy, isChrono) {
    const ts = this.tileSize;
    const pad = ts * 0.11;
    const sx = this.offsetX + gx * ts + pad;
    const sy = this.offsetY + gy * ts + pad;
    const size = ts - pad * 2;

    ctx.save();
    if (isChrono) {
      const grad = ctx.createLinearGradient(sx, sy, sx + size, sy + size);
      grad.addColorStop(0, '#581c87');
      grad.addColorStop(1, '#2e1065');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#d8b4fe';
      ctx.shadowColor = 'rgba(192, 132, 252, 0.65)';
      ctx.shadowBlur = 12;
    } else {
      const grad = ctx.createLinearGradient(sx, sy, sx + size, sy + size);
      grad.addColorStop(0, '#92400e');
      grad.addColorStop(1, '#5c2808');
      ctx.fillStyle = grad;
      ctx.strokeStyle = '#f59e0b';
      ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
      ctx.shadowBlur = 6;
    }
    ctx.lineWidth = 2;
    roundRectPath(ctx, sx, sy, size, size, 7);
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 0;
    const cx = sx + size / 2;
    const cy = sy + size / 2;
    if (isChrono) {
      // Glowing violet hourglass lock glyph
      ctx.strokeStyle = '#f3e8ff';
      ctx.lineWidth = 1.9;
      const hs = size * 0.21;
      ctx.beginPath();
      ctx.moveTo(cx - hs, cy - hs);
      ctx.lineTo(cx + hs, cy - hs);
      ctx.lineTo(cx - hs, cy + hs);
      ctx.lineTo(cx + hs, cy + hs);
      ctx.closePath();
      ctx.stroke();
    } else {
      // Brass crate X-brace
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(sx + 6, sy + 6);
      ctx.lineTo(sx + size - 6, sy + size - 6);
      ctx.moveTo(sx + size - 6, sy + 6);
      ctx.lineTo(sx + 6, sy + size - 6);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawEchoAvatar(ctx, gx, gy, facing, remainingSteps) {
    const ts = this.tileSize;
    const cx = this.offsetX + (gx + 0.5) * ts;
    const cy = this.offsetY + (gy + 0.5) * ts;
    const r = ts * 0.31;

    ctx.save();
    ctx.globalAlpha = 0.78 + 0.14 * Math.sin(this.time * 6);
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 16;

    // Holographic outer aura
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Translucent cyan body
    const grad = ctx.createRadialGradient(cx, cy - r * 0.2, 2, cx, cy, r);
    grad.addColorStop(0, 'rgba(224, 242, 254, 0.95)');
    grad.addColorStop(0.55, 'rgba(56, 189, 248, 0.75)');
    grad.addColorStop(1, 'rgba(14, 116, 144, 0.45)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    // Remaining steps badge
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#082f49';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.2;
    roundRectPath(ctx, cx + r * 0.45, cy - r * 1.25, 18, 15, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e0f2fe';
    ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(remainingSteps), cx + r * 0.45 + 9, cy - r * 1.25 + 7.5);
    ctx.restore();
  }

  _drawPlayer(ctx, gx, gy, player, keyCount) {
    const ts = this.tileSize;
    const bob = player.alive ? Math.sin(this.time * 4.5) * 1.6 : 0;
    const cx = this.offsetX + (gx + 0.5) * ts;
    const cy = this.offsetY + (gy + 0.5) * ts + bob;
    const r = ts * 0.33;

    ctx.save();
    if (!player.alive) {
      // Fractured fallen silhouette
      ctx.strokeStyle = '#f43f5e';
      ctx.fillStyle = 'rgba(244, 63, 94, 0.32)';
      ctx.shadowColor = '#f43f5e';
      ctx.shadowBlur = 18;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.85, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx - r * 0.45, cy - r * 0.45);
      ctx.lineTo(cx + r * 0.45, cy + r * 0.45);
      ctx.moveTo(cx + r * 0.45, cy - r * 0.45);
      ctx.lineTo(cx - r * 0.45, cy + r * 0.45);
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Soft ground shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.92 - bob, r * 0.85, r * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rotating chronometer brass halo
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.time * 1.2);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Player body
    ctx.shadowColor = 'rgba(56, 189, 248, 0.75)';
    ctx.shadowBlur = 14;
    const grad = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.25, 2, cx, cy, r);
    grad.addColorStop(0, '#f0f9ff');
    grad.addColorStop(0.5, '#38bdf8');
    grad.addColorStop(1, '#1d4ed8');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Directional glowing visor eyes
    ctx.shadowBlur = 0;
    const look = {
      right: { x: 0.24, y: 0 },
      left: { x: -0.24, y: 0 },
      up: { x: 0, y: -0.24 },
      down: { x: 0, y: 0.24 },
    }[player.facing] || { x: 0.24, y: 0 };

    const ex = cx + look.x * r;
    const ey = cy + look.y * r;
    ctx.fillStyle = '#082f49';
    ctx.beginPath();
    ctx.ellipse(ex, ey, r * 0.42, r * 0.24, look.y !== 0 ? Math.PI / 2 : 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fef08a';
    const sep = r * 0.16;
    if (look.y !== 0) {
      ctx.beginPath();
      ctx.arc(ex - sep, ey, 2.1, 0, Math.PI * 2);
      ctx.arc(ex + sep, ey, 2.1, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(ex, ey - sep * 0.8, 2.1, 0, Math.PI * 2);
      ctx.arc(ex, ey + sep * 0.8, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Orbiting mini violet key icon if player holds a Chrono-Key
    if (keyCount > 0) {
      const ka = this.time * 2.8;
      const kx = cx + Math.cos(ka) * (r * 1.38);
      const ky = cy + Math.sin(ka) * (r * 1.1);
      ctx.fillStyle = '#e9d5ff';
      ctx.shadowColor = '#c084fc';
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(kx, ky, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _drawScreenFX(ctx, rs) {
    // Rewind scanlines & cyan-violet pulse
    if (this.rewindFlash > 0.01) {
      ctx.save();
      ctx.fillStyle = `rgba(56, 189, 248, ${this.rewindFlash * 0.14})`;
      ctx.fillRect(0, 0, this.width, this.height);

      ctx.strokeStyle = `rgba(192, 132, 252, ${this.rewindFlash * 0.25})`;
      ctx.lineWidth = 1;
      for (let y = (this.time * 120) % 14; y < this.height; y += 14) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(this.width, y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Paradox crimson-violet pulse
    if (this.paradoxFlash > 0.01) {
      ctx.save();
      ctx.strokeStyle = `rgba(216, 180, 254, ${this.paradoxFlash * 0.65})`;
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, this.width - 6, this.height - 6);
      ctx.restore();
    }

    // Fallen crimson border vignette
    if (rs.status === 'fallen') {
      ctx.save();
      const vig = ctx.createRadialGradient(
        this.width / 2,
        this.height / 2,
        Math.min(this.width, this.height) * 0.25,
        this.width / 2,
        this.height / 2,
        Math.max(this.width, this.height) * 0.65,
      );
      vig.addColorStop(0, 'rgba(244, 63, 94, 0)');
      vig.addColorStop(1, 'rgba(244, 63, 94, 0.34)');
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.restore();
    }
  }
}
