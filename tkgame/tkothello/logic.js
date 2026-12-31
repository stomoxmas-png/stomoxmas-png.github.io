// オセロのルールとCPU。画面に触らないので Node でも動く
// 盤は 大きさ×大きさ の配列（0=空、1=黒、2=白）。黒が先
(function (root) {
  const DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  const SIZES = [8, 10];
  // 盤の大きさは、配列の長さから
  const side = board => Math.sqrt(board.length);
  // 場所の良さ。角は高く、角のとなりは低い。端（0）と、その内側（1…）の組で決める
  function weights(size) {
    const near = v => Math.min(v, size - 1 - v);
    return Array.from({ length: size * size }, (_, i) => {
      const [a, b] = [near(Math.floor(i / size)), near(i % size)].sort((x, y) => x - y);
      if (a === 0) return b === 0 ? 100 : b === 1 ? -20 : b === 2 ? 10 : 5;
      if (a === 1) return b === 1 ? -40 : -2;
      return a === 2 && b === 2 ? 1 : 0;
    });
  }
  const WEIGHT = Object.fromEntries(SIZES.map(n => [n * n, weights(n)]));
  const DEPTH = { normal: 2, hard: 4 };
  // 空きがこれ以下になったら、つよいは最後まで読む
  const SOLVE = 10;

  function createGame(size = 8) {
    const board = Array(size * size).fill(0);
    // まん中の4マス
    const a = (size / 2 - 1) * size + size / 2 - 1;
    board[a] = board[a + size + 1] = 2;
    board[a + 1] = board[a + size] = 1;
    return { size, board, turn: 1, over: false, passed: 0, last: null, flipped: [] };
  }

  // i に color を置くと返る石
  function flips(board, i, color) {
    if (board[i]) return [];
    const out = [];
    const size = side(board);
    const r = Math.floor(i / size);
    const c = i % size;
    for (const [dr, dc] of DIRS) {
      const line = [];
      let y = r + dr;
      let x = c + dc;
      while (y >= 0 && y < size && x >= 0 && x < size && board[y * size + x] === 3 - color) {
        line.push(y * size + x);
        y += dr;
        x += dc;
      }
      if (line.length && y >= 0 && y < size && x >= 0 && x < size && board[y * size + x] === color) out.push(...line);
    }
    return out;
  }

  const moves = (board, color) => board.map((v, i) => i).filter(i => !board[i] && flips(board, i, color).length);
  const count = (board, color) => board.filter(v => v === color).length;

  function apply(board, i, color, list) {
    const next = board.slice();
    for (const j of [i, ...list]) next[j] = color;
    return next;
  }

  // 置く。相手が置けなければパスになり（passed にその色）、両方置けなければ終わり
  function play(s, i) {
    const list = s.over ? [] : flips(s.board, i, s.turn);
    if (!list.length) return false;
    s.board = apply(s.board, i, s.turn, list);
    s.last = i;
    s.flipped = list;
    s.passed = 0;
    const other = 3 - s.turn;
    if (moves(s.board, other).length) s.turn = other;
    else if (moves(s.board, s.turn).length) s.passed = other;
    else s.over = true;
    return true;
  }

  function evaluate(board, color) {
    let score = 0;
    const weight = WEIGHT[board.length];
    for (let i = 0; i < board.length; i++) {
      if (board[i]) score += board[i] === color ? weight[i] : -weight[i];
    }
    // 置ける場所が多いほうが有利
    return score + (moves(board, color).length - moves(board, 3 - color).length) * 8;
  }

  // color から見た点。exact なら石の差を最後まで読む
  function search(board, color, depth, alpha, beta, exact, passed) {
    const list = moves(board, color);
    if (!list.length) {
      if (passed) return (count(board, color) - count(board, 3 - color)) * 1000;
      return -search(board, 3 - color, depth, -beta, -alpha, exact, true);
    }
    if (depth <= 0 && !exact) return evaluate(board, color);
    const weight = WEIGHT[board.length];
    list.sort((a, b) => weight[b] - weight[a]);
    let best = -Infinity;
    for (const i of list) {
      const next = apply(board, i, color, flips(board, i, color));
      const v = -search(next, 3 - color, depth - 1, -beta, -alpha, exact, false);
      if (v > best) best = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return best;
  }

  // level: easy / normal / hard
  function cpuMove(s, level, rng = Math.random) {
    const list = moves(s.board, s.turn);
    if (!list.length) return null;
    // よわいは、置ける場所からでたらめにえらぶ
    if (level === 'easy') return list[Math.floor(rng() * list.length)];
    const exact = level === 'hard' && count(s.board, 0) <= SOLVE;
    let best = -Infinity;
    let picks = [];
    for (const i of list) {
      const next = apply(s.board, i, s.turn, flips(s.board, i, s.turn));
      const v = -search(next, 3 - s.turn, DEPTH[level] - 1, -Infinity, Infinity, exact, false);
      if (v > best) {
        best = v;
        picks = [i];
      } else if (v === best) picks.push(i);
    }
    return picks[Math.floor(rng() * picks.length)];
  }

  const api = { SIZES, createGame, flips, moves, count, play, cpuMove };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Othello = api;
})(this);
