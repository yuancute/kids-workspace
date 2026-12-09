// 专为儿童调教的 1~5 级本地国际象棋陪练引擎（纯浏览器本地运行，零卡顿、带开局库与提示）

import { Chess } from '/vendor/chess.js';

const PIECE_VALUES = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };

// 位置价值表（白方视角，第 0 行为第 8 横线，第 7 行为第 1 横线）
const PST = {
  p: [
    [0, 0, 0, 0, 0, 0, 0, 0],
    [50, 50, 50, 50, 50, 50, 50, 50],
    [10, 10, 20, 30, 30, 20, 10, 10],
    [5, 5, 10, 26, 26, 10, 5, 5],
    [0, 0, 0, 22, 22, 0, 0, 0],
    [5, -5, -10, 0, 0, -10, -5, 5],
    [5, 10, 10, -20, -20, 10, 10, 5],
    [0, 0, 0, 0, 0, 0, 0, 0]
  ],
  n: [
    [-50, -40, -30, -30, -30, -30, -40, -50],
    [-40, -20, 0, 0, 0, 0, -20, -40],
    [-30, 0, 10, 15, 15, 10, 0, -30],
    [-30, 5, 15, 20, 20, 15, 5, -30],
    [-30, 0, 15, 20, 20, 15, 0, -30],
    [-30, 5, 10, 15, 15, 10, 5, -30],
    [-40, -20, 0, 5, 5, 0, -20, -40],
    [-50, -40, -30, -30, -30, -30, -40, -50]
  ],
  b: [
    [-20, -10, -10, -10, -10, -10, -10, -20],
    [-10, 0, 0, 0, 0, 0, 0, -10],
    [-10, 0, 5, 10, 10, 5, 0, -10],
    [-10, 5, 5, 10, 10, 5, 5, -10],
    [-10, 0, 10, 10, 10, 10, 0, -10],
    [-10, 10, 10, 10, 10, 10, 10, -10],
    [-10, 5, 0, 0, 0, 0, 5, -10],
    [-20, -10, -10, -10, -10, -10, -10, -20]
  ],
  r: [
    [0, 0, 0, 0, 0, 0, 0, 0],
    [5, 10, 10, 10, 10, 10, 10, 5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [-5, 0, 0, 0, 0, 0, 0, -5],
    [0, 0, 0, 5, 5, 0, 0, 0]
  ],
  q: [
    [-20, -10, -10, -5, -5, -10, -10, -20],
    [-10, 0, 0, 0, 0, 0, 0, -10],
    [-10, 0, 5, 5, 5, 5, 0, -10],
    [-5, 0, 5, 5, 5, 5, 0, -5],
    [0, 0, 5, 5, 5, 5, 0, -5],
    [-10, 5, 5, 5, 5, 5, 0, -10],
    [-10, 0, 5, 0, 0, 0, 0, -10],
    [-20, -10, -10, -5, -5, -10, -10, -20]
  ],
  k: [
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-30, -40, -40, -50, -50, -40, -40, -30],
    [-20, -30, -30, -40, -40, -30, -30, -20],
    [-10, -20, -20, -20, -20, -20, -20, -10],
    [20, 20, 0, 0, 0, 0, 20, 20],
    [20, 30, 10, 0, 0, 10, 30, 20]
  ],
  kEndgame: [
    [-50, -30, -30, -30, -30, -30, -30, -50],
    [-30, -10, 0, 0, 0, 0, -10, -30],
    [-30, 0, 15, 20, 20, 15, 0, -30],
    [-30, 0, 20, 30, 30, 20, 0, -30],
    [-30, 0, 20, 30, 30, 20, 0, -30],
    [-30, 0, 15, 20, 20, 15, 0, -30],
    [-30, -10, 0, 0, 0, 0, -10, -30],
    [-50, -30, -30, -30, -30, -30, -30, -50]
  ]
};

// 经典少儿教学开局库（涵盖四马开局、意大利开局、苏格兰开局等）
const OPENING_BOOK = {
  'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -': ['e2e4', 'd2d4', 'g1f3'],
  'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq -': ['e7e5', 'c7c5', 'e7e6'],
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq -': ['g1f3', 'b1c3', 'f1c4'],
  'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq -': ['b8c6', 'g8f6'],
  'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq -': ['b1c3', 'f1c4', 'f1b5', 'd2d4'],
  'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/2N2N2/PPPP1PPP/R1BQKB1R b KQkq -': ['g8f6', 'f8c5'],
  'r1bqkb1r/pppp1ppp/2n2n2/4p3/4P3/2N2N2/PPPP1PPP/R1BQKB1R w KQkq -': ['f1b5', 'f1c4', 'd2d4'],
  'r1bqkb1r/pppp1ppp/2n2n2/1B2p3/4P3/2N2N2/PPPP1PPP/R1BQK2R b KQkq -': ['f8b4', 'd7d6', 'a7a6'],
  'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq -': ['f8c5', 'g8f6'],
  'rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq -': ['d7d5', 'g8f6']
};

function getOpeningKey(fen) {
  return fen.split(' ').slice(0, 4).join(' ');
}

// 评估当前局面（正数有利于白方，负数有利于黑方）
function evaluateBoard(chess) {
  const board = chess.board();
  let materialWithoutKings = 0;
  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      const cell = board[r][c];
      if (cell && cell.type !== 'k') {
        materialWithoutKings += PIECE_VALUES[cell.type] || 0;
      }
    }
  }
  const isEndgame = materialWithoutKings <= 2200;

  let score = 0;
  let wKingPos = null;
  let bKingPos = null;

  for (let r = 0; r < 8; r += 1) {
    for (let c = 0; c < 8; c += 1) {
      const cell = board[r][c];
      if (!cell) continue;
      const base = PIECE_VALUES[cell.type] || 0;
      const table = cell.type === 'k' && isEndgame ? PST.kEndgame : PST[cell.type];
      const pstRow = cell.color === 'w' ? r : 7 - r;
      const posScore = table ? table[pstRow][c] : 0;

      if (cell.color === 'w') {
        score += base + posScore;
        if (cell.type === 'k') wKingPos = { r, c };
      } else {
        score -= base + posScore;
        if (cell.type === 'k') bKingPos = { r, c };
      }
    }
  }

  // 残局鼓励优势方国王靠近对方国王辅助将死（让双车/单后残局更合理）
  if (isEndgame && wKingPos && bKingPos && Math.abs(score) >= 350) {
    const dist = Math.abs(wKingPos.r - bKingPos.r) + Math.abs(wKingPos.c - bKingPos.c);
    if (score > 0) {
      score += (14 - dist) * 6;
    } else {
      score -= (14 - dist) * 6;
    }
  }

  return score;
}

// 走法排序：优先搜索吃大子、升变与将军步，大幅提升剪枝速度
function scoreMoveOrder(move) {
  let s = 0;
  if (move.captured) {
    s += 10 * (PIECE_VALUES[move.captured] || 100) - (PIECE_VALUES[move.piece] || 100);
  }
  if (move.promotion) {
    s += PIECE_VALUES[move.promotion] || 800;
  }
  if (move.san && move.san.includes('+')) {
    s += 60;
  }
  return s;
}

function quiescence(chess, alpha, beta, maximizing, qDepth) {
  const standPat = evaluateBoard(chess);
  if (qDepth <= 0) return standPat;

  if (maximizing) {
    if (standPat >= beta) return beta;
    if (standPat > alpha) alpha = standPat;
    const captures = chess.moves({ verbose: true })
      .filter((m) => m.captured || m.promotion)
      .sort((a, b) => scoreMoveOrder(b) - scoreMoveOrder(a));
    for (const move of captures) {
      chess.move(move);
      const val = quiescence(chess, alpha, beta, false, qDepth - 1);
      chess.undo();
      if (val >= beta) return beta;
      if (val > alpha) alpha = val;
    }
    return alpha;
  } else {
    if (standPat <= alpha) return alpha;
    if (standPat < beta) beta = standPat;
    const captures = chess.moves({ verbose: true })
      .filter((m) => m.captured || m.promotion)
      .sort((a, b) => scoreMoveOrder(b) - scoreMoveOrder(a));
    for (const move of captures) {
      chess.move(move);
      const val = quiescence(chess, alpha, beta, true, qDepth - 1);
      chess.undo();
      if (val <= alpha) return alpha;
      if (val < beta) beta = val;
    }
    return beta;
  }
}

function alphabeta(chess, depth, alpha, beta, maximizing, useQuiescence, ctx) {
  ctx.nodes += 1;
  if (chess.isCheckmate()) {
    return maximizing ? (-90000 - depth * 100) : (90000 + depth * 100);
  }
  if (chess.isDraw() || chess.isStalemate() || chess.isThreefoldRepetition()) {
    return 0;
  }
  if (depth === 0 || ctx.nodes >= ctx.maxNodes || Date.now() >= ctx.deadline) {
    return (useQuiescence && depth === 0 && ctx.nodes < ctx.maxNodes)
      ? quiescence(chess, alpha, beta, maximizing, 2)
      : evaluateBoard(chess);
  }

  const moves = chess.moves({ verbose: true }).sort((a, b) => scoreMoveOrder(b) - scoreMoveOrder(a));
  if (maximizing) {
    let best = -Infinity;
    for (const move of moves) {
      chess.move(move);
      const val = alphabeta(chess, depth - 1, alpha, beta, false, useQuiescence, ctx);
      chess.undo();
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const move of moves) {
      chess.move(move);
      const val = alphabeta(chess, depth - 1, alpha, beta, true, useQuiescence, ctx);
      chess.undo();
      if (val < best) best = val;
      if (best < beta) beta = best;
      if (beta <= alpha) break;
    }
    return best;
  }
}

// 为 1~5 级电脑选择走法（兼顾合理性与儿童陪练的温和体验）
export function chooseAiMove(fen, level = 1) {
  const chess = new Chess(fen);
  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) return null;
  if (moves.length === 1) return moves[0];

  const lv = Math.max(1, Math.min(5, Number(level) || 1));

  // 3级及以上使用经典开局库（2级有 50% 概率使用）
  if (lv >= 3 || (lv === 2 && Math.random() < 0.5)) {
    const bookMoves = OPENING_BOOK[getOpeningKey(fen)];
    if (bookMoves && bookMoves.length > 0) {
      const pick = bookMoves[Math.floor(Math.random() * bookMoves.length)];
      const found = moves.find((m) => `${m.from}${m.to}` === pick);
      if (found) return found;
    }
  }

  // 分级参数配置
  const configByLevel = {
    1: { depth: 1, useQ: false, noise: 170, topK: 5 },
    2: { depth: 2, useQ: false, noise: 95, topK: 3 },
    3: { depth: 2, useQ: true, noise: 45, topK: 2 },
    4: { depth: 3, useQ: false, noise: 20, topK: 1 },
    5: { depth: 3, useQ: true, noise: 5, topK: 1 }
  };
  const cfg = configByLevel[lv];
  const isWhiteTurn = chess.turn() === 'w';
  const ctx = {
    nodes: 0,
    maxNodes: lv >= 4 ? 12000 : 6000,
    deadline: Date.now() + (lv >= 4 ? 650 : 350)
  };

  const scoredMoves = moves
    .sort((a, b) => scoreMoveOrder(b) - scoreMoveOrder(a))
    .map((move) => {
      chess.move(move);
      const rawScore = alphabeta(chess, cfg.depth - 1, -100000, 100000, !isWhiteTurn, cfg.useQ, ctx);
      chess.undo();
      // 统一转换为对当前行棋方有利的分数
      const perspectiveScore = isWhiteTurn ? rawScore : -rawScore;
      const jitter = (Math.random() - 0.5) * 2 * cfg.noise;
      return { move, score: perspectiveScore, noisyScore: perspectiveScore + jitter };
    });

  // 如果存在直接一步杀，2级以上优先走杀棋；1级也大概率走杀棋
  scoredMoves.sort((a, b) => b.score - a.score);
  if (scoredMoves[0].score > 80000 && (lv >= 2 || Math.random() < 0.7)) {
    return scoredMoves[0].move;
  }

  scoredMoves.sort((a, b) => b.noisyScore - a.noisyScore);
  const poolSize = Math.min(cfg.topK, scoredMoves.length);
  const chosenIdx = lv <= 2 ? Math.floor(Math.random() * poolSize) : 0;
  return scoredMoves[chosenIdx].move;
}

// 为孩子在人机对弈中提供靠谱的“提示一步”建议（用较高思考深度计算）
export function getHintMove(fen) {
  return chooseAiMove(fen, 4);
}
