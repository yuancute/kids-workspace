// 官方海量 Lichess 题库流式导入管理器（支持本地目录文件与在线流式扩充）

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { Chess } from 'chess.js';
import { extractMatchedThemes, THEME_LIST } from './catalog.mjs';
import { getDb, IMPORTS_DIR } from './db.mjs';

const VALID_THEME_KEYS = new Set(THEME_LIST.map((t) => t.key));

let currentTask = {
  running: false,
  source: '',
  scanned: 0,
  imported: 0,
  skipped: 0,
  message: '尚未执行导入任务',
  error: '',
  startedAt: 0,
  finishedAt: 0
};

export function getImportStatus() {
  return { ...currentTask };
}

export function listImportFiles() {
  fs.mkdirSync(IMPORTS_DIR, { recursive: true });
  const files = fs.readdirSync(IMPORTS_DIR, { withFileTypes: true });
  return files
    .filter((f) => f.isFile() && /\.(csv|csv\.zst)$/i.test(f.name))
    .map((f) => {
      const fullPath = path.join(IMPORTS_DIR, f.name);
      const stat = fs.statSync(fullPath);
      return {
        name: f.name,
        sizeBytes: stat.size,
        sizeText: formatBytes(stat.size),
        updatedAt: stat.mtimeMs
      };
    })
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function validateMovesQuick(fen, movesStr) {
  try {
    const moves = movesStr.trim().split(/\s+/);
    if (moves.length < 2 || moves.length > 10 || moves.length % 2 !== 0) return false;
    const chess = new Chess(fen);
    for (const uci of moves) {
      if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) return false;
      const res = chess.move({
        from: uci.slice(0, 2),
        to: uci.slice(2, 4),
        promotion: uci[4] || undefined
      });
      if (!res) return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function startImportTask(options = {}) {
  if (currentTask.running) {
    return { ok: false, error: '当前已有一个导入任务正在运行，请稍候完成' };
  }

  const {
    mode = 'local',
    fileName = '',
    minRating = 350,
    maxRating = 1600,
    minPopularity = 85,
    maxCount = 2000,
    themes = []
  } = options;

  let localPath = '';
  if (mode === 'local') {
    const safeName = path.basename(String(fileName || ''));
    if (!safeName) return { ok: false, error: '请选择一个题库文件' };
    localPath = path.join(IMPORTS_DIR, safeName);
    if (!fs.existsSync(localPath)) return { ok: false, error: `未找到题库文件：${safeName}` };
  }

  currentTask = {
    running: true,
    source: mode === 'online' ? 'Lichess 官方开源题库（在线流式）' : path.basename(localPath),
    scanned: 0,
    imported: 0,
    skipped: 0,
    message: '正在准备读取题库数据流...',
    error: '',
    startedAt: Date.now(),
    finishedAt: 0
  };

  runImportStream({
    mode,
    localPath,
    minRating: Number(minRating) || 350,
    maxRating: Number(maxRating) || 1600,
    minPopularity: Number(minPopularity) || 85,
    maxCount: Math.min(50000, Math.max(50, Number(maxCount) || 2000)),
    selectedThemes: Array.isArray(themes) && themes.length > 0
      ? themes.filter((k) => VALID_THEME_KEYS.has(k))
      : Array.from(VALID_THEME_KEYS)
  }).catch((err) => {
    currentTask.running = false;
    currentTask.error = err?.message || '导入过程发生异常';
    currentTask.message = `导入失败：${currentTask.error}`;
    currentTask.finishedAt = Date.now();
  });

  return { ok: true, status: getImportStatus() };
}

async function importFromStream(readableStream, opts, onCleanup) {
  const db = getDb();
  const insertStmt = db.prepare(`
    INSERT OR IGNORE INTO puzzles
      (id, fen, moves, rating, popularity, themes, primary_theme, opening_tags)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const targetSet = new Set(opts.selectedThemes);
  const perThemeLimit = Math.ceil(opts.maxCount / Math.max(1, targetSet.size)) + 20;
  const themeImportedCounts = Object.fromEntries(Array.from(targetSet).map((k) => [k, 0]));
  const rl = readline.createInterface({ input: readableStream, crlfDelay: Infinity });

  let isHeader = true;
  let batch = [];

  const flushBatch = () => {
    if (batch.length === 0) return;
    db.exec('BEGIN');
    try {
      for (const row of batch) {
        const res = insertStmt.run(
          row.id,
          row.fen,
          row.moves,
          row.rating,
          row.popularity,
          row.themes,
          row.primaryTheme,
          row.openingTags
        );
        if (res.changes > 0) {
          currentTask.imported += 1;
          themeImportedCounts[row.primaryTheme] = (themeImportedCounts[row.primaryTheme] || 0) + 1;
        } else {
          currentTask.skipped += 1;
        }
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    } finally {
      batch = [];
    }
  };

  try {
    for await (const line of rl) {
      if (isHeader && line.startsWith('PuzzleId,')) {
        isHeader = false;
        continue;
      }
      isHeader = false;
      currentTask.scanned += 1;

      const parts = line.split(',');
      if (parts.length < 8) continue;

      const [id, fen, moves, ratingStr, , popularityStr, , themesStr, , openingTags = ''] = parts;
      const rating = Number(ratingStr);
      const popularity = Number(popularityStr);

      if (!Number.isFinite(rating) || rating < opts.minRating || rating > opts.maxRating) continue;
      if (!Number.isFinite(popularity) || popularity < opts.minPopularity) continue;

      const matchedThemes = extractMatchedThemes(themesStr).filter(
        (t) => targetSet.has(t) && (themeImportedCounts[t] || 0) < perThemeLimit
      );
      if (matchedThemes.length === 0) continue;

      matchedThemes.sort((a, b) => (themeImportedCounts[a] || 0) - (themeImportedCounts[b] || 0));
      const primaryTheme = matchedThemes[0];

      if (!validateMovesQuick(fen, moves)) continue;

      batch.push({ id, fen, moves, rating, popularity, themes: themesStr, primaryTheme, openingTags });

      if (batch.length >= 200) {
        flushBatch();
        currentTask.message = `正在流式导入：已扫描 ${currentTask.scanned} 行，新增入库 ${currentTask.imported} 道真题...`;
      }

      if (currentTask.imported >= opts.maxCount) break;
    }

    flushBatch();
    currentTask.running = false;
    currentTask.finishedAt = Date.now();
    currentTask.message = `导入完成！共扫描 ${currentTask.scanned} 行，新增 ${currentTask.imported} 道真题（跳过已存在 ${currentTask.skipped} 道）。`;
  } finally {
    rl.close();
    if (onCleanup) onCleanup();
  }
}

async function runImportStream(opts) {
  const children = [];
  const cleanup = () => {
    for (const proc of children) {
      try { proc.kill('SIGKILL'); } catch {}
    }
  };

  if (opts.mode === 'online') {
    currentTask.message = '正在连接 Lichess 官方开源题库并流式筛选...';
    const curl = spawn('curl', ['-sSL', 'https://database.lichess.org/lichess_db_puzzle.csv.zst'], { env: process.env });
    const zstd = spawn('zstd', ['-dc']);
    children.push(curl, zstd);
    curl.stdout.on('error', () => {});
    zstd.stdin.on('error', () => {});
    curl.stdout.pipe(zstd.stdin);
    curl.stderr.on('data', () => {});
    zstd.stderr.on('data', () => {});
    await importFromStream(zstd.stdout, opts, cleanup);
    return;
  }

  if (opts.localPath.toLowerCase().endsWith('.zst')) {
    const zstd = spawn('zstd', ['-dc', opts.localPath]);
    children.push(zstd);
    zstd.stderr.on('data', () => {});
    await importFromStream(zstd.stdout, opts, cleanup);
  } else {
    const stream = fs.createReadStream(opts.localPath, { encoding: 'utf8' });
    await importFromStream(stream, opts, () => stream.destroy());
  }
}

export async function importFromCsvBuffer(textContent, opts = {}) {
  if (currentTask.running) {
    return { ok: false, error: '当前有导入任务正在运行，请稍后再试' };
  }
  const { Readable } = await import('node:stream');
  currentTask = {
    running: true,
    source: opts.fileName || '网页上传题库文件',
    scanned: 0,
    imported: 0,
    skipped: 0,
    message: '正在解析上传的题库文件...',
    error: '',
    startedAt: Date.now(),
    finishedAt: 0
  };

  try {
    const stream = Readable.from(textContent.split(/\r?\n/).map((line) => `${line}\n`));
    await importFromStream(stream, {
      minRating: Number(opts.minRating) || 350,
      maxRating: Number(opts.maxRating) || 1800,
      minPopularity: Number(opts.minPopularity) || 70,
      maxCount: Math.min(20000, Math.max(50, Number(opts.maxCount) || 3000)),
      selectedThemes: Array.from(VALID_THEME_KEYS)
    });
    return { ok: true, status: getImportStatus() };
  } catch (err) {
    currentTask.running = false;
    currentTask.error = err?.message || '上传解析失败';
    currentTask.message = `导入失败：${currentTask.error}`;
    currentTask.finishedAt = Date.now();
    return { ok: false, error: currentTask.error };
  }
}
