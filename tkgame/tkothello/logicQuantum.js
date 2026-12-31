// 「シュレディンガー」モードのルールとCPU（市販の「シュレーディンガーに捧ぐリバーシ」の説明書のルール）。画面に触らないので Node でも動く
// マスの値: 0=空、1=黒コマ（表）、2=白コマ（表）、3=量子コマ、4=黒コマ（裏の灰）、5=白コマ（裏の灰）
// 置くコマの色は 1=黒、2=白、3=量子。黒の人（1）と白の人（2）で、コマは共通
(function (root) {
  const SIZE = 7;
  const GRAY = 3;
  const DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  // 見えている色
  const face = v => (v >= GRAY ? GRAY : v);
  // 裏返す。量子コマはどちらも灰
  const turnOver = v => [0, 4, 5, 3, 1, 2][v];
  const CORNERS = [0, SIZE - 1, SIZE * (SIZE - 1), SIZE * SIZE - 1];

  function createGame() {
    const board = Array(SIZE * SIZE).fill(0);
    const put = (r, c, v) => { board[r * SIZE + c] = v; };
    // 説明書の初期配置
    put(2, 3, 2); put(2, 4, 4);
    put(3, 2, 1); put(3, 3, 3); put(3, 4, 2);
    put(4, 2, 5); put(4, 3, 1);
    return { size: SIZE, board, stock: { 1: 23, 2: 23, 3: 7 }, turn: 1, over: false, winner: null, last: null, flipped: [], lastQuantum: 0, allGray: false };
  }

  function flips(board, i, color) {
    if (board[i]) return [];
    const out = [];
    const r = Math.floor(i / SIZE);
    const c = i % SIZE;
    for (const [dr, dc] of DIRS) {
      const line = [];
      let y = r + dr;
      let x = c + dc;
      while (y >= 0 && y < SIZE && x >= 0 && x < SIZE && board[y * SIZE + x] && face(board[y * SIZE + x]) !== color) {
        line.push(y * SIZE + x);
        y += dr;
        x += dc;
      }
      if (line.length && y >= 0 && y < SIZE && x >= 0 && x < SIZE && board[y * SIZE + x] && face(board[y * SIZE + x]) === color) out.push(...line);
    }
    return out;
  }

  function moves(s) {
    const out = [];
    for (const color of [1, 2, GRAY]) {
      if (!s.stock[color]) continue;
      for (let i = 0; i < s.board.length; i++) if (flips(s.board, i, color).length) out.push({ i, color });
    }
    return out;
  }

  const count = (board, color) => board.filter(v => v === color).length;

  function play(s, i, color) {
    const list = s.over || !s.stock[color] ? [] : flips(s.board, i, color);
    if (!list.length) return false;
    const board = s.board.slice();
    board[i] = color;
    for (const j of list) board[j] = turnOver(board[j]);
    s.board = board;
    s.stock = { ...s.stock, [color]: s.stock[color] - 1 };
    s.last = i;
    s.flipped = list;
    if (color === GRAY) s.lastQuantum = s.turn;
    // 全部が灰になったら、最後に量子コマを置いた人の負け
    if (board.every(v => !v || v >= GRAY)) {
      s.over = s.allGray = true;
      s.winner = 3 - s.lastQuantum;
      return true;
    }
    s.turn = 3 - s.turn;
    if (!moves(s).length) {
      s.over = true;
      const diff = count(board, 1) - count(board, 2);
      s.winner = diff > 0 ? 1 : diff < 0 ? 2 : 0;
    }
    return true;
  }

  function evaluate(s, color) {
    if (s.over) return s.winner === color ? 10000 : s.winner ? -10000 : 0;
    let score = (count(s.board, color) - count(s.board, 3 - color)) * 10;
    // 四隅のコマは、もう裏返らない
    for (const i of CORNERS) score += s.board[i] === color ? 30 : s.board[i] === 3 - color ? -30 : 0;
    return score;
  }

  function search(s, depth, alpha, beta) {
    // s.turn から見た点
    if (!depth || s.over) return evaluate(s, s.turn);
    let top = -Infinity;
    for (const m of moves(s)) {
      const v = value(s, m, depth, alpha, beta);
      if (v > top) top = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return top;
  }

  function value(s, m, depth, alpha, beta) {
    const next = { ...s };
    play(next, m.i, m.color);
    // 量子コマで全部灰になると、手番は変わらないまま終わる
    return next.turn === s.turn ? evaluate(next, s.turn) : -search(next, depth - 1, -beta, -alpha);
  }

  function cpuMove(s, level, rng = Math.random) {
    const list = moves(s);
    if (!list.length) return null;
    if (level === 'easy') return list[Math.floor(rng() * list.length)];
    const depth = level === 'hard' ? 3 : 1;
    let top = -Infinity;
    let picks = [];
    for (const m of list) {
      const v = value(s, m, depth, -Infinity, Infinity);
      if (v > top) {
        top = v;
        picks = [m];
      } else if (v === top) picks.push(m);
    }
    return picks[Math.floor(rng() * picks.length)];
  }

  const api = { SIZE, createGame, face, flips, moves, count, play, cpuMove };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Quantum = api;
})(this);
