// 家长手机全能管理端控制器（成长总览、打卡规则、补卡撤销、零花钱核销、棋局复盘与题库扩充）

import { Chess } from '/vendor/chess.js';
import { ChessBoardUI } from './board.js';
import { playPraiseVoice, unlockPraiseAudio } from './sound.js';

const PARENT_DEMO_CLIPS = [
  {
    audioUrl: '/audio/praise/awesome_1.mp3',
    text: '你真的太棒啦！今天的表现超级优秀，看到你这么认真、懂事又努力，大家都为你感到骄傲！'
  },
  {
    audioUrl: '/audio/praise/chess_puzzle_3.mp3',
    text: '哇，战术小大师上线啦！不管是纸上做题还是棋盘推演，你认真思考的样子都特别厉害，继续保持！'
  },
  {
    audioUrl: '/audio/praise/chores_1.mp3',
    text: '哇，你主动帮家里干活啦！这么勤劳懂事的小帮手，爸爸妈妈心里暖暖的，继续加油呀！'
  },
  {
    audioUrl: '/audio/praise/grand_slam_1.mp3',
    text: '哇塞，太了不起啦！本周所有的成长项目你全部都完成了，超级大满贯达成！你是自律又全能的超级小达人，为你欢呼！'
  }
];
let parentDemoClipIdx = 0;

const pState = {
  dashboard: null,
  planDraft: [],
  checkinItemsDraft: [],
  activeTab: 'overview',
  importPollTimer: null,

  replayBoard: null,
  replayFens: [],
  replayMoves: [],
  replayStep: 0
};

async function apiFetch(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  });
  const data = await res.json();
  if (res.status === 401) {
    showLoginScreen();
    throw new Error(data.error || '登录已过期，请重新登录');
  }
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
  toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
}

function showLoginScreen() {
  document.getElementById('loginSection').classList.remove('hidden');
  document.getElementById('dashboardSection').classList.add('hidden');
}

function showDashboardScreen() {
  document.getElementById('loginSection').classList.add('hidden');
  document.getElementById('dashboardSection').classList.remove('hidden');
}

function switchTab(tabName) {
  pState.activeTab = tabName;
  ['overview', 'checkins', 'wallet', 'chess', 'library'].forEach((t) => {
    document.getElementById(`tab-${t}`).classList.toggle('hidden', t !== tabName);
  });
  document.querySelectorAll('#parentTabs .parent-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });
}

// ==================== 数据加载与全量渲染 ====================

async function loadDashboard() {
  try {
    const data = await apiFetch('/api/parent/dashboard');
    if (!data.ok) {
      showToast(data.error || '读取失败');
      return;
    }
    pState.dashboard = data;
    pState.planDraft = structuredClone(data.settings.dailyPlan || []);
    pState.checkinItemsDraft = (data.checkinItemsAll || []).map((it) => ({
      ...it,
      rewardYuan: Number((it.rewardCents / 100).toFixed(2))
    }));

    document.getElementById('parentSubtitle').textContent =
      `${data.settings.childName} · 本周 ${data.workspace.week.weekRangeText}`;

    renderOverview(data);
    renderCheckinTab(data);
    renderWalletTab(data);
    renderChessTab(data);
    renderLibraryTab(data);

    if (data.library?.importStatus?.running) {
      startImportStatusPolling();
    }
  } catch (err) {
    showToast(err.message || '加载失败');
  }
}

function renderOverview(data) {
  const wb = data.workspace;
  const ch = data.chess;
  const gs = wb.grandSlam;

  document.getElementById('kpiGrid').innerHTML = `
    <div class="kpi-card">
      <div class="kpi-label">零花钱余额</div>
      <div class="kpi-value" style="color:var(--gold);">${formatYuan(wb.balanceCents)} <span style="font-size:13px; color:var(--text-sub);">元</span></div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">本周勋章 / 大满贯</div>
      <div class="kpi-value">${wb.weekTotalBadges} <span style="font-size:13px; color:var(--text-sub);">枚（${gs.achieved ? '已大满贯' : `${gs.metCount}/${gs.totalCount}`}）</span></div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">今日象棋答对 / 对局</div>
      <div class="kpi-value">${ch.todaySolved} <span style="font-size:13px; color:var(--text-sub);">题 · ${ch.todayGames} 盘</span></div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">象棋待消灭错题</div>
      <div class="kpi-value" style="color:${ch.activeMistakeCount > 0 ? 'var(--coral)' : 'var(--brand)'};">${ch.activeMistakeCount} <span style="font-size:13px; color:var(--text-sub);">道</span></div>
    </div>
  `;

  const trend = data.trend14Days || [];
  const maxBadges = Math.max(4, ...trend.map((d) => d.badgesCount));
  document.getElementById('badgeTrendChart').innerHTML = trend.map((d) => {
    const hPct = Math.max(4, Math.round((d.badgesCount / maxBadges) * 100));
    return `
      <div class="bar-col" title="${d.dateStr}：获得 ${d.badgesCount} 枚勋章">
        <div class="bar-val">${d.badgesCount > 0 ? d.badgesCount : ''}</div>
        <div class="bar-stick" style="height:${hPct}%;"></div>
        <div class="bar-date">${d.shortDate.slice(3)}日</div>
      </div>
    `;
  }).join('');

  const maxMins = Math.max(10, ...trend.map((d) => d.practiceMinutes));
  document.getElementById('chessTrendChart').innerHTML = trend.map((d) => {
    const hPct = Math.max(4, Math.round((d.practiceMinutes / maxMins) * 100));
    return `
      <div class="bar-col" title="${d.dateStr}：练棋 ${d.practiceMinutes} 分钟，答对 ${d.puzzlesSolved} 题">
        <div class="bar-val">${d.practiceMinutes > 0 ? d.practiceMinutes : ''}</div>
        <div class="bar-stick green" style="height:${hPct}%;"></div>
        <div class="bar-date">${d.shortDate.slice(3)}日</div>
      </div>
    `;
  }).join('');

  const mastery = [...(data.themeMastery || [])].sort((a, b) => {
    if (b.activeMistakes !== a.activeMistakes) return b.activeMistakes - a.activeMistakes;
    return (a.accuracy ?? -1) - (b.accuracy ?? -1);
  });

  document.getElementById('masteryList').innerHTML = mastery.map((m) => {
    const accText = m.attempted > 0
      ? `<span style="font-weight:800; color:${m.accuracy < 70 ? 'var(--coral)' : 'var(--brand)'};">答对率 ${m.accuracy}%（${m.attempted} 次）</span>`
      : '<span style="color:var(--text-sub);">暂未练习</span>';
    const mTag = m.activeMistakes > 0 ? `<span class="badge-count" style="margin-left:6px;">${m.activeMistakes} 错题</span>` : '';
    return `
      <div class="list-row">
        <div>
          <div style="font-weight:800; font-size:15px;">${m.icon} ${escapeHtml(m.name)} ${mTag}</div>
          <div style="font-size:12px; margin-top:2px;">${accText} · 库存 ${m.puzzleCount} 题</div>
        </div>
        <button type="button" class="btn btn-soft quick-add-plan-btn" data-theme="${m.key}" data-name="${escapeHtml(m.name)}" style="padding:7px 10px; font-size:12px;">
          + 加入计划
        </button>
      </div>
    `;
  }).join('');

  document.querySelectorAll('.quick-add-plan-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      pState.planDraft.push({
        id: `plan-${Date.now()}`,
        type: 'puzzle',
        theme: btn.dataset.theme,
        difficulty: 'beginner',
        title: `${btn.dataset.name}专项练习`,
        target: 5
      });
      renderPlanEditorList();
      switchTab('chess');
      showToast(`已将“${btn.dataset.name}”加入象棋计划草稿，记得点保存哦！`);
    });
  });
}

// ==================== 打卡规则、补卡与撤销 ====================

function renderCheckinTab(data) {
  document.getElementById('grandSlamYuanInput').value = formatYuan(data.settings.grandSlamRewardCents);
  document.getElementById('chessPuzzleThresholdInput').value = data.settings.chessPuzzleThreshold;
  document.getElementById('chessGameMinRoundsInput').value = data.settings.chessGameMinRounds;

  const editor = document.getElementById('checkinItemsEditor');
  const modeLabel = {
    direct: '手动打卡',
    auto_puzzle: '线上自动 + 纸质手动打卡',
    auto_game: '线上自动 + 线下手动打卡'
  };

  editor.innerHTML = pState.checkinItemsDraft.map((it, idx) => `
    <div class="plan-editor-item" data-idx="${idx}">
      <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
        <strong style="font-size:15px;">${it.icon} ${escapeHtml(it.name)} <span style="font-size:12px; color:var(--text-sub); font-weight:600;">（${modeLabel[it.mode] || it.mode}）</span></strong>
        <label style="display:inline-flex; align-items:center; gap:6px; font-size:13px; font-weight:700;">
          <input type="checkbox" class="ci-enabled" ${it.enabled ? 'checked' : ''} /> 启用
        </label>
      </div>
      <div class="control-row">
        <div class="form-field">
          <label>项目名称</label>
          <input type="text" class="input ci-name" value="${escapeHtml(it.name)}" />
        </div>
        <div class="form-field">
          <label>勋章称号</label>
          <input type="text" class="input ci-badge" value="${escapeHtml(it.badgeName)}" />
        </div>
        <div class="form-field" style="max-width:120px;">
          <label>每周大满贯目标</label>
          <input type="number" min="1" max="21" class="input ci-target" value="${it.weeklyTarget}" />
        </div>
        <div class="form-field" style="max-width:110px;">
          <label>每枚奖励(元)</label>
          <input type="number" step="0.5" min="0" max="50" class="input ci-yuan" value="${it.rewardYuan}" />
        </div>
      </div>
    </div>
  `).join('');

  editor.querySelectorAll('.plan-editor-item').forEach((card) => {
    const idx = Number(card.dataset.idx);
    const it = pState.checkinItemsDraft[idx];
    card.querySelector('.ci-enabled').addEventListener('change', (e) => { it.enabled = e.target.checked; });
    card.querySelector('.ci-name').addEventListener('input', (e) => { it.name = e.target.value; });
    card.querySelector('.ci-badge').addEventListener('input', (e) => { it.badgeName = e.target.value; });
    card.querySelector('.ci-target').addEventListener('input', (e) => { it.weeklyTarget = Number(e.target.value) || 1; });
    card.querySelector('.ci-yuan').addEventListener('input', (e) => { it.rewardYuan = Number(e.target.value) || 0; });
  });

  // 补卡下拉框与日期默认值
  const makeupSel = document.getElementById('makeupItemSelect');
  makeupSel.innerHTML = pState.checkinItemsDraft
    .map((it) => `<option value="${it.key}">${it.icon} ${escapeHtml(it.name)}</option>`)
    .join('');
  if (!document.getElementById('makeupDateInput').value) {
    document.getElementById('makeupDateInput').value = data.workspace.dateStr;
  }

  // 近期打卡记录（可一键撤销）
  const listEl = document.getElementById('recentCheckinsList');
  const recs = data.recentCheckins || [];
  if (recs.length === 0) {
    listEl.innerHTML = '<div style="color:var(--text-sub); padding:10px 0;">暂无打卡记录。</div>';
  } else {
    const srcText = { child: '自主打卡', auto_chess: '象棋达标', parent_makeup: '家长补卡' };
    listEl.innerHTML = recs.map((r) => {
      const revoked = Number(r.revoked) === 1;
      const t = new Date(r.created_at).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
      return `
        <div class="list-row" style="${revoked ? 'opacity:0.55; background:#faf7f2;' : ''}">
          <div>
            <div style="font-weight:800; font-size:14px;">
              ${r.icon || '🏅'} ${escapeHtml(r.item_name || r.item_key)} · +${formatYuan(r.reward_cents)} 元
              ${revoked ? '<span class="result-pill loss" style="margin-left:6px;">已撤销</span>' : ''}
            </div>
            <div style="font-size:12px; color:var(--text-sub); margin-top:2px;">
              ${r.date_str}（${t}）· ${srcText[r.source] || r.source}${r.note ? ` · ${escapeHtml(r.note)}` : ''}
            </div>
          </div>
          ${revoked ? '' : `<button type="button" class="btn btn-danger-soft revoke-rec-btn" data-id="${r.id}" style="padding:6px 10px; font-size:12px;">撤销</button>`}
        </div>
      `;
    }).join('');

    listEl.querySelectorAll('.revoke-rec-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('确定要撤销这条打卡记录吗？系统会自动扣回对应的 1 元零花钱。')) return;
        const res = await apiFetch('/api/parent/checkin/revoke', {
          method: 'POST',
          body: JSON.stringify({ recordId: Number(btn.dataset.id) })
        });
        if (res.ok) {
          showToast(res.grandSlamRevoked ? '已撤销打卡，并同步回退了本周大满贯奖金' : '已撤销打卡并扣回零花钱');
          await loadDashboard();
        } else {
          showToast(res.error || '撤销失败');
        }
      });
    });
  }
}

// ==================== 零花钱账本 ====================

function renderWalletTab(data) {
  document.getElementById('parentWalletBalance').textContent = `${formatYuan(data.workspace.balanceCents)} 元`;
  document.getElementById('parentWeekEarned').textContent = `本周新赚：+${formatYuan(data.workspace.weekEarnedCents)} 元`;

  const whEl = document.getElementById('parentWeeklyHistory');
  const weeks = data.weeklyHistory || [];
  if (weeks.length === 0) {
    whEl.innerHTML = '<div style="color:var(--text-sub); padding:8px 0;">暂无每周归档数据。</div>';
  } else {
    whEl.innerHTML = weeks.map((w) => `
      <div class="list-row" style="flex-direction:column; align-items:stretch;">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <strong>📅 ${escapeHtml(w.weekRangeText)} ${w.hasGrandSlam ? '<span class="result-pill win" style="margin-left:6px;">🏆 大满贯</span>' : ''}</strong>
          <span class="amount-pos">${w.totalBadges} 枚 · +${formatYuan(w.totalEarnedCents)} 元</span>
        </div>
        <div style="display:flex; gap:6px; flex-wrap:wrap; margin-top:6px;">
          ${w.breakdown.map((b) => `<span style="background:var(--bg-soft); padding:2px 8px; border-radius:999px; font-size:12px;">${b.icon} ${escapeHtml(b.name)} ×${b.count}</span>`).join('')}
        </div>
      </div>
    `).join('');
  }

  const ledEl = document.getElementById('parentWalletLedger');
  const led = data.walletLedger || [];
  if (led.length === 0) {
    ledEl.innerHTML = '<div style="color:var(--text-sub); padding:8px 0;">暂无收支流水。</div>';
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
}

// ==================== 象棋计划与复盘 ====================

function renderChessTab(data) {
  document.getElementById('childNameInput').value = data.settings.childName || '宝贝';
  document.getElementById('dailyMinutesInput').value = data.settings.dailyMinutes || 20;
  document.getElementById('newPwdInput').value = '';
  renderPlanEditorList();

  const container = document.getElementById('recentGamesList');
  const games = data.recentGames || [];
  const modeMap = Object.fromEntries((data.meta?.gameModes || []).map((m) => [m.key, m.name]));
  const drillStageNameMap = {};
  for (const c of (data.meta?.drillCourses || [])) {
    for (const s of (c.stages || [])) {
      drillStageNameMap[`drill:${s.id}`] = `${c.name} · ${s.name}`;
    }
  }
  const resultLabel = { win: '胜利', loss: '惜败', draw: '和棋', abandoned: '未完' };

  if (games.length === 0) {
    container.innerHTML = '<div style="color:var(--text-sub); padding:16px 0; text-align:center;">孩子还没有下完人机对局，下完后会自动存在这里供您复盘。</div>';
  } else {
    container.innerHTML = games.map((g) => {
      const t = new Date(g.created_at).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
      const modeName = drillStageNameMap[g.mode] || modeMap[g.mode] || g.mode;
      return `
        <div class="list-row">
          <div>
            <div style="font-weight:800; font-size:14px;">
              ${escapeHtml(modeName)} · 电脑 ${g.ai_level} 级
              <span class="result-pill ${g.result}" style="margin-left:6px;">${resultLabel[g.result] || g.result}</span>
            </div>
            <div style="font-size:12px; color:var(--text-sub); margin-top:3px;">
              ${t} · ${g.player_color === 'b' ? '执黑' : '执白'} · 共 ${Math.ceil((g.moves_count || 0) / 2)} 回合
            </div>
          </div>
          <button type="button" class="btn btn-primary replay-open-btn" data-id="${g.id}" style="padding:7px 12px; font-size:13px;">复盘</button>
        </div>
      `;
    }).join('');

    container.querySelectorAll('.replay-open-btn').forEach((btn) => {
      btn.addEventListener('click', () => openGameReplay(Number(btn.dataset.id)));
    });
  }
}

function renderPlanEditorList() {
  const meta = pState.dashboard?.meta || { courseGroups: [], drillCourses: [], patternCourses: [], themes: [], difficulties: [], aiLevels: [], gameModes: [] };
  const container = document.getElementById('planEditorList');
  if (pState.planDraft.length === 0) {
    container.innerHTML = '<div style="color:var(--text-sub); padding:10px 0;">暂无任务，点右上角添加。</div>';
    return;
  }

  container.innerHTML = pState.planDraft.map((item, idx) => {
    const patternOptions = (meta.patternCourses || []).length > 0
      ? `<optgroup label="🏹 将杀模式大课（混合刷）">
          ${(meta.patternCourses || []).map((c) => `<option value="pattern:${c.key}" ${item.theme === `pattern:${c.key}` ? 'selected' : ''}>${escapeHtml(c.name)}（全部套路混合）</option>`).join('')}
        </optgroup>`
      : '';
    const groupedThemes = (meta.courseGroups || []).map((grp) => {
      const list = (meta.themes || []).filter((t) => t.groupKey === grp.key);
      if (list.length === 0) return '';
      return `<optgroup label="${grp.icon} ${escapeHtml(grp.name)}">
        ${list.map((t) => `<option value="${t.key}" ${item.theme === t.key ? 'selected' : ''}>${escapeHtml(t.name)}</option>`).join('')}
      </optgroup>`;
    }).join('');
    const themeOptions = `<option value="all" ${item.theme === 'all' ? 'selected' : ''}>全部专题混合</option>${patternOptions}${groupedThemes}`;

    const drillOptions = [
      `<option value="any" ${item.stageId === 'any' ? 'selected' : ''}>任意棋子将杀关</option>`,
      ...(meta.drillCourses || []).map((c) => `
        <optgroup label="${c.icon} ${escapeHtml(c.name)}">
          ${(c.stages || []).map((s) => `<option value="${s.id}" ${item.stageId === s.id ? 'selected' : ''}>${escapeHtml(c.name)} · ${escapeHtml(s.name)}</option>`).join('')}
        </optgroup>
      `)
    ].join('');

    const diffOptions = meta.difficulties
      .map((d) => `<option value="${d.key}" ${item.difficulty === d.key ? 'selected' : ''}>${escapeHtml(d.name)}</option>`)
      .join('');
    const modeOptions = [
      '<option value="any">任意模式</option>',
      ...meta.gameModes.map((m) => `<option value="${m.key}" ${item.mode === m.key ? 'selected' : ''}>${escapeHtml(m.name)}</option>`)
    ].join('');
    const aiOptions = meta.aiLevels
      .map((l) => `<option value="${l.level}" ${Number(item.aiLevel || 1) === l.level ? 'selected' : ''}>${escapeHtml(l.name)}</option>`)
      .join('');

    const targetLabel = item.type === 'game' ? '目标盘数' : item.type === 'drill' ? '通关次数' : '目标题数';

    return `
      <div class="plan-editor-item" data-idx="${idx}">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <strong style="font-size:14px; color:var(--brand);">棋类任务 #${idx + 1}</strong>
          <div style="display:flex; gap:6px;">
            <button type="button" class="btn btn-soft plan-up" style="padding:4px 8px; font-size:12px;">上移</button>
            <button type="button" class="btn btn-danger-soft plan-del" style="padding:4px 8px; font-size:12px;">删除</button>
          </div>
        </div>
        <div class="control-row">
          <div class="form-field">
            <label>类型</label>
            <select class="select pe-type">
              <option value="puzzle" ${item.type === 'puzzle' ? 'selected' : ''}>🧩 专题无限刷题</option>
              <option value="drill" ${item.type === 'drill' ? 'selected' : ''}>👑 棋子将杀闯关</option>
              <option value="game" ${item.type === 'game' ? 'selected' : ''}>🤖 人机对弈</option>
              <option value="mistakes" ${item.type === 'mistakes' ? 'selected' : ''}>🔥 消灭错题</option>
            </select>
          </div>
          <div class="form-field">
            <label>显示标题</label>
            <input type="text" class="input pe-title" value="${escapeHtml(item.title)}" />
          </div>
          <div class="form-field" style="max-width:110px;">
            <label>${targetLabel}</label>
            <input type="number" class="input pe-target" min="1" max="50" value="${Number(item.target) || 1}" />
          </div>
        </div>
        ${item.type === 'puzzle' ? `
          <div class="control-row">
            <div class="form-field"><label>练习科目（对齐 Lichess）</label><select class="select pe-theme">${themeOptions}</select></div>
            <div class="form-field"><label>难度</label><select class="select pe-diff">${diffOptions}</select></div>
          </div>
        ` : ''}
        ${item.type === 'drill' ? `
          <div class="control-row">
            <div class="form-field"><label>指定残局将杀关卡</label><select class="select pe-stage">${drillOptions}</select></div>
          </div>
        ` : ''}
        ${item.type === 'game' ? `
          <div class="control-row">
            <div class="form-field"><label>模式</label><select class="select pe-mode">${modeOptions}</select></div>
            <div class="form-field"><label>电脑等级</label><select class="select pe-ailevel">${aiOptions}</select></div>
          </div>
        ` : ''}
      </div>
    `;
  }).join('');

  container.querySelectorAll('.plan-editor-item').forEach((card) => {
    const idx = Number(card.dataset.idx);
    const item = pState.planDraft[idx];
    card.querySelector('.pe-type').addEventListener('change', (e) => {
      item.type = e.target.value;
      if (item.type === 'drill') {
        item.stageId = item.stageId || 'two_rooks_mate';
        item.title = '棋子将杀 I：双车杀王';
        item.target = 1;
      } else if (item.type === 'game') {
        item.title = '和电脑下一盘棋';
        item.target = 1;
      } else if (item.type === 'mistakes') {
        item.title = '消灭错题本';
        item.target = 3;
      } else {
        item.theme = item.theme || 'mateIn1';
        item.title = '一步杀专项练习';
        item.target = 5;
      }
      renderPlanEditorList();
    });
    card.querySelector('.pe-title').addEventListener('input', (e) => { item.title = e.target.value; });
    card.querySelector('.pe-target').addEventListener('input', (e) => { item.target = Number(e.target.value) || 1; });
    card.querySelector('.pe-theme')?.addEventListener('change', (e) => {
      item.theme = e.target.value;
      if (item.theme.startsWith('pattern:')) {
        const key = item.theme.slice('pattern:'.length);
        const pc = (meta.patternCourses || []).find((c) => c.key === key);
        if (pc) {
          item.title = `${pc.name}混合练习`;
          card.querySelector('.pe-title').value = item.title;
        }
        return;
      }
      const found = (meta.themes || []).find((t) => t.key === item.theme);
      if (found) {
        item.title = `${found.name}练习`;
        card.querySelector('.pe-title').value = item.title;
      }
    });
    card.querySelector('.pe-stage')?.addEventListener('change', (e) => {
      item.stageId = e.target.value;
      for (const c of (meta.drillCourses || [])) {
        const s = (c.stages || []).find((x) => x.id === item.stageId);
        if (s) {
          item.title = `${c.name}：${s.name}`;
          card.querySelector('.pe-title').value = item.title;
          break;
        }
      }
    });
    card.querySelector('.pe-diff')?.addEventListener('change', (e) => { item.difficulty = e.target.value; });
    card.querySelector('.pe-mode')?.addEventListener('change', (e) => { item.mode = e.target.value; });
    card.querySelector('.pe-ailevel')?.addEventListener('change', (e) => { item.aiLevel = Number(e.target.value) || 1; });
    card.querySelector('.plan-up').addEventListener('click', () => {
      if (idx === 0) return;
      [pState.planDraft[idx - 1], pState.planDraft[idx]] = [pState.planDraft[idx], pState.planDraft[idx - 1]];
      renderPlanEditorList();
    });
    card.querySelector('.plan-del').addEventListener('click', () => {
      pState.planDraft.splice(idx, 1);
      renderPlanEditorList();
    });
  });
}

async function openGameReplay(gameId) {
  try {
    const res = await apiFetch(`/api/parent/game/${gameId}`);
    if (!res.ok || !res.game) return;
    const g = res.game;
    const chess = g.initial_fen ? new Chess(g.initial_fen) : new Chess();
    if (g.pgn) {
      try { chess.loadPgn(g.pgn); } catch {}
    }
    const hist = chess.history({ verbose: true });
    const walker = g.initial_fen ? new Chess(g.initial_fen) : new Chess();
    const fens = [walker.fen()];
    const moves = [null];
    for (const m of hist) {
      walker.move(m);
      fens.push(walker.fen());
      moves.push({ from: m.from, to: m.to, san: m.san });
    }
    pState.replayFens = fens;
    pState.replayMoves = moves;
    pState.replayStep = 0;

    document.getElementById('replayModalTitle').textContent = `复盘：${g.date_str}（电脑 ${g.ai_level} 级）`;
    document.getElementById('replayModal').classList.remove('hidden');

    if (!pState.replayBoard) {
      pState.replayBoard = new ChessBoardUI(document.getElementById('replayBoardHost'), {
        orientation: g.player_color === 'b' ? 'b' : 'w',
        interactive: false
      });
    } else {
      pState.replayBoard.setOrientation(g.player_color === 'b' ? 'b' : 'w');
    }
    renderReplayStep();
  } catch (err) {
    showToast(err.message || '打开复盘失败');
  }
}

function renderReplayStep() {
  if (!pState.replayBoard || pState.replayFens.length === 0) return;
  const idx = pState.replayStep;
  const chess = new Chess(pState.replayFens[idx]);
  pState.replayBoard.setLastMove(pState.replayMoves[idx]);
  pState.replayBoard.render(chess);
  const total = pState.replayFens.length - 1;
  document.getElementById('replayStepText').textContent =
    idx === 0 ? `初始局面（共 ${total} 步）` : `第 ${idx} / ${total} 步：${pState.replayMoves[idx]?.san || ''}`;
}

// ==================== 题库管理 ====================

function renderLibraryTab(data) {
  const lib = data.library;
  document.getElementById('libraryKpiGrid').innerHTML = `
    <div class="kpi-card">
      <div class="kpi-label">NAS 总题库量</div>
      <div class="kpi-value">${lib.totalPuzzles} <span style="font-size:14px; color:var(--text-sub);">道</span></div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">已练独立题数</div>
      <div class="kpi-value">${lib.practicedUnique} <span style="font-size:14px; color:var(--text-sub);">道</span></div>
    </div>
  `;
  updateImportBanner(lib.importStatus);
  renderImportFilesList(lib.importFiles || []);
}

function updateImportBanner(st) {
  if (!st) return;
  const banner = document.getElementById('importStatusBanner');
  banner.textContent = st.message || '尚未执行导入任务';
  banner.className = `feedback-banner ${st.error ? 'error' : st.running ? 'warn' : st.imported > 0 ? 'success' : 'info'}`;
}

function renderImportFilesList(files) {
  const container = document.getElementById('importFilesList');
  if (files.length === 0) {
    container.innerHTML = '<div style="color:var(--text-sub); font-size:13px; padding:8px 0;">data/imports 目录里暂时没有题库文件。</div>';
    return;
  }
  container.innerHTML = files.map((f) => `
    <div class="list-row">
      <div>
        <div style="font-weight:800; font-size:14px;">📄 ${escapeHtml(f.name)}</div>
        <div style="font-size:12px; color:var(--text-sub);">大小：${escapeHtml(f.sizeText)}</div>
      </div>
      <button type="button" class="btn btn-primary local-import-btn" data-file="${escapeHtml(f.name)}" style="padding:7px 12px; font-size:13px;">导入此文件</button>
    </div>
  `).join('');

  container.querySelectorAll('.local-import-btn').forEach((btn) => {
    btn.addEventListener('click', () => startImport('local', btn.dataset.file));
  });
}

async function startImport(mode, fileName = '') {
  const res = await apiFetch('/api/parent/imports/start', {
    method: 'POST',
    body: JSON.stringify({
      mode,
      fileName,
      maxCount: Number(document.getElementById('impMaxCount').value) || 2000,
      minRating: Number(document.getElementById('impMinRating').value) || 400,
      maxRating: Number(document.getElementById('impMaxRating').value) || 1500,
      minPopularity: 85
    })
  });
  if (!res.ok) {
    showToast(res.error || '启动失败');
    return;
  }
  updateImportBanner(res.status);
  showToast('已启动后台流式导入...');
  startImportStatusPolling();
}

function startImportStatusPolling() {
  clearInterval(pState.importPollTimer);
  pState.importPollTimer = setInterval(async () => {
    try {
      const res = await apiFetch('/api/parent/imports/status');
      updateImportBanner(res.status);
      if (!res.status?.running) {
        clearInterval(pState.importPollTimer);
        await loadDashboard();
        showToast(res.status?.error ? '导入中断' : '题库导入完成！');
      }
    } catch {
      clearInterval(pState.importPollTimer);
    }
  }, 1500);
}

// ==================== 事件绑定与启动 ====================

function bindEvents() {
  document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const pwd = document.getElementById('loginPwdInput').value.trim();
    const errEl = document.getElementById('loginError');
    errEl.textContent = '';
    try {
      const res = await fetch('/api/parent/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: pwd })
      });
      const data = await res.json();
      if (!data.ok) {
        errEl.textContent = data.error || '密码不正确';
        return;
      }
      document.getElementById('loginPwdInput').value = '';
      showDashboardScreen();
      await loadDashboard();
    } catch {
      errEl.textContent = '连接服务器失败';
    }
  });

  document.getElementById('logoutBtn').addEventListener('click', async () => {
    await fetch('/api/parent/logout', { method: 'POST' });
    showLoginScreen();
    showToast('已退出家长端');
  });

  document.querySelectorAll('#parentTabs .parent-tab').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  document.getElementById('refreshDashBtn').addEventListener('click', loadDashboard);

  // 试听真实人声鼓励语音（无电子音效，轮流试听多条真实鼓励语）
  document.getElementById('testVoiceBtn').addEventListener('click', () => {
    unlockPraiseAudio();
    const clip = PARENT_DEMO_CLIPS[parentDemoClipIdx % PARENT_DEMO_CLIPS.length];
    parentDemoClipIdx += 1;
    playPraiseVoice({
      audioUrl: clip.audioUrl,
      text: clip.text,
      delayMs: 0,
      force: true
    });
    showToast(`正在播报鼓励语音：“${clip.text.slice(0, 22)}...”`);
  });

  // 保存大满贯与下棋自动打卡规则
  document.getElementById('saveGlobalRulesBtn').addEventListener('click', async () => {
    const res = await apiFetch('/api/parent/settings', {
      method: 'PUT',
      body: JSON.stringify({
        grandSlamRewardYuan: Number(document.getElementById('grandSlamYuanInput').value),
        chessPuzzleThreshold: Number(document.getElementById('chessPuzzleThresholdInput').value),
        chessGameMinRounds: Number(document.getElementById('chessGameMinRoundsInput').value)
      })
    });
    if (res.ok) {
      showToast('大满贯与下棋打卡规则已保存！');
      await loadDashboard();
    }
  });

  // 保存打卡项目配置
  document.getElementById('saveCheckinItemsBtn').addEventListener('click', async () => {
    const res = await apiFetch('/api/parent/checkin-items', {
      method: 'PUT',
      body: JSON.stringify({ items: pState.checkinItemsDraft })
    });
    if (res.ok) {
      showToast('打卡项目规则已生效！');
      await loadDashboard();
    } else {
      showToast(res.error || '保存失败');
    }
  });

  // 补卡
  document.getElementById('doMakeupBtn').addEventListener('click', async () => {
    const itemKey = document.getElementById('makeupItemSelect').value;
    const dateStr = document.getElementById('makeupDateInput').value;
    const note = document.getElementById('makeupNoteInput').value.trim();
    const res = await apiFetch('/api/parent/checkin/makeup', {
      method: 'POST',
      body: JSON.stringify({ itemKey, dateStr, note })
    });
    if (res.ok) {
      document.getElementById('makeupNoteInput').value = '';
      showToast(res.awarded?.grandSlamAchievedNow ? '补卡成功，并且触发本周大满贯奖励 +2 元！' : '补卡成功，已发勋章 +1 元！');
      await loadDashboard();
    } else {
      showToast(res.error || '补卡失败');
    }
  });

  // 零花钱核销或特别奖励
  document.getElementById('submitWalletActionBtn').addEventListener('click', async () => {
    const direction = document.getElementById('walletActionType').value === 'bonus' ? 'bonus' : 'redeem';
    const amountYuan = Number(document.getElementById('walletAmountInput').value);
    const title = document.getElementById('walletTitleInput').value.trim();
    const res = await apiFetch('/api/parent/wallet/redeem', {
      method: 'POST',
      body: JSON.stringify({ direction, amountYuan, title })
    });
    if (res.ok) {
      document.getElementById('walletAmountInput').value = '';
      document.getElementById('walletTitleInput').value = '';
      showToast(res.message || '记账成功');
      await loadDashboard();
    } else {
      showToast(res.error || '记账失败');
    }
  });

  // 象棋基础设置与计划
  document.getElementById('addPlanItemBtn').addEventListener('click', () => {
    pState.planDraft.push({
      id: `plan-${Date.now()}`,
      type: 'puzzle',
      theme: 'mateIn1',
      difficulty: 'beginner',
      title: '一步杀巩固',
      target: 5
    });
    renderPlanEditorList();
  });

  document.getElementById('addExtra10Btn').addEventListener('click', async () => {
    const res = await apiFetch('/api/parent/settings', {
      method: 'PUT',
      body: JSON.stringify({ addExtraMinutes: 10 })
    });
    if (res.ok) {
      showToast('已为今日练棋延时 +10 分钟');
      await loadDashboard();
    }
  });

  document.getElementById('saveChessSettingsBtn').addEventListener('click', async () => {
    const newPassword = document.getElementById('newPwdInput').value.trim();
    if (newPassword && newPassword.length < 4) {
      showToast('新密码至少需要 4 位');
      return;
    }
    const res = await apiFetch('/api/parent/settings', {
      method: 'PUT',
      body: JSON.stringify({
        childName: document.getElementById('childNameInput').value.trim(),
        dailyMinutes: Number(document.getElementById('dailyMinutesInput').value) || 20,
        dailyPlan: pState.planDraft,
        newPassword: newPassword || undefined
      })
    });
    if (res.ok) {
      showToast('设置与象棋计划已保存！');
      await loadDashboard();
    }
  });

  // 复盘控制
  document.getElementById('closeReplayBtn').addEventListener('click', () => document.getElementById('replayModal').classList.add('hidden'));
  document.getElementById('replayFirstBtn').addEventListener('click', () => { pState.replayStep = 0; renderReplayStep(); });
  document.getElementById('replayPrevBtn').addEventListener('click', () => { pState.replayStep = Math.max(0, pState.replayStep - 1); renderReplayStep(); });
  document.getElementById('replayNextBtn').addEventListener('click', () => { pState.replayStep = Math.min(pState.replayFens.length - 1, pState.replayStep + 1); renderReplayStep(); });
  document.getElementById('replayLastBtn').addEventListener('click', () => { pState.replayStep = Math.max(0, pState.replayFens.length - 1); renderReplayStep(); });
  document.getElementById('replayFlipBtn').addEventListener('click', () => {
    if (pState.replayBoard) pState.replayBoard.setOrientation(pState.replayBoard.orientation === 'w' ? 'b' : 'w');
  });

  // 题库管理
  document.getElementById('startOnlineImportBtn').addEventListener('click', () => startImport('online'));
  document.getElementById('refreshImportFilesBtn').addEventListener('click', async () => {
    const res = await apiFetch('/api/parent/imports/files');
    if (res.ok) {
      renderImportFilesList(res.files || []);
      showToast(`已扫描目录，发现 ${(res.files || []).length} 个题库文件`);
    }
  });

  document.getElementById('uploadCsvBtn').addEventListener('click', async () => {
    const fileInput = document.getElementById('csvUploadInput');
    const file = fileInput.files?.[0];
    if (!file) { showToast('请先选择表格文件'); return; }
    if (file.size > 14 * 1024 * 1024) { showToast('文件超过 14MB，请放到 data/imports 目录后用方式二流式导入'); return; }
    const content = await file.text();
    showToast('正在上传校验并入库...');
    const res = await apiFetch('/api/parent/imports/upload', {
      method: 'POST',
      body: JSON.stringify({
        fileName: file.name,
        content,
        maxCount: Number(document.getElementById('impMaxCount').value) || 2000,
        minRating: Number(document.getElementById('impMinRating').value) || 400,
        maxRating: Number(document.getElementById('impMaxRating').value) || 1500
      })
    });
    if (res.ok) {
      showToast('上传入库成功！');
      fileInput.value = '';
      await loadDashboard();
    } else {
      showToast(res.error || '导入失败');
    }
  });
}

async function init() {
  bindEvents();
  try {
    const res = await fetch('/api/parent/session');
    const data = await res.json();
    if (data.authenticated) {
      showDashboardScreen();
      await loadDashboard();
    } else {
      showLoginScreen();
    }
  } catch {
    showLoginScreen();
  }
}

init();
