// Server tĩnh tối giản, không phụ thuộc thư viện ngoài (chỉ dùng module có sẵn của Node).
// Cần thiết vì trình duyệt không nạp ES module từ file:// nên phải phục vụ qua http://.
//
//   node server.mjs            -> http://localhost:8080  (đổi cổng: biến môi trường PORT)
//
// Chỉ phục vụ danh sách trắng: index.html, styles.css, favicon.svg và thư mục src/.
// Không bao giờ phục vụ package.json, tests/, server.mjs hay bất cứ thứ gì ngoài danh sách.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const PUBLIC_FILES = new Set(['index.html', 'styles.css', 'favicon.svg']);
const PUBLIC_DIRS = new Set(['src']);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
};

/** Đổi đường dẫn URL thành đường dẫn tệp tuyệt đối được phép phục vụ; `null` nếu không được phép. */
export function resolvePublicPath(urlPath) {
  let rel;
  try {
    rel = decodeURIComponent(urlPath.split('?')[0].split('#')[0]);
  } catch {
    return null;
  }
  if (rel.includes('\0')) return null;
  rel = rel.replace(/^[/\\]+/, '');
  if (rel === '') rel = 'index.html';

  const abs = resolve(ROOT, rel);
  if (!abs.startsWith(ROOT)) return null; // thoát khỏi thư mục gốc (path traversal)
  const normalized = abs.slice(ROOT.length).split(sep).join('/');
  if (PUBLIC_FILES.has(normalized)) return abs;
  const [top, ...rest] = normalized.split('/');
  if (PUBLIC_DIRS.has(top) && rest.length > 0) return abs;
  return null;
}

function extname(path) {
  const i = path.lastIndexOf('.');
  return i < 0 ? '' : path.slice(i).toLowerCase();
}

export function createAppServer() {
  return createServer(async (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Method Not Allowed');
      return;
    }
    const file = resolvePublicPath(req.url ?? '/');
    const type = file ? MIME[extname(file)] : undefined;
    if (!file || !type) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    try {
      const body = await readFile(file);
      res.writeHead(200, {
        'Content-Type': type,
        'Content-Length': body.length,
        'Cache-Control': 'no-cache',
        'X-Content-Type-Options': 'nosniff',
      });
      res.end(req.method === 'HEAD' ? undefined : body);
    } catch {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
    }
  });
}

async function listenFrom(server, firstPort, attempts = 10) {
  for (let i = 0; i < attempts; i++) {
    const port = firstPort + i;
    try {
      await new Promise((resolveListen, reject) => {
        server.once('error', reject);
        server.listen(port, '127.0.0.1', () => {
          server.off('error', reject);
          resolveListen();
        });
      });
      return port;
    } catch (err) {
      if (err.code !== 'EADDRINUSE') throw err;
    }
  }
  throw new Error(`Không tìm được cổng trống từ ${firstPort} tới ${firstPort + attempts - 1}`);
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) {
  const requested = Number.parseInt(process.env.PORT ?? '', 10);
  const server = createAppServer();
  const port = await listenFrom(server, Number.isInteger(requested) && requested > 0 ? requested : 8080);
  const url = `http://localhost:${port}`;
  console.log(`Dòng chảy ngược đang chạy tại ${url}`);
  console.log('Nhấn Ctrl+C để dừng.');
}
