import { ENERGY } from '../core/constants.js';

/**
 * Manages the Chronometer HUD, interactive Timeline Scrubber, Level selector,
 * Fallen alert banner, Victory modal, and Help modal.
 */
export class HudController {
  constructor(levels, callbacks) {
    this.levels = levels;
    this.cb = callbacks;
    this.toastTimer = null;

    this.els = {
      levelNav: document.getElementById('level-nav'),
      levelTitle: document.getElementById('level-title'),
      levelSubtitle: document.getElementById('level-subtitle'),
      levelTag: document.getElementById('level-tag'),
      hintText: document.getElementById('hint-text'),
      energyValue: document.getElementById('energy-value'),
      energyBarFill: document.getElementById('energy-bar-fill'),
      energyCard: document.getElementById('energy-card'),
      keyPill: document.getElementById('key-pill'),
      keyCount: document.getElementById('key-count'),
      tickLabel: document.getElementById('tick-label'),
      anchorStatus: document.getElementById('anchor-status'),
      echoStatus: document.getElementById('echo-status'),
      timelineTrack: document.getElementById('timeline-track'),
      timelineTooltip: document.getElementById('timeline-tooltip'),
      fallenBanner: document.getElementById('fallen-banner'),
      fallenReason: document.getElementById('fallen-reason'),
      toast: document.getElementById('toast'),
      btnRewind: document.getElementById('btn-rewind'),
      btnAnchorSet: document.getElementById('btn-anchor-set'),
      btnAnchorRecall: document.getElementById('btn-anchor-recall'),
      btnEcho: document.getElementById('btn-echo'),
      btnWait: document.getElementById('btn-wait'),
      btnRestart: document.getElementById('btn-restart'),
      btnMute: document.getElementById('btn-mute'),
      btnHelp: document.getElementById('btn-help'),
      victoryModal: document.getElementById('victory-modal'),
      victoryTitle: document.getElementById('victory-title'),
      victorySubtitle: document.getElementById('victory-subtitle'),
      victoryStats: document.getElementById('victory-stats'),
      btnNextLevel: document.getElementById('btn-next-level'),
      btnReplayVictory: document.getElementById('btn-replay-victory'),
      helpModal: document.getElementById('help-modal'),
      btnCloseHelp: document.getElementById('btn-close-help'),
    };

    this._bindButtons();
    this._renderLevelNav(0, new Set());
  }

  _bindButtons() {
    this.els.btnRewind.addEventListener('click', () => this.cb.onRewind());
    this.els.btnAnchorSet.addEventListener('click', () => this.cb.onSetAnchor());
    this.els.btnAnchorRecall.addEventListener('click', () => this.cb.onRecallAnchor());
    this.els.btnEcho.addEventListener('click', () => this.cb.onSpawnEcho());
    this.els.btnWait.addEventListener('click', () => this.cb.onWait());
    this.els.btnRestart.addEventListener('click', () => this.cb.onRestart());
    this.els.btnMute.addEventListener('click', () => this.cb.onToggleMute());
    this.els.btnHelp.addEventListener('click', () => this.toggleHelp());
    this.els.btnCloseHelp.addEventListener('click', () => this.setHelpVisible(false));
    this.els.btnNextLevel.addEventListener('click', () => this.cb.onNextLevel());
    this.els.btnReplayVictory.addEventListener('click', () => this.cb.onRestart());

    this.els.helpModal.addEventListener('click', (e) => {
      if (e.target === this.els.helpModal) this.setHelpVisible(false);
    });
  }

  _renderLevelNav(activeIdx, completedIds) {
    this.els.levelNav.innerHTML = '';
    this.levels.forEach((lvl, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'level-pill';
      if (idx === activeIdx) btn.classList.add('active');
      if (completedIds.has(lvl.id)) btn.classList.add('completed');
      btn.textContent = String(lvl.index);
      btn.title = `Màn ${lvl.index}: ${lvl.title}`;
      btn.addEventListener('click', () => this.cb.onSelectLevel(idx));
      this.els.levelNav.appendChild(btn);
    });
  }

  updateMuteButton(muted) {
    this.els.btnMute.textContent = muted ? '🔇 Tắt âm [M]' : '🔊 Âm thanh [M]';
    this.els.btnMute.classList.toggle('muted', muted);
  }

  setHelpVisible(visible) {
    this.els.helpModal.classList.toggle('hidden', !visible);
  }

  toggleHelp() {
    this.els.helpModal.classList.toggle('hidden');
  }

  isHelpVisible() {
    return !this.els.helpModal.classList.contains('hidden');
  }

  showToast(message, tone = 'info') {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.els.toast.textContent = message;
    this.els.toast.className = `toast visible ${tone}`;
    this.toastTimer = setTimeout(() => {
      this.els.toast.classList.remove('visible');
    }, 2400);
  }

  update(rs, activeIdx, completedIds) {
    // Update level pills
    const pills = this.els.levelNav.children;
    if (pills.length !== this.levels.length) {
      this._renderLevelNav(activeIdx, completedIds);
    } else {
      for (let i = 0; i < pills.length; i += 1) {
        pills[i].classList.toggle('active', i === activeIdx);
        pills[i].classList.toggle('completed', completedIds.has(this.levels[i].id));
      }
    }

    // Level header & hint
    this.els.levelTitle.textContent = `Màn ${rs.level.index}/${this.levels.length}: ${rs.level.title}`;
    this.els.levelSubtitle.textContent = rs.level.subtitle;
    this.els.levelTag.textContent = rs.level.mechanicTag;
    this.els.hintText.textContent = rs.level.hint;

    // Energy gauge
    this.els.energyValue.textContent = `${rs.energy} / ${rs.maxEnergy}`;
    const pct = rs.maxEnergy > 0 ? Math.max(0, Math.min(100, (rs.energy / rs.maxEnergy) * 100)) : 0;
    this.els.energyBarFill.style.width = `${pct}%`;
    this.els.energyCard.classList.toggle('low', rs.energy <= 2);

    // Chrono-Key badge
    this.els.keyPill.classList.toggle('hidden', rs.keyCount <= 0);
    this.els.keyCount.textContent = `×${rs.keyCount}`;

    // Tick, Anchor & Echo status badges
    this.els.tickLabel.textContent = `t = ${rs.tick}`;
    if (rs.anchor) {
      this.els.anchorStatus.textContent = `Neo: t=${rs.anchor.tick}`;
      this.els.anchorStatus.classList.add('active');
    } else {
      this.els.anchorStatus.textContent = 'Neo: Chưa đặt';
      this.els.anchorStatus.classList.remove('active');
    }

    if (rs.echo && rs.echo.active && rs.echo.alive && !rs.echo.finished) {
      const left = Math.max(0, rs.echo.tape.length - rs.echo.stepIndex);
      this.els.echoStatus.textContent = `Dư Ảnh: còn ${left} nhịp`;
      this.els.echoStatus.classList.add('active');
    } else {
      this.els.echoStatus.textContent = 'Dư Ảnh: Tắt';
      this.els.echoStatus.classList.remove('active');
    }

    // Action button availability
    const canRewind = rs.status !== 'won' && rs.historyLength > 1 && rs.energy >= ENERGY.REWIND_STEP;
    const canAnchorSet = rs.status === 'playing' && rs.player.alive;
    const recallSteps = rs.anchor ? Math.max(0, rs.tick - rs.anchor.tick) : 0;
    const recallCost = Math.min(ENERGY.ANCHOR_RECALL_MAX, recallSteps);
    const canAnchorRecall =
      rs.status !== 'won' && Boolean(rs.anchor) && recallSteps > 0 && rs.energy >= recallCost;
    const echoOrigin = rs.anchor ? rs.anchor.tick : rs.oldestTick;
    const canEcho =
      rs.status !== 'won' && rs.tick > echoOrigin && rs.energy >= ENERGY.ECHO_SPAWN;

    this.els.btnRewind.disabled = !canRewind;
    this.els.btnAnchorSet.disabled = !canAnchorSet;
    this.els.btnAnchorRecall.disabled = !canAnchorRecall;
    this.els.btnEcho.disabled = !canEcho;
    this.els.btnWait.disabled = rs.status !== 'playing';

    // Fallen banner
    if (rs.status === 'fallen') {
      this.els.fallenBanner.classList.remove('hidden');
      this.els.fallenReason.textContent =
        rs.player.failReason === 'door'
          ? 'Cửa năng lượng đóng lại khi bạn đang đứng bên trong!'
          : 'Bạn đã rơi xuống hố thời gian!';
    } else {
      this.els.fallenBanner.classList.add('hidden');
    }

    // Victory modal
    if (rs.status === 'won') {
      const isLast = activeIdx === this.levels.length - 1;
      this.els.victoryModal.classList.remove('hidden');
      this.els.victoryTitle.textContent = isLast
        ? 'Hoàn thành toàn bộ Dòng Chảy Ngược!'
        : `Hoàn thành Màn ${rs.level.index}!`;
      this.els.victorySubtitle.textContent = isLast
        ? 'Bạn đã chinh phục cả 8 thử thách thao túng thời gian.'
        : `"${rs.level.title}" đã được giải mã.`;
      this.els.btnNextLevel.textContent = isLast ? 'Chơi lại từ Màn 1 [Enter]' : 'Màn tiếp theo [Enter]';
      this.els.victoryStats.innerHTML = `
        <div class="stat-box"><span>Bước đã đi</span><strong>${rs.stats.totalStepsTaken}</strong></div>
        <div class="stat-box"><span>Lượt tua</span><strong>${rs.stats.rewindsUsed}</strong></div>
        <div class="stat-box"><span>Nhảy Neo</span><strong>${rs.stats.anchorRecallsUsed}</strong></div>
        <div class="stat-box"><span>Dư Ảnh</span><strong>${rs.stats.echoesSpawned}</strong></div>
        <div class="stat-box"><span>Năng lượng còn</span><strong>${rs.energy}</strong></div>
      `;
    } else {
      this.els.victoryModal.classList.add('hidden');
    }

    // Interactive Timeline Ribbon
    this._renderTimeline(rs);
  }

  _renderTimeline(rs) {
    const track = this.els.timelineTrack;
    track.innerHTML = '';

    const items = rs.historyMeta;
    // Show up to the latest 44 ticks as clickable notches for clean readability
    const maxVisible = 44;
    const startIdx = Math.max(0, items.length - maxVisible);
    const visible = items.slice(startIdx);

    visible.forEach((meta) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'timeline-notch';
      const isCurrent = meta.tick === rs.tick;
      const stepsBack = rs.tick - meta.tick;
      const cost = stepsBack * ENERGY.REWIND_STEP;
      const affordable = stepsBack > 0 && rs.energy >= cost && rs.status !== 'won';

      if (isCurrent) btn.classList.add('current');
      if (meta.isAnchor) btn.classList.add('anchor');
      if (meta.hasEcho) btn.classList.add('echo');
      if (!meta.alive) btn.classList.add('fallen');
      if (!isCurrent && !affordable) btn.classList.add('unaffordable');

      btn.dataset.tick = String(meta.tick);
      btn.title = isCurrent
        ? `Hiện tại: t=${meta.tick}`
        : `Tua về t=${meta.tick} (tốn ${cost} NL)`;

      btn.addEventListener('mouseenter', () => {
        if (isCurrent) {
          this.els.timelineTooltip.textContent = `Mốc hiện tại: t=${meta.tick}`;
        } else if (affordable) {
          this.els.timelineTooltip.textContent = `Nhấp để tua về t=${meta.tick} (-${cost} NL)`;
        } else {
          this.els.timelineTooltip.textContent = `t=${meta.tick} cần ${cost} NL (không đủ)`;
        }
      });

      btn.addEventListener('mouseleave', () => {
        this.els.timelineTooltip.textContent = 'Nhấp vào mốc quá khứ để tua nhanh';
      });

      if (!isCurrent) {
        btn.addEventListener('click', () => this.cb.onRewindToTick(meta.tick));
      }

      track.appendChild(btn);
    });
  }
}
