// 孩子成长工作台（打卡勋章 + 零花钱账本 + 国际象棋模块）全套后端接口

import crypto from 'node:crypto';
import zlib from 'node:zlib';
import {
  AI_LEVELS,
  COURSE_GROUPS,
  DIFFICULTY_LEVELS,
  DRILL_COURSES,
  DRILL_STAGE_MAP,
  expandThemeKeys,
  GAME_MODES,
  THEME_LIST,
  THEME_MAP
} from './catalog.mjs';
import {
  ensureDailyLog,
  formatYuanPlain,
  getCheckinItems,
  getDailyPlan,
  getDb,
  getDrillCoursesProgress,
  getPatternCoursesProgress,
  getPuzzleThemeCounts,
  getRecentDateList,
  getSetting,
  getTodayPlanProgress,
  getTodayStr,
  getWalletBalanceCents,
  getWeekInfo,
  getWeeklyHistory,
  getWorkspaceOverview,
  hashPassword,
  recordCheckin,
  revokeCheckinRecord,
  setSetting,
  verifyPassword
} from './db.mjs';
import {
  getImportStatus,
  importFromCsvBuffer,
  listImportFiles,
  startImportTask
} from './importer.mjs';

const DIFFICULTY_MAP = Object.fromEntries(DIFFICULTY_LEVELS.map((d) => [d.key, d]));

const parentSessions = new Map();
const SESSION_TTL_MS = 7 * 24 * 3600 * 1000;
const SESSION_COOKIE = 'kw_parent_sid';

function parseCookies(req) {
  const header = req.headers.cookie || '';
  const map = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      map[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return map;
}

function isParentAuthenticated(req) {
  const token = parseCookies(req)[SESSION_COOKIE];
  if (!token) return false;
  const expiresAt = parentSessions.get(token);
  if (!expiresAt) return false;
  if (Date.now() > expiresAt) {
    parentSessions.delete(token);
    return false;
  }
  return true;
}

function createParentSession() {
  const token = crypto.randomBytes(24).toString('hex');
  parentSessions.set(token, Date.now() + SESSION_TTL_MS);
  return token;
}

// 针对外出走免费隧道优化：自动对较大的接口数据启用 gzip 压缩
export function sendJson(req, res, statusCode, payload, extraHeaders = {}) {
  const rawBuf = Buffer.from(JSON.stringify(payload), 'utf8');
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  const useGzip = rawBuf.length >= 512 && acceptEncoding.includes('gzip');

  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  };

  if (useGzip) {
    const zipped = zlib.gzipSync(rawBuf);
    headers['Content-Encoding'] = 'gzip';
    headers['Content-Length'] = zipped.length;
    res.writeHead(statusCode, headers);
    res.end(zipped);
  } else {
    headers['Content-Length'] = rawBuf.length;
    res.writeHead(statusCode, headers);
    res.end(rawBuf);
  }
}

async function readJsonBody(req, maxBytes = 2 * 1024 * 1024) {
  const chunks = [];
  let total = 0;
  for await (const chunk of req) {
    total += chunk.length;
    if (total > maxBytes) throw new Error('提交的数据体积超出限制');
    chunks.push(chunk);
  }
  const buf = Buffer.concat(chunks);
  if (buf.length === 0) return {};
  try {
    return JSON.parse(buf.toString('utf8'));
  } catch {
    throw new Error('请求内容格式不正确');
  }
}

function addStars(dateStr, delta) {
  if (delta <= 0) return Number(getSetting('total_stars', '0'));
  const db = getDb();
  ensureDailyLog(dateStr);
  db.prepare('UPDATE daily_logs SET stars_earned = stars_earned + ? WHERE date_str = ?').run(delta, dateStr);
  const nextTotal = Number(getSetting('total_stars', '0')) + delta;
  setSetting('total_stars', String(nextTotal));
  return nextTotal;
}

function getTimerStatus(dateStr = getTodayStr()) {
  const log = ensureDailyLog(dateStr);
  const baseMinutes = Math.max(5, Number(getSetting('daily_minutes', '20')) || 20);
  const extraMinutes = Number(log.extra_minutes || 0);
  const limitSeconds = (baseMinutes + extraMinutes) * 60;
  const practicedSeconds = Number(log.practice_seconds || 0);
  return {
    baseMinutes,
    extraMinutes,
    limitSeconds,
    practicedSeconds,
    remainingSeconds: Math.max(0, limitSeconds - practicedSeconds),
    reachedLimit: practicedSeconds >= limitSeconds
  };
}

function buildChessSummary(dateStr = getTodayStr()) {
  const db = getDb();
  const log = ensureDailyLog(dateStr);
  const planProgress = getTodayPlanProgress(dateStr);
  const activeMistakeCount = Number(
    db.prepare("SELECT COUNT(*) AS cnt FROM mistakes WHERE status = 'active'").get()?.cnt || 0
  );
  return {
    dateStr,
    childName: getSetting('child_name', '宝贝'),
    soundEnabled: getSetting('sound_enabled', '1') === '1',
    voiceEnabled: getSetting('voice_enabled', '1') === '1',
    totalStars: Number(getSetting('total_stars', '0')),
    todayStars: Number(log.stars_earned || 0),
    todaySolved: Number(log.puzzles_solved || 0),
    todayAttempted: Number(log.puzzles_attempted || 0),
    todayGames: Number(log.games_finished || 0),
    activeMistakeCount,
    timer: getTimerStatus(dateStr),
    plan: planProgress
  };
}

// 批量挑选下一批精选习题（默认 10 道，供平板前端缓存实现 0 毫秒秒切！）
function fetchPuzzleBatch({ theme = 'all', difficulty = 'all', mistakesOnly = false, excludeIds = [], count = 10 }) {
  const db = getDb();
  const safeCount = Math.max(1, Math.min(20, Number(count) || 10));
  const excludeSet = new Set(excludeIds.filter(Boolean));
  let rows = [];

  if (mistakesOnly) {
    rows = db.prepare(`
      SELECT p.*, m.wrong_count, m.mastered_streak
      FROM mistakes m
      JOIN puzzles p ON p.id = m.puzzle_id
      WHERE m.status = 'active'
      ORDER BY m.updated_at ASC, m.wrong_count DESC
      LIMIT 40
    `).all();
    const filtered = rows.filter((r) => !excludeSet.has(r.id));
    rows = (filtered.length > 0 ? filtered : rows).slice(0, safeCount);
  } else {
    const diffRange = DIFFICULTY_MAP[difficulty] || DIFFICULTY_MAP.all;
    const expandedThemes = expandThemeKeys(theme);
    const themeClause = expandedThemes
      ? `AND p.primary_theme IN (${expandedThemes.map(() => '?').join(',')})`
      : '';
    const baseParams = [diffRange.min, diffRange.max, ...(expandedThemes || [])];

    // 优先取从未做过的新题
    let pool = db.prepare(`
      SELECT p.*
      FROM puzzles p
      WHERE p.rating BETWEEN ? AND ?
        ${themeClause}
        AND NOT EXISTS (SELECT 1 FROM attempts a WHERE a.puzzle_id = p.id)
      ORDER BY p.rating ASC, p.popularity DESC
      LIMIT 60
    `).all(...baseParams).filter((r) => !excludeSet.has(r.id));

    // 不足时补充最久未复习的题
    if (pool.length < safeCount) {
      const seenPool = db.prepare(`
        SELECT p.*, MAX(a.created_at) AS last_seen
        FROM puzzles p
        LEFT JOIN attempts a ON a.puzzle_id = p.id
        WHERE p.rating BETWEEN ? AND ?
          ${themeClause}
        GROUP BY p.id
        ORDER BY last_seen ASC
        LIMIT 60
      `).all(...baseParams).filter((r) => !excludeSet.has(r.id) && !pool.some((x) => x.id === r.id));
      pool.push(...seenPool);
    }

    // 仍不足则放宽到同专题（或同大课）全部难度
    if (pool.length < safeCount && expandedThemes) {
      const fallback = db.prepare(`
        SELECT p.*
        FROM puzzles p
        WHERE p.primary_theme IN (${expandedThemes.map(() => '?').join(',')})
        ORDER BY p.rating ASC
        LIMIT 60
      `).all(...expandedThemes).filter((r) => !excludeSet.has(r.id) && !pool.some((x) => x.id === r.id));
      pool.push(...fallback);
    }

    // 在靠前的一批候选中温和洗牌，兼顾由浅入深与新鲜感
    const topSlice = pool.slice(0, Math.max(safeCount * 3, 24));
    for (let i = topSlice.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [topSlice[i], topSlice[j]] = [topSlice[j], topSlice[i]];
    }
    rows = topSlice.slice(0, safeCount);
  }

  return rows.map((p) => {
    const themeInfo = THEME_MAP[p.primary_theme] || {
      key: p.primary_theme,
      name: '综合战术',
      tip: '仔细观察对方棋子的弱点，找出最有力的一步！'
    };
    return {
      id: p.id,
      fen: p.fen,
      moves: p.moves.split(/\s+/).filter(Boolean),
      rating: Number(p.rating),
      theme: p.primary_theme,
      themeName: themeInfo.name,
      themeTip: themeInfo.tip,
      openingTags: p.opening_tags || '',
      mistakeMeta: mistakesOnly ? {
        wrongCount: Number(p.wrong_count || 1),
        masteredStreak: Number(p.mastered_streak || 0),
        needStreak: 2
      } : null
    };
  });
}

export async function handleApiRequest(req, res, urlObj) {
  const pathname = urlObj.pathname;
  const method = req.method || 'GET';
  const db = getDb();

  try {
    // ==================== 孩子工作台端接口 ====================

    // 1. 工作台一次性启动数据（合并工作台打卡 + 象棋基础词典，外出省一次往返）
    if (method === 'GET' && pathname === '/api/child/bootstrap') {
      const today = getTodayStr();
      return sendJson(req, res, 200, {
        ok: true,
        workspace: getWorkspaceOverview(today),
        chess: buildChessSummary(today),
        courseGroups: COURSE_GROUPS,
        drillCourses: getDrillCoursesProgress(),
        patternCourses: getPatternCoursesProgress(),
        themes: getPuzzleThemeCounts(),
        difficulties: DIFFICULTY_LEVELS,
        aiLevels: AI_LEVELS,
        gameModes: GAME_MODES
      });
    }

    // 2. 孩子端手动打卡（支持全部已启用项目，含纸质/线下国际象棋练习手动打卡）
    if (method === 'POST' && pathname === '/api/child/checkin') {
      const body = await readJsonBody(req);
      const itemKey = String(body.itemKey || '').trim();
      const rawNote = String(body.note || '').trim().slice(0, 40);
      const item = getCheckinItems(true).find((i) => i.key === itemKey);
      if (!item) {
        return sendJson(req, res, 400, { ok: false, error: '未找到有效的打卡项目' });
      }

      let note = rawNote;
      if (!note && item.mode === 'auto_puzzle') {
        note = '纸质作业/线下习题手动打卡';
      } else if (!note && item.mode === 'auto_game') {
        note = '线下对弈/练棋手动打卡';
      }

      const today = getTodayStr();
      const awarded = recordCheckin({ itemKey, source: 'child', note, dateStr: today });
      return sendJson(req, res, 200, {
        ok: true,
        awarded,
        workspace: getWorkspaceOverview(today)
      });
    }

    // 3. 孩子端查看零花钱账本与历史周报
    if (method === 'GET' && pathname === '/api/child/wallet') {
      const today = getTodayStr();
      const ledger = db.prepare(`
        SELECT id, amount_cents, type, title, week_key, date_str, created_at
        FROM wallet_ledger
        ORDER BY created_at DESC, id DESC
        LIMIT 60
      `).all();

      return sendJson(req, res, 200, {
        ok: true,
        balanceCents: getWalletBalanceCents(),
        workspace: getWorkspaceOverview(today),
        weeklyHistory: getWeeklyHistory(10),
        ledger
      });
    }

    // 4. 声音与语音播报开关
    if (method === 'POST' && pathname === '/api/child/audio') {
      const body = await readJsonBody(req);
      if (body.soundEnabled !== undefined) {
        setSetting('sound_enabled', body.soundEnabled ? '1' : '0');
      }
      if (body.voiceEnabled !== undefined) {
        setSetting('voice_enabled', body.voiceEnabled ? '1' : '0');
      }
      return sendJson(req, res, 200, {
        ok: true,
        soundEnabled: getSetting('sound_enabled', '1') === '1',
        voiceEnabled: getSetting('voice_enabled', '1') === '1'
      });
    }

    // 5. 批量预拉习题（外出走免费隧道 0 毫秒切题核心接口）
    if (method === 'GET' && (pathname === '/api/child/puzzle/batch' || pathname === '/api/child/puzzle/next')) {
      const theme = urlObj.searchParams.get('theme') || 'all';
      const difficulty = urlObj.searchParams.get('difficulty') || 'all';
      const mistakesOnly = urlObj.searchParams.get('mistakes') === '1';
      const excludeParam = urlObj.searchParams.get('exclude') || '';
      const excludeIds = excludeParam.split(',').map((s) => s.trim()).filter(Boolean);
      const count = pathname.endsWith('/next') ? 1 : (Number(urlObj.searchParams.get('count')) || 10);

      const puzzles = fetchPuzzleBatch({ theme, difficulty, mistakesOnly, excludeIds, count });
      if (pathname.endsWith('/next')) {
        return sendJson(req, res, 200, {
          ok: true,
          puzzle: puzzles[0] || null,
          message: puzzles.length === 0
            ? (mistakesOnly ? '太棒啦！错题本里的题目已经全部消灭干净！' : '当前分类暂时没有更多题目')
            : ''
        });
      }
      return sendJson(req, res, 200, {
        ok: true,
        puzzles,
        message: puzzles.length === 0
          ? (mistakesOnly ? '太棒啦！错题本里的题目已经全部消灭干净！' : '当前分类暂时没有更多题目')
          : ''
      });
    }

    // 6. 提交象棋做题结果（自动检测并触发“下棋 · 习题”打卡勋章 +1 元！）
    if (method === 'POST' && pathname === '/api/child/puzzle/attempt') {
      const body = await readJsonBody(req);
      const puzzleId = String(body.puzzleId || '');
      const isCorrect = body.isCorrect ? 1 : 0;
      const usedHint = body.usedHint ? 1 : 0;
      const durationSec = Math.max(0, Math.min(3600, Math.round(Number(body.durationSec) || 0)));

      if (!puzzleId) {
        return sendJson(req, res, 400, { ok: false, error: '缺少题目编号' });
      }

      const puzzleRow = db.prepare('SELECT primary_theme, rating FROM puzzles WHERE id = ?').get(puzzleId);
      const theme = body.theme || puzzleRow?.primary_theme || 'mateIn1';
      const rating = Number(puzzleRow?.rating || body.rating || 800);
      const today = getTodayStr();
      const now = Date.now();

      ensureDailyLog(today);

      db.prepare(`
        INSERT INTO attempts (puzzle_id, theme, rating, is_correct, used_hint, duration_sec, date_str, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(puzzleId, theme, rating, isCorrect, usedHint, durationSec, today, now);

      db.prepare(`
        UPDATE daily_logs
        SET puzzles_attempted = puzzles_attempted + 1,
            puzzles_solved = puzzles_solved + ?
        WHERE date_str = ?
      `).run(isCorrect, today);

      let earnedStars = 0;
      let mistakeMastered = false;
      let awardedCheckin = null;

      if (isCorrect) {
        earnedStars += usedHint ? 1 : 2;
        const existingMistake = db.prepare('SELECT * FROM mistakes WHERE puzzle_id = ?').get(puzzleId);
        if (existingMistake && existingMistake.status === 'active') {
          const nextStreak = Number(existingMistake.mastered_streak || 0) + 1;
          if (nextStreak >= 2) {
            db.prepare(`
              UPDATE mistakes SET mastered_streak = ?, status = 'mastered', updated_at = ? WHERE puzzle_id = ?
            `).run(nextStreak, now, puzzleId);
            mistakeMastered = true;
            earnedStars += 3;
          } else {
            db.prepare(`
              UPDATE mistakes SET mastered_streak = ?, updated_at = ? WHERE puzzle_id = ?
            `).run(nextStreak, now, puzzleId);
          }
        }

        // 检查是否达到“下棋 · 习题”自动打卡门槛（每答对 N 题自动打卡一次，不限每天次数）
        const puzzleItem = getCheckinItems(true).find((i) => i.key === 'chess_puzzle');
        if (puzzleItem) {
          const threshold = Math.max(1, Number(getSetting('chess_puzzle_checkin_threshold', '5')) || 5);
          const todayLogAfter = ensureDailyLog(today);
          const totalSolvedToday = Number(todayLogAfter.puzzles_solved || 0);
          const alreadyAwardedToday = Number(
            db.prepare(`
              SELECT COUNT(*) AS cnt FROM checkin_records
              WHERE item_key = 'chess_puzzle' AND date_str = ? AND source = 'auto_chess' AND revoked = 0
            `).get(today)?.cnt || 0
          );

          if (Math.floor(totalSolvedToday / threshold) > alreadyAwardedToday) {
            awardedCheckin = recordCheckin({
              itemKey: 'chess_puzzle',
              source: 'auto_chess',
              note: `今日累计答对满 ${totalSolvedToday} 道题`,
              dateStr: today
            });
          }
        }
      } else {
        const existingMistake = db.prepare('SELECT * FROM mistakes WHERE puzzle_id = ?').get(puzzleId);
        if (existingMistake) {
          db.prepare(`
            UPDATE mistakes
            SET wrong_count = wrong_count + 1, mastered_streak = 0, status = 'active', last_wrong_at = ?, updated_at = ?
            WHERE puzzle_id = ?
          `).run(now, now, puzzleId);
        } else {
          db.prepare(`
            INSERT INTO mistakes (puzzle_id, theme, wrong_count, mastered_streak, status, last_wrong_at, updated_at)
            VALUES (?, ?, 1, 0, 'active', ?, ?)
          `).run(puzzleId, theme, now, now);
        }
      }

      let justFinishedDailyPlan = false;
      const planProgress = getTodayPlanProgress(today);
      const todayLog = ensureDailyLog(today);
      if (planProgress.allDone && Number(todayLog.plan_rewarded || 0) === 0) {
        db.prepare('UPDATE daily_logs SET plan_rewarded = 1 WHERE date_str = ?').run(today);
        earnedStars += 10;
        justFinishedDailyPlan = true;
      }

      addStars(today, earnedStars);

      return sendJson(req, res, 200, {
        ok: true,
        earnedStars,
        mistakeMastered,
        justFinishedDailyPlan,
        awardedCheckin,
        patternCourses: getPatternCoursesProgress(),
        themes: getPuzzleThemeCounts(),
        chess: buildChessSummary(today),
        workspace: getWorkspaceOverview(today)
      });
    }

    // 7. 护眼计时心跳
    if (method === 'POST' && pathname === '/api/child/timer/heartbeat') {
      const body = await readJsonBody(req);
      const deltaSec = Math.max(0, Math.min(60, Math.round(Number(body.seconds) || 0)));
      const today = getTodayStr();
      ensureDailyLog(today);
      if (deltaSec > 0) {
        db.prepare('UPDATE daily_logs SET practice_seconds = practice_seconds + ? WHERE date_str = ?')
          .run(deltaSec, today);
      }
      return sendJson(req, res, 200, { ok: true, timer: getTimerStatus(today) });
    }

    // 8. 护眼到达上限后，家长输密码临时延时
    if (method === 'POST' && pathname === '/api/child/timer/extend') {
      const body = await readJsonBody(req);
      const password = String(body.password || '');
      const minutes = Math.max(5, Math.min(60, Math.round(Number(body.minutes) || 10)));
      if (!verifyPassword(password, getSetting('parent_password_hash', ''))) {
        return sendJson(req, res, 403, { ok: false, error: '家长密码不对，请重试' });
      }
      const today = getTodayStr();
      ensureDailyLog(today);
      db.prepare('UPDATE daily_logs SET extra_minutes = extra_minutes + ? WHERE date_str = ?')
        .run(minutes, today);
      return sendJson(req, res, 200, {
        ok: true,
        timer: getTimerStatus(today),
        message: `已为今天临时延长 ${minutes} 分钟练棋时间`
      });
    }

    // 9B. 完成“棋子将杀 I / II”残局实战将杀通关（记录通关进度、存棋谱复盘、自动触发下棋·对弈打卡！）
    if (method === 'POST' && pathname === '/api/child/drill/complete') {
      const body = await readJsonBody(req);
      const stageId = String(body.stageId || '');
      const stage = DRILL_STAGE_MAP[stageId];
      if (!stage) {
        return sendJson(req, res, 400, { ok: false, error: '未找到对应的棋子将杀关卡' });
      }

      const movesCount = Math.max(1, Math.round(Number(body.movesCount) || 0));
      const rounds = Math.max(1, Math.ceil(movesCount / 2));
      const durationSec = Math.max(0, Math.round(Number(body.durationSec) || 0));
      const initialFen = String(body.initialFen || stage.fen || '');
      const pgn = String(body.pgn || '');
      const today = getTodayStr();
      const now = Date.now();

      ensureDailyLog(today);

      // 更新该残局关卡的通关记录与最佳最少步数
      const prev = db.prepare('SELECT * FROM drill_progress WHERE stage_id = ?').get(stageId);
      if (prev) {
        const nextBest = prev.best_moves > 0 ? Math.min(Number(prev.best_moves), rounds) : rounds;
        db.prepare(`
          UPDATE drill_progress
          SET clear_count = clear_count + 1, best_moves = ?, last_cleared_date = ?, last_cleared_at = ?
          WHERE stage_id = ?
        `).run(nextBest, today, now, stageId);
      } else {
        db.prepare(`
          INSERT INTO drill_progress (stage_id, course_key, clear_count, best_moves, last_cleared_date, last_cleared_at)
          VALUES (?, ?, 1, ?, ?, ?)
        `).run(stageId, stage.courseKey, rounds, today, now);
      }

      // 同步写入对局表，让家长在手机端也能一步步回放孩子的杀王过程（保留本局实际随机错位开局 FEN）
      db.prepare(`
        INSERT INTO games (date_str, mode, ai_level, player_color, result, moves_count, duration_sec, initial_fen, pgn, created_at)
        VALUES (?, ?, ?, 'w', 'win', ?, ?, ?, ?, ?)
      `).run(today, `drill:${stageId}`, stage.aiLevel || 2, movesCount, durationSec, initialFen, pgn, now);

      db.prepare('UPDATE daily_logs SET games_finished = games_finished + 1 WHERE date_str = ?').run(today);

      let earnedStars = 5;
      let justFinishedDailyPlan = false;
      const planProgress = getTodayPlanProgress(today);
      const todayLog = ensureDailyLog(today);
      if (planProgress.allDone && Number(todayLog.plan_rewarded || 0) === 0) {
        db.prepare('UPDATE daily_logs SET plan_rewarded = 1 WHERE date_str = ?').run(today);
        earnedStars += 10;
        justFinishedDailyPlan = true;
      }
      addStars(today, earnedStars);

      // 自动触发“下棋 · 对弈”打卡勋章 +1 元！
      let awardedCheckin = null;
      const gameItem = getCheckinItems(true).find((i) => i.key === 'chess_game');
      if (gameItem) {
        awardedCheckin = recordCheckin({
          itemKey: 'chess_game',
          source: 'auto_chess',
          note: `${stage.courseName} · ${stage.name}通关（${rounds}回合将杀）`,
          dateStr: today
        });
      }

      return sendJson(req, res, 200, {
        ok: true,
        earnedStars,
        justFinishedDailyPlan,
        awardedCheckin,
        drillCourses: getDrillCoursesProgress(),
        chess: buildChessSummary(today),
        workspace: getWorkspaceOverview(today)
      });
    }

    // 9. 保存人机对弈并自动检测“下棋 · 对弈”打卡勋章 +1 元！
    if (method === 'POST' && pathname === '/api/child/game/save') {
      const body = await readJsonBody(req);
      const mode = String(body.mode || 'standard');
      const aiLevel = Math.max(1, Math.min(5, Math.round(Number(body.aiLevel) || 1)));
      const playerColor = body.playerColor === 'b' ? 'b' : 'w';
      const result = ['win', 'loss', 'draw', 'abandoned'].includes(body.result) ? body.result : 'draw';
      const movesCount = Math.max(0, Math.round(Number(body.movesCount) || 0));
      const rounds = Math.ceil(movesCount / 2);
      const durationSec = Math.max(0, Math.round(Number(body.durationSec) || 0));
      const initialFen = String(body.initialFen || '');
      const pgn = String(body.pgn || '');
      const today = getTodayStr();
      const now = Date.now();

      ensureDailyLog(today);

      const insertRes = db.prepare(`
        INSERT INTO games (date_str, mode, ai_level, player_color, result, moves_count, duration_sec, initial_fen, pgn, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(today, mode, aiLevel, playerColor, result, movesCount, durationSec, initialFen, pgn, now);

      let earnedStars = 0;
      let justFinishedDailyPlan = false;
      let awardedCheckin = null;
      let gameCheckinReason = '';

      if (result !== 'abandoned') {
        db.prepare('UPDATE daily_logs SET games_finished = games_finished + 1 WHERE date_str = ?').run(today);
        earnedStars = result === 'win' ? 5 : result === 'draw' ? 4 : 3;

        const planProgress = getTodayPlanProgress(today);
        const todayLog = ensureDailyLog(today);
        if (planProgress.allDone && Number(todayLog.plan_rewarded || 0) === 0) {
          db.prepare('UPDATE daily_logs SET plan_rewarded = 1 WHERE date_str = ?').run(today);
          earnedStars += 10;
          justFinishedDailyPlan = true;
        }
        addStars(today, earnedStars);

        // 检查是否满足“下棋 · 对弈”自动打卡门槛（达到最少回合数，或成功将死对手）
        const gameItem = getCheckinItems(true).find((i) => i.key === 'chess_game');
        if (gameItem) {
          const minRounds = Math.max(1, Number(getSetting('chess_game_min_rounds', '8')) || 8);
          if (rounds >= minRounds || result === 'win') {
            const modeObj = GAME_MODES.find((m) => m.key === mode);
            const resultCn = result === 'win' ? '胜利' : result === 'draw' ? '和棋' : '完赛';
            awardedCheckin = recordCheckin({
              itemKey: 'chess_game',
              source: 'auto_chess',
              note: `${modeObj?.name || '人机对弈'} · 电脑${aiLevel}级（${rounds}回合${resultCn}）`,
              dateStr: today
            });
          } else {
            gameCheckinReason = `本局共下了 ${rounds} 回合，完整下满 ${minRounds} 回合（或直接将死电脑）即可获得对弈勋章哦！`;
          }
        }
      }

      return sendJson(req, res, 200, {
        ok: true,
        gameId: Number(insertRes.lastInsertRowid),
        earnedStars,
        justFinishedDailyPlan,
        awardedCheckin,
        gameCheckinReason,
        chess: buildChessSummary(today),
        workspace: getWorkspaceOverview(today)
      });
    }

    // 10. 错题本列表
    if (method === 'GET' && pathname === '/api/child/mistakes') {
      const activeRows = db.prepare(`
        SELECT m.puzzle_id, m.theme, m.wrong_count, m.mastered_streak, m.last_wrong_at, p.rating
        FROM mistakes m
        JOIN puzzles p ON p.id = m.puzzle_id
        WHERE m.status = 'active'
        ORDER BY m.last_wrong_at DESC
        LIMIT 50
      `).all();

      const masteredCount = Number(
        db.prepare("SELECT COUNT(*) AS cnt FROM mistakes WHERE status = 'mastered'").get()?.cnt || 0
      );

      return sendJson(req, res, 200, {
        ok: true,
        activeCount: activeRows.length,
        masteredCount,
        items: activeRows.map((r) => ({
          puzzleId: r.puzzle_id,
          theme: r.theme,
          themeName: THEME_MAP[r.theme]?.name || r.theme,
          rating: Number(r.rating),
          wrongCount: Number(r.wrong_count),
          masteredStreak: Number(r.mastered_streak),
          lastWrongAt: Number(r.last_wrong_at)
        }))
      });
    }

    // ==================== 家长手机全能管理端接口 ====================

    if (method === 'GET' && pathname === '/api/parent/session') {
      return sendJson(req, res, 200, { ok: true, authenticated: isParentAuthenticated(req) });
    }

    if (method === 'POST' && pathname === '/api/parent/login') {
      const body = await readJsonBody(req);
      if (!verifyPassword(String(body.password || ''), getSetting('parent_password_hash', ''))) {
        return sendJson(req, res, 401, { ok: false, error: '密码不正确，初始默认密码为 1234' });
      }
      const token = createParentSession();
      const cookieVal = `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`;
      return sendJson(req, res, 200, { ok: true }, { 'Set-Cookie': cookieVal });
    }

    if (method === 'POST' && pathname === '/api/parent/logout') {
      const token = parseCookies(req)[SESSION_COOKIE];
      if (token) parentSessions.delete(token);
      return sendJson(
        req,
        res,
        200,
        { ok: true },
        { 'Set-Cookie': `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0` }
      );
    }

    if (pathname.startsWith('/api/parent/')) {
      if (!isParentAuthenticated(req)) {
        return sendJson(req, res, 401, { ok: false, error: '请先输入家长密码登录' });
      }

      // 11. 家长总览面板（工作台打卡 + 零花钱 + 象棋全量数据）
      if (method === 'GET' && pathname === '/api/parent/dashboard') {
        const today = getTodayStr();
        const workspace = getWorkspaceOverview(today);
        const chess = buildChessSummary(today);
        const recentDates = getRecentDateList(14);

        const logsRows = db.prepare('SELECT * FROM daily_logs WHERE date_str >= ?').all(recentDates[0]);
        const logsMap = Object.fromEntries(logsRows.map((r) => [r.date_str, r]));

        const badgeByDateRows = db.prepare(`
          SELECT date_str, COUNT(*) AS cnt
          FROM checkin_records
          WHERE date_str >= ? AND revoked = 0
          GROUP BY date_str
        `).all(recentDates[0]);
        const badgeDateMap = Object.fromEntries(badgeByDateRows.map((r) => [r.date_str, Number(r.cnt)]));

        const trend14Days = recentDates.map((d) => {
          const row = logsMap[d];
          return {
            dateStr: d,
            shortDate: d.slice(5),
            badgesCount: badgeDateMap[d] || 0,
            practiceMinutes: Math.round((Number(row?.practice_seconds || 0)) / 60),
            puzzlesSolved: Number(row?.puzzles_solved || 0),
            gamesFinished: Number(row?.games_finished || 0)
          };
        });

        // 象棋各技巧掌握度
        const themeStatsRows = db.prepare(`
          SELECT theme,
                 COUNT(*) AS total,
                 SUM(CASE WHEN is_correct = 1 THEN 1 ELSE 0 END) AS solved
          FROM attempts
          GROUP BY theme
        `).all();
        const themeStatsMap = Object.fromEntries(themeStatsRows.map((r) => [r.theme, r]));

        const mistakeThemeRows = db.prepare(`
          SELECT theme, COUNT(*) AS cnt FROM mistakes WHERE status = 'active' GROUP BY theme
        `).all();
        const mistakeThemeMap = Object.fromEntries(mistakeThemeRows.map((r) => [r.theme, Number(r.cnt)]));

        const themeMastery = getPuzzleThemeCounts().map((t) => {
          const st = themeStatsMap[t.key];
          const total = Number(st?.total || 0);
          const solved = Number(st?.solved || 0);
          return {
            key: t.key,
            name: t.name,
            icon: t.icon,
            puzzleCount: t.count,
            attempted: total,
            solved,
            accuracy: total > 0 ? Math.round((solved / total) * 100) : null,
            activeMistakes: mistakeThemeMap[t.key] || 0
          };
        });

        const recentGames = db.prepare(`
          SELECT id, date_str, mode, ai_level, player_color, result, moves_count, duration_sec, created_at
          FROM games
          ORDER BY created_at DESC
          LIMIT 20
        `).all();

        const recentCheckins = db.prepare(`
          SELECT r.id, r.item_key, r.date_str, r.week_key, r.source, r.reward_cents, r.note, r.revoked, r.created_at,
                 i.name AS item_name, i.badge_name, i.icon
          FROM checkin_records r
          LEFT JOIN checkin_items i ON i.key = r.item_key
          ORDER BY r.created_at DESC
          LIMIT 40
        `).all();

        const walletLedger = db.prepare(`
          SELECT id, amount_cents, type, title, week_key, date_str, created_at
          FROM wallet_ledger
          ORDER BY created_at DESC, id DESC
          LIMIT 60
        `).all();

        const totalPuzzles = Number(db.prepare('SELECT COUNT(*) AS cnt FROM puzzles').get()?.cnt || 0);
        const practicedUnique = Number(db.prepare('SELECT COUNT(DISTINCT puzzle_id) AS cnt FROM attempts').get()?.cnt || 0);

        return sendJson(req, res, 200, {
          ok: true,
          workspace,
          chess,
          checkinItemsAll: getCheckinItems(false),
          recentCheckins,
          weeklyHistory: getWeeklyHistory(10),
          walletLedger,
          settings: {
            childName: getSetting('child_name', '宝贝'),
            dailyMinutes: Number(getSetting('daily_minutes', '20')) || 20,
            soundEnabled: getSetting('sound_enabled', '1') === '1',
            voiceEnabled: getSetting('voice_enabled', '1') === '1',
            grandSlamRewardCents: Number(getSetting('grand_slam_reward_cents', '200')) || 200,
            chessPuzzleThreshold: Number(getSetting('chess_puzzle_checkin_threshold', '5')) || 5,
            chessGameMinRounds: Number(getSetting('chess_game_min_rounds', '8')) || 8,
            dailyPlan: getDailyPlan()
          },
          trend14Days,
          themeMastery,
          recentGames,
          library: {
            totalPuzzles,
            practicedUnique,
            importFiles: listImportFiles(),
            importStatus: getImportStatus()
          },
          meta: {
            courseGroups: COURSE_GROUPS,
            drillCourses: getDrillCoursesProgress(),
            patternCourses: getPatternCoursesProgress(),
            themes: THEME_LIST,
            difficulties: DIFFICULTY_LEVELS,
            aiLevels: AI_LEVELS,
            gameModes: GAME_MODES
          }
        });
      }

      // 12. 保存家长综合设置（基础、护眼、象棋计划、下棋打卡门槛、大满贯奖励）
      if (method === 'PUT' && pathname === '/api/parent/settings') {
        const body = await readJsonBody(req);
        if (typeof body.childName === 'string' && body.childName.trim()) {
          setSetting('child_name', body.childName.trim().slice(0, 16));
        }
        if (body.dailyMinutes !== undefined) {
          setSetting('daily_minutes', String(Math.max(5, Math.min(180, Math.round(Number(body.dailyMinutes) || 20)))));
        }
        if (body.grandSlamRewardYuan !== undefined) {
          const cents = Math.max(0, Math.min(10000, Math.round(Number(body.grandSlamRewardYuan) * 100)));
          setSetting('grand_slam_reward_cents', String(cents));
        }
        if (body.chessPuzzleThreshold !== undefined) {
          setSetting('chess_puzzle_checkin_threshold', String(Math.max(1, Math.min(50, Math.round(Number(body.chessPuzzleThreshold) || 5)))));
        }
        if (body.chessGameMinRounds !== undefined) {
          setSetting('chess_game_min_rounds', String(Math.max(1, Math.min(50, Math.round(Number(body.chessGameMinRounds) || 8)))));
        }
        if (Array.isArray(body.dailyPlan) && body.dailyPlan.length > 0) {
          const sanitized = body.dailyPlan.slice(0, 8).map((item, idx) => ({
            id: String(item.id || `plan-${Date.now()}-${idx}`),
            type: ['puzzle', 'drill', 'game', 'mistakes'].includes(item.type) ? item.type : 'puzzle',
            theme: String(item.theme || 'mateIn1'),
            stageId: String(item.stageId || 'two_rooks_mate'),
            mode: String(item.mode || 'standard'),
            aiLevel: Math.max(1, Math.min(5, Number(item.aiLevel) || 1)),
            difficulty: String(item.difficulty || 'beginner'),
            title: String(item.title || '每日练棋').trim().slice(0, 24),
            target: Math.max(1, Math.min(50, Math.round(Number(item.target) || 5)))
          }));
          setSetting('daily_plan_json', JSON.stringify(sanitized));
        }
        if (typeof body.newPassword === 'string' && body.newPassword.trim().length >= 4) {
          setSetting('parent_password_hash', hashPassword(body.newPassword.trim()));
        }
        if (body.addExtraMinutes !== undefined) {
          const addMins = Math.round(Number(body.addExtraMinutes) || 0);
          if (addMins > 0) {
            const today = getTodayStr();
            ensureDailyLog(today);
            db.prepare('UPDATE daily_logs SET extra_minutes = extra_minutes + ? WHERE date_str = ?')
              .run(addMins, today);
          }
        }
        return sendJson(req, res, 200, { ok: true, message: '设置已保存生效' });
      }

      // 13. 更新 8 大打卡项目规则（名称、每周目标次数、单枚奖励、启停）
      if (method === 'PUT' && pathname === '/api/parent/checkin-items') {
        const body = await readJsonBody(req);
        if (!Array.isArray(body.items) || body.items.length === 0) {
          return sendJson(req, res, 400, { ok: false, error: '打卡项目列表不能为空' });
        }
        const updateStmt = db.prepare(`
          UPDATE checkin_items
          SET name = ?, badge_name = ?, weekly_target = ?, reward_cents = ?, enabled = ?
          WHERE key = ?
        `);
        db.exec('BEGIN');
        try {
          for (const it of body.items) {
            updateStmt.run(
              String(it.name || '').trim().slice(0, 16) || it.key,
              String(it.badgeName || '').trim().slice(0, 16) || '成长勋章',
              Math.max(1, Math.min(21, Math.round(Number(it.weeklyTarget) || 1))),
              Math.max(0, Math.min(5000, Math.round((Number(it.rewardYuan ?? 1)) * 100))),
              it.enabled ? 1 : 0,
              String(it.key)
            );
          }
          db.exec('COMMIT');
        } catch (err) {
          db.exec('ROLLBACK');
          throw err;
        }
        return sendJson(req, res, 200, { ok: true, message: '打卡规则已更新保存' });
      }

      // 14. 家长补卡
      if (method === 'POST' && pathname === '/api/parent/checkin/makeup') {
        const body = await readJsonBody(req);
        const itemKey = String(body.itemKey || '');
        const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(String(body.dateStr || '')) ? body.dateStr : getTodayStr();
        const note = String(body.note || '家长补卡').trim().slice(0, 40);
        const awarded = recordCheckin({ itemKey, source: 'parent_makeup', note, dateStr });
        return sendJson(req, res, 200, { ok: true, awarded, message: '补卡成功并已发放勋章和零花钱' });
      }

      // 15. 家长撤销误打卡
      if (method === 'POST' && pathname === '/api/parent/checkin/revoke') {
        const body = await readJsonBody(req);
        const recordId = Number(body.recordId);
        if (!Number.isFinite(recordId)) {
          return sendJson(req, res, 400, { ok: false, error: '无效的打卡编号' });
        }
        const resRevoke = revokeCheckinRecord(recordId);
        return sendJson(req, res, resRevoke.ok ? 200 : 400, resRevoke);
      }

      // 16. 家长零花钱兑换核销或手动奖励
      if (method === 'POST' && pathname === '/api/parent/wallet/redeem') {
        const body = await readJsonBody(req);
        const direction = body.direction === 'bonus' ? 1 : -1;
        const yuan = Number(body.amountYuan);
        const title = String(body.title || '').trim().slice(0, 40);
        if (!Number.isFinite(yuan) || yuan <= 0 || yuan > 10000) {
          return sendJson(req, res, 400, { ok: false, error: '请输入有效的金额（大于 0）' });
        }
        const cents = Math.round(yuan * 100);
        const currentBal = getWalletBalanceCents();
        if (direction < 0 && cents > currentBal) {
          return sendJson(req, res, 400, {
            ok: false,
            error: `当前可用零花钱为 ${formatYuanPlain(currentBal)} 元，不够扣除 ${formatYuanPlain(cents)} 元`
          });
        }
        const today = getTodayStr();
        const weekInfo = getWeekInfo(today);
        db.prepare(`
          INSERT INTO wallet_ledger (amount_cents, type, ref_id, title, week_key, date_str, created_at)
          VALUES (?, ?, '', ?, ?, ?, ?)
        `).run(
          direction * cents,
          direction < 0 ? 'redeem' : 'adjust',
          title || (direction < 0 ? '零花钱兑换核销' : '家长特别表扬奖励'),
          weekInfo.weekKey,
          today,
          Date.now()
        );
        return sendJson(req, res, 200, {
          ok: true,
          balanceCents: getWalletBalanceCents(),
          message: direction < 0 ? `已核销 ${formatYuanPlain(cents)} 元` : `已发放特别奖励 ${formatYuanPlain(cents)} 元`
        });
      }

      // 17. 获取单盘对局棋谱用于复盘
      if (method === 'GET' && pathname.startsWith('/api/parent/game/')) {
        const gameId = Number(pathname.replace('/api/parent/game/', ''));
        if (!Number.isFinite(gameId)) return sendJson(req, res, 400, { ok: false, error: '无效的对局编号' });
        const game = db.prepare('SELECT * FROM games WHERE id = ?').get(gameId);
        if (!game) return sendJson(req, res, 404, { ok: false, error: '未找到该盘对局记录' });
        return sendJson(req, res, 200, { ok: true, game });
      }

      // 18. 题库导入相关接口
      if (method === 'GET' && pathname === '/api/parent/imports/files') {
        return sendJson(req, res, 200, { ok: true, files: listImportFiles(), status: getImportStatus() });
      }

      if (method === 'POST' && pathname === '/api/parent/imports/start') {
        const body = await readJsonBody(req);
        const result = startImportTask({
          mode: body.mode === 'online' ? 'online' : 'local',
          fileName: body.fileName || '',
          minRating: body.minRating,
          maxRating: body.maxRating,
          minPopularity: body.minPopularity,
          maxCount: body.maxCount,
          themes: body.themes
        });
        return sendJson(req, res, result.ok ? 200 : 400, result);
      }

      if (method === 'POST' && pathname === '/api/parent/imports/upload') {
        const body = await readJsonBody(req, 15 * 1024 * 1024);
        if (!body.content || typeof body.content !== 'string') {
          return sendJson(req, res, 400, { ok: false, error: '请先选择有效的题库表格文件' });
        }
        const result = await importFromCsvBuffer(body.content, {
          fileName: body.fileName || '网页上传题库.csv',
          minRating: body.minRating,
          maxRating: body.maxRating,
          minPopularity: body.minPopularity,
          maxCount: body.maxCount
        });
        return sendJson(req, res, result.ok ? 200 : 400, result);
      }

      if (method === 'GET' && pathname === '/api/parent/imports/status') {
        const totalPuzzles = Number(db.prepare('SELECT COUNT(*) AS cnt FROM puzzles').get()?.cnt || 0);
        return sendJson(req, res, 200, { ok: true, status: getImportStatus(), totalPuzzles });
      }
    }

    return sendJson(req, res, 404, { ok: false, error: '未找到对应接口' });
  } catch (err) {
    console.error('接口异常：', pathname, err);
    return sendJson(req, res, 500, { ok: false, error: err?.message || '服务器处理请求时出错' });
  }
}
