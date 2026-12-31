// 特殊モード「ベクトル」のルールとCPU（市販の「ベクトリバース」の説明書のルール）。画面に触らないので Node でも動く
// 挟んだ石は裏返さず、1つだけえらんで、となりの空きマスへ動かしてから裏返す。動かした石でまた挟めば連鎖する
(function (root) {
  const O = typeof module !== 'undefined' ? require('./logic.js') : root.Othello;
  const WIN = 4;
  const AROUND = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];

  function createGame(size = 8) {
    const s = O.createGame(size);
    return { ...s, step: 'place', targets: [], passes: 0, winner: null };
  }

  // 拠点のマス。コーナー拠点は中央エリア（外周1マスを除く）の四隅
  const corners = size => [size + 1, 2 * size - 2, size * (size - 2) + 1, size * (size - 1) - 2];
  const center = size => {
    const a = (size / 2 - 1) * size + size / 2 - 1;
    return [a, a + 1, a + size, a + size + 1];
  };
  const inner = (size, i) => [Math.floor(i / size), i % size].every(v => v > 0 && v < size - 1);

  function points(board, color) {
    const size = Math.sqrt(board.length);
    const mid = center(size);
    const held = c => mid.filter(i => board[i] === c).length;
    return corners(size).filter(i => board[i] === color).length + (held(color) > held(3 - color) ? 1 : 0);
  }
  const innerCount = (board, color) => board.filter((v, i) => v === color && inner(Math.sqrt(board.length), i)).length;

  // i のとなりの空きマス
  function spots(board, i) {
    const size = Math.sqrt(board.length);
    const r = Math.floor(i / size);
    const c = i % size;
    return AROUND.map(([dr, dc]) => [r + dr, c + dc])
      .filter(([y, x]) => y >= 0 && y < size && x >= 0 && x < size && !board[y * size + x])
      .map(([y, x]) => y * size + x);
  }

  // i にある color の石が挟んでいる石のうち、動かせるもの
  function movable(board, i, color) {
    const without = board.slice();
    without[i] = 0;
    return O.flips(without, i, color).filter(j => spots(board, j).length);
  }

  function finish(s) {
    s.over = true;
    s.step = 'place';
    s.targets = [];
    const diff = [points, innerCount, O.count].map(f => f(s.board, 1) - f(s.board, 2)).find(d => d) || 0;
    s.winner = diff > 0 ? 1 : diff < 0 ? 2 : 0;
  }

  const reached = s => points(s.board, 1) >= WIN || points(s.board, 2) >= WIN;

  function endTurn(s) {
    s.step = 'place';
    s.targets = [];
    if (s.board.every((v, i) => v || !inner(s.size, i))) return finish(s);
    const other = 3 - s.turn;
    if (O.moves(s.board, other).length) s.turn = other;
    else if (O.moves(s.board, s.turn).length) {
      s.passed = other;
      s.passes = 1;
    } else finish(s);
  }

  // 石を置いたり動かしたりしたあと
  function follow(s, at) {
    if (reached(s)) return finish(s);
    s.targets = movable(s.board, at, s.turn);
    if (s.targets.length) s.step = 'pick';
    else endTurn(s);
  }

  function place(s, i) {
    if (s.over || s.step !== 'place' || !O.flips(s.board, i, s.turn).length) return false;
    s.board = s.board.slice();
    s.board[i] = s.turn;
    s.last = i;
    s.flipped = [];
    s.passed = 0;
    s.passes = 0;
    follow(s, i);
    return true;
  }

  function moveStone(s, from, to) {
    if (s.over || s.step !== 'pick' || !s.targets.includes(from) || !spots(s.board, from).includes(to)) return false;
    s.board = s.board.slice();
    s.board[from] = 0;
    s.board[to] = s.turn;
    s.last = to;
    s.flipped = [to];
    follow(s, to);
    return true;
  }

  const act = (s, a) => (a.length === 1 ? place(s, a[0]) : moveStone(s, a[0], a[1]));
  const actions = s => (s.step === 'place' ? O.moves(s.board, s.turn).map(i => [i])
    : s.targets.flatMap(from => spots(s.board, from).map(to => [from, to])));

  // 1手番で行きつく盤面を、手順つきで調べる（多すぎるときは limit で打ち切る）
  function turns(s, limit) {
    const out = [];
    const seen = new Set();
    const color = s.turn;
    let left = limit;
    // 連鎖が長くても、どの置き場所も調べるように、置き場所ごとに分ける
    const firsts = actions(s);
    const walk = (state, path) => {
      const key = `${state.board.join('')}${state.step}${state.targets}`;
      if (seen.has(key)) return;
      seen.add(key);
      if (state.over || state.step === 'place') {
        out.push({ path, state });
        return;
      }
      for (const a of actions(state)) {
        if (left-- <= 0 && path.length > 1) break;
        const next = { ...state };
        act(next, a);
        walk(next, [...path, a]);
      }
    };
    for (const a of firsts) {
      const next = { ...s, turn: color };
      act(next, a);
      left = Math.ceil(limit / firsts.length);
      walk(next, [a]);
    }
    return out;
  }

  function evaluate(s, color) {
    if (s.over) return s.winner === color ? 1e6 : s.winner ? -1e6 : 0;
    const b = s.board;
    return (points(b, color) - points(b, 3 - color)) * 1000 + (innerCount(b, color) - innerCount(b, 3 - color)) * 5
      + (O.moves(b, color).length - O.moves(b, 3 - color).length) * 3;
  }

  function best(list, score, rng) {
    let top = -Infinity;
    let picks = [];
    for (const x of list) {
      const v = score(x);
      if (v > top) {
        top = v;
        picks = [x];
      } else if (v === top) picks.push(x);
    }
    return picks[Math.floor(rng() * picks.length)];
  }

  // 次の1手（[置くマス] か [動かす石, 行き先]）の列を返す
  function cpuTurn(s, level, rng = Math.random) {
    if (level === 'easy') {
      const list = actions(s);
      return [list[Math.floor(rng() * list.length)]];
    }
    const color = s.turn;
    let list = turns(s, 3000);
    if (level === 'hard') {
      // よさそうな手について、相手の一番よい返しまで見る
      list = list.map(t => ({ ...t, value: evaluate(t.state, color) })).sort((a, b) => b.value - a.value).slice(0, 12);
      return best(list, t => {
        if (t.state.over || t.state.turn === color) return t.value;
        return Math.min(...turns(t.state, 800).map(r => evaluate(r.state, color)));
      }, rng).path;
    }
    return best(list, t => evaluate(t.state, color), rng).path;
  }

  const api = { createGame, corners, center, inner, points, spots, place, moveStone, act, actions, cpuTurn };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Vector = api;
})(this);
