// 孩子成长工作台 - 轻量零框架服务端（内置 gzip 传输压缩与静态资源 ETag 缓存，外出隧道极速加载）

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { handleApiRequest } from './api.mjs';
import { DATA_DIR, getDb, IMPORTS_DIR } from './db.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '../public');

const PORT = Number(process.env.KIDS_WORKSPACE_PORT || 8780);
const HOST = process.env.KIDS_WORKSPACE_HOST || '0.0.0.0';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.webmanifest': 'application/manifest+json; charset=utf-8'
};

const COMPRESSIBLE_EXTS = new Set(['.html', '.css', '.js', '.mjs', '.json', '.svg', '.webmanifest']);

function serveStaticFile(req, res, reqPath) {
  let targetRel = reqPath === '/' ? 'index.html' : reqPath.replace(/^\/+/, '');
  if (targetRel === 'parent' || targetRel === 'parent/') {
    targetRel = 'parent.html';
  }

  const fullPath = path.resolve(PUBLIC_DIR, targetRel);
  if (!fullPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('禁止访问');
    return;
  }

  if (!fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('页面不存在');
    return;
  }

  const stat = fs.statSync(fullPath);
  const etag = `W/"${stat.size}-${Math.floor(stat.mtimeMs)}"`;
  if (req.headers['if-none-match'] === etag) {
    res.writeHead(304, { ETag: etag });
    res.end();
    return;
  }

  const ext = path.extname(fullPath).toLowerCase();
  const baseName = path.basename(fullPath).toLowerCase();
  const contentType = baseName === 'manifest.json'
    ? 'application/manifest+json; charset=utf-8'
    : (MIME_TYPES[ext] || 'application/octet-stream');
  const cacheControl = (ext === '.html' || baseName === 'sw.js' || baseName === 'manifest.json')
    ? 'no-cache'
    : 'public, max-age=86400';

  const rawBuf = fs.readFileSync(fullPath);
  const rangeHeader = req.headers.range;
  if (rangeHeader && !COMPRESSIBLE_EXTS.has(ext)) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(String(rangeHeader).trim());
    if (match) {
      const total = rawBuf.length;
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(total - 1, Number(match[2])) : total - 1;
      if (Number.isFinite(start) && Number.isFinite(end) && start >= 0 && start <= end && start < total) {
        const chunk = rawBuf.subarray(start, end + 1);
        res.writeHead(206, {
          'Content-Type': contentType,
          'Cache-Control': cacheControl,
          ETag: etag,
          'Accept-Ranges': 'bytes',
          'Content-Range': `bytes ${start}-${end}/${total}`,
          'Content-Length': chunk.length
        });
        res.end(chunk);
        return;
      }
      res.writeHead(416, { 'Content-Range': `bytes */${total}` });
      res.end();
      return;
    }
  }

  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  const canGzip = COMPRESSIBLE_EXTS.has(ext) && rawBuf.length >= 512 && acceptEncoding.includes('gzip');

  const headers = {
    'Content-Type': contentType,
    'Cache-Control': cacheControl,
    ETag: etag,
    Vary: 'Accept-Encoding'
  };
  if (!COMPRESSIBLE_EXTS.has(ext)) {
    headers['Accept-Ranges'] = 'bytes';
  }

  if (canGzip) {
    const zipped = zlib.gzipSync(rawBuf);
    headers['Content-Encoding'] = 'gzip';
    headers['Content-Length'] = zipped.length;
    res.writeHead(200, headers);
    res.end(zipped);
  } else {
    headers['Content-Length'] = rawBuf.length;
    res.writeHead(200, headers);
    res.end(rawBuf);
  }
}

const db = getDb();
const puzzleCount = Number(db.prepare('SELECT COUNT(*) AS cnt FROM puzzles').get()?.cnt || 0);

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

  if (urlObj.pathname === '/healthz') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: true, app: 'kids-workspace', puzzles: puzzleCount }));
    return;
  }

  if (urlObj.pathname.startsWith('/api/')) {
    await handleApiRequest(req, res, urlObj);
    return;
  }

  serveStaticFile(req, res, urlObj.pathname);
});

server.listen(PORT, HOST, () => {
  console.log('======================================================');
  console.log('  小小成长工作台（打卡勋章 + 零花钱 + 国际象棋）已启动！');
  console.log(`  监听地址：http://${HOST}:${PORT}`);
  console.log(`  孩子平板端：http://你的NAS地址:${PORT}/`);
  console.log(`  家长手机端：http://你的NAS地址:${PORT}/parent`);
  console.log(`  数据目录：${DATA_DIR}`);
  console.log(`  题库导入目录：${IMPORTS_DIR}`);
  console.log(`  国际象棋已就绪精选真题：${puzzleCount} 道`);
  console.log('======================================================');
});
