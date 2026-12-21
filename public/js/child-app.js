// 小小成长工作台 - 孩子安卓平板端主控制器（成长打卡 + 语音动画 + 零花钱 + 国际象棋隧道秒切）

import { Chess } from '/vendor/chess.js';
import { ChessBoardUI } from './board.js';
import { generateRandomDrillFen } from './drill-generator.js';
import { chooseAiMove, getHintMove } from './engine.js';
import { PIECE_CN_NAME } from './pieces.js';
import {
  playCaptureSound,
  playCheckSound,
  playMoveSound,
  playPraiseVoice,
  playSuccessSound,
  playWrongSound,
  setAudioConfig,
  stopPraiseVoice,
  unlockPraiseAudio
} from './sound.js';

const state = {
  module: 'workbench', // workbench | chess | wallet
  chessView: 'overview', // overview | drill | puzzle | play | mistakes
  workspace: null,
  chess: null,
  courseGroups: [],
  drillCourses: [],
  patternCourses: [],
  themes: [],
  difficulties: [],
  aiLevels: [],
  gameModes: [],

  // 棋子将杀 I / II 残局闯关状态
  drillBoard: null,
  drillChess: null,
  drillCourseKey: 'piece_checkmates_1',
  drillStageId: 'r_mate',
  drillRandomMode: true,
  drillInitialFen: '',
  drillAiThinking: false,
  drillFinished: false,
  drillStartAt: 0,

  // 将杀模式 I / II 当前激活的大课（用于展示二级子套路切换条）
  activePatternCourseKey: null,

  // 直接打卡确认态
  pendingCheckinItem: null,
  // 庆典弹窗队列（例如普通勋章 + 本周大满贯连续播报不冲突）
  awardQueue: [],
  currentAwardItem: null,

  // 象棋刷题 + 外出隧道预加载缓存队列（每次批拉 10 题，0 毫秒秒切！）
  puzzleBoard: null,
  puzzleChess: null,
  puzzleQueue: [],
  puzzlePrefetching: false,
  puzzleData: null,
  puzzleStepIdx: 0,
  puzzleFailedOnce: false,
  puzzleUsedHint: false,
  puzzleHintLevel: 0,
  puzzleSolved: false,
  puzzleStartAt: 0,
  puzzleFilterTheme: 'mateIn1',
  puzzleFilterDiff: 'beginner',
  puzzleMistakesMode: false,

  // 象棋人机对弈
  playBoard: null,
  playChess: null,
  playMode: 'standard',
  playAiLevel: 1,
  playPlayerColor: 'w',
  playAiThinking: false,
  playFinished: false,
  playStartAt: 0,
  playInitialFen: '',

  // 护眼计时
  lastActiveAt: Date.now(),
  restModalDismissedForLimit: 0
};

// ==================== 基础工具 ====================

async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const data = await res.json();
  if (!res.ok && !data.error) throw new Error('网络请求失败');
  return data;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function formatYuan(cents) {
  const val = Number(cents || 0) / 100;
  return Number.isInteger(val) ? `${val}` : val.toFixed(2);
}

let toastTimer = null;
function showToast(msg) {
  const el = document.getElementById('toastBox');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2400);
}

function launchConfetti(doublePower = false) {
  const layer = document.getElementById('confettiLayer');
  layer.innerHTML = '';
  layer.classList.remove('hidden');
  const colors = ['#2e6f4e', '#f5a623', '#e85d4c', '#3a75a8', '#f8be3a', '#d64f7d', '#70b885'];
  const count = doublePower ? 76 : 44;
  for (let i = 0; i < count; i += 1) {
    const piece = document.createElement('div');
    piece.className = 'confetti-piece';
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = colors[i % colors.length];
    piece.style.animationDelay = `${Math.random() * (doublePower ? 0.75 : 0.45)}s`;
    piece.style.transform = `rotate(${Math.random() * 360}deg)`;
    layer.appendChild(piece);
  }
  setTimeout(() => {
    layer.classList.add('hidden');
    layer.innerHTML = '';
  }, doublePower ? 3200 : 2500);
}

function playMoveEffectSound(moveObj, chessInstance) {
  if (chessInstance && chessInstance.inCheck()) playCheckSound();
  else if (moveObj && moveObj.captured) playCaptureSound();
  else playMoveSound();
}

function describeUciMove(chess, uci) {
  const from = uci.slice(0, 2);
  const piece = chess.get(from);
  const name = piece ? (PIECE_CN_NAME[piece.type] || '棋子') : '棋子';
  return `${name}（${from}）`;
}

// ==================== 勋章庆典动画与语音播报队列 ====================

function enqueueCheckinCelebration(awarded) {
  if (!awarded) return;
  const yuanStr = formatYuan(awarded.rewardCents);
  state.awardQueue.push({
    isGrandSlam: false,
    icon: awarded.item?.icon || '🏅',
    moneyText: `💰 零花钱 +${yuanStr} 元`,
    title: `${awarded.item?.name || '项目'}打卡成功！`,
    desc: `恭喜获得【${awarded.item?.badgeName || '成长勋章'}】勋章！当前累计余额：${formatYuan(awarded.balanceCents)} 元`,
    voiceText: awarded.voiceText,
    voiceAudioUrl: awarded.voiceAudioUrl || ''
  });

  if (awarded.grandSlamAchievedNow) {
    const slamYuan = formatYuan(awarded.grandSlamRewardCents);
    state.awardQueue.push({
      isGrandSlam: true,
      icon: '🏆',
      moneyText: `👑 大满贯额外奖励 +${slamYuan} 元`,
      title: '本周超级大满贯达成！',
      desc: `本周全部勋章都点亮啦！你真是全能小达人，当前总余额：${formatYuan(awarded.balanceCents)} 元！`,
      voiceText: awarded.grandSlamVoiceText,
      voiceAudioUrl: awarded.grandSlamVoiceAudioUrl || ''
    });
  }

  // 如果当前没有打开中的庆典弹窗，立刻展示第一个
  if (document.getElementById('awardModal').classList.contains('hidden')) {
    showNextAwardInQueue();
  }
}

function showNextAwardInQueue() {
  const modal = document.getElementById('awardModal');
  stopPraiseVoice();

  if (state.awardQueue.length === 0) {
    state.currentAwardItem = null;
    modal.classList.add('hidden');
    return;
  }

  const item = state.awardQueue.shift();
  state.currentAwardItem = item;
  const box = document.getElementById('awardModalBox');
  box.classList.toggle('grand-slam-box', Boolean(item.isGrandSlam));
  document.getElementById('awardDiscIcon').textContent = item.icon;
  document.getElementById('awardMoneyPill').textContent = item.moneyText;
  document.getElementById('awardTitle').textContent = item.title;
  document.getElementById('awardDesc').textContent = item.desc;
  document.getElementById('awardCloseBtn').textContent = state.awardQueue.length > 0 ? '哇！还有超级惊喜 →' : '开心收下！';

  const praiseBubble = document.getElementById('awardPraiseBubble');
  const praiseTextEl = document.getElementById('awardPraiseText');
  if (item.voiceText) {
    praiseTextEl.textContent = `“${item.voiceText}”`;
    praiseBubble.classList.remove('hidden');
  } else {
    praiseBubble.classList.add('hidden');
  }

  modal.classList.remove('hidden');
  launchConfetti(Boolean(item.isGrandSlam));

  // 打卡完成不再播放电子合成音效，直接播放温暖真实的鼓励人声！
  if (item.voiceAudioUrl || item.voiceText) {
    playPraiseVoice({
      audioUrl: item.voiceAudioUrl,
      text: item.voiceText,
      delayMs: 80
    });
  }
}

// ==================== 全局状态渲染 ====================

function renderAllTopAndWorkbench() {
  const wb = state.workspace;
  const ch = state.chess;
  if (!wb) return;

  setAudioConfig({ sound: wb.soundEnabled, voice: wb.voiceEnabled });
  document.getElementById('soundToggleBtn').textContent = wb.soundEnabled ? '🔊' : '🔇';
  document.getElementById('voiceToggleBtn').textContent = wb.voiceEnabled ? '🗣️' : '🔕';
  document.getElementById('topBalanceText').textContent = `${formatYuan(wb.balanceCents)} 元`;
  document.getElementById('childGreetingSub').textContent = `${wb.childName} 的成长小天地`;

  // 错题角标
  const mCnt = ch?.activeMistakeCount || 0;
  ['navMistakeBadge', 'subMistakeBadge'].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    if (mCnt > 0) {
      el.textContent = String(mCnt);
      el.classList.remove('hidden');
    } else {
      el.classList.add('hidden');
    }
  });

  if (ch?.timer) renderTimerChip(ch.timer);
  renderWorkbenchHome();
  renderChessCheckinStrip();
  renderChessPlan();
}

function renderTimerChip(timer) {
  const chip = document.getElementById('timerChip');
  const text = document.getElementById('timerText');
  chip.classList.toggle('hidden', state.module !== 'chess');

  const totalMins = Math.round(timer.limitSeconds / 60);
  const remMins = Math.ceil(timer.remainingSeconds / 60);

  if (timer.reachedLimit) {
    chip.classList.add('timer-warn');
    text.textContent = `练棋满 ${totalMins} 分`;
    if (state.module === 'chess' && state.restModalDismissedForLimit !== timer.limitSeconds) {
      document.getElementById('restModalDesc').textContent =
        `${state.workspace?.childName || '宝贝'}今天已经认真练棋满 ${totalMins} 分钟啦，让小眼睛看看远处休息一下吧！`;
      document.getElementById('restModal').classList.remove('hidden');
    }
  } else {
    chip.classList.remove('timer-warn');
    text.textContent = `练棋剩 ${remMins} 分`;
  }
}

function renderWorkbenchHome() {
  const wb = state.workspace;
  if (!wb) return;

  document.getElementById('wbGreeting').textContent = `${wb.childName}，来点亮本周闪亮勋章吧！`;
  document.getElementById('wbWeekTag').textContent =
    `本周：${wb.week.weekRangeText}（下周一勋章清零，零花钱余额永久累计）`;
  document.getElementById('wbBalanceNum').textContent = `${formatYuan(wb.balanceCents)} 元`;
  document.getElementById('wbWeekBadgesNum').textContent = `${wb.weekTotalBadges} 枚`;
  document.getElementById('wbWeekEarnedLabel').textContent = `+${formatYuan(wb.weekEarnedCents)}元`;

  const gs = wb.grandSlam;
  const slamPill = document.getElementById('wbGrandSlamPill');
  if (gs.achieved) {
    slamPill.className = 'grand-slam-pill achieved';
    slamPill.textContent = `🏆 本周大满贯达成！额外 +${formatYuan(gs.rewardCents)}元`;
  } else {
    slamPill.className = 'grand-slam-pill';
    slamPill.textContent = `🏆 本周大满贯 ${gs.metCount}/${gs.totalCount}（全亮奖 +${formatYuan(gs.rewardCents)}元）`;
  }

  // 勋章展示 + 打卡一体化卡片墙（9 项自动采用 3×3 满格对称布局，MatePad 11 横屏一屏全览）
  const grid = document.getElementById('wbCheckinGrid');
  const useThreeCols = wb.items.length === 5 || wb.items.length === 6 || wb.items.length >= 9;
  grid.classList.toggle('cols-3', useThreeCols);
  grid.innerHTML = wb.items.map((it) => {
    const isChess = it.mode !== 'direct';
    const rewardText = `+${formatYuan(it.rewardCents)}元`;
    const litClass = it.metWeeklyTarget ? 'medal-lit' : '';
    const countTag = it.weekCount > 0
      ? (it.metWeeklyTarget ? `✓×${it.weekCount}` : `${it.weekCount}/${it.weeklyTarget}`)
      : `0/${it.weeklyTarget}`;

    let btnHtml = '';
    if (it.mode === 'direct') {
      btnHtml = `<div class="mc-actions"><button type="button" class="btn btn-primary wb-direct-btn" data-key="${it.key}" style="padding:7px 14px; font-size:14px;">打卡</button></div>`;
    } else if (it.mode === 'auto_puzzle') {
      btnHtml = `
        <div class="mc-actions">
          <button type="button" class="btn btn-amber wb-go-puzzle-btn" style="padding:7px 10px; font-size:13px;">去刷题</button>
          <button type="button" class="btn btn-primary wb-direct-btn" data-key="${it.key}" style="padding:7px 10px; font-size:13px;">打卡</button>
        </div>
      `;
    } else {
      btnHtml = `
        <div class="mc-actions">
          <button type="button" class="btn btn-amber wb-go-play-btn" style="padding:7px 10px; font-size:13px;">去对弈</button>
          <button type="button" class="btn btn-primary wb-direct-btn" data-key="${it.key}" style="padding:7px 10px; font-size:13px;">打卡</button>
        </div>
      `;
    }

    return `
      <div class="medal-checkin-card ${litClass} ${isChess ? 'chess-special' : ''}">
        <div class="mc-top">
          <div class="mc-medal-wrap" title="${it.metWeeklyTarget ? '本周已点亮' : '本周待点亮'}">
            <span class="mc-icon-glyph">${it.icon}</span>
            <span class="mc-medal-count">${countTag}</span>
          </div>
          <div class="mc-info">
            <div class="mc-title-row">
              <div class="mc-name">${escapeHtml(it.name)}</div>
              <span class="checkin-reward-pill">${rewardText}</span>
            </div>
            <div class="mc-badge-title">🏅 ${escapeHtml(it.badgeName)}</div>
          </div>
        </div>

        <div class="mc-rule-line">${escapeHtml(it.ruleHint)}</div>

        <div class="mc-footer">
          <span class="mc-progress-chip">${escapeHtml(it.progressText)}</span>
          ${btnHtml}
        </div>
      </div>
    `;
  }).join('');

  // 本周象棋课作业快捷入口条
  renderHomeChessHomeworkStrip();

  grid.querySelectorAll('.wb-direct-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const item = wb.items.find((x) => x.key === btn.dataset.key);
      if (!item) return;
      openConfirmCheckinModal(item);
    });
  });

  grid.querySelectorAll('.wb-go-puzzle-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchModule('chess');
      state.puzzleMistakesMode = false;
      switchChessView('puzzle');
    });
  });

  grid.querySelectorAll('.wb-go-play-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      switchModule('chess');
      switchChessView('play');
    });
  });

  // 本周最近获得勋章记录
  const recBox = document.getElementById('wbRecentRecords');
  const recs = wb.recentWeekRecords || [];
  if (recs.length === 0) {
    recBox.innerHTML = '<div style="color:var(--text-sub); padding:10px 0;">本周还没有打卡记录，快去点亮第一枚勋章吧！</div>';
  } else {
    recBox.innerHTML = recs.slice(0, 12).map((r) => {
      const timeText = new Date(r.createdAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
      return `
        <div class="list-row">
          <div>
            <div style="font-weight:800; font-size:15px;">${r.icon} ${escapeHtml(r.itemName)} · 【${escapeHtml(r.badgeName)}】</div>
            <div style="font-size:12px; color:var(--text-sub); margin-top:2px;">
              ${timeText}${r.note ? ` · ${escapeHtml(r.note)}` : ''}
            </div>
          </div>
          <span class="amount-pos">+${formatYuan(r.rewardCents)} 元</span>
        </div>
      `;
    }).join('');
  }
}

function renderHomeChessHomeworkStrip() {
  const strip = document.getElementById('wbHomeworkStrip');
  const row = document.getElementById('wbHomeworkRow');
  const planItems = state.chess?.plan?.items || [];
  if (!strip || !row) return;

  if (planItems.length === 0) {
    strip.classList.add('hidden');
    return;
  }
  strip.classList.remove('hidden');

  row.innerHTML = planItems.map((item) => {
    const unit = item.type === 'game' ? '盘' : item.type === 'drill' ? '关' : '题';
    const icon = item.type === 'game' ? '🤖' : item.type === 'drill' ? '👑' : item.type === 'mistakes' ? '🔥' : '🧩';
    return `
      <div class="homework-chip ${item.done ? 'done' : ''}">
        <div style="min-width:0;">
          <div style="font-size:15px; font-weight:900; color:var(--text-main);">${icon} ${escapeHtml(item.title)}</div>
          <div style="font-size:12px; color:var(--text-sub); margin-top:2px;">
            ${item.done ? '今日已完成 ✓（可继续巩固）' : `今日进度：${item.current} / ${item.target} ${unit}`}
          </div>
        </div>
        <button type="button" class="btn ${item.done ? 'btn-soft' : 'btn-primary'} wb-hw-go-btn" data-plan-id="${escapeHtml(item.id)}" style="padding:8px 13px; font-size:13px;">
          ${item.done ? '再练' : '去练习'}
        </button>
      </div>
    `;
  }).join('');

  row.querySelectorAll('.wb-hw-go-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const planItem = planItems.find((i) => i.id === btn.dataset.planId);
      if (planItem) launchChessPlanItem(planItem);
    });
  });
}

function launchChessPlanItem(planItem) {
  switchModule('chess');
  if (planItem.type === 'drill') {
    openDrillStageById(planItem.stageId || 'r_mate');
  } else if (planItem.type === 'game') {
    state.playMode = planItem.mode && planItem.mode !== 'any' ? planItem.mode : 'standard';
    state.playAiLevel = planItem.aiLevel || 1;
    switchChessView('play');
    syncPlaySelectors();
    startNewAiGame();
  } else if (planItem.type === 'mistakes') {
    startMistakePractice();
  } else {
    openPuzzleFilter(planItem.theme || 'mateIn1', planItem.difficulty || 'beginner');
  }
}

function openConfirmCheckinModal(item) {
  unlockPraiseAudio();
  state.pendingCheckinItem = item;
  const yuan = formatYuan(item.rewardCents);
  document.getElementById('confirmCheckinIcon').textContent = item.icon;
  document.getElementById('confirmCheckinTitle').textContent = `确认完成【${item.name}】啦？`;

  let descText = `打卡成功后将立刻获得【${item.badgeName}】勋章，零花钱 +${yuan} 元！`;
  if (item.mode === 'auto_puzzle') {
    descText = `完成老师的纸质国际象棋作业或线下练习后可直接手动打卡！将立刻获得【${item.badgeName}】勋章，零花钱 +${yuan} 元！`;
  } else if (item.mode === 'auto_game') {
    descText = `在线下棋盘完成了国际象棋对弈或练习后可直接手动打卡！将立刻获得【${item.badgeName}】勋章，零花钱 +${yuan} 元！`;
  }
  document.getElementById('confirmCheckinDesc').textContent = descText;
  document.getElementById('confirmCheckinModal').classList.remove('hidden');
}

async function submitDirectCheckin() {
  unlockPraiseAudio();
  const item = state.pendingCheckinItem;
  if (!item) return;
  document.getElementById('confirmCheckinModal').classList.add('hidden');
  state.pendingCheckinItem = null;

  try {
    const res = await apiFetch('/api/child/checkin', {
      method: 'POST',
      body: JSON.stringify({ itemKey: item.key })
    });
    if (!res.ok) {
      showToast(res.error || '打卡失败');
      return;
    }
    if (res.workspace) {
      state.workspace = res.workspace;
      renderAllTopAndWorkbench();
    }
    enqueueCheckinCelebration(res.awarded);
  } catch (err) {
    showToast(`打卡失败：${err.message}`);
  }
}

// ==================== 模块切换 ====================

// 横屏平板下棋三视图自动启用一屏锁死模式，防止孩子手指误触导致棋盘上下晃动
function syncBoardLockedMode() {
  const shouldLock = state.module === 'chess' && ['drill', 'puzzle', 'play'].includes(state.chessView);
  document.documentElement.classList.toggle('board-locked-html', shouldLock);
  document.body.classList.toggle('board-locked', shouldLock);
  if (shouldLock) {
    window.scrollTo(0, 0);
  }
}

function switchModule(modName) {
  state.module = modName;
  ['workbench', 'chess', 'wallet'].forEach((m) => {
    document.getElementById(`mod-${m}`).classList.toggle('hidden', m !== modName);
  });
  document.querySelectorAll('#topNav .nav-pill').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.module === modName);
  });

  if (state.chess?.timer) renderTimerChip(state.chess.timer);

  if (modName === 'wallet') {
    syncBoardLockedMode();
    loadWalletPage();
  } else if (modName === 'chess') {
    switchChessView(state.chessView);
  } else {
    syncBoardLockedMode();
  }
}

function switchChessView(viewName) {
  state.chessView = viewName;
  ['overview', 'drill', 'puzzle', 'play', 'mistakes'].forEach((v) => {
    document.getElementById(`chess-view-${v}`).classList.toggle('hidden', v !== viewName);
  });
  document.querySelectorAll('#chessSubNav .sub-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.chessView === viewName);
  });

  syncBoardLockedMode();

  if (viewName === 'overview') {
    renderChessCourseDirectory();
  } else if (viewName === 'drill') {
    ensureDrillBoard();
    renderDrillCourseSelector();
    if (!state.drillChess) {
      startDrillStage(state.drillStageId);
    }
  } else if (viewName === 'puzzle') {
    ensurePuzzleBoard();
    if (!state.puzzleData) {
      loadNextPuzzleFromQueue(true);
    }
  } else if (viewName === 'play') {
    ensurePlayBoard();
    if (!state.playChess) {
      startNewAiGame();
    }
  } else if (viewName === 'mistakes') {
    loadMistakesList();
  }
}

// ==================== 零花钱与历史周报页面 ====================

async function loadWalletPage() {
  try {
    const data = await apiFetch('/api/child/wallet');
    if (!data.ok) return;
    if (data.workspace) {
      state.workspace = data.workspace;
      renderAllTopAndWorkbench();
    }
    document.getElementById('walletBigBalance').textContent = `💰 零花钱余额：${formatYuan(data.balanceCents)} 元`;

    const histEl = document.getElementById('walletWeeklyHistory');
    const weeks = data.weeklyHistory || [];
    if (weeks.length === 0) {
      histEl.innerHTML = '<div style="color:var(--text-sub); padding:10px 0;">完成第一次打卡后，这里就会记录你每一周的勋章战绩！</div>';
    } else {
      histEl.innerHTML = weeks.map((w) => `
        <div class="list-row" style="flex-direction:column; align-items:stretch;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
            <strong style="font-size:15px;">📅 ${escapeHtml(w.weekRangeText)} ${w.hasGrandSlam ? '<span class="result-pill win" style="margin-left:6px;">🏆 大满贯</span>' : ''}</strong>
            <span class="amount-pos">共 ${w.totalBadges} 枚勋章 · +${formatYuan(w.totalEarnedCents)} 元</span>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:6px;">
            ${w.breakdown.map((b) => `<span style="background:var(--bg-soft); padding:3px 9px; border-radius:999px; font-size:12px; font-weight:700;">${b.icon} ${escapeHtml(b.name)} ×${b.count}</span>`).join('')}
          </div>
        </div>
      `).join('');
    }

    const ledEl = document.getElementById('walletLedgerList');
    const led = data.ledger || [];
    if (led.length === 0) {
      ledEl.innerHTML = '<div style="color:var(--text-sub); padding:10px 0;">还没有收支记录哦。</div>';
    } else {
      ledEl.innerHTML = led.map((row) => {
        const isPos = Number(row.amount_cents) >= 0;
        const t = new Date(row.created_at).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
        return `
          <div class="list-row">
            <div>
              <div style="font-weight:800; font-size:14px;">${escapeHtml(row.title)}</div>
              <div style="font-size:12px; color:var(--text-sub); margin-top:2px;">${t}</div>
            </div>
            <span class="${isPos ? 'amount-pos' : 'amount-neg'}">${isPos ? '+' : ''}${formatYuan(row.amount_cents)} 元</span>
          </div>
        `;
      }).join('');
    }
  } catch (err) {
    showToast(`读取零花钱记录失败：${err.message}`);
  }
}

// ==================== 国际象棋模块（含 10 题隧道预加载秒切） ====================

function renderChessCheckinStrip() {
  const wb = state.workspace;
  if (!wb) return;
  const rules = wb.chessRules;
  const cur = rules.puzzleCurrentRound;
  const need = Math.max(1, rules.puzzleThreshold - cur);

  // 子导航栏右侧迷你进度胶囊（不占额外垂直高度，把空间全留给大棋盘）
  const miniEl = document.getElementById('chessCheckinMiniStrip');
  if (miniEl) {
    miniEl.innerHTML = `
      <span class="mini-rule-tag">🧩 习题打卡 ${cur}/${rules.puzzleThreshold}题</span>
      <span class="mini-rule-tag green">🤖 完赛/通关得+1元</span>
    `;
  }

  const puzzleItem = wb.items.find((x) => x.key === 'chess_puzzle');
  const gameItem = wb.items.find((x) => x.key === 'chess_game');

  document.getElementById('chessCheckinStrip').innerHTML = `
    <div class="chess-rule-banner">
      <div>
        <div style="font-weight:900; font-size:15px;">🧩 下棋 · 习题打卡（+1 元）</div>
        <div style="font-size:13px; color:#7d4e08; margin-top:2px;">
          线上本轮已答对 <strong>${cur} / ${rules.puzzleThreshold}</strong> 题，再答对 <strong>${need}</strong> 题自动打卡；完成老师纸质作业也可直接手动打卡！
        </div>
      </div>
      <div class="chess-rule-actions">
        <button type="button" class="btn btn-amber" id="stripGoPuzzleBtn" style="padding:8px 12px; font-size:13px;">去刷题</button>
        ${puzzleItem ? '<button type="button" class="btn btn-primary" id="stripManualPuzzleBtn" style="padding:8px 12px; font-size:13px;">纸质打卡</button>' : ''}
      </div>
    </div>
    <div class="chess-rule-banner" style="background:var(--brand-light); border-color:#b7ddc6;">
      <div>
        <div style="font-weight:900; font-size:15px; color:var(--brand);">🤖 下棋 · 对弈打卡（+1 元）</div>
        <div style="font-size:13px; color:#2b6346; margin-top:2px;">
          线上完整下完 1 盘人机棋（满 ${rules.gameMinRounds} 回合或将死电脑）自动打卡；线下摆盘对弈也可手动打卡！
        </div>
      </div>
      <div class="chess-rule-actions">
        <button type="button" class="btn btn-amber" id="stripGoPlayBtn" style="padding:8px 12px; font-size:13px;">去对弈</button>
        ${gameItem ? '<button type="button" class="btn btn-primary" id="stripManualGameBtn" style="padding:8px 12px; font-size:13px;">手动打卡</button>' : ''}
      </div>
    </div>
  `;

  document.getElementById('stripGoPuzzleBtn')?.addEventListener('click', () => {
    state.puzzleMistakesMode = false;
    switchChessView('puzzle');
  });
  document.getElementById('stripManualPuzzleBtn')?.addEventListener('click', () => {
    if (puzzleItem) openConfirmCheckinModal(puzzleItem);
  });
  document.getElementById('stripGoPlayBtn')?.addEventListener('click', () => switchChessView('play'));
  document.getElementById('stripManualGameBtn')?.addEventListener('click', () => {
    if (gameItem) openConfirmCheckinModal(gameItem);
  });
}

function renderChessPlan() {
  const container = document.getElementById('chessPlanGrid');
  const items = state.chess?.plan?.items || [];
  if (items.length === 0) {
    container.innerHTML = '<div class="card">今天没有额外棋类任务，自由选技巧刷题或和电脑下棋吧！</div>';
    return;
  }

  container.innerHTML = items.map((item) => {
    const pct = Math.min(100, Math.round((item.current / item.target) * 100));
    const unit = item.type === 'game' ? '盘' : item.type === 'drill' ? '关' : '题';
    const icon = item.type === 'game' ? '🤖' : item.type === 'drill' ? '👑' : item.type === 'mistakes' ? '🔥' : '🧩';
    return `
      <div class="plan-card ${item.done ? 'done' : ''}">
        <div>
          <div class="plan-card-head">
            <div class="plan-card-title">${icon} ${escapeHtml(item.title)}</div>
            <span class="plan-status-tag">${item.done ? '已完成 ✓' : `${item.current}/${item.target}${unit}`}</span>
          </div>
          <div class="progress-track" style="margin-top:10px;">
            <div class="progress-fill" style="width:${pct}%"></div>
          </div>
        </div>
        <div class="plan-meta">
          <span>${item.done ? '真棒！还可以继续加练' : `还差 ${item.target - item.current} ${unit}`}</span>
          <button type="button" class="btn ${item.done ? 'btn-soft' : 'btn-primary'} chess-plan-go-btn" data-plan-id="${escapeHtml(item.id)}" style="padding:8px 12px; font-size:13px;">
            ${item.done ? '再练会儿' : '去完成'}
          </button>
        </div>
      </div>
    `;
  }).join('');

  container.querySelectorAll('.chess-plan-go-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const planItem = items.find((i) => i.id === btn.dataset.planId);
      if (planItem) launchChessPlanItem(planItem);
    });
  });
}

// 根据大课 key 或专题 key 打开刷题页，并自动识别是否展示“将杀模式 I / II”二级子套路切换条
function openPuzzleFilter(themeKey, difficulty = null) {
  state.puzzleMistakesMode = false;
  state.puzzleFilterTheme = themeKey || 'mateIn1';
  if (difficulty) state.puzzleFilterDiff = difficulty;
  state.puzzleQueue = [];

  if (themeKey.startsWith('pattern:')) {
    state.activePatternCourseKey = themeKey.slice('pattern:'.length);
  } else {
    const foundTheme = state.themes.find((t) => t.key === themeKey);
    state.activePatternCourseKey = foundTheme?.parentCourse || null;
  }

  switchChessView('puzzle');
  syncPuzzleSelectors();
  renderPatternSubCard();
  loadNextPuzzleFromQueue(true);
}

function renderPatternSubCard() {
  const card = document.getElementById('patternSubCard');
  const titleEl = document.getElementById('patternSubCardTitle');
  const pillsEl = document.getElementById('patternSubPills');
  if (!card || !pillsEl) return;

  if (state.puzzleMistakesMode || !state.activePatternCourseKey) {
    card.classList.add('hidden');
    return;
  }

  const course = state.patternCourses.find((c) => c.key === state.activePatternCourseKey);
  if (!course) {
    card.classList.add('hidden');
    return;
  }

  card.classList.remove('hidden');
  titleEl.textContent = `${course.icon} ${course.name} · 切换内部套路`;

  const mixKey = `pattern:${course.key}`;
  const pills = [
    `<button type="button" class="pattern-pill ${state.puzzleFilterTheme === mixKey ? 'active' : ''}" data-key="${mixKey}">全部混合（${course.totalPuzzles}题）</button>`,
    ...(course.subItems || []).map((sub) => `
      <button type="button" class="pattern-pill ${state.puzzleFilterTheme === sub.key ? 'active' : ''}" data-key="${sub.key}">
        ${sub.icon} ${escapeHtml(sub.shortName || sub.name)}（${sub.count}）
      </button>
    `)
  ];
  pillsEl.innerHTML = pills.join('');

  pillsEl.querySelectorAll('.pattern-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.puzzleFilterTheme = btn.dataset.key;
      state.puzzleQueue = [];
      syncPuzzleSelectors();
      renderPatternSubCard();
      loadNextPuzzleFromQueue(true);
    });
  });
}

// 渲染对标 Lichess “练习” 页面的 4 大章节两列大卡片目录（将杀模式 I / II 收纳子套路，整洁清爽！）
function renderChessCourseDirectory() {
  const container = document.getElementById('chessCourseDirectory');
  if (!container) return;

  container.innerHTML = state.courseGroups.map((grp) => {
    const groupDrills = state.drillCourses.filter((c) => c.groupKey === grp.key);
    const groupPatterns = state.patternCourses.filter((c) => c.groupKey === grp.key);
    // 第一层目录仅展示独立卡片（已收纳进将杀模式 I / II 的子套路点进大卡后切换）
    const groupThemes = state.themes.filter((t) => t.groupKey === grp.key && !t.parentCourse);

    const drillCardsHtml = groupDrills.map((c) => {
      const allCleared = c.clearedStages >= c.totalStages && c.totalStages > 0;
      return `
        <button type="button" class="course-card course-drill-card" data-course-key="${c.key}">
          <div class="course-card-badge" style="background:${c.accent || grp.accent};">${c.icon}</div>
          <div class="course-card-body">
            <div class="course-card-title">
              <span>${escapeHtml(c.name)}</span>
              <span style="font-size:12px; color:#7a49c4; font-weight:800;">互动通关</span>
            </div>
            <div class="course-card-sub">${escapeHtml(c.subtitle)}</div>
            <span class="course-card-progress ${allCleared ? 'done' : ''}">
              ${allCleared ? `✓ 全部 ${c.totalStages} 关已通关` : `已通关 ${c.clearedStages} / ${c.totalStages} 关`}
            </span>
          </div>
        </button>
      `;
    }).join('');

    const patternCardsHtml = groupPatterns.map((c) => {
      const subNames = (c.subItems || []).map((s) => s.shortName || s.name).join(' / ');
      return `
        <button type="button" class="course-card course-pattern-card" data-pattern-key="${c.key}">
          <div class="course-card-badge" style="background:${c.accent || grp.accent};">${c.icon}</div>
          <div class="course-card-body">
            <div class="course-card-title">
              <span>${escapeHtml(c.name)}</span>
              <span style="font-size:12px; color:#7a49c4; font-weight:800;">${(c.subItems || []).length} 套路</span>
            </div>
            <div class="course-card-sub">${escapeHtml(subNames)}</div>
            <span class="course-card-progress ${c.solvedCount > 0 ? 'done' : ''}">
              ${c.solvedCount > 0 ? `已答对 ${c.solvedCount} 题` : '未开始'} · 共 ${c.totalPuzzles} 题
            </span>
          </div>
        </button>
      `;
    }).join('');

    const themeCardsHtml = groupThemes.map((t) => `
      <button type="button" class="course-card course-theme-card" data-theme="${t.key}">
        <div class="course-card-badge" style="background:${t.accent || grp.accent};">${t.icon}</div>
        <div class="course-card-body">
          <div class="course-card-title">
            <span>${escapeHtml(t.name)}</span>
          </div>
          <div class="course-card-sub">${escapeHtml(t.subtitle || t.desc)}</div>
          <span class="course-card-progress ${t.solvedCount > 0 ? 'done' : ''}">
            ${t.solvedCount > 0 ? `已答对 ${t.solvedCount} 题` : '未开始'} · 题库 ${t.count} 题
          </span>
        </div>
      </button>
    `).join('');

    // 将杀分组完全按照您截图里的 Lichess 顺序排布：
    // 棋子将杀 I | 将杀模式 I
    // 将杀模式 II | 将杀模式 III
    // 将杀模式 IV | 棋子将杀 II
    // 马象将杀   | 一步杀 / 两步杀
    let orderedCardsHtml = `${drillCardsHtml}${patternCardsHtml}${themeCardsHtml}`;
    if (grp.key === 'checkmate') {
      const renderDrillCard = (key) => {
        const c = groupDrills.find((x) => x.key === key);
        if (!c) return '';
        const allCleared = c.clearedStages >= c.totalStages && c.totalStages > 0;
        return `
          <button type="button" class="course-card course-drill-card" data-course-key="${c.key}">
            <div class="course-card-badge" style="background:${c.accent || grp.accent};">${c.icon}</div>
            <div class="course-card-body">
              <div class="course-card-title">
                <span>${escapeHtml(c.name)}</span>
                <span style="font-size:12px; color:#7a49c4; font-weight:800;">互动通关</span>
              </div>
              <div class="course-card-sub">${escapeHtml(c.subtitle)}</div>
              <span class="course-card-progress ${allCleared ? 'done' : ''}">
                ${allCleared ? `✓ 全部 ${c.totalStages} 关已通关` : `已通关 ${c.clearedStages} / ${c.totalStages} 关`}
              </span>
            </div>
          </button>
        `;
      };
      const renderPatternCard = (key) => {
        const c = groupPatterns.find((x) => x.key === key);
        if (!c) return '';
        const subNames = (c.subItems || []).map((s) => s.shortName || s.name).join(' / ');
        return `
          <button type="button" class="course-card course-pattern-card" data-pattern-key="${c.key}">
            <div class="course-card-badge" style="background:${c.accent || grp.accent};">${c.icon}</div>
            <div class="course-card-body">
              <div class="course-card-title">
                <span>${escapeHtml(c.name)}</span>
                <span style="font-size:12px; color:#7a49c4; font-weight:800;">${(c.subItems || []).length} 套路</span>
              </div>
              <div class="course-card-sub">${escapeHtml(subNames)}</div>
              <span class="course-card-progress ${c.solvedCount > 0 ? 'done' : ''}">
                ${c.solvedCount > 0 ? `已答对 ${c.solvedCount} 题` : '未开始'} · 共 ${c.totalPuzzles} 题
              </span>
            </div>
          </button>
        `;
      };
      orderedCardsHtml = [
        renderDrillCard('piece_checkmates_1'),
        renderPatternCard('mate_patterns_1'),
        renderPatternCard('mate_patterns_2'),
        renderPatternCard('mate_patterns_3'),
        renderPatternCard('mate_patterns_4'),
        renderDrillCard('piece_checkmates_2'),
        renderDrillCard('knight_bishop_mate'),
        themeCardsHtml
      ].join('');
    }

    return `
      <div class="course-group-block">
        <div class="course-group-header">
          <span class="course-group-title">${grp.icon} ${escapeHtml(grp.name)}</span>
          <span class="course-group-sub">${escapeHtml(grp.subtitle)}</span>
        </div>
        <div class="course-card-grid">
          ${orderedCardsHtml}
        </div>
      </div>
    `;
  }).join('');

  container.querySelectorAll('.course-drill-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      const course = state.drillCourses.find((c) => c.key === btn.dataset.courseKey);
      if (!course || !course.stages.length) return;
      state.drillCourseKey = course.key;
      const nextStage = course.stages.find((s) => !s.cleared) || course.stages[0];
      openDrillStageById(nextStage.id);
    });
  });

  container.querySelectorAll('.course-pattern-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      openPuzzleFilter(`pattern:${btn.dataset.patternKey}`);
    });
  });

  container.querySelectorAll('.course-theme-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      openPuzzleFilter(btn.dataset.theme);
    });
  });
}

// ==================== 棋子将杀 I / II 实战将杀闯关逻辑 ====================

function findDrillStageById(stageId) {
  for (const c of state.drillCourses) {
    const found = c.stages.find((s) => s.id === stageId);
    if (found) return { course: c, stage: found };
  }
  const firstCourse = state.drillCourses[0];
  return firstCourse ? { course: firstCourse, stage: firstCourse.stages[0] } : null;
}

function openDrillStageById(stageId) {
  const hit = findDrillStageById(stageId);
  if (!hit) return;
  state.drillCourseKey = hit.course.key;
  state.drillStageId = hit.stage.id;
  switchChessView('drill');
  startDrillStage(hit.stage.id);
}

function ensureDrillBoard() {
  if (state.drillBoard) return;
  state.drillBoard = new ChessBoardUI(document.getElementById('drillBoardHost'), {
    orientation: 'w',
    interactive: true,
    getLegalMoves: (sq) => (state.drillChess ? state.drillChess.moves({ square: sq, verbose: true }) : []),
    canSelectPiece: (piece) => {
      if (!state.drillChess || state.drillFinished || state.drillAiThinking) return false;
      return piece.color === 'w' && state.drillChess.turn() === 'w';
    },
    onMoveAttempt: (move) => handleDrillPlayerMove(move)
  });
}

function renderDrillCourseSelector() {
  const sel = document.getElementById('drillCourseSelect');
  if (!sel) return;
  sel.innerHTML = state.drillCourses
    .map((c) => `<option value="${c.key}">${escapeHtml(c.name)}（${c.clearedStages}/${c.totalStages}）</option>`)
    .join('');
  sel.value = state.drillCourseKey;

  const course = state.drillCourses.find((c) => c.key === state.drillCourseKey) || state.drillCourses[0];
  if (!course) return;
  document.getElementById('drillCourseName').textContent = `${course.icon} ${course.name}`;

  const listEl = document.getElementById('drillStageList');
  listEl.innerHTML = course.stages.map((st, idx) => `
    <button type="button" class="drill-stage-btn ${st.id === state.drillStageId ? 'active' : ''} ${st.cleared ? 'cleared' : ''}" data-stage-id="${st.id}">
      <span>${idx + 1}. ${escapeHtml(st.name)}</span>
      <span style="font-size:12px;">${st.cleared ? '✅' : '○'}</span>
    </button>
  `).join('');

  listEl.querySelectorAll('.drill-stage-btn').forEach((btn) => {
    btn.addEventListener('click', () => startDrillStage(btn.dataset.stageId));
  });
}

function setDrillFeedback(text, style = 'info') {
  const el = document.getElementById('drillFeedback');
  el.textContent = text;
  el.className = `feedback-banner ${style}`;
}

function startDrillStage(stageId, { reuseSameFen = false, forceRandom = false } = {}) {
  ensureDrillBoard();
  const hit = findDrillStageById(stageId);
  if (!hit) return;

  state.drillCourseKey = hit.course.key;
  state.drillStageId = hit.stage.id;

  let startFen = hit.stage.fen;
  const isFixedStage = Boolean(hit.stage.fixedOnly);
  if (reuseSameFen && state.drillInitialFen) {
    startFen = state.drillInitialFen;
  } else if (!isFixedStage && (forceRandom || state.drillRandomMode)) {
    startFen = generateRandomDrillFen(hit.stage);
  }

  state.drillInitialFen = startFen;
  state.drillChess = new Chess(startFen);
  state.drillFinished = false;
  state.drillAiThinking = false;
  state.drillStartAt = Date.now();

  state.drillBoard.setOrientation('w');
  state.drillBoard.setLastMove(null);
  state.drillBoard.clearHint();
  state.drillBoard.setInteractive(true);
  state.drillBoard.render(state.drillChess);

  document.getElementById('drillStageTitle').textContent = `${hit.course.name} · ${hit.stage.name}`;
  document.getElementById('drillRoundsBadge').textContent = '第 0 回合';
  document.getElementById('drillTipBox').textContent = `💡 杀王小口诀：${hit.stage.tip}`;
  document.getElementById('drillNextStageBtn').classList.add('hidden');
  document.getElementById('drillShuffleBtn').classList.toggle('hidden', isFixedStage);
  const toggle = document.getElementById('drillRandomToggle');
  if (toggle) {
    toggle.checked = state.drillRandomMode;
    toggle.disabled = isFixedStage;
  }

  const modeTip = isFixedStage
    ? '（经典互动教学固定局面）'
    : (forceRandom || state.drillRandomMode)
      ? '（随机错位开局，每盘全新挑战！）'
      : '（标准经典开局）';
  setDrillFeedback(`${hit.stage.desc}${modeTip}`, 'info');
  renderDrillCourseSelector();
}

function handleDrillPlayerMove({ from, to, promotion }) {
  if (!state.drillChess || state.drillFinished || state.drillAiThinking) return;
  const moveObj = state.drillChess.move({ from, to, promotion });
  if (!moveObj) return;

  state.drillBoard.clearHint();
  state.drillBoard.setLastMove(moveObj);
  state.drillBoard.render(state.drillChess);
  playMoveEffectSound(moveObj, state.drillChess);

  const rounds = Math.ceil(state.drillChess.history().length / 2);
  document.getElementById('drillRoundsBadge').textContent = `第 ${rounds} 回合`;

  if (checkDrillEnd()) return;

  state.drillAiThinking = true;
  state.drillBoard.setInteractive(false);
  const hit = findDrillStageById(state.drillStageId);
  const lv = hit?.stage?.aiLevel || 2;

  setTimeout(() => {
    if (!state.drillChess || state.drillFinished) return;
    const aiMove = chooseAiMove(state.drillChess.fen(), lv);
    state.drillAiThinking = false;
    if (!aiMove) {
      checkDrillEnd();
      return;
    }
    const res = state.drillChess.move({ from: aiMove.from, to: aiMove.to, promotion: aiMove.promotion || 'q' });
    state.drillBoard.setLastMove(res);
    state.drillBoard.setInteractive(true);
    state.drillBoard.render(state.drillChess);
    playMoveEffectSound(res, state.drillChess);
    checkDrillEnd();
  }, 260);
}

function checkDrillEnd() {
  if (!state.drillChess || !state.drillChess.isGameOver()) return false;
  state.drillFinished = true;
  state.drillBoard.setInteractive(false);

  if (state.drillChess.isCheckmate() && state.drillChess.turn() === 'b') {
    playSuccessSound();
    launchConfetti(false);
    const rounds = Math.ceil(state.drillChess.history().length / 2);
    setDrillFeedback(`🎉 太棒啦！仅用 ${rounds} 回合成功将死黑王，本关通关！`, 'success');
    document.getElementById('drillNextStageBtn').classList.remove('hidden');

    const durationSec = Math.round((Date.now() - state.drillStartAt) / 1000);
    apiFetch('/api/child/drill/complete', {
      method: 'POST',
      body: JSON.stringify({
        stageId: state.drillStageId,
        movesCount: state.drillChess.history().length,
        durationSec,
        initialFen: state.drillInitialFen,
        pgn: state.drillChess.pgn()
      })
    }).then((res) => {
      if (res.drillCourses) state.drillCourses = res.drillCourses;
      if (res.chess) state.chess = res.chess;
      if (res.workspace) state.workspace = res.workspace;
      renderAllTopAndWorkbench();
      renderDrillCourseSelector();
      if (res.awardedCheckin) {
        enqueueCheckinCelebration(res.awardedCheckin);
      }
    }).catch(() => {});
    return true;
  }

  if (state.drillChess.isStalemate()) {
    playWrongSound();
    setDrillFeedback('😮 哎呀，把黑王逼和了（黑王没被将军但也无路可走）！点“悔棋”退一步换个招法吧！', 'warn');
  } else {
    setDrillFeedback('本局和棋或子力不足，点“重新开始本关”再试一次吧！', 'warn');
  }
  return true;
}

function undoDrillStep() {
  if (!state.drillChess || state.drillAiThinking) return;
  if (state.drillChess.history().length === 0) {
    showToast('还没开始走棋哦');
    return;
  }
  state.drillFinished = false;
  state.drillBoard.clearHint();
  state.drillBoard.setInteractive(true);
  if (state.drillChess.turn() === 'w' && state.drillChess.history().length >= 2) {
    state.drillChess.undo();
    state.drillChess.undo();
  } else {
    state.drillChess.undo();
  }
  const hist = state.drillChess.history({ verbose: true });
  state.drillBoard.setLastMove(hist[hist.length - 1] || null);
  state.drillBoard.render(state.drillChess);
  document.getElementById('drillRoundsBadge').textContent = `第 ${Math.ceil(hist.length / 2)} 回合`;
  setDrillFeedback('已悔棋一步，试试更棒的将杀走法吧！', 'info');
}

function hintDrillStep() {
  if (!state.drillChess || state.drillFinished || state.drillAiThinking || state.drillChess.turn() !== 'w') return;
  const best = getHintMove(state.drillChess.fen());
  if (!best) return;
  state.drillBoard.setHint(best.from, best.to);
  const name = PIECE_CN_NAME[best.piece] || '棋子';
  setDrillFeedback(`💡 提示：试试把${name}从 ${best.from} 走到 ${best.to}！`, 'warn');
}

function goNextDrillStage() {
  const hit = findDrillStageById(state.drillStageId);
  if (!hit) return;
  const idx = hit.course.stages.findIndex((s) => s.id === hit.stage.id);
  const next = hit.course.stages[idx + 1] || hit.course.stages[0];
  startDrillStage(next.id);
}

function ensurePuzzleBoard() {
  if (state.puzzleBoard) return;
  state.puzzleBoard = new ChessBoardUI(document.getElementById('puzzleBoardHost'), {
    orientation: 'w',
    interactive: true,
    getLegalMoves: (sq) => (state.puzzleChess ? state.puzzleChess.moves({ square: sq, verbose: true }) : []),
    canSelectPiece: (piece) => {
      if (!state.puzzleChess || state.puzzleSolved) return false;
      return piece.color === state.puzzleChess.turn() && (state.puzzleStepIdx % 2 === 1);
    },
    onMoveAttempt: (move) => handlePuzzlePlayerMove(move)
  });
}

function syncPuzzleSelectors() {
  const themeSel = document.getElementById('puzzleThemeSelect');
  const diffSel = document.getElementById('puzzleDiffSelect');
  if (themeSel.options.length === 0) {
    const patternGroupHtml = state.patternCourses.length > 0
      ? `<optgroup label="🏹 将杀模式合集">
          ${state.patternCourses.map((c) => `<option value="pattern:${c.key}">${escapeHtml(c.name)}（全部混合 · ${c.totalPuzzles}题）</option>`).join('')}
        </optgroup>`
      : '';
    const groupsHtml = state.courseGroups.map((grp) => {
      const items = state.themes.filter((t) => t.groupKey === grp.key);
      if (items.length === 0) return '';
      return `<optgroup label="${grp.icon} ${escapeHtml(grp.name)}">
        ${items.map((t) => `<option value="${t.key}">${escapeHtml(t.name)}（${t.count}题）</option>`).join('')}
      </optgroup>`;
    }).join('');
    themeSel.innerHTML = `<option value="all">全部专题随机混合</option>${patternGroupHtml}${groupsHtml}`;
  }
  if (diffSel.options.length === 0) {
    diffSel.innerHTML = state.difficulties
      .map((d) => `<option value="${d.key}">${escapeHtml(d.name)}</option>`)
      .join('');
  }
  themeSel.value = state.puzzleFilterTheme;
  diffSel.value = state.puzzleFilterDiff;

  document.getElementById('puzzleFilterCard').classList.toggle('hidden', state.puzzleMistakesMode);
  document.getElementById('mistakeModeBanner').classList.toggle('hidden', !state.puzzleMistakesMode);
  renderPatternSubCard();
}

function setPuzzleFeedback(text, style = 'info') {
  const el = document.getElementById('puzzleFeedback');
  el.textContent = text;
  el.className = `feedback-banner ${style}`;
}

function updateQueueBadge() {
  document.getElementById('puzzleQueueHint').textContent = `本地已预缓存：${state.puzzleQueue.length} 题（切题 0 延迟）`;
}

// 核心优化：一次向 NAS 批量预拉 10 道题（不到 3KB），保证在外走免费隧道也能 0 毫秒切题！
async function refillPuzzleQueue(forceReset = false) {
  if (state.puzzlePrefetching && !forceReset) return;
  if (forceReset) state.puzzleQueue = [];

  state.puzzlePrefetching = true;
  const excludeIds = [
    ...(state.puzzleData ? [state.puzzleData.id] : []),
    ...state.puzzleQueue.map((p) => p.id)
  ];

  const qs = new URLSearchParams({
    theme: state.puzzleFilterTheme,
    difficulty: state.puzzleFilterDiff,
    mistakes: state.puzzleMistakesMode ? '1' : '0',
    count: state.puzzleMistakesMode ? '6' : '10',
    exclude: excludeIds.join(',')
  });

  try {
    const res = await apiFetch(`/api/child/puzzle/batch?${qs.toString()}`);
    if (res.ok && Array.isArray(res.puzzles)) {
      const existingSet = new Set(state.puzzleQueue.map((x) => x.id));
      for (const p of res.puzzles) {
        if (!existingSet.has(p.id)) {
          state.puzzleQueue.push(p);
          existingSet.add(p.id);
        }
      }
      updateQueueBadge();
    }
  } catch {
    // 外出网络偶发抖动时静默容错
  } finally {
    state.puzzlePrefetching = false;
  }
}

async function loadNextPuzzleFromQueue(forceRefill = false) {
  ensurePuzzleBoard();
  syncPuzzleSelectors();

  if (forceRefill || state.puzzleQueue.length === 0) {
    setPuzzleFeedback('正在批量预拉精选真题...', 'info');
    await refillPuzzleQueue(forceRefill);
  }

  const nextPuzzle = state.puzzleQueue.shift();
  updateQueueBadge();

  // 当缓存队列余量 <= 3 题时，后台静默再补拉下一批 10 道，完全不打断孩子做题！
  if (state.puzzleQueue.length <= 3 && !state.puzzleMistakesMode) {
    refillPuzzleQueue(false);
  }

  document.getElementById('puzzleNextBtn').classList.add('hidden');
  document.getElementById('puzzleSkipBtn').classList.remove('hidden');

  if (!nextPuzzle) {
    state.puzzleData = null;
    setPuzzleFeedback(
      state.puzzleMistakesMode ? '太棒啦！错题本里的题目已经全部消灭干净！' : '当前分类暂时没有更多题目啦',
      'success'
    );
    return;
  }

  mountPuzzleOnBoard(nextPuzzle);
}

function mountPuzzleOnBoard(puzzle) {
  state.puzzleData = puzzle;
  state.puzzleChess = new Chess(puzzle.fen);
  state.puzzleStepIdx = 0;
  state.puzzleFailedOnce = false;
  state.puzzleUsedHint = false;
  state.puzzleHintLevel = 0;
  state.puzzleSolved = false;
  state.puzzleStartAt = Date.now();

  const probe = new Chess(puzzle.fen);
  const introUci = puzzle.moves[0];
  probe.move({ from: introUci.slice(0, 2), to: introUci.slice(2, 4), promotion: introUci[4] || undefined });
  const playerColor = probe.turn();

  state.puzzleBoard.setOrientation(playerColor);
  state.puzzleBoard.setInteractive(false);
  state.puzzleBoard.setLastMove(null);
  state.puzzleBoard.clearHint();
  state.puzzleBoard.render(state.puzzleChess);

  document.getElementById('puzzleRatingBadge').textContent = `${puzzle.themeName} · 难度 ${puzzle.rating}`;
  document.getElementById('puzzleTipBox').textContent = `💡 技巧小口诀：${puzzle.themeTip}`;

  if (puzzle.mistakeMeta) {
    const need = Math.max(1, puzzle.mistakeMeta.needStreak - puzzle.mistakeMeta.masteredStreak);
    document.getElementById('mistakeModeDesc').textContent = `这道错题再连续答对 ${need} 次就能彻底消灭它！`;
  }

  document.getElementById('puzzleTurnDot').className = `turn-dot ${playerColor}`;
  document.getElementById('puzzleTurnLabel').textContent = playerColor === 'w' ? '你执白棋 · 请找妙手' : '你执黑棋 · 请找妙手';

  setPuzzleFeedback('看清对手刚刚走了哪一步...', 'info');
  setTimeout(() => {
    if (!state.puzzleData || state.puzzleData.id !== puzzle.id) return;
    playOpponentIntroStep();
  }, 380);
}

function playOpponentIntroStep() {
  if (!state.puzzleData || !state.puzzleChess) return;
  const introUci = state.puzzleData.moves[0];
  const moveObj = state.puzzleChess.move({
    from: introUci.slice(0, 2),
    to: introUci.slice(2, 4),
    promotion: introUci[4] || undefined
  });
  state.puzzleStepIdx = 1;
  state.puzzleBoard.setLastMove(moveObj);
  state.puzzleBoard.setInteractive(true);
  state.puzzleBoard.render(state.puzzleChess);
  playMoveEffectSound(moveObj, state.puzzleChess);

  const colorText = state.puzzleChess.turn() === 'w' ? '白棋' : '黑棋';
  setPuzzleFeedback(`轮到你走${colorText}！请找出最厉害的一步（${state.puzzleData.themeName}）`, 'info');
}

function replayIntroStep() {
  if (!state.puzzleData) return;
  state.puzzleChess = new Chess(state.puzzleData.fen);
  state.puzzleStepIdx = 0;
  state.puzzleSolved = false;
  state.puzzleBoard.setLastMove(null);
  state.puzzleBoard.clearHint();
  state.puzzleBoard.setInteractive(false);
  state.puzzleBoard.render(state.puzzleChess);
  document.getElementById('puzzleNextBtn').classList.add('hidden');
  setTimeout(() => playOpponentIntroStep(), 320);
}

function handlePuzzlePlayerMove({ from, to, promotion }) {
  if (!state.puzzleData || !state.puzzleChess || state.puzzleSolved) return;
  const expectedUci = state.puzzleData.moves[state.puzzleStepIdx];
  const playedUci = `${from}${to}${promotion || ''}`;

  let accepted = playedUci === expectedUci;
  if (!accepted) {
    const testChess = new Chess(state.puzzleChess.fen());
    const testRes = testChess.move({ from, to, promotion });
    if (testRes && testChess.isCheckmate()) accepted = true;
  }

  if (!accepted) {
    playWrongSound();
    state.puzzleBoard.flashWrong(to);
    setPuzzleFeedback('哎呀，这步还不够有力，再仔细观察一下棋盘哦！', 'warn');

    if (!state.puzzleFailedOnce) {
      state.puzzleFailedOnce = true;
      const durationSec = Math.round((Date.now() - state.puzzleStartAt) / 1000);
      // 后台静默上报错误，不卡住界面
      apiFetch('/api/child/puzzle/attempt', {
        method: 'POST',
        body: JSON.stringify({
          puzzleId: state.puzzleData.id,
          theme: state.puzzleData.theme,
          rating: state.puzzleData.rating,
          isCorrect: false,
          usedHint: state.puzzleUsedHint,
          durationSec
        })
      }).then((res) => {
        if (res.chess) state.chess = res.chess;
        if (res.workspace) state.workspace = res.workspace;
        renderAllTopAndWorkbench();
      }).catch(() => {});
    }
    return;
  }

  const moveObj = state.puzzleChess.move({ from, to, promotion });
  state.puzzleStepIdx += 1;
  state.puzzleHintLevel = 0;
  state.puzzleBoard.clearHint();
  state.puzzleBoard.setLastMove(moveObj);
  state.puzzleBoard.render(state.puzzleChess);
  playMoveEffectSound(moveObj, state.puzzleChess);

  if (state.puzzleStepIdx >= state.puzzleData.moves.length || state.puzzleChess.isCheckmate()) {
    finishCurrentPuzzle();
    return;
  }

  state.puzzleBoard.setInteractive(false);
  setPuzzleFeedback('走得真棒！看看对手怎么应，继续乘胜追击！', 'success');

  setTimeout(() => {
    if (!state.puzzleData || state.puzzleSolved) return;
    const replyUci = state.puzzleData.moves[state.puzzleStepIdx];
    const replyObj = state.puzzleChess.move({
      from: replyUci.slice(0, 2),
      to: replyUci.slice(2, 4),
      promotion: replyUci[4] || undefined
    });
    state.puzzleStepIdx += 1;
    state.puzzleBoard.setLastMove(replyObj);
    state.puzzleBoard.setInteractive(true);
    state.puzzleBoard.render(state.puzzleChess);
    playMoveEffectSound(replyObj, state.puzzleChess);
    setPuzzleFeedback('好机会！再找出下一步最棒的招法！', 'info');
  }, 420);
}

function finishCurrentPuzzle() {
  state.puzzleSolved = true;
  state.puzzleBoard.setInteractive(false);
  playSuccessSound();

  // 立刻显示“下一题”按钮，不让孩子傻等网络返回！
  document.getElementById('puzzleNextBtn').classList.remove('hidden');
  document.getElementById('puzzleSkipBtn').classList.add('hidden');
  setPuzzleFeedback('🎉 解答正确！太聪明啦！', 'success');

  const durationSec = Math.round((Date.now() - state.puzzleStartAt) / 1000);
  const puzzleId = state.puzzleData.id;
  const theme = state.puzzleData.theme;
  const rating = state.puzzleData.rating;
  const usedHint = state.puzzleUsedHint || state.puzzleFailedOnce;

  // 后台异步上报，一旦触发“下棋 · 习题”打卡勋章立即弹窗庆贺 + 语音表扬！
  apiFetch('/api/child/puzzle/attempt', {
    method: 'POST',
    body: JSON.stringify({ puzzleId, theme, rating, isCorrect: true, usedHint, durationSec })
  }).then((res) => {
    if (res.patternCourses) state.patternCourses = res.patternCourses;
    if (res.themes) state.themes = res.themes;
    if (res.chess) state.chess = res.chess;
    if (res.workspace) state.workspace = res.workspace;
    renderAllTopAndWorkbench();

    if (res.mistakeMastered) {
      setPuzzleFeedback('🔥 太神啦！成功彻底消灭一道错题！', 'success');
      launchConfetti(false);
    }
    if (res.awardedCheckin) {
      enqueueCheckinCelebration(res.awardedCheckin);
    }
  }).catch(() => {});
}

function triggerPuzzleHint() {
  if (!state.puzzleData || !state.puzzleChess || state.puzzleSolved) return;
  const expectedUci = state.puzzleData.moves[state.puzzleStepIdx];
  if (!expectedUci) return;

  state.puzzleUsedHint = true;
  state.puzzleHintLevel += 1;
  const from = expectedUci.slice(0, 2);
  const to = expectedUci.slice(2, 4);

  if (state.puzzleHintLevel === 1) {
    state.puzzleBoard.setHint(from, null);
    setPuzzleFeedback(`💡 提示：试试看移动 ${describeUciMove(state.puzzleChess, expectedUci)} 这颗棋子！`, 'warn');
  } else {
    state.puzzleBoard.setHint(from, to);
    setPuzzleFeedback(`💡 答案提示：把 ${describeUciMove(state.puzzleChess, expectedUci)} 走到绿色高亮的 ${to} 格！`, 'warn');
  }
}

// ==================== 分级人机对弈（纯本地运算，0 延迟） ====================

function ensurePlayBoard() {
  if (state.playBoard) return;
  state.playBoard = new ChessBoardUI(document.getElementById('playBoardHost'), {
    orientation: 'w',
    interactive: true,
    getLegalMoves: (sq) => (state.playChess ? state.playChess.moves({ square: sq, verbose: true }) : []),
    canSelectPiece: (piece) => {
      if (!state.playChess || state.playFinished || state.playAiThinking) return false;
      return piece.color === state.playPlayerColor && state.playChess.turn() === state.playPlayerColor;
    },
    onMoveAttempt: (move) => handlePlayPlayerMove(move)
  });
}

function renderPlayModesAndLevels() {
  const modeContainer = document.getElementById('playModeCards');
  modeContainer.innerHTML = state.gameModes.map((m) => `
    <button type="button" class="mode-chip ${m.key === state.playMode ? 'active' : ''}" data-mode="${m.key}">
      <div class="mode-chip-title">${m.icon} ${escapeHtml(m.name)}</div>
      <div class="mode-chip-desc">${escapeHtml(m.desc)}</div>
    </button>
  `).join('');

  modeContainer.querySelectorAll('.mode-chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.playMode = btn.dataset.mode;
      const modeInfo = state.gameModes.find((x) => x.key === state.playMode);
      if (modeInfo && modeInfo.fen) state.playPlayerColor = modeInfo.recommendedColor || 'w';
      syncPlaySelectors();
      startNewAiGame();
    });
  });

  const aiSel = document.getElementById('playAiLevelSelect');
  if (aiSel.options.length === 0) {
    aiSel.innerHTML = state.aiLevels.map((lv) => `<option value="${lv.level}">${escapeHtml(lv.name)}</option>`).join('');
  }
  syncPlaySelectors();
}

function syncPlaySelectors() {
  document.querySelectorAll('#playModeCards .mode-chip').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === state.playMode);
  });
  document.getElementById('playAiLevelSelect').value = String(state.playAiLevel);
  document.getElementById('playColorSelect').value = state.playPlayerColor;
}

function setPlayFeedback(text, style = '') {
  const el = document.getElementById('playFeedback');
  el.textContent = text;
  el.className = `feedback-banner ${style}`;
}

function updatePlayStatusUI() {
  if (!state.playChess) return;
  const turn = state.playChess.turn();
  document.getElementById('playTurnDot').className = `turn-dot ${turn}`;
  const label = document.getElementById('playTurnLabel');
  if (state.playFinished) label.textContent = '本局已结束';
  else if (state.playAiThinking) label.textContent = '电脑伙伴思考中...';
  else if (turn === state.playPlayerColor) label.textContent = turn === 'w' ? '轮到你走白棋' : '轮到你走黑棋';
  else label.textContent = '轮到电脑走棋';

  const history = state.playChess.history();
  document.getElementById('playMovesCountBadge').textContent = `第 ${Math.ceil(history.length / 2)} 回合`;

  const logEl = document.getElementById('playMoveLog');
  if (history.length === 0) {
    logEl.textContent = '还没有走棋哦，点一颗己方棋子出发吧！';
  } else {
    const pairs = [];
    for (let i = 0; i < history.length; i += 2) {
      pairs.push(`${Math.floor(i / 2) + 1}. ${history[i]}${history[i + 1] ? `  ${history[i + 1]}` : ''}`);
    }
    logEl.textContent = pairs.join('   ');
    logEl.scrollTop = logEl.scrollHeight;
  }
}

function startNewAiGame() {
  ensurePlayBoard();
  const modeInfo = state.gameModes.find((m) => m.key === state.playMode) || state.gameModes[0];
  state.playInitialFen = modeInfo?.fen || '';
  state.playChess = state.playInitialFen ? new Chess(state.playInitialFen) : new Chess();
  state.playFinished = false;
  state.playAiThinking = false;
  state.playStartAt = Date.now();

  state.playBoard.setOrientation(state.playPlayerColor);
  state.playBoard.setLastMove(null);
  state.playBoard.clearHint();
  state.playBoard.setInteractive(true);
  state.playBoard.render(state.playChess);
  updatePlayStatusUI();

  const levelInfo = state.aiLevels.find((l) => l.level === state.playAiLevel);
  setPlayFeedback(`新对局开始！${modeInfo?.name || '标准对弈'} · 对手：${levelInfo?.name || '电脑'}`, 'info');

  if (state.playChess.turn() !== state.playPlayerColor) triggerAiMove();
}

function handlePlayPlayerMove({ from, to, promotion }) {
  if (!state.playChess || state.playFinished || state.playAiThinking) return;
  const moveObj = state.playChess.move({ from, to, promotion });
  if (!moveObj) return;

  state.playBoard.clearHint();
  state.playBoard.setLastMove(moveObj);
  state.playBoard.render(state.playChess);
  playMoveEffectSound(moveObj, state.playChess);
  updatePlayStatusUI();

  if (checkPlayGameOver()) return;
  triggerAiMove();
}

function triggerAiMove() {
  if (!state.playChess || state.playFinished) return;
  state.playAiThinking = true;
  state.playBoard.setInteractive(false);
  updatePlayStatusUI();

  setTimeout(() => {
    if (!state.playChess || state.playFinished) return;
    const aiMove = chooseAiMove(state.playChess.fen(), state.playAiLevel);
    state.playAiThinking = false;
    if (!aiMove) {
      checkPlayGameOver();
      return;
    }

    const res = state.playChess.move({ from: aiMove.from, to: aiMove.to, promotion: aiMove.promotion || 'q' });
    state.playBoard.setLastMove(res);
    state.playBoard.setInteractive(true);
    state.playBoard.render(state.playChess);
    playMoveEffectSound(res, state.playChess);

    if (state.playChess.inCheck() && !state.playChess.isCheckmate()) {
      setPlayFeedback('⚠️ 小心哦，电脑将军啦！快保护国王！', 'warn');
    } else {
      setPlayFeedback('电脑走好啦，轮到你出招！', 'info');
    }
    updatePlayStatusUI();
    checkPlayGameOver();
  }, 280);
}

function checkPlayGameOver() {
  if (!state.playChess || !state.playChess.isGameOver()) return false;
  state.playFinished = true;
  state.playBoard.setInteractive(false);
  updatePlayStatusUI();

  let result = 'draw';
  let title = '势均力敌，下成和棋！';
  if (state.playChess.isCheckmate()) {
    const loser = state.playChess.turn();
    if (loser !== state.playPlayerColor) {
      result = 'win';
      title = '🏆 太厉害啦！你将死了电脑！';
    } else {
      result = 'loss';
      title = '💪 勇敢下完整盘棋，下次一定赢回来！';
    }
  } else if (state.playChess.isStalemate()) {
    title = '😮 逼和啦！残局注意给对方留步或直接将军哦！';
  }

  setPlayFeedback(title, result === 'win' ? 'success' : result === 'loss' ? 'warn' : 'info');

  const durationSec = Math.round((Date.now() - state.playStartAt) / 1000);
  const movesCount = state.playChess.history().length;
  apiFetch('/api/child/game/save', {
    method: 'POST',
    body: JSON.stringify({
      mode: state.playMode,
      aiLevel: state.playAiLevel,
      playerColor: state.playPlayerColor,
      result,
      movesCount,
      durationSec,
      initialFen: state.playInitialFen,
      pgn: state.playChess.pgn()
    })
  }).then((res) => {
    if (res.chess) state.chess = res.chess;
    if (res.workspace) state.workspace = res.workspace;
    renderAllTopAndWorkbench();

    if (res.awardedCheckin) {
      enqueueCheckinCelebration(res.awardedCheckin);
    } else if (res.gameCheckinReason) {
      showToast(res.gameCheckinReason);
    }
  }).catch(() => {});

  return true;
}

function undoPlayStep() {
  if (!state.playChess || state.playAiThinking) return;
  if (state.playChess.history().length === 0) {
    showToast('还没开始走棋，不用悔棋哦');
    return;
  }
  state.playFinished = false;
  state.playBoard.clearHint();
  state.playBoard.setInteractive(true);
  if (state.playChess.turn() === state.playPlayerColor && state.playChess.history().length >= 2) {
    state.playChess.undo();
    state.playChess.undo();
  } else {
    state.playChess.undo();
  }
  const hist = state.playChess.history({ verbose: true });
  state.playBoard.setLastMove(hist[hist.length - 1] || null);
  state.playBoard.render(state.playChess);
  updatePlayStatusUI();
  setPlayFeedback('已经悔棋一步啦，重新想想更好的走法吧！', 'info');
}

function showPlayHint() {
  if (!state.playChess || state.playFinished || state.playAiThinking) return;
  if (state.playChess.turn() !== state.playPlayerColor) return;
  const best = getHintMove(state.playChess.fen());
  if (!best) return;
  state.playBoard.setHint(best.from, best.to);
  const pieceName = PIECE_CN_NAME[best.piece] || '棋子';
  setPlayFeedback(`💡 建议试试：把你的${pieceName}从 ${best.from} 走到 ${best.to}！`, 'warn');
}

// ==================== 错题本 ====================

async function loadMistakesList() {
  const container = document.getElementById('mistakesListContainer');
  container.innerHTML = '<div style="color:var(--text-sub); padding:10px 0;">正在读取错题本...</div>';
  try {
    const res = await apiFetch('/api/child/mistakes');
    document.getElementById('mistakesSummaryText').textContent =
      `当前待消灭 ${res.activeCount} 道题，历史已成功消灭 ${res.masteredCount} 道题！`;
    const btn = document.getElementById('startMistakesBtn');
    btn.disabled = res.activeCount === 0;
    btn.style.opacity = res.activeCount === 0 ? '0.5' : '1';

    if (res.activeCount === 0) {
      container.innerHTML = '<div style="text-align:center; padding:28px; color:var(--brand); font-weight:800;">🌟 太棒了，目前没有待消灭的错题！</div>';
      return;
    }

    container.innerHTML = res.items.map((it) => `
      <div class="list-row">
        <div>
          <div style="font-weight:800; font-size:15px;">🧩 ${escapeHtml(it.themeName)} · 难度 ${it.rating}</div>
          <div style="font-size:12px; color:var(--text-sub); margin-top:2px;">
            曾经错 ${it.wrongCount} 次 · 消灭进度：已连对 ${it.masteredStreak}/2 次
          </div>
        </div>
        <button type="button" class="btn btn-amber mistake-go-btn" style="padding:8px 12px; font-size:13px;">去消灭</button>
      </div>
    `).join('');

    container.querySelectorAll('.mistake-go-btn').forEach((b) => {
      b.addEventListener('click', startMistakePractice);
    });
  } catch (err) {
    container.innerHTML = `<div style="color:var(--coral);">读取失败：${escapeHtml(err.message)}</div>`;
  }
}

function startMistakePractice() {
  state.puzzleMistakesMode = true;
  state.puzzleQueue = [];
  switchChessView('puzzle');
  syncPuzzleSelectors();
  loadNextPuzzleFromQueue(true);
}

// ==================== 护眼计时心跳 ====================

function startTimerHeartbeatLoop() {
  const touchActive = () => { state.lastActiveAt = Date.now(); };
  ['pointerdown', 'keydown', 'touchstart'].forEach((evt) => {
    window.addEventListener(evt, touchActive, { passive: true });
  });

  setInterval(async () => {
    const isVisible = document.visibilityState === 'visible';
    const isResting = !document.getElementById('restModal').classList.contains('hidden');
    const recentlyActive = (Date.now() - state.lastActiveAt) < 90000;
    const isPracticingChess = state.module === 'chess' && (state.chessView === 'puzzle' || state.chessView === 'play' || state.chessView === 'drill');
    if (!isVisible || isResting || !recentlyActive || !isPracticingChess) return;

    try {
      const res = await apiFetch('/api/child/timer/heartbeat', {
        method: 'POST',
        body: JSON.stringify({ seconds: 15 })
      });
      if (res.timer && state.chess) {
        state.chess.timer = res.timer;
        renderTimerChip(res.timer);
      }
    } catch {
      // 忽略偶发抖动
    }
  }, 15000);
}

// ==================== 事件绑定与启动 ====================

function bindEvents() {
  document.getElementById('brandHomeBtn').addEventListener('click', () => switchModule('workbench'));
  document.getElementById('topBalanceChip').addEventListener('click', () => switchModule('wallet'));
  document.getElementById('walletBackHomeBtn').addEventListener('click', () => switchModule('workbench'));

  document.querySelectorAll('#topNav .nav-pill').forEach((btn) => {
    btn.addEventListener('click', () => switchModule(btn.dataset.module));
  });

  document.querySelectorAll('#chessSubNav .sub-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.chessView === 'puzzle') state.puzzleMistakesMode = false;
      switchChessView(btn.dataset.chessView);
    });
  });

  document.getElementById('quickPlayBtn').addEventListener('click', () => switchChessView('play'));
  document.getElementById('wbGoAllChessBtn').addEventListener('click', () => {
    switchModule('chess');
    switchChessView('overview');
  });
  document.getElementById('backToCourseDirBtn').addEventListener('click', () => switchChessView('overview'));

  // 首次触摸或点击时静默解锁浏览器真实人声播放通道
  window.addEventListener('pointerdown', unlockPraiseAudio, { once: true, passive: true });

  // 下棋提示音效与打卡鼓励语音独立开关
  document.getElementById('soundToggleBtn').addEventListener('click', async () => {
    const next = !(state.workspace?.soundEnabled ?? true);
    if (state.workspace) state.workspace.soundEnabled = next;
    setAudioConfig({ sound: next });
    document.getElementById('soundToggleBtn').textContent = next ? '🔊' : '🔇';
    showToast(next ? '已开启下棋提示音效' : '已关闭下棋提示音效');
    apiFetch('/api/child/audio', { method: 'POST', body: JSON.stringify({ soundEnabled: next }) }).catch(() => {});
  });

  document.getElementById('voiceToggleBtn').addEventListener('click', async () => {
    unlockPraiseAudio();
    const next = !(state.workspace?.voiceEnabled ?? true);
    if (state.workspace) state.workspace.voiceEnabled = next;
    setAudioConfig({ voice: next });
    document.getElementById('voiceToggleBtn').textContent = next ? '🗣️' : '🔕';
    showToast(next ? '已开启打卡鼓励语音' : '已静音打卡鼓励语音');
    if (next) {
      playPraiseVoice({
        audioUrl: '/audio/praise/voice_on.mp3',
        text: '鼓励语音已经打开啦，每次认真打卡完成，我都会在这里为你加油夸奖哦！',
        delayMs: 30
      });
    } else {
      stopPraiseVoice();
    }
    apiFetch('/api/child/audio', { method: 'POST', body: JSON.stringify({ voiceEnabled: next }) }).catch(() => {});
  });

  // 直接打卡确认弹窗
  document.getElementById('cancelCheckinBtn').addEventListener('click', () => {
    state.pendingCheckinItem = null;
    document.getElementById('confirmCheckinModal').classList.add('hidden');
  });
  document.getElementById('doCheckinBtn').addEventListener('click', submitDirectCheckin);

  // 勋章庆典弹窗重听与关闭（自动接力展示大满贯弹窗）
  document.getElementById('awardReplayVoiceBtn').addEventListener('click', () => {
    unlockPraiseAudio();
    const cur = state.currentAwardItem;
    if (!cur) return;
    playPraiseVoice({
      audioUrl: cur.voiceAudioUrl,
      text: cur.voiceText,
      delayMs: 0,
      force: true
    });
  });
  document.getElementById('awardCloseBtn').addEventListener('click', showNextAwardInQueue);

  // 棋子将杀闯关按钮
  document.getElementById('drillHintBtn').addEventListener('click', hintDrillStep);
  document.getElementById('drillUndoBtn').addEventListener('click', undoDrillStep);
  document.getElementById('drillShuffleBtn').addEventListener('click', () => startDrillStage(state.drillStageId, { forceRandom: true }));
  document.getElementById('drillRestartBtn').addEventListener('click', () => startDrillStage(state.drillStageId, { reuseSameFen: true }));
  document.getElementById('drillRandomToggle').addEventListener('change', (e) => {
    state.drillRandomMode = e.target.checked;
    startDrillStage(state.drillStageId);
  });
  document.getElementById('drillNextStageBtn').addEventListener('click', goNextDrillStage);
  document.getElementById('drillCourseSelect').addEventListener('change', (e) => {
    state.drillCourseKey = e.target.value;
    const course = state.drillCourses.find((c) => c.key === state.drillCourseKey);
    if (course && course.stages[0]) startDrillStage(course.stages[0].id);
  });

  // 象棋刷题按钮
  document.getElementById('puzzleHintBtn').addEventListener('click', triggerPuzzleHint);
  document.getElementById('puzzleReplayIntroBtn').addEventListener('click', replayIntroStep);
  document.getElementById('puzzleNextBtn').addEventListener('click', () => loadNextPuzzleFromQueue(false));
  document.getElementById('puzzleSkipBtn').addEventListener('click', () => loadNextPuzzleFromQueue(false));
  document.getElementById('exitMistakeModeBtn').addEventListener('click', () => {
    state.puzzleMistakesMode = false;
    state.puzzleQueue = [];
    syncPuzzleSelectors();
    loadNextPuzzleFromQueue(true);
  });

  document.getElementById('puzzleThemeSelect').addEventListener('change', (e) => {
    openPuzzleFilter(e.target.value);
  });

  document.getElementById('puzzleDiffSelect').addEventListener('change', (e) => {
    state.puzzleFilterDiff = e.target.value;
    state.puzzleQueue = [];
    loadNextPuzzleFromQueue(true);
  });

  // 象棋人机按钮
  document.getElementById('playHintBtn').addEventListener('click', showPlayHint);
  document.getElementById('playUndoBtn').addEventListener('click', undoPlayStep);
  document.getElementById('playRestartBtn').addEventListener('click', startNewAiGame);
  document.getElementById('playFlipBtn').addEventListener('click', () => {
    if (state.playBoard) state.playBoard.setOrientation(state.playBoard.orientation === 'w' ? 'b' : 'w');
  });
  document.getElementById('playAiLevelSelect').addEventListener('change', (e) => {
    state.playAiLevel = Number(e.target.value) || 1;
    startNewAiGame();
  });
  document.getElementById('playColorSelect').addEventListener('change', (e) => {
    state.playPlayerColor = e.target.value === 'b' ? 'b' : 'w';
    startNewAiGame();
  });

  document.getElementById('startMistakesBtn').addEventListener('click', startMistakePractice);

  // 护眼弹窗
  document.getElementById('restGoHomeBtn').addEventListener('click', () => {
    if (state.chess?.timer) state.restModalDismissedForLimit = state.chess.timer.limitSeconds;
    document.getElementById('restModal').classList.add('hidden');
    switchModule('workbench');
  });

  document.getElementById('confirmExtendBtn').addEventListener('click', async () => {
    const pwd = document.getElementById('extendPwdInput').value.trim();
    const minutes = Number(document.getElementById('extendMinsSelect').value) || 10;
    const errEl = document.getElementById('extendErrorText');
    errEl.textContent = '';
    if (!pwd) {
      errEl.textContent = '请输入家长密码';
      return;
    }
    try {
      const res = await apiFetch('/api/child/timer/extend', {
        method: 'POST',
        body: JSON.stringify({ password: pwd, minutes })
      });
      if (!res.ok) {
        errEl.textContent = res.error || '密码不对哦';
        return;
      }
      document.getElementById('extendPwdInput').value = '';
      document.getElementById('restModal').classList.add('hidden');
      if (state.chess && res.timer) {
        state.chess.timer = res.timer;
        renderTimerChip(res.timer);
      }
      showToast(res.message || `已延长 ${minutes} 分钟`);
    } catch (err) {
      errEl.textContent = err.message || '延时失败';
    }
  });
}

// ==================== PWA 服务工作线程与顶栏一键全屏 ====================

const FULLSCREEN_ENTER_SVG =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/></svg>';
const FULLSCREEN_EXIT_SVG =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v3a2 2 0 0 1-2 2H3"/><path d="M21 8h-3a2 2 0 0 1-2-2V3"/><path d="M3 16h3a2 2 0 0 1 2 2v3"/><path d="M16 21v-3a2 2 0 0 1 2-2h3"/></svg>';

function registerPwaServiceWorker() {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  if (!window.isSecureContext) return;
  const doRegister = () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
      // 忽略偶发注册失败，不影响正常页面使用
    });
  };
  if (document.readyState === 'complete') {
    doRegister();
  } else {
    window.addEventListener('load', doRegister, { once: true });
  }
}

function setupFullscreenToggle() {
  const btn = document.getElementById('fullscreenToggleBtn');
  if (!btn) return;

  const isStandaloneApp =
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    window.matchMedia?.('(display-mode: fullscreen)')?.matches ||
    window.navigator.standalone === true;

  const docEl = document.documentElement;
  const canFullscreen = Boolean(docEl.requestFullscreen || docEl.webkitRequestFullscreen);
  if (isStandaloneApp || !canFullscreen) {
    btn.classList.add('hidden');
    return;
  }

  const getFsEl = () => document.fullscreenElement || document.webkitFullscreenElement || null;
  const syncBtnState = () => {
    const active = Boolean(getFsEl());
    btn.innerHTML = active ? FULLSCREEN_EXIT_SVG : FULLSCREEN_ENTER_SVG;
    btn.title = active ? '退出全屏' : '全屏显示';
    btn.setAttribute('aria-label', btn.title);
    btn.classList.toggle('is-active', active);
  };

  btn.classList.remove('hidden');
  syncBtnState();

  btn.addEventListener('click', async () => {
    try {
      if (getFsEl()) {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (document.webkitExitFullscreen) await document.webkitExitFullscreen();
      } else {
        if (docEl.requestFullscreen) await docEl.requestFullscreen({ navigationUI: 'hide' });
        else if (docEl.webkitRequestFullscreen) await docEl.webkitRequestFullscreen();
      }
    } catch {
      showToast('当前浏览器暂不支持一键全屏，建议使用 Edge 安装为桌面应用');
    } finally {
      syncBtnState();
    }
  });

  document.addEventListener('fullscreenchange', syncBtnState);
  document.addEventListener('webkitfullscreenchange', syncBtnState);
}

async function init() {
  registerPwaServiceWorker();
  setupFullscreenToggle();
  bindEvents();
  try {
    const data = await apiFetch('/api/child/bootstrap');
    state.workspace = data.workspace;
    state.chess = data.chess;
    state.courseGroups = data.courseGroups || [];
    state.drillCourses = data.drillCourses || [];
    state.patternCourses = data.patternCourses || [];
    state.themes = data.themes || [];
    state.difficulties = data.difficulties || [];
    state.aiLevels = data.aiLevels || [];
    state.gameModes = data.gameModes || [];

    renderAllTopAndWorkbench();
    renderChessCourseDirectory();
    renderPlayModesAndLevels();
    startTimerHeartbeatLoop();
  } catch (err) {
    showToast(`加载工作台失败：${err.message}`);
  }
}

init();
