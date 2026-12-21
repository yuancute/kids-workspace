// 孩子成长工作台 - 单文件本地数据库、周勋章清零逻辑与零花钱账本（基于 node:sqlite）

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_CHECKIN_ITEM_MAP,
  DEFAULT_CHECKIN_ITEMS,
  DEFAULT_CHESS_PLAN,
  DRILL_COURSES,
  expandThemeKeys,
  GRAND_SLAM_VOICE_CLIPS,
  PATTERN_COURSES,
  THEME_LIST
} from './catalog.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SEED_PATH = path.resolve(__dirname, '../seed/starter_puzzles.json');

export const DATA_DIR = path.resolve(process.env.KIDS_WORKSPACE_DATA_DIR || path.resolve(__dirname, '../data'));
export const IMPORTS_DIR = path.join(DATA_DIR, 'imports');
export const DB_PATH = path.join(DATA_DIR, 'kids_workspace.db');

let dbInstance = null;

// ==================== 北京时间日期与自然周（周一至周日）工具 ====================

export function getTodayStr(date = new Date()) {
  const formatter = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  const parts = formatter.formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value;
  const m = parts.find((p) => p.type === 'month')?.value;
  const d = parts.find((p) => p.type === 'day')?.value;
  return `${y}-${m}-${d}`;
}

export function getChinaDayStartTimestamp(dateStr) {
  return Date.parse(`${dateStr}T00:00:00+08:00`);
}

// 严格按东八区自然周（周一 00:00 到周日 23:59），以周一日期 YYYY-MM-DD 作为 weekKey
export function getWeekInfo(dateStr = getTodayStr()) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const utcDate = new Date(Date.UTC(y, m - 1, d));
  const dayOfWeek = utcDate.getUTCDay(); // 0 周日, 1 周一 ... 6 周六
  const offsetToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

  const monday = new Date(utcDate.getTime() + offsetToMonday * 86400000);
  const sunday = new Date(monday.getTime() + 6 * 86400000);

  const fmtIso = (dt) => {
    const yy = dt.getUTCFullYear();
    const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(dt.getUTCDate()).padStart(2, '0');
    return `${yy}-${mm}-${dd}`;
  };
  const fmtCn = (dt) => `${dt.getUTCMonth() + 1}月${dt.getUTCDate()}日`;

  const weekKey = fmtIso(monday);
  const sundayStr = fmtIso(sunday);
  const days = [];
  const weekDayNames = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
  for (let i = 0; i < 7; i += 1) {
    const cur = new Date(monday.getTime() + i * 86400000);
    days.push({
      dateStr: fmtIso(cur),
      label: weekDayNames[i],
      shortDate: `${cur.getUTCMonth() + 1}/${cur.getUTCDate()}`
    });
  }

  return {
    weekKey,
    mondayStr: weekKey,
    sundayStr,
    weekRangeText: `${fmtCn(monday)} ~ ${fmtCn(sunday)}`,
    days
  };
}

export function getRecentDateList(days = 14) {
  const list = [];
  const now = Date.now();
  for (let i = days - 1; i >= 0; i -= 1) {
    list.push(getTodayStr(new Date(now - i * 86400000)));
  }
  return list;
}

// ==================== 密码散列 ====================

export function hashPassword(plainText) {
  const salt = crypto.randomBytes(12).toString('hex');
  const derived = crypto.scryptSync(String(plainText), salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(plainText, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, expectedHex] = storedHash.split(':');
  const derived = crypto.scryptSync(String(plainText), salt, 32);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

// ==================== 数据库初始化 ====================

export function getDb() {
  if (dbInstance) return dbInstance;

  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(IMPORTS_DIR, { recursive: true });

  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA synchronous = NORMAL;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    /* 工作台打卡项目配置 */
    CREATE TABLE IF NOT EXISTS checkin_items (
      key TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      badge_name TEXT NOT NULL,
      icon TEXT NOT NULL,
      color TEXT NOT NULL DEFAULT '#2e6f4e',
      mode TEXT NOT NULL DEFAULT 'direct',
      weekly_target INTEGER NOT NULL DEFAULT 1,
      reward_cents INTEGER NOT NULL DEFAULT 100,
      enabled INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 1,
      desc TEXT NOT NULL DEFAULT '',
      voice_lines_json TEXT NOT NULL DEFAULT '[]'
    );

    /* 每次打卡获得勋章记录（按 week_key 自然周归档） */
    CREATE TABLE IF NOT EXISTS checkin_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      item_key TEXT NOT NULL,
      date_str TEXT NOT NULL,
      week_key TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'child',
      reward_cents INTEGER NOT NULL DEFAULT 100,
      note TEXT NOT NULL DEFAULT '',
      revoked INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_checkin_week ON checkin_records(week_key, revoked);
    CREATE INDEX IF NOT EXISTS idx_checkin_date ON checkin_records(date_str, revoked);

    /* 每周大满贯奖励记录 */
    CREATE TABLE IF NOT EXISTS weekly_grand_slams (
      week_key TEXT PRIMARY KEY,
      week_range TEXT NOT NULL,
      reward_cents INTEGER NOT NULL DEFAULT 200,
      revoked INTEGER NOT NULL DEFAULT 0,
      achieved_at INTEGER NOT NULL
    );

    /* 零花钱总账本流水（永久累计，新一周绝不清零） */
    CREATE TABLE IF NOT EXISTS wallet_ledger (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      amount_cents INTEGER NOT NULL,
      type TEXT NOT NULL,
      ref_id TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      week_key TEXT NOT NULL DEFAULT '',
      date_str TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_wallet_created ON wallet_ledger(created_at DESC);

    /* 国际象棋题库表 */
    CREATE TABLE IF NOT EXISTS puzzles (
      id TEXT PRIMARY KEY,
      fen TEXT NOT NULL,
      moves TEXT NOT NULL,
      rating INTEGER NOT NULL,
      popularity INTEGER NOT NULL DEFAULT 90,
      themes TEXT NOT NULL,
      primary_theme TEXT NOT NULL,
      opening_tags TEXT NOT NULL DEFAULT ''
    );

    CREATE INDEX IF NOT EXISTS idx_puzzles_theme_rating
      ON puzzles(primary_theme, rating);

    /* 国际象棋答题记录 */
    CREATE TABLE IF NOT EXISTS attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      puzzle_id TEXT NOT NULL,
      theme TEXT NOT NULL,
      rating INTEGER NOT NULL DEFAULT 800,
      is_correct INTEGER NOT NULL,
      used_hint INTEGER NOT NULL DEFAULT 0,
      duration_sec INTEGER NOT NULL DEFAULT 0,
      date_str TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_attempts_date ON attempts(date_str);
    CREATE INDEX IF NOT EXISTS idx_attempts_puzzle ON attempts(puzzle_id);

    /* 国际象棋自动错题本 */
    CREATE TABLE IF NOT EXISTS mistakes (
      puzzle_id TEXT PRIMARY KEY,
      theme TEXT NOT NULL,
      wrong_count INTEGER NOT NULL DEFAULT 1,
      mastered_streak INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'active',
      last_wrong_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );

    /* 国际象棋人机对弈棋谱 */
    CREATE TABLE IF NOT EXISTS games (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date_str TEXT NOT NULL,
      mode TEXT NOT NULL,
      ai_level INTEGER NOT NULL,
      player_color TEXT NOT NULL,
      result TEXT NOT NULL,
      moves_count INTEGER NOT NULL DEFAULT 0,
      duration_sec INTEGER NOT NULL DEFAULT 0,
      initial_fen TEXT NOT NULL DEFAULT '',
      pgn TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_games_date ON games(date_str);

    /* 每日练棋护眼时长与星星汇总 */
    CREATE TABLE IF NOT EXISTS daily_logs (
      date_str TEXT PRIMARY KEY,
      practice_seconds INTEGER NOT NULL DEFAULT 0,
      extra_minutes INTEGER NOT NULL DEFAULT 0,
      puzzles_solved INTEGER NOT NULL DEFAULT 0,
      puzzles_attempted INTEGER NOT NULL DEFAULT 0,
      games_finished INTEGER NOT NULL DEFAULT 0,
      stars_earned INTEGER NOT NULL DEFAULT 0,
      plan_rewarded INTEGER NOT NULL DEFAULT 0
    );

    /* 棋子将杀 I / II 残局实战闯关通关进度 */
    CREATE TABLE IF NOT EXISTS drill_progress (
      stage_id TEXT PRIMARY KEY,
      course_key TEXT NOT NULL,
      clear_count INTEGER NOT NULL DEFAULT 0,
      best_moves INTEGER NOT NULL DEFAULT 0,
      last_cleared_date TEXT NOT NULL DEFAULT '',
      last_cleared_at INTEGER NOT NULL DEFAULT 0
    );
  `);

  dbInstance = db;
  initDefaults(db);
  syncStarterPuzzles(db);
  return db;
}

function setSettingIfMissing(db, key, value) {
  db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)').run(key, String(value));
}

export function getSetting(key, fallback = '') {
  const db = getDb();
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : fallback;
}

export function setSetting(key, value) {
  const db = getDb();
  db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run(key, String(value));
}

function initDefaults(db) {
  const envPwd = process.env.KIDS_WORKSPACE_PARENT_PASSWORD || '1234';
  const existingPwd = db.prepare('SELECT value FROM settings WHERE key = ?').get('parent_password_hash');
  if (!existingPwd) {
    db.prepare('INSERT INTO settings (key, value) VALUES (?, ?)').run('parent_password_hash', hashPassword(envPwd));
  }

  setSettingIfMissing(db, 'child_name', '宝贝');
  setSettingIfMissing(db, 'daily_minutes', '20');
  setSettingIfMissing(db, 'sound_enabled', '1');
  setSettingIfMissing(db, 'voice_enabled', '1');
  setSettingIfMissing(db, 'grand_slam_reward_cents', '200');
  setSettingIfMissing(db, 'chess_puzzle_checkin_threshold', '5');
  setSettingIfMissing(db, 'chess_game_min_rounds', '8');
  setSettingIfMissing(db, 'daily_plan_json', JSON.stringify(DEFAULT_CHESS_PLAN));
  setSettingIfMissing(db, 'total_stars', '0');

  // 初始化默认打卡配置（全新数据库写入全部 9 项）
  const insertItem = db.prepare(`
    INSERT OR IGNORE INTO checkin_items
      (key, name, badge_name, icon, color, mode, weekly_target, reward_cents, enabled, sort_order, desc, voice_lines_json)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
  `);

  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM checkin_items').get();
  if (!countRow || Number(countRow.cnt) === 0) {
    for (const item of DEFAULT_CHECKIN_ITEMS) {
      insertItem.run(
        item.key,
        item.name,
        item.badgeName,
        item.icon,
        item.color,
        item.mode,
        item.weeklyTarget,
        item.rewardCents,
        item.sortOrder,
        item.desc,
        JSON.stringify(item.voiceClips || item.voiceLines || [])
      );
    }
    setSettingIfMissing(db, 'checkin_migration_v2', '1');
  }

  // 老数据库平滑升级（v2：新增“你真棒”打卡项、更新象棋手动打卡说明、升级为真实人声鼓励语音配置）
  const migratedV2 = db.prepare('SELECT value FROM settings WHERE key = ?').get('checkin_migration_v2')?.value;
  if (migratedV2 !== '1') {
    db.exec('BEGIN');
    try {
      for (const item of DEFAULT_CHECKIN_ITEMS) {
        insertItem.run(
          item.key,
          item.name,
          item.badgeName,
          item.icon,
          item.color,
          item.mode,
          item.weeklyTarget,
          item.rewardCents,
          item.sortOrder,
          item.desc,
          JSON.stringify(item.voiceClips || item.voiceLines || [])
        );

        // 保留家长改过的名称、勋章名、每周目标、金额与启停状态，仅同步新版鼓励语音与下棋双模式说明
        if (item.key === 'chess_puzzle' || item.key === 'chess_game') {
          db.prepare('UPDATE checkin_items SET desc = ?, voice_lines_json = ? WHERE key = ?').run(
            item.desc,
            JSON.stringify(item.voiceClips || item.voiceLines || []),
            item.key
          );
        } else {
          db.prepare('UPDATE checkin_items SET voice_lines_json = ? WHERE key = ?').run(
            JSON.stringify(item.voiceClips || item.voiceLines || []),
            item.key
          );
        }
      }
      db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run('checkin_migration_v2', '1');
      db.exec('COMMIT');
      console.log('已自动完成打卡配置升级（新增“你真棒”项目、支持国象手动打卡并升级真实鼓励语音）！');
    } catch (err) {
      db.exec('ROLLBACK');
      console.error('升级打卡配置失败：', err);
    }
  }
}

function syncStarterPuzzles(db) {
  if (!fs.existsSync(SEED_PATH)) {
    console.warn('未找到内置精选真题文件：', SEED_PATH);
    return;
  }

  const raw = fs.readFileSync(SEED_PATH, 'utf8');
  const items = JSON.parse(raw);

  // 通过版本号标记避免每次重启重复全量扫描，升级题库包时自动增量补齐新专题真题
  const seedSig = `${items.length}-${items[items.length - 1]?.id || ''}`;
  const existingSig = db.prepare('SELECT value FROM settings WHERE key = ?').get('starter_seed_sig')?.value;
  const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM puzzles').get();
  if (existingSig === seedSig && countRow && Number(countRow.cnt) >= items.length) {
    return;
  }

  const insert = db.prepare(`
    INSERT INTO puzzles
      (id, fen, moves, rating, popularity, themes, primary_theme, opening_tags)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET primary_theme = excluded.primary_theme
  `);

  let added = 0;
  db.exec('BEGIN');
  try {
    for (const item of items) {
      const r = insert.run(
        item.id,
        item.fen,
        item.moves,
        Number(item.rating) || 800,
        Number(item.popularity) || 95,
        item.themes || item.primary_theme,
        item.primary_theme,
        item.opening_tags || ''
      );
      if (r.changes > 0) added += 1;
    }
    db.prepare('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)').run('starter_seed_sig', seedSig);
    db.exec('COMMIT');
    if (added > 0) {
      console.log(`已自动同步内置精选真题库：更新/新增 ${added} 道（当前共覆盖 39 个独立课程专题）！`);
    }
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('同步精选真题失败：', err);
  }
}

// ==================== 打卡、本周勋章与零花钱账本核心函数 ====================

export function getCheckinItems(onlyEnabled = false) {
  const db = getDb();
  const sql = onlyEnabled
    ? 'SELECT * FROM checkin_items WHERE enabled = 1 ORDER BY sort_order ASC, key ASC'
    : 'SELECT * FROM checkin_items ORDER BY sort_order ASC, key ASC';
  return db.prepare(sql).all().map((row) => ({
    key: row.key,
    name: row.name,
    badgeName: row.badge_name,
    icon: row.icon,
    color: row.color,
    mode: row.mode,
    weeklyTarget: Math.max(1, Number(row.weekly_target) || 1),
    rewardCents: Math.max(0, Number(row.reward_cents) || 100),
    enabled: Number(row.enabled) === 1,
    sortOrder: Number(row.sort_order) || 1,
    desc: row.desc || '',
    voiceLines: safeJsonParse(row.voice_lines_json, [])
  }));
}

function safeJsonParse(raw, fallback) {
  try {
    const v = JSON.parse(raw);
    return v ?? fallback;
  } catch {
    return fallback;
  }
}

export function getWalletBalanceCents() {
  const db = getDb();
  const row = db.prepare('SELECT COALESCE(SUM(amount_cents), 0) AS total FROM wallet_ledger').get();
  return Number(row?.total || 0);
}

export function getWeekEarnedCents(weekKey) {
  const db = getDb();
  const row = db.prepare(`
    SELECT COALESCE(SUM(amount_cents), 0) AS total
    FROM wallet_ledger
    WHERE week_key = ? AND type IN ('badge', 'grand_slam', 'revoke')
  `).get(weekKey);
  return Math.max(0, Number(row?.total || 0));
}

const lastVoiceIndexMap = new Map();

function pickNonRepeatingIndex(bucketKey, length) {
  if (length <= 1) return 0;
  const prev = lastVoiceIndexMap.get(bucketKey);
  let idx = Math.floor(Math.random() * length);
  if (idx === prev) {
    idx = (idx + 1 + Math.floor(Math.random() * (length - 1))) % length;
  }
  lastVoiceIndexMap.set(bucketKey, idx);
  return idx;
}

function normalizeVoiceClips(item) {
  const raw = Array.isArray(item.voiceLines) ? item.voiceLines : [];
  const defaultClips = DEFAULT_CHECKIN_ITEM_MAP[item.key]?.voiceClips || [];

  if (raw.length > 0) {
    return raw.map((entry, idx) => {
      if (entry && typeof entry === 'object' && typeof entry.text === 'string') {
        return {
          text: entry.text,
          audioUrl: typeof entry.audio === 'string' ? entry.audio : (defaultClips[idx]?.audio || '')
        };
      }
      return {
        text: String(entry || ''),
        audioUrl: defaultClips[idx]?.audio || ''
      };
    }).filter((c) => c.text);
  }

  if (defaultClips.length > 0) {
    return defaultClips.map((clip) => ({ text: clip.text, audioUrl: clip.audio }));
  }

  return [{
    text: `你真棒呀！认真完成了${item.name}，这份努力和坚持特别值得表扬，继续加油哦！`,
    audioUrl: '/audio/praise/awesome_1.mp3'
  }];
}

export function pickVoiceClip(item) {
  const clips = normalizeVoiceClips(item);
  const idx = pickNonRepeatingIndex(`item:${item.key}`, clips.length);
  return clips[idx];
}

export function pickVoiceLine(item) {
  return pickVoiceClip(item).text;
}

export function pickGrandSlamVoiceClip() {
  const idx = pickNonRepeatingIndex('grand_slam', GRAND_SLAM_VOICE_CLIPS.length);
  const clip = GRAND_SLAM_VOICE_CLIPS[idx];
  return { text: clip.text, audioUrl: clip.audio };
}

export function pickGrandSlamVoiceLine() {
  return pickGrandSlamVoiceClip().text;
}

export function formatYuanPlain(cents) {
  const num = cents / 100;
  return Number.isInteger(num) ? String(num) : num.toFixed(2);
}

// 执行一次打卡并发放勋章 + 记入零花钱账本 + 自动判定本周大满贯
export function recordCheckin({ itemKey, source = 'child', note = '', dateStr = getTodayStr() }) {
  const db = getDb();
  const items = getCheckinItems(false);
  const item = items.find((i) => i.key === itemKey);
  if (!item) {
    throw new Error(`未找到打卡项目：${itemKey}`);
  }
  if (!item.enabled && source === 'child') {
    throw new Error('该项目当前未启用');
  }

  const weekInfo = getWeekInfo(dateStr);
  const now = Date.now();
  const rewardCents = item.rewardCents;

  let recordId = 0;
  let grandSlamAchievedNow = false;
  let grandSlamRewardCents = Number(getSetting('grand_slam_reward_cents', '200')) || 200;

  db.exec('BEGIN');
  try {
    const ins = db.prepare(`
      INSERT INTO checkin_records (item_key, date_str, week_key, source, reward_cents, note, revoked, created_at)
      VALUES (?, ?, ?, ?, ?, ?, 0, ?)
    `).run(item.key, dateStr, weekInfo.weekKey, source, rewardCents, note, now);
    recordId = Number(ins.lastInsertRowid);

    const ledgerTitle = note
      ? `${item.name}打卡（${item.badgeName}）· ${note}`
      : `${item.name}打卡（获得${item.badgeName}勋章）`;

    db.prepare(`
      INSERT INTO wallet_ledger (amount_cents, type, ref_id, title, week_key, date_str, created_at)
      VALUES (?, 'badge', ?, ?, ?, ?, ?)
    `).run(rewardCents, String(recordId), ledgerTitle, weekInfo.weekKey, dateStr, now);

    // 检查本周是否刚好满足全部启用项目的周目标 -> 触发本周大满贯！
    const enabledItems = items.filter((i) => i.enabled);
    if (enabledItems.length > 0) {
      const existingSlam = db.prepare('SELECT * FROM weekly_grand_slams WHERE week_key = ?').get(weekInfo.weekKey);
      const alreadyGranted = existingSlam && Number(existingSlam.revoked) === 0;

      if (!alreadyGranted) {
        const weekCountsRows = db.prepare(`
          SELECT item_key, COUNT(*) AS cnt
          FROM checkin_records
          WHERE week_key = ? AND revoked = 0
          GROUP BY item_key
        `).all(weekInfo.weekKey);
        const countMap = Object.fromEntries(weekCountsRows.map((r) => [r.item_key, Number(r.cnt)]));

        const allMet = enabledItems.every((it) => (countMap[it.key] || 0) >= it.weeklyTarget);
        if (allMet) {
          db.prepare(`
            INSERT OR REPLACE INTO weekly_grand_slams (week_key, week_range, reward_cents, revoked, achieved_at)
            VALUES (?, ?, ?, 0, ?)
          `).run(weekInfo.weekKey, weekInfo.weekRangeText, grandSlamRewardCents, now);

          db.prepare(`
            INSERT INTO wallet_ledger (amount_cents, type, ref_id, title, week_key, date_str, created_at)
            VALUES (?, 'grand_slam', ?, ?, ?, ?, ?)
          `).run(
            grandSlamRewardCents,
            weekInfo.weekKey,
            `本周大满贯额外奖励（${weekInfo.weekRangeText}）`,
            weekInfo.weekKey,
            dateStr,
            now + 1
          );
          grandSlamAchievedNow = true;
        }
      }
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  const voiceClip = pickVoiceClip(item);
  const grandSlamClip = grandSlamAchievedNow ? pickGrandSlamVoiceClip() : null;

  return {
    recordId,
    item,
    rewardCents,
    voiceText: voiceClip.text,
    voiceAudioUrl: voiceClip.audioUrl,
    grandSlamAchievedNow,
    grandSlamRewardCents: grandSlamAchievedNow ? grandSlamRewardCents : 0,
    grandSlamVoiceText: grandSlamClip ? grandSlamClip.text : '',
    grandSlamVoiceAudioUrl: grandSlamClip ? grandSlamClip.audioUrl : '',
    balanceCents: getWalletBalanceCents()
  };
}

// 家长撤销一条打卡记录（同步扣回那笔勋章余额；如撤销后不再满足本周大满贯，也同步冲正本周大满贯奖金）
export function revokeCheckinRecord(recordId) {
  const db = getDb();
  const rec = db.prepare('SELECT * FROM checkin_records WHERE id = ?').get(recordId);
  if (!rec) {
    return { ok: false, error: '未找到该条打卡记录' };
  }
  if (Number(rec.revoked) === 1) {
    return { ok: false, error: '该条记录已经被撤销过了' };
  }

  const items = getCheckinItems(false);
  const itemMap = Object.fromEntries(items.map((i) => [i.key, i]));
  const item = itemMap[rec.item_key];
  const now = Date.now();
  const todayStr = getTodayStr();
  let grandSlamRevoked = false;

  db.exec('BEGIN');
  try {
    db.prepare('UPDATE checkin_records SET revoked = 1 WHERE id = ?').run(recordId);
    db.prepare(`
      INSERT INTO wallet_ledger (amount_cents, type, ref_id, title, week_key, date_str, created_at)
      VALUES (?, 'revoke', ?, ?, ?, ?, ?)
    `).run(
      -Math.abs(Number(rec.reward_cents) || 100),
      String(recordId),
      `家长撤销打卡：${item?.name || rec.item_key}（${rec.date_str}）`,
      rec.week_key,
      todayStr,
      now
    );

    // 若该周已发过大满贯，检查撤销后是否仍达标
    const slam = db.prepare('SELECT * FROM weekly_grand_slams WHERE week_key = ? AND revoked = 0').get(rec.week_key);
    if (slam) {
      const enabledItems = items.filter((i) => i.enabled);
      const weekCountsRows = db.prepare(`
        SELECT item_key, COUNT(*) AS cnt
        FROM checkin_records
        WHERE week_key = ? AND revoked = 0
        GROUP BY item_key
      `).all(rec.week_key);
      const countMap = Object.fromEntries(weekCountsRows.map((r) => [r.item_key, Number(r.cnt)]));
      const stillMet = enabledItems.every((it) => (countMap[it.key] || 0) >= it.weeklyTarget);
      if (!stillMet) {
        db.prepare('UPDATE weekly_grand_slams SET revoked = 1 WHERE week_key = ?').run(rec.week_key);
        db.prepare(`
          INSERT INTO wallet_ledger (amount_cents, type, ref_id, title, week_key, date_str, created_at)
          VALUES (?, 'revoke', ?, ?, ?, ?, ?)
        `).run(
          -Math.abs(Number(slam.reward_cents) || 200),
          rec.week_key,
          `撤销打卡后暂未达大满贯，回退奖励（${slam.week_range}）`,
          rec.week_key,
          todayStr,
          now + 1
        );
        grandSlamRevoked = true;
      }
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return {
    ok: true,
    grandSlamRevoked,
    balanceCents: getWalletBalanceCents()
  };
}

// 获取孩子工作台首页核心总览（当周勋章墙、今日打卡次数、下棋自动打卡进度、零花钱余额）
export function getWorkspaceOverview(dateStr = getTodayStr()) {
  const db = getDb();
  const weekInfo = getWeekInfo(dateStr);
  const items = getCheckinItems(true);
  const allItems = getCheckinItems(false);

  // 本周各项目有效打卡次数
  const weekRows = db.prepare(`
    SELECT item_key, COUNT(*) AS cnt
    FROM checkin_records
    WHERE week_key = ? AND revoked = 0
    GROUP BY item_key
  `).all(weekInfo.weekKey);
  const weekCountMap = Object.fromEntries(weekRows.map((r) => [r.item_key, Number(r.cnt)]));

  // 今日各项目有效打卡次数
  const todayRows = db.prepare(`
    SELECT item_key, COUNT(*) AS cnt
    FROM checkin_records
    WHERE date_str = ? AND revoked = 0
    GROUP BY item_key
  `).all(dateStr);
  const todayCountMap = Object.fromEntries(todayRows.map((r) => [r.item_key, Number(r.cnt)]));

  // 本周全部有效勋章总数
  const weekTotalBadges = weekRows.reduce((s, r) => s + Number(r.cnt), 0);
  const todayTotalBadges = todayRows.reduce((s, r) => s + Number(r.cnt), 0);

  // 下棋自动打卡规则实时进度（只统计线上自动打卡次数，避免纸质作业手动打卡影响线上刷题计数）
  const puzzleThreshold = Math.max(1, Number(getSetting('chess_puzzle_checkin_threshold', '5')) || 5);
  const gameMinRounds = Math.max(1, Number(getSetting('chess_game_min_rounds', '8')) || 8);
  const todayLog = ensureDailyLog(dateStr);
  const todaySolvedPuzzles = Number(todayLog.puzzles_solved || 0);
  const puzzleAutoAwardedToday = Number(
    db.prepare(`
      SELECT COUNT(*) AS cnt
      FROM checkin_records
      WHERE item_key = 'chess_puzzle' AND date_str = ? AND source = 'auto_chess' AND revoked = 0
    `).get(dateStr)?.cnt || 0
  );
  const puzzleProgressCurrent = todaySolvedPuzzles - puzzleAutoAwardedToday * puzzleThreshold;

  const grandSlamRow = db.prepare('SELECT * FROM weekly_grand_slams WHERE week_key = ? AND revoked = 0').get(weekInfo.weekKey);
  const grandSlamRewardCents = Number(getSetting('grand_slam_reward_cents', '200')) || 200;

  const badgeSlots = items.map((item) => {
    const weekCount = weekCountMap[item.key] || 0;
    const todayCount = todayCountMap[item.key] || 0;
    const metWeeklyTarget = weekCount >= item.weeklyTarget;
    let ruleHint = item.desc;
    let progressText = `本周已获 ${weekCount} 枚`;

    if (item.mode === 'auto_puzzle') {
      const cur = Math.max(0, Math.min(puzzleThreshold, puzzleProgressCurrent));
      ruleHint = `线上每答对 ${puzzleThreshold} 题自动打卡（本轮 ${cur}/${puzzleThreshold}），纸质作业可手动打卡`;
      progressText = `线上 ${cur}/${puzzleThreshold} 题 · 本周 ${weekCount} 枚`;
    } else if (item.mode === 'auto_game') {
      ruleHint = `线上满 ${gameMinRounds} 回合或将杀自动打卡，线下对弈也可手动打卡`;
      progressText = `今日 ${todayCount} 枚 · 本周 ${weekCount} 枚`;
    } else {
      progressText = `今日 ${todayCount} 枚 · 本周 ${weekCount} 枚`;
    }

    return {
      ...item,
      weekCount,
      todayCount,
      metWeeklyTarget,
      ruleHint,
      progressText
    };
  });

  const grandSlamMetCount = badgeSlots.filter((b) => b.metWeeklyTarget).length;
  const grandSlamTotalCount = badgeSlots.length;

  // 本周最近获得勋章时间线（方便首页下方或弹窗查看）
  const itemNameMap = Object.fromEntries(allItems.map((i) => [i.key, i]));
  const recentWeekRecords = db.prepare(`
    SELECT id, item_key, date_str, source, reward_cents, note, created_at
    FROM checkin_records
    WHERE week_key = ? AND revoked = 0
    ORDER BY created_at DESC
    LIMIT 30
  `).all(weekInfo.weekKey).map((r) => ({
    id: r.id,
    itemKey: r.item_key,
    itemName: itemNameMap[r.item_key]?.name || r.item_key,
    badgeName: itemNameMap[r.item_key]?.badgeName || '成长勋章',
    icon: itemNameMap[r.item_key]?.icon || '🏅',
    dateStr: r.date_str,
    source: r.source,
    rewardCents: Number(r.reward_cents),
    note: r.note || '',
    createdAt: Number(r.created_at)
  }));

  return {
    dateStr,
    week: weekInfo,
    childName: getSetting('child_name', '宝贝'),
    soundEnabled: getSetting('sound_enabled', '1') === '1',
    voiceEnabled: getSetting('voice_enabled', '1') === '1',
    balanceCents: getWalletBalanceCents(),
    weekEarnedCents: getWeekEarnedCents(weekInfo.weekKey),
    weekTotalBadges,
    todayTotalBadges,
    grandSlam: {
      achieved: Boolean(grandSlamRow),
      metCount: grandSlamMetCount,
      totalCount: grandSlamTotalCount,
      rewardCents: grandSlamRewardCents
    },
    chessRules: {
      puzzleThreshold,
      gameMinRounds,
      todaySolvedPuzzles,
      puzzleCurrentRound: Math.max(0, puzzleProgressCurrent)
    },
    items: badgeSlots,
    recentWeekRecords
  };
}

// 获取历史每一周的勋章战绩汇总（让每周清零后仍有温暖回忆可查）
export function getWeeklyHistory(limit = 8) {
  const db = getDb();
  const rows = db.prepare(`
    SELECT r.week_key,
           COUNT(*) AS total_badges,
           SUM(r.reward_cents) AS badge_cents,
           MAX(CASE WHEN s.revoked = 0 THEN 1 ELSE 0 END) AS has_grand_slam,
           MAX(CASE WHEN s.revoked = 0 THEN s.reward_cents ELSE 0 END) AS slam_cents
    FROM checkin_records r
    LEFT JOIN weekly_grand_slams s ON s.week_key = r.week_key
    WHERE r.revoked = 0
    GROUP BY r.week_key
    ORDER BY r.week_key DESC
    LIMIT ?
  `).all(limit);

  const items = getCheckinItems(false);
  const itemMap = Object.fromEntries(items.map((i) => [i.key, i]));

  return rows.map((row) => {
    const info = getWeekInfo(row.week_key);
    const breakdownRows = db.prepare(`
      SELECT item_key, COUNT(*) AS cnt
      FROM checkin_records
      WHERE week_key = ? AND revoked = 0
      GROUP BY item_key
      ORDER BY cnt DESC
    `).all(row.week_key);

    return {
      weekKey: row.week_key,
      weekRangeText: info.weekRangeText,
      totalBadges: Number(row.total_badges || 0),
      totalEarnedCents: Number(row.badge_cents || 0) + Number(row.slam_cents || 0),
      hasGrandSlam: Number(row.has_grand_slam) === 1,
      breakdown: breakdownRows.map((b) => ({
        itemKey: b.item_key,
        name: itemMap[b.item_key]?.name || b.item_key,
        icon: itemMap[b.item_key]?.icon || '🏅',
        count: Number(b.cnt)
      }))
    };
  });
}

// ==================== 国际象棋模块辅助函数 ====================

export function ensureDailyLog(dateStr = getTodayStr()) {
  const db = getDb();
  db.prepare('INSERT OR IGNORE INTO daily_logs (date_str) VALUES (?)').run(dateStr);
  return db.prepare('SELECT * FROM daily_logs WHERE date_str = ?').get(dateStr);
}

export function getDailyPlan() {
  try {
    const raw = getSetting('daily_plan_json', JSON.stringify(DEFAULT_CHESS_PLAN));
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // 忽略异常回退默认
  }
  return DEFAULT_CHESS_PLAN;
}

export function getTodayPlanProgress(dateStr = getTodayStr()) {
  const db = getDb();
  const plan = getDailyPlan();

  const solvedByThemeRows = db.prepare(`
    SELECT theme, COUNT(*) AS cnt
    FROM attempts
    WHERE date_str = ? AND is_correct = 1
    GROUP BY theme
  `).all(dateStr);
  const solvedByTheme = Object.fromEntries(solvedByThemeRows.map((r) => [r.theme, Number(r.cnt)]));
  const totalSolvedToday = solvedByThemeRows.reduce((acc, r) => acc + Number(r.cnt), 0);

  const gamesByModeRows = db.prepare(`
    SELECT mode, COUNT(*) AS cnt
    FROM games
    WHERE date_str = ? AND result != 'abandoned'
    GROUP BY mode
  `).all(dateStr);
  const gamesByMode = Object.fromEntries(gamesByModeRows.map((r) => [r.mode, Number(r.cnt)]));
  const totalGamesToday = gamesByModeRows.reduce((acc, r) => acc + Number(r.cnt), 0);

  const mistakesClearedToday = Number(
    db.prepare(`
      SELECT COUNT(*) AS cnt
      FROM mistakes
      WHERE status = 'mastered' AND updated_at >= ?
    `).get(getChinaDayStartTimestamp(dateStr))?.cnt || 0
  );

  // 今日残局将杀通关统计（按具体关卡 mode = 'drill:<stageId>'）
  const drillGamesToday = db.prepare(`
    SELECT mode, COUNT(*) AS cnt
    FROM games
    WHERE date_str = ? AND result = 'win' AND mode LIKE 'drill:%'
    GROUP BY mode
  `).all(dateStr);
  const drillMapToday = Object.fromEntries(drillGamesToday.map((r) => [r.mode.replace('drill:', ''), Number(r.cnt)]));
  const totalDrillsToday = drillGamesToday.reduce((acc, r) => acc + Number(r.cnt), 0);

  const items = plan.map((item) => {
    const target = Math.max(1, Number(item.target) || 1);
    let current = 0;
    if (item.type === 'puzzle') {
      const expanded = expandThemeKeys(item.theme);
      if (!expanded) {
        current = totalSolvedToday;
      } else {
        current = expanded.reduce((acc, k) => acc + (solvedByTheme[k] || 0), 0);
      }
    } else if (item.type === 'game') {
      current = (!item.mode || item.mode === 'any') ? totalGamesToday : (gamesByMode[item.mode] || 0);
    } else if (item.type === 'drill') {
      current = (!item.stageId || item.stageId === 'any') ? totalDrillsToday : (drillMapToday[item.stageId] || 0);
    } else if (item.type === 'mistakes') {
      current = mistakesClearedToday;
    }
    return {
      ...item,
      target,
      current: Math.min(current, target),
      actual: current,
      done: current >= target
    };
  });

  return {
    items,
    allDone: items.length > 0 && items.every((it) => it.done)
  };
}

export function getPuzzleThemeCounts() {
  const db = getDb();
  const rows = db.prepare(`
    SELECT primary_theme, COUNT(*) AS cnt, MIN(rating) AS min_rating, MAX(rating) AS max_rating
    FROM puzzles
    GROUP BY primary_theme
  `).all();
  const map = Object.fromEntries(rows.map((r) => [r.primary_theme, r]));

  const solvedRows = db.prepare(`
    SELECT theme, COUNT(*) AS solved_cnt, COUNT(DISTINCT puzzle_id) AS unique_solved
    FROM attempts
    WHERE is_correct = 1
    GROUP BY theme
  `).all();
  const solvedMap = Object.fromEntries(solvedRows.map((r) => [r.theme, r]));

  return THEME_LIST.map((theme) => ({
    ...theme,
    count: Number(map[theme.key]?.cnt || 0),
    minRating: Number(map[theme.key]?.min_rating || 0),
    maxRating: Number(map[theme.key]?.max_rating || 0),
    solvedCount: Number(solvedMap[theme.key]?.solved_cnt || 0),
    uniqueSolved: Number(solvedMap[theme.key]?.unique_solved || 0)
  }));
}

export function getDrillCoursesProgress() {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM drill_progress').all();
  const progressMap = Object.fromEntries(rows.map((r) => [r.stage_id, r]));

  return DRILL_COURSES.map((course) => {
    const stages = course.stages.map((st) => {
      const p = progressMap[st.id];
      return {
        ...st,
        courseKey: course.key,
        clearCount: Number(p?.clear_count || 0),
        bestMoves: Number(p?.best_moves || 0),
        cleared: Number(p?.clear_count || 0) > 0,
        lastClearedDate: p?.last_cleared_date || ''
      };
    });
    const clearedStages = stages.filter((s) => s.cleared).length;
    return {
      ...course,
      stages,
      clearedStages,
      totalStages: stages.length
    };
  });
}

// 获取“将杀模式 I / II”两层大课与内部各细分子套路的统计进度
export function getPatternCoursesProgress() {
  const themeCounts = getPuzzleThemeCounts();
  const map = Object.fromEntries(themeCounts.map((t) => [t.key, t]));

  return PATTERN_COURSES.map((course) => {
    const subItems = course.subThemes
      .map((k) => map[k])
      .filter(Boolean);
    const totalPuzzles = subItems.reduce((s, it) => s + it.count, 0);
    const solvedCount = subItems.reduce((s, it) => s + it.solvedCount, 0);
    return {
      ...course,
      totalPuzzles,
      solvedCount,
      subItems
    };
  });
}
