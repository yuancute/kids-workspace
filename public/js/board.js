// 专为安卓平板触控与手机回放设计的纯本地国际象棋交互棋盘组件

import { getPieceSvg } from './pieces.js';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

export class ChessBoardUI {
  constructor(containerEl, options = {}) {
    this.container = containerEl;
    this.orientation = options.orientation || 'w'; // w 白方在下 | b 黑方在下
    this.interactive = options.interactive !== false;
    this.onMoveAttempt = options.onMoveAttempt || null; // ({ from, to, promotion }) => boolean | Promise
    this.getLegalMoves = options.getLegalMoves || (() => []);
    this.canSelectPiece = options.canSelectPiece || (() => true);

    this.chess = null;
    this.selectedSquare = null;
    this.legalTargets = [];
    this.lastMove = null; // { from, to }
    this.hintFrom = null;
    this.hintTo = null;
    this.wrongSquare = null;

    this.dragState = null;
    this.pendingPromotion = null;

    this._initDom();
    this._bindEvents();
  }

  _initDom() {
    this.container.innerHTML = '';
    this.container.classList.add('chessboard-host');

    this.gridEl = document.createElement('div');
    this.gridEl.className = 'chessboard-grid';
    this.container.appendChild(this.gridEl);

    // 拖拽浮层棋子
    this.ghostEl = document.createElement('div');
    this.ghostEl.className = 'chess-drag-ghost hidden';
    document.body.appendChild(this.ghostEl);

    // 升变选择弹窗（覆盖在棋盘内）
    this.promoOverlay = document.createElement('div');
    this.promoOverlay.className = 'promo-overlay hidden';
    this.container.appendChild(this.promoOverlay);

    this.squareEls = new Map();
  }

  setInteractive(flag) {
    this.interactive = Boolean(flag);
    if (!this.interactive) {
      this.clearSelection();
    }
  }

  setOrientation(color) {
    this.orientation = color === 'b' ? 'b' : 'w';
    if (this.chess) this.render(this.chess);
  }

  setLastMove(move) {
    this.lastMove = move ? { from: move.from, to: move.to } : null;
  }

  setHint(from, to = null) {
    this.hintFrom = from || null;
    this.hintTo = to || null;
    if (this.chess) this.render(this.chess);
  }

  clearHint() {
    this.hintFrom = null;
    this.hintTo = null;
  }

  flashWrong(square) {
    this.wrongSquare = square;
    if (this.chess) this.render(this.chess);
    setTimeout(() => {
      if (this.wrongSquare === square) {
        this.wrongSquare = null;
        if (this.chess) this.render(this.chess);
      }
    }, 520);
  }

  clearSelection() {
    this.selectedSquare = null;
    this.legalTargets = [];
    if (this.chess) this.render(this.chess);
  }

  render(chess) {
    this.chess = chess;
    const files = this.orientation === 'w' ? FILES : [...FILES].reverse();
    const ranks = this.orientation === 'w' ? RANKS : [...RANKS].reverse();

    // 找到当前是否处于被将军状态的国王格子
    let checkKingSquare = null;
    if (chess && chess.inCheck()) {
      const turn = chess.turn();
      const board = chess.board();
      for (let r = 0; r < 8; r += 1) {
        for (let c = 0; c < 8; c += 1) {
          const cell = board[r][c];
          if (cell && cell.type === 'k' && cell.color === turn) {
            checkKingSquare = cell.square;
          }
        }
      }
    }

    const legalMap = new Map();
    for (const m of this.legalTargets) {
      legalMap.set(m.to, m);
    }

    const frag = document.createDocumentFragment();
    this.squareEls.clear();

    ranks.forEach((rank, rIdx) => {
      files.forEach((file, fIdx) => {
        const sq = `${file}${rank}`;
        const fileNum = FILES.indexOf(file);
        const rankNum = Number(rank);
        const isLight = (fileNum + rankNum) % 2 === 1;

        const sqEl = document.createElement('div');
        sqEl.className = `sq ${isLight ? 'sq-light' : 'sq-dark'}`;
        sqEl.dataset.square = sq;

        if (this.lastMove && (this.lastMove.from === sq || this.lastMove.to === sq)) {
          sqEl.classList.add('sq-last-move');
        }
        if (this.selectedSquare === sq) {
          sqEl.classList.add('sq-selected');
        }
        if (this.hintFrom === sq) {
          sqEl.classList.add('sq-hint-from');
        }
        if (this.hintTo === sq) {
          sqEl.classList.add('sq-hint-to');
        }
        if (this.wrongSquare === sq) {
          sqEl.classList.add('sq-wrong');
        }
        if (checkKingSquare === sq) {
          sqEl.classList.add('sq-check');
        }

        // 棋盘边沿坐标标记
        if (fIdx === 0) {
          const rankLabel = document.createElement('span');
          rankLabel.className = 'coord-rank';
          rankLabel.textContent = rank;
          sqEl.appendChild(rankLabel);
        }
        if (rIdx === 7) {
          const fileLabel = document.createElement('span');
          fileLabel.className = 'coord-file';
          fileLabel.textContent = file;
          sqEl.appendChild(fileLabel);
        }

        // 放置棋子
        const piece = chess ? chess.get(sq) : null;
        if (piece) {
          const pieceEl = document.createElement('div');
          pieceEl.className = 'chess-piece';
          pieceEl.innerHTML = getPieceSvg(piece.color, piece.type);
          sqEl.appendChild(pieceEl);
        }

        // 合法目标圆点或吃子圆环提示
        if (legalMap.has(sq)) {
          const dot = document.createElement('div');
          dot.className = piece ? 'legal-ring' : 'legal-dot';
          sqEl.appendChild(dot);
        }

        this.squareEls.set(sq, sqEl);
        frag.appendChild(sqEl);
      });
    });

    this.gridEl.innerHTML = '';
    this.gridEl.appendChild(frag);
  }

  _getSquareFromPoint(clientX, clientY) {
    const rect = this.gridEl.getBoundingClientRect();
    if (clientX < rect.left || clientX > rect.right || clientY < rect.top || clientY > rect.bottom) {
      return null;
    }
    const col = Math.min(7, Math.max(0, Math.floor(((clientX - rect.left) / rect.width) * 8)));
    const row = Math.min(7, Math.max(0, Math.floor(((clientY - rect.top) / rect.height) * 8)));
    const files = this.orientation === 'w' ? FILES : [...FILES].reverse();
    const ranks = this.orientation === 'w' ? RANKS : [...RANKS].reverse();
    return `${files[col]}${ranks[row]}`;
  }

  _bindEvents() {
    this.gridEl.addEventListener('pointerdown', (e) => {
      if (!this.interactive || !this.chess || this.pendingPromotion) return;
      if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;

      const sq = this._getSquareFromPoint(e.clientX, e.clientY);
      if (!sq) return;

      // 如果已经选中了某格，且当前点的是合法落点，直接完成走子
      if (this.selectedSquare && this.legalTargets.some((m) => m.to === sq)) {
        const fromSq = this.selectedSquare;
        this._attemptMove(fromSq, sq);
        return;
      }

      const piece = this.chess.get(sq);
      if (piece && piece.color === this.chess.turn() && this.canSelectPiece(piece, sq)) {
        e.preventDefault();
        this.selectedSquare = sq;
        this.legalTargets = this.getLegalMoves(sq);
        this.render(this.chess);

        // 准备支持平滑拖拽
        const sqEl = this.squareEls.get(sq);
        const sqRect = sqEl ? sqEl.getBoundingClientRect() : { width: 64, height: 64 };
        this.dragState = {
          pointerId: e.pointerId,
          fromSq: sq,
          piece,
          startX: e.clientX,
          startY: e.clientY,
          dragging: false,
          size: sqRect.width * 1.15
        };
        try {
          this.gridEl.setPointerCapture(e.pointerId);
        } catch {
          // 忽略部分旧浏览器的捕获异常
        }
      } else {
        this.clearSelection();
      }
    });

    this.gridEl.addEventListener('pointermove', (e) => {
      if (!this.dragState || e.pointerId !== this.dragState.pointerId) return;
      const dist = Math.hypot(e.clientX - this.dragState.startX, e.clientY - this.dragState.startY);
      if (!this.dragState.dragging && dist > 8) {
        this.dragState.dragging = true;
        this.ghostEl.innerHTML = getPieceSvg(this.dragState.piece.color, this.dragState.piece.type);
        this.ghostEl.style.width = `${this.dragState.size}px`;
        this.ghostEl.style.height = `${this.dragState.size}px`;
        this.ghostEl.classList.remove('hidden');
        const origPiece = this.squareEls.get(this.dragState.fromSq)?.querySelector('.chess-piece');
        if (origPiece) origPiece.style.opacity = '0.25';
      }
      if (this.dragState.dragging) {
        e.preventDefault();
        this.ghostEl.style.transform = `translate3d(${e.clientX - this.dragState.size / 2}px, ${e.clientY - this.dragState.size / 2}px, 0)`;
      }
    });

    const endDrag = (e) => {
      if (!this.dragState || e.pointerId !== this.dragState.pointerId) return;
      const state = this.dragState;
      this.dragState = null;
      this.ghostEl.classList.add('hidden');
      try {
        this.gridEl.releasePointerCapture(e.pointerId);
      } catch {
        // 忽略
      }

      if (state.dragging) {
        const dropSq = this._getSquareFromPoint(e.clientX, e.clientY);
        if (dropSq && dropSq !== state.fromSq && this.legalTargets.some((m) => m.to === dropSq)) {
          this._attemptMove(state.fromSq, dropSq);
        } else {
          // 拖回到原位或无效格，恢复显示但保持选中方便孩子继续点目标格
          this.render(this.chess);
        }
      }
    };

    this.gridEl.addEventListener('pointerup', endDrag);
    this.gridEl.addEventListener('pointercancel', endDrag);
  }

  _attemptMove(from, to) {
    const matchingMoves = this.legalTargets.filter((m) => m.from === from && m.to === to);
    if (matchingMoves.length === 0) {
      this.clearSelection();
      return;
    }

    const isPromotion = matchingMoves.some((m) => Boolean(m.promotion));
    if (isPromotion) {
      this._showPromotionPicker(from, to, this.chess.turn());
      return;
    }

    this.selectedSquare = null;
    this.legalTargets = [];
    if (this.onMoveAttempt) {
      this.onMoveAttempt({ from, to, promotion: undefined });
    }
  }

  _showPromotionPicker(from, to, color) {
    this.pendingPromotion = { from, to, color };
    const options = [
      { code: 'q', label: '皇后' },
      { code: 'r', label: '车' },
      { code: 'n', label: '马' },
      { code: 'b', label: '象' }
    ];

    this.promoOverlay.innerHTML = `
      <div class="promo-card">
        <div class="promo-title">小兵冲到底线啦！要变成哪颗棋子？</div>
        <div class="promo-choices">
          ${options.map((opt) => `
            <button type="button" class="promo-btn" data-promo="${opt.code}">
              <span class="promo-icon">${getPieceSvg(color, opt.code)}</span>
              <span class="promo-label">${opt.label}</span>
            </button>
          `).join('')}
        </div>
        <button type="button" class="promo-cancel">先取消</button>
      </div>
    `;
    this.promoOverlay.classList.remove('hidden');

    this.promoOverlay.querySelectorAll('.promo-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const promo = btn.dataset.promo;
        const pending = this.pendingPromotion;
        this.pendingPromotion = null;
        this.promoOverlay.classList.add('hidden');
        this.selectedSquare = null;
        this.legalTargets = [];
        if (pending && this.onMoveAttempt) {
          this.onMoveAttempt({ from: pending.from, to: pending.to, promotion: promo });
        }
      });
    });

    this.promoOverlay.querySelector('.promo-cancel')?.addEventListener('click', () => {
      this.pendingPromotion = null;
      this.promoOverlay.classList.add('hidden');
      this.clearSelection();
    });
  }

  destroy() {
    if (this.ghostEl && this.ghostEl.parentNode) {
      this.ghostEl.parentNode.removeChild(this.ghostEl);
    }
  }
}
