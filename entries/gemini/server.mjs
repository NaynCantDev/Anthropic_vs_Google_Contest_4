import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
};

const HOST = process.env.HOST || '127.0.0.1';
const REQUESTED_PORT = process.env.PORT ? Number(process.env.PORT) : 4173;
const ALLOW_FALLBACK = !process.env.PORT;

function resolveSafePath(urlPath) {
  const cleanPath = decodeURIComponent((urlPath || '/').split('?')[0]);
  const relative = cleanPath === '/' ? 'index.html' : cleanPath.replace(/^\/+/, '');
  const fullPath = path.resolve(__dirname, relative);
  if (!fullPath.startsWith(__dirname + path.sep) && fullPath !== __dirname) {
    return null;
  }
  return fullPath;
}

const server = http.createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  let filePath;
  try {
    filePath = resolveSafePath(req.url);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  if (!filePath) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  try {
    const info = await stat(filePath);
    const target = info.isDirectory() ? path.join(filePath, 'index.html') : filePath;
    const ext = path.extname(target).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const data = await readFile(target);
    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': 'no-cache',
    });
    if (req.method === 'HEAD') {
      res.end();
    } else {
      res.end(data);
    }
  } catch (err) {
    if (err && err.code === 'ENOENT') {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
    } else {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Internal Server Error');
    }
  }
});

function listenOn(port, attemptsLeft) {
  server.once('error', (err) => {
    if (err && err.code === 'EADDRINUSE' && ALLOW_FALLBACK && attemptsLeft > 0) {
      listenOn(port + 1, attemptsLeft - 1);
      return;
    }
    console.error(`[Reverse Flow] Khong the mo cong ${port}: ${err.message}`);
    process.exit(1);
  });

  server.listen(port, HOST, () => {
    console.log('');
    console.log('=======================================================');
    console.log('  DONG CHAY NGUOC — REVERSE FLOW (Gemini Contest Entry)');
    console.log(`  Mo trinh duyet tai: http://${HOST}:${port}`);
    console.log('  Nhan Ctrl+C de dung may chu.');
    console.log('=======================================================');
    console.log('');
  });
}

listenOn(REQUESTED_PORT, 10);
