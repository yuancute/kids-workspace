// 棋子将杀 I / II / 马象将杀 随机错位残局生成器（兼容黑方防守棋子与教学固定关，基于 chess.js 严格校验）

import { Chess } from '/vendor/chess.js';

function chebyshevDist(a, b) {
  return Math.max(Math.abs(a.r - b.r), Math.abs(a.c - b.c));
}

function randInt(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function pieceAttacksSquare(type, from, target) {
  const dr = Math.abs(from.r - target.r);
  const dc = Math.abs(from.c - target.c);
  if (type === 'r') return dr === 0 || dc === 0;
  if (type === 'b') return dr === dc;
  if (type === 'q') return dr === 0 || dc === 0 || dr === dc;
  if (type === 'n') return (dr === 2 && dc === 1) || (dr === 1 && dc === 2);
  return false;
}

function buildFenFromBoard(grid) {
  const rows = [];
  for (let r = 0; r < 8; r += 1) {
    let empty = 0;
    let rowStr = '';
    for (let c = 0; c < 8; c += 1) {
      const ch = grid[r][c];
      if (!ch) {
        empty += 1;
      } else {
        if (empty > 0) {
          rowStr += String(empty);
          empty = 0;
        }
        rowStr += ch;
      }
    }
    if (empty > 0) rowStr += String(empty);
    rows.push(rowStr);
  }
  return `${rows.join('/')} w - - 0 1`;
}

// 为全部 17 关生成合法且安全的随机错位局面；带 fixedOnly 的教学阶梯关始终保留经典教学摆法
export function generateRandomDrillFen(stage) {
  if (!stage || stage.fixedOnly || !Array.isArray(stage.pieces) || stage.pieces.length === 0) {
    return stage?.fen || '8/8/8/4k3/8/8/R7/4K3 w - - 0 1';
  }

  const blackPieces = Array.isArray(stage.blackPieces) ? stage.blackPieces : [];

  for (let attempt = 0; attempt < 180; attempt += 1) {
    const grid = Array.from({ length: 8 }, () => Array(8).fill(null));
    const occupied = new Set();
    const keyOf = (p) => `${p.r},${p.c}`;

    // 1. 黑王随机放在棋盘中央 16 格
    const bK = { r: randInt(2, 5), c: randInt(2, 5) };
    grid[bK.r][bK.c] = 'k';
    occupied.add(keyOf(bK));

    // 2. 白王随机放在与黑王距离 >= 2 格的位置
    let wK = null;
    for (let kTry = 0; kTry < 40; kTry += 1) {
      const cand = { r: randInt(0, 7), c: randInt(0, 7) };
      if (!occupied.has(keyOf(cand)) && chebyshevDist(cand, bK) >= 2) {
        wK = cand;
        break;
      }
    }
    if (!wK) continue;
    grid[wK.r][wK.c] = 'K';
    occupied.add(keyOf(wK));

    // 3. 若有黑方防守棋子（如后对单象/单马/单车），先紧挨黑王周围安全落位且不攻击白王
    const placedBlack = [];
    let allBlackOk = true;
    for (const bpType of blackPieces) {
      let chosen = null;
      for (let bTry = 0; bTry < 50; bTry += 1) {
        const cand = { r: randInt(1, 6), c: randInt(1, 6) };
        if (occupied.has(keyOf(cand))) continue;
        // 尽量靠近黑王受黑王保护，同时远离白王且不将军白王
        if (chebyshevDist(cand, bK) > 2) continue;
        if (chebyshevDist(cand, wK) < 2) continue;
        if (pieceAttacksSquare(bpType, cand, wK)) continue;
        chosen = cand;
        break;
      }
      if (!chosen) {
        allBlackOk = false;
        break;
      }
      grid[chosen.r][chosen.c] = bpType.toLowerCase();
      occupied.add(keyOf(chosen));
      placedBlack.push({ type: bpType, pos: chosen });
    }
    if (!allBlackOk) continue;

    // 4. 摆放白方进攻棋子（不将军、离黑王 >= 2 格、不白白撞黑子枪口、满足错位或异色双象）
    const placedWhite = [];
    let allWhiteOk = true;
    let firstBishopParity = null;

    for (const pieceType of stage.pieces) {
      let chosen = null;
      for (let pTry = 0; pTry < 60; pTry += 1) {
        const cand = { r: randInt(0, 7), c: randInt(0, 7) };
        if (occupied.has(keyOf(cand))) continue;
        if (chebyshevDist(cand, bK) < 2) continue;
        if (pieceAttacksSquare(pieceType, cand, bK)) continue;
        if (placedBlack.some((bp) => pieceAttacksSquare(bp.type, bp.pos, cand))) continue;

        if (stage.staggered && placedWhite.length > 0) {
          if (placedWhite.some((p) => p.r === cand.r || p.c === cand.c)) continue;
        }
        if (stage.oppositeBishops && pieceType === 'b') {
          const parity = (cand.r + cand.c) % 2;
          if (firstBishopParity !== null && parity === firstBishopParity) continue;
        }

        chosen = cand;
        break;
      }
      if (!chosen) {
        allWhiteOk = false;
        break;
      }
      if (stage.oppositeBishops && pieceType === 'b' && firstBishopParity === null) {
        firstBishopParity = (chosen.r + chosen.c) % 2;
      }
      grid[chosen.r][chosen.c] = pieceType.toUpperCase();
      occupied.add(keyOf(chosen));
      placedWhite.push(chosen);
    }

    if (!allWhiteOk) continue;

    const fen = buildFenFromBoard(grid);
    try {
      const testWhite = new Chess(fen);
      if (testWhite.inCheck() || testWhite.isGameOver()) continue;
      const blackTurnFen = fen.replace(' w - - ', ' b - - ');
      const testBlack = new Chess(blackTurnFen);
      if (testBlack.inCheck() || testBlack.moves().length < 2) continue;
      return fen;
    } catch {
      continue;
    }
  }

  return stage.fen;
}
