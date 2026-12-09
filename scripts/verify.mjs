// 云端与本地通用的自动化质量检验脚本（语法、17关残局合法性、2160题库结构）

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Chess } from 'chess.js';
import { DRILL_COURSES, PATTERN_COURSES, THEME_LIST } from '../server/catalog.mjs';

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

console.log(`校验通过：17 个残局将杀关、4 套将杀模式、39 个独立专题、${puzzles.length} 道精选真题全部正常！`);
