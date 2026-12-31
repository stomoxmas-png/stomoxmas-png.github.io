// 五目並べのルールとCPU（15×15。縦・横・ななめに5つ以上ならべたら勝ち。禁じ手なし）
(function (root) {
  const SIZE = 15;
  const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];
  const createGame = () => ({ size: SIZE, board: Array(SIZE * SIZE).fill(0), turn: 1, over: false, winner: null, last: null, line: [] });
  const on = (r, c) => r >= 0 && r < SIZE && c >= 0 && c < SIZE;

  // i に color がある（置く）としたときの、その向きの並び
  function run(board, i, color, [dr, dc]) {
    const r = Math.floor(i / SIZE);
    const c = i % SIZE;
    const cells = [i];
    let open = 0;
    for (const k of [1, -1]) {
      let y = r + dr * k;
      let x = c + dc * k;
      while (on(y, x) && board[y * SIZE + x] === color) {
        cells.push(y * SIZE + x);
        y += dr * k;
        x += dc * k;
      }
      if (on(y, x) && !board[y * SIZE + x]) open++;
    }
    return { cells, open };
  }

  // 5マスの枠で、color の石と空きだけの数を数える（とびとびの並びも見る）
  function windows(board, i, color, [dr, dc]) {
    const r = Math.floor(i / SIZE);
    const c = i % SIZE;
    let top = 0;
    let times = 0;
    for (let start = -4; start <= 0; start++) {
      let n = 1;
      let k = 0;
      for (; k < 5; k++) {
        const y = r + dr * (start + k);
        const x = c + dc * (start + k);
        if (!on(y, x)) break;
        const v = start + k === 0 ? color : board[y * SIZE + x];
        if (v && v !== color) break;
        if (start + k && v === color) n++;
      }
      if (k < 5) continue;
      if (n > top) {
        top = n;
        times = 1;
      } else if (n === top) times++;
    }
    return { top, times };
  }

  // i に color を置くことの良さ
  function shape(board, i, color) {
    let total = 0;
    let threats = 0;
    for (const dir of DIRS) {
      const { cells, open } = run(board, i, color, dir);
      if (cells.length >= 5) return 1e6;
      const { top, times } = windows(board, i, color, dir);
      if (top === 4) {
        total += times >= 2 ? 50000 : 6000;
        threats += times >= 2 ? 2 : 1;
      } else if (top === 3) {
        total += times >= 3 || (cells.length === 3 && open === 2) ? 3000 : 400;
        if (cells.length === 3 && open === 2) threats++;
      } else if (top === 2) total += 20 * times;
      else total += times;
    }
    // 四三・三々のように、2つ以上いっぺんに作れると強い
    return total + (threats >= 2 ? 20000 : 0);
  }

  // 石の近くの空きマス
  function near(board) {
    const out = new Set();
    board.forEach((v, i) => {
      if (!v) return;
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const y = Math.floor(i / SIZE) + dr;
          const x = (i % SIZE) + dc;
          if (on(y, x) && !board[y * SIZE + x]) out.add(y * SIZE + x);
        }
      }
    });
    return out.size ? [...out] : [Math.floor(SIZE * SIZE / 2)].filter(i => !board[i]);
  }

  function play(s, i) {
    if (s.over || s.board[i] !== 0) return false;
    s.board[i] = s.turn;
    s.last = i;
    const five = DIRS.map(d => run(s.board, i, s.turn, d).cells).find(cells => cells.length >= 5);
    if (five) Object.assign(s, { over: true, winner: s.turn, line: five });
    else if (s.board.every(v => v)) Object.assign(s, { over: true, winner: 0 });
    else s.turn = 3 - s.turn;
    return true;
  }

  // 攻めと守りの両方を見た、よい順の候補
  const ranked = (board, color) => near(board)
    .map(i => [shape(board, i, color) + shape(board, i, 3 - color) * 0.8, i])
    .sort((a, b) => b[0] - a[0]);

  function search(board, color, depth, alpha, beta) {
    const list = ranked(board, color).slice(0, 8);
    if (!list.length) return 0;
    if (!depth) {
      const best = c => Math.max(0, ...list.map(([, i]) => shape(board, i, c)));
      return best(color) - best(3 - color) * 0.6;
    }
    let top = -Infinity;
    for (const [, i] of list) {
      if (shape(board, i, color) >= 1e6) return 1e7 + depth;
      board[i] = color;
      const v = -search(board, 3 - color, depth - 1, -beta, -alpha);
      board[i] = 0;
      if (v > top) top = v;
      if (v > alpha) alpha = v;
      if (alpha >= beta) break;
    }
    return top;
  }

  function cpuMove(s, level, rng = Math.random) {
    const list = ranked(s.board, s.turn);
    const pick = from => from[Math.floor(rng() * from.length)][1];
    // 自分の五、相手の五の防ぎは、どの強さでも見のがさない
    const win = list.find(([, i]) => shape(s.board, i, s.turn) >= 1e6) || list.find(([, i]) => shape(s.board, i, 3 - s.turn) >= 1e6);
    if (win) return win[1];
    if (level === 'easy') return pick(list.slice(0, 8));
    if (level === 'normal') return pick(list.filter(x => x[0] >= list[0][0] * 0.9));
    const board = s.board.slice();
    let top = -Infinity;
    let best = list[0][1];
    for (const [score, i] of list.slice(0, 10)) {
      const mine = shape(board, i, s.turn);
      board[i] = s.turn;
      const v = -search(board, 3 - s.turn, 3, -Infinity, -top) + score * 0.3 + mine * 0.1 + rng();
      board[i] = 0;
      if (v > top) {
        top = v;
        best = i;
      }
    }
    return best;
  }

  const api = { SIZE, createGame, play, cpuMove, shape };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Gomoku = api;
})(this);
