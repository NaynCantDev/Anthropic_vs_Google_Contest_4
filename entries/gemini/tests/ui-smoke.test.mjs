import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { ReverseFlowEngine } from '../src/core/engine.js';
import { LEVELS } from '../src/levels/levels.js';
import { ParticleSystem } from '../src/render/particles.js';
import { GameRenderer } from '../src/render/renderer.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ENTRY_DIR = path.resolve(__dirname, '..');

function createMockCanvas(width = 1100, height = 620) {
  const noop = () => {};
  const grad = { addColorStop: noop };
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineDashOffset: 0,
    globalAlpha: 1,
    shadowColor: '',
    shadowBlur: 0,
    font: '',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    save: noop,
    restore: noop,
    scale: noop,
    translate: noop,
    rotate: noop,
    fillRect: noop,
    strokeRect: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    arc: noop,
    arcTo: noop,
    ellipse: noop,
    fill: noop,
    stroke: noop,
    fillText: noop,
    setLineDash: noop,
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
  };

  return {
    width,
    height,
    style: {},
    parentElement: {
      getBoundingClientRect: () => ({ width, height }),
    },
    getContext: () => ctx,
  };
}

test('Every DOM ID referenced in hud.js and main.js exists in index.html', async () => {
  const html = await readFile(path.join(ENTRY_DIR, 'index.html'), 'utf8');
  const htmlIds = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));

  const uiFiles = [
    path.join(ENTRY_DIR, 'src/ui/hud.js'),
    path.join(ENTRY_DIR, 'src/main.js'),
  ];

  for (const filePath of uiFiles) {
    const src = await readFile(filePath, 'utf8');
    const referenced = [...src.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)].map((m) => m[1]);
    assert.ok(referenced.length > 0, `Expected getElementById calls in ${filePath}`);
    for (const id of referenced) {
      assert.ok(htmlIds.has(id), `Missing DOM element id="${id}" in index.html (referenced in ${filePath})`);
    }
  }
});

test('GameRenderer renders all 8 levels cleanly across normal, anchor, echo, fallen, and FX states', () => {
  const canvas = createMockCanvas(1200, 640);
  const particles = new ParticleSystem();
  const renderer = new GameRenderer(canvas, particles);
  renderer.resize();

  for (const levelDef of LEVELS) {
    const engine = new ReverseFlowEngine(levelDef);
    let rs = engine.getRenderState();
    renderer.snapToState(rs);
    renderer.update(0.016);
    renderer.render(rs);
    assert.ok(renderer.tileSize >= 24, `Tile size unexpectedly small on ${levelDef.id}: ${renderer.tileSize}`);

    // Place anchor, wait 2 steps, spawn echo, trigger FX & particles, and render
    engine.setAnchor();
    engine.step(0, 0);
    engine.step(0, 0);
    engine.spawnEcho();
    engine.step(0, 0);
    rs = engine.getRenderState();
    particles.burst(rs.player.x, rs.player.y, '#38bdf8', 10);
    particles.callout(rs.player.x, rs.player.y, 'TEST', '#fbbf24');
    renderer.transitionToState(rs, true);
    renderer.triggerRewindFX(1);
    renderer.triggerParadoxFX();
    renderer.update(0.032);
    renderer.render(rs);
  }
});
