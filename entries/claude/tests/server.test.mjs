import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createAppServer, resolvePublicPath } from '../server.mjs';

let server;
let base;

before(async () => {
  server = createAppServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => new Promise((resolve) => server.close(resolve)));

/** Gửi yêu cầu với đường dẫn thô (fetch() sẽ chuẩn hóa `..`, nên dùng http trực tiếp để thử path traversal). */
function raw(path, method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = http.request(base + path, { method }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('error', reject);
    req.end();
  });
}

test('server: phục vụ trang chính và các tệp trong src/ với đúng Content-Type', async () => {
  const page = await raw('/');
  assert.equal(page.status, 200);
  assert.match(page.headers['content-type'], /text\/html/);
  assert.match(page.body, /<canvas/);

  const js = await raw('/src/main.js');
  assert.equal(js.status, 200);
  assert.match(js.headers['content-type'], /text\/javascript/);

  const core = await raw('/src/core/levels.js');
  assert.equal(core.status, 200);

  const css = await raw('/styles.css');
  assert.equal(css.status, 200);
  assert.match(css.headers['content-type'], /text\/css/);
});

test('server: HEAD hoạt động, phương thức khác bị từ chối', async () => {
  const head = await raw('/', 'HEAD');
  assert.equal(head.status, 200);
  assert.equal(head.body, '');
  const post = await raw('/', 'POST');
  assert.equal(post.status, 405);
});

test('server: không lộ tệp ngoài danh sách trắng (package.json, tests, server.mjs, .gitignore)', async () => {
  for (const path of ['/package.json', '/server.mjs', '/tests/solutions.mjs', '/.gitignore', '/src', '/src/']) {
    const res = await raw(path);
    assert.equal(res.status, 404, `${path} phải là 404 (nhận ${res.status})`);
  }
});

test('server: chặn path traversal dưới mọi dạng mã hóa', async () => {
  for (const path of ['/../package.json', '/src/../package.json', '/%2e%2e/package.json', '/src/%2e%2e/%2e%2e/server.mjs', '/..%2fpackage.json', '/src/..%5cpackage.json', '/%00', '/src/%00.js']) {
    const res = await raw(path);
    assert.notEqual(res.status, 200, `${path} không được phép trả 200`);
  }
  assert.equal(resolvePublicPath('/../../etc/passwd'), null);
  assert.equal(resolvePublicPath('/src/../../x'), null);
});

test('server: tệp không tồn tại trong src/ trả 404', async () => {
  const res = await raw('/src/khong-ton-tai.js');
  assert.equal(res.status, 404);
});
