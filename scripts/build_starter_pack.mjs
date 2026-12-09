// 从 Lichess 官方开源题库流式提取全部 39 个独立专题（含将杀模式 I~IV 全部 20 种细分杀法）

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { Chess } from 'chess.js';
import { THEME_LIST, THEME_MAP } from '../server/catalog.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUTPUT_PATH = path.resolve(__dirname, '../seed/starter_puzzles.json');

// 全部 39 个独立专题配额（总量约 2200+ 道精选真题，仅约 550KB）
const QUOTAS = {
  mateIn1: 100,
  mateIn2: 75,
  // 将杀模式 I（5 种）
  backRankMate: 70,
  hookMate: 50,
  anastasiaMate: 50,
  blindSwineMate: 45,
  smotheredMate: 55,
  // 将杀模式 II（7 种）
  doubleBishopMate: 45,
  bodenMate: 45,
  balestraMate: 40,
  arabianMate: 45,
  cornerMate: 50,
  morphysMate: 45,
  pillsburysMate: 55,
  // 将杀模式 III（4 种）
  operaMate: 55,
  dovetailMate: 45,
  swallowstailMate: 45,
  epauletteMate: 50,
  // 将杀模式 IV（4 种）
  killBoxMate: 45,
  triangleMate: 45,
  vukovicMate: 40,
  mateIn3: 60,
  // 基础战术
  hangingPiece: 75,
  pin: 75,
  skewer: 60,
  fork: 85,
  discoveredAttack: 65,
  doubleCheck: 50,
  // 进阶战术
  capturingDefender: 60,
  deflection: 55,
  attraction: 50,
  sacrifice: 55,
  trappedPiece: 50,
  clearance: 50,
  promotion: 55,
  // 残局与开局
  pawnEndgame: 55,
  rookEndgame: 55,
  endgame: 55,
  opening: 55
};

const TARGET_THEMES = THEME_LIST.map((t) => t.key);

// 稀缺杀法套路优先抢占配额并适度放宽难度上限（高阶杀法本身分值会略高）
const RARE_THEMES = new Set([
  'balestraMate',
  'vukovicMate',
  'doubleBishopMate',
  'bodenMate',
  'dovetailMate',
  'killBoxMate',
  'blindSwineMate',
  'triangleMate',
  'morphysMate',
  'arabianMate',
  'anastasiaMate',
  'swallowstailMate',
  'hookMate',
  'cornerMate'
]);

function validatePuzzle(fen, movesStr) {
  try {
    const moves = movesStr.trim().split(/\s+/);
    if (moves.length < 2 || moves.length > 8 || moves.length % 2 !== 0) return false;
    const chess = new Chess(fen);
    for (const uci of moves) {
      if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(uci)) return false;
      const res = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined });
      if (!res) return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function main() {
  console.log('开始从 Lichess 官方题库提取全部 39 个专题（含将杀模式 I~IV 全部 20 种独立杀法）...');
  const buckets = Object.fromEntries(TARGET_THEMES.map((k) => [k, []]));
  const seenIds = new Set();

  const curl = spawn('curl', ['-sSL', 'https://database.lichess.org/lichess_db_puzzle.csv.zst']);
  const zstd = spawn('zstd', ['-dc']);
  curl.stdout.on('error', () => {});
  zstd.stdin.on('error', () => {});
  curl.stdout.pipe(zstd.stdin);
  curl.stderr.on('data', () => {});
  zstd.stderr.on('data', () => {});

  const rl = readline.createInterface({ input: zstd.stdout, crlfDelay: Infinity });
  let scanned = 0;
  let isHeader = true;

  const isAllFull = () => TARGET_THEMES.every((k) => buckets[k].length >= (QUOTAS[k] || 45));

  for await (const line of rl) {
    if (isHeader) {
      isHeader = false;
      continue;
    }
    scanned += 1;

    const parts = line.split(',');
    if (parts.length < 8) continue;

    const [id, fen, moves, ratingStr, , popularityStr, nbPlaysStr, themesStr, , openingTags = ''] = parts;
    const rating = Number(ratingStr);
    const popularity = Number(popularityStr);
    const nbPlays = Number(nbPlaysStr);

    if (!Number.isFinite(rating) || rating < 350 || rating > 2100) continue;
    if (!Number.isFinite(popularity) || popularity < 70) continue;
    if (seenIds.has(id)) continue;

    const tagSet = new Set(themesStr.split(/\s+/).filter(Boolean));

    const candidates = TARGET_THEMES
      .filter((k) => {
        const quota = QUOTAS[k] || 45;
        if (buckets[k].length >= quota) return false;
        const def = THEME_MAP[k];
        if (!def || !def.lichessTags.some((t) => tagSet.has(t))) return false;

        if (!RARE_THEMES.has(k)) {
          if (rating > 1650 || popularity < 85 || nbPlays < 100) return false;
          if (k === 'opening' && !openingTags.includes('Four_Knights') && rating > 1250) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const ra = RARE_THEMES.has(a) ? 0 : 1;
        const rb = RARE_THEMES.has(b) ? 0 : 1;
        if (ra !== rb) return ra - rb;
        return (buckets[a].length / (QUOTAS[a] || 45)) - (buckets[b].length / (QUOTAS[b] || 45));
      });

    if (candidates.length === 0) continue;
    const chosen = candidates[0];
    const quota = QUOTAS[chosen] || 45;

    if (!RARE_THEMES.has(chosen) && buckets[chosen].length < Math.floor(quota * 0.45) && rating > 1050 && scanned < 280000) {
      continue;
    }

    if (!validatePuzzle(fen, moves)) continue;

    seenIds.add(id);
    buckets[chosen].push({
      id,
      fen,
      moves,
      rating,
      popularity,
      themes: themesStr,
      primary_theme: chosen,
      opening_tags: openingTags
    });

    if (scanned % 150000 === 0) {
      const total = Object.values(buckets).reduce((s, arr) => s + arr.length, 0);
      console.log(`已扫描 ${scanned} 行，已精选验证 ${total} 道真题...`);
    }

    if (isAllFull() || scanned >= 1000000) {
      rl.close();
      curl.kill('SIGKILL');
      zstd.kill('SIGKILL');
      break;
    }
  }

  const allPuzzles = [];
  console.log('\n39 个独立课程专题精选真题统计：');
  for (const key of TARGET_THEMES) {
    buckets[key].sort((a, b) => a.rating - b.rating);
    const minR = buckets[key][0]?.rating ?? '-';
    const maxR = buckets[key][buckets[key].length - 1]?.rating ?? '-';
    console.log(`  - ${THEME_MAP[key].name} (${key}): ${buckets[key].length} 道（难度 ${minR} ~ ${maxR}）`);
    allPuzzles.push(...buckets[key]);
  }

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(allPuzzles), 'utf8');
  const sizeKb = (fs.statSync(OUTPUT_PATH).size / 1024).toFixed(1);
  console.log(`\n完成！共写入 ${allPuzzles.length} 道 100% 校验通过的真题到 ${OUTPUT_PATH}（大小 ${sizeKb} KB）`);
}

main().catch((err) => {
  console.error('提取失败：', err);
  process.exit(1);
});
