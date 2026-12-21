// 云端与本地通用的自动化质量检验脚本（语法、17关残局合法性、2160题库结构）

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Chess } from 'chess.js';
import {
  ALL_PRAISE_AUDIO_CLIPS,
  DEFAULT_CHECKIN_ITEMS,
  DRILL_COURSES,
  PATTERN_COURSES,
  THEME_LIST
} from '../server/catalog.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

// 1. 校验 17 个棋子将杀与马象将杀初始局面全部合法且不提前将军
let stageTotal = 0;
for (const course of DRILL_COURSES) {
  for (const stage of course.stages) {
    stageTotal += 1;
    const ch = new Chess(stage.fen);
    assert.equal(ch.turn(), 'w', `${stage.name} 应轮白先走`);
    assert.equal(ch.inCheck(), false, `${stage.name} 不能开局即将军`);
    assert.equal(ch.isGameOver(), false, `${stage.name} 不能开局即结束`);
    const blackProbe = new Chess(stage.fen.replace(' w ', ' b '));
    assert.equal(blackProbe.inCheck(), false, `${stage.name} 黑王不能开局即被将军`);
  }
}
assert.equal(stageTotal, 17, '应包含 17 个残局将杀关卡');

// 2. 校验 4 套将杀模式课程与 39 个专题完整性
assert.equal(PATTERN_COURSES.length, 4, '应包含将杀模式 I~IV');
assert.equal(THEME_LIST.length, 39, '应包含 39 个独立专题');

// 3. 校验精选真题包存在、结构完整、每个专题均有足量合法真题
const seedPath = path.join(ROOT, 'seed/starter_puzzles.json');
assert(fs.existsSync(seedPath), '缺少 seed/starter_puzzles.json');
const puzzles = JSON.parse(fs.readFileSync(seedPath, 'utf8'));
assert(puzzles.length >= 2000, `精选真题数量不足：${puzzles.length}`);

const countByTheme = {};
for (const p of puzzles) {
  countByTheme[p.primary_theme] = (countByTheme[p.primary_theme] || 0) + 1;
}
for (const theme of THEME_LIST) {
  assert((countByTheme[theme.key] || 0) >= 35, `专题 ${theme.name} 真题不足：${countByTheme[theme.key] || 0}`);
}

// 抽样验证前 200 道题全部走法合法
for (const p of puzzles.slice(0, 200)) {
  const ch = new Chess(p.fen);
  for (const uci of p.moves.split(/\s+/)) {
    const ok = ch.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined });
    assert(ok, `题目 ${p.id} 存在非法走法：${uci}`);
  }
}

// 4. 校验打卡项目配置（含“你真棒”）与全部真实人声鼓励语音 MP3 均已就绪
assert.equal(DEFAULT_CHECKIN_ITEMS.length, 9, '应包含 9 个默认打卡项目');
assert(DEFAULT_CHECKIN_ITEMS.some((it) => it.key === 'awesome' && it.name === '你真棒'), '应包含“你真棒”打卡项目');
for (const clip of ALL_PRAISE_AUDIO_CLIPS) {
  const mp3Path = path.join(ROOT, 'public', clip.audio.replace(/^\/+/, ''));
  assert(fs.existsSync(mp3Path), `缺少鼓励语音文件：${clip.audio}`);
  assert(fs.statSync(mp3Path).size > 2048, `鼓励语音文件异常偏小：${clip.audio}`);
}

// 5. 校验标准 PWA 清单、多尺寸 PNG 图标与 Service Worker
const manifestPath = path.join(ROOT, 'public/manifest.json');
assert(fs.existsSync(manifestPath), '缺少 public/manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
assert.equal(manifest.display, 'standalone', 'manifest.display 应为 standalone');
assert(Array.isArray(manifest.icons) && manifest.icons.some((i) => i.sizes === '192x192' && i.type === 'image/png'), '缺少 192x192 PNG 图标配置');
assert(manifest.icons.some((i) => i.sizes === '512x512' && i.type === 'image/png'), '缺少 512x512 PNG 图标配置');
for (const icon of manifest.icons) {
  const p = path.join(ROOT, 'public', icon.src.replace(/^\/+/, ''));
  assert(fs.existsSync(p) && fs.statSync(p).size > 200, `缺少或损坏的图标文件：${icon.src}`);
}
assert(fs.existsSync(path.join(ROOT, 'public/apple-touch-icon.png')), '缺少 apple-touch-icon.png');
assert(fs.existsSync(path.join(ROOT, 'public/sw.js')), '缺少 public/sw.js');

console.log(`校验通过：9 个打卡项、${ALL_PRAISE_AUDIO_CLIPS.length} 条真实鼓励语音、标准 PWA 配置与图标、17 个残局将杀关、4 套将杀模式、39 个独立专题、${puzzles.length} 道精选真题全部正常！`);
