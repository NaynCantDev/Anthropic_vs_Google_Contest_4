import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ENTRY_DIR = path.resolve(__dirname, '..');
const TEST_PORT = 4197;
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;

function startServer() {
  return new Promise((resolve, reject) => {
    const proc = spawn(process.execPath, [path.join(ENTRY_DIR, 'server.mjs')], {
      cwd: ENTRY_DIR,
      env: { ...process.env, PORT: String(TEST_PORT), HOST: '127.0.0.1' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stderr = '';
    const timer = setTimeout(() => {
      proc.kill();
      reject(new Error(`Server timed out starting. stderr: ${stderr}`));
    }, 5000);

    proc.stdout.on('data', (chunk) => {
      if (chunk.toString().includes(`127.0.0.1:${TEST_PORT}`)) {
        clearTimeout(timer);
        resolve(proc);
      }
    });

    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    proc.once('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Server exited early with code ${code}: ${stderr}`));
    });
  });
}

test('Static server serves all game assets with proper MIME types and blocks traversal', async () => {
  const proc = await startServer();
  try {
    const assets = [
      ['/', 'text/html'],
      ['/index.html', 'text/html'],
      ['/styles/main.css', 'text/css'],
      ['/src/main.js', 'text/javascript'],
      ['/src/core/constants.js', 'text/javascript'],
      ['/src/core/levelParser.js', 'text/javascript'],
      ['/src/core/historyBuffer.js', 'text/javascript'],
      ['/src/core/engine.js', 'text/javascript'],
      ['/src/levels/levels.js', 'text/javascript'],
      ['/src/render/particles.js', 'text/javascript'],
      ['/src/render/renderer.js', 'text/javascript'],
      ['/src/audio/sound.js', 'text/javascript'],
      ['/src/ui/hud.js', 'text/javascript'],
    ];

    for (const [route, expectedType] of assets) {
      const res = await fetch(`${BASE_URL}${route}`);
      assert.equal(res.status, 200, `Expected 200 for ${route}, got ${res.status}`);
      const contentType = res.headers.get('content-type') || '';
      assert.ok(
        contentType.includes(expectedType),
        `Expected content-type containing "${expectedType}" for ${route}, got "${contentType}"`,
      );
      const body = await res.text();
      assert.ok(body.length > 0, `Empty body for ${route}`);
    }

    // Missing file returns 404
    const missing = await fetch(`${BASE_URL}/nonexistent-asset.js`);
    assert.equal(missing.status, 404);

    // Raw HTTP path traversal outside entries/gemini/ must be rejected with 403
    const traversalStatus = await new Promise((resolve, reject) => {
      const req = http.get(
        { host: '127.0.0.1', port: TEST_PORT, path: '/%2e%2e/%2e%2e/README.md' },
        (res) => {
          res.resume();
          resolve(res.statusCode);
        },
      );
      req.on('error', reject);
    });
    assert.equal(
      traversalStatus,
      403,
      `Expected 403 for raw path traversal, got ${traversalStatus}`,
    );
  } finally {
    proc.kill();
  }
});
