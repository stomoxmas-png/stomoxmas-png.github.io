// チェスのルール。画面に触らないので Node でも動く
// 駒は 1ポーン 2ナイト 3ビショップ 4ルーク 5クイーン 6キング。白は正、黒は負。side は 0=白、1=黒
(function (root) {
  const AI = typeof module !== 'undefined' ? require('../tkboard/ai.js') : root.BoardAI;
  const VALUE = [0, 100, 320, 330, 500, 900, 0];
  const KNIGHT = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  const ORTH = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  const ALL = [...ORTH, ...DIAG];
  // キャスリングの権利がなくなるマス（王かルークの、はじめの場所）
  const RIGHTS = { 60: 'KQ', 63: 'K', 56: 'Q', 4: 'kq', 7: 'k', 0: 'q' };

  function createGame() {
    const back = [4, 2, 3, 5, 6, 3, 2, 4];
    const board = [...back.map(t => -t), ...Array(8).fill(-1), ...Array(32).fill(0), ...Array(8).fill(1), ...back];
    const s = { size: 8, board, side: 0, castle: 'KQkq', ep: -1, half: 0, ply: 0, over: false, winner: null, reason: '', last: null };
    s.history = [key(s)];
    return s;
  }

  const key = s => `${s.board.join(',')}/${s.side}/${s.castle}/${s.ep}`;
  const sign = side => (side ? -1 : 1);
  const on = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;

  function attacked(board, sq, by) {
    const r = sq >> 3;
    const c = sq & 7;
    const k = sign(by);
    const at = (y, x) => (on(y, x) ? board[y * 8 + x] * k : 0);
    if (at(r + k, c - 1) === 1 || at(r + k, c + 1) === 1) return true;
    if (KNIGHT.some(([a, b]) => at(r + a, c + b) === 2)) return true;
    for (let d = 0; d < 8; d++) {
      const [dr, dc] = ALL[d];
      for (let n = 1, y = r + dr, x = c + dc; on(y, x); n++, y += dr, x += dc) {
        const v = board[y * 8 + x] * k;
        if (!v) continue;
        if (v === 5 || v === (d < 4 ? 4 : 3) || (v === 6 && n === 1)) return true;
        break;
      }
    }
    return false;
  }

  const inCheck = (s, side) => attacked(s.board, s.board.indexOf(6 * sign(side)), 1 - side);

  function pseudo(s) {
    const { board, side } = s;
    const k = sign(side);
    const out = [];
    for (let from = 0; from < 64; from++) {
      const t = board[from] * k;
      if (t <= 0) continue;
      const r = from >> 3;
      const c = from & 7;
      if (t === 1) {
        const add = to => {
          if (to < 8 || to >= 56) for (const promote of [5, 4, 3, 2]) out.push({ from, to, promote });
          else out.push({ from, to });
        };
        const one = from - 8 * k;
        if (!board[one]) {
          add(one);
          if (r === (side ? 1 : 6) && !board[one - 8 * k]) add(one - 8 * k);
        }
        for (const x of [c - 1, c + 1]) {
          if (x < 0 || x > 7) continue;
          const to = (r - k) * 8 + x;
          if (board[to] * k < 0 || to === s.ep) add(to);
        }
        continue;
      }
      const dirs = t === 2 ? KNIGHT : t === 3 ? DIAG : t === 4 ? ORTH : ALL;
      for (const [dr, dc] of dirs) {
        for (let y = r + dr, x = c + dc; on(y, x); y += dr, x += dc) {
          const v = board[y * 8 + x] * k;
          if (v > 0) break;
          out.push({ from, to: y * 8 + x });
          if (v < 0 || t === 2 || t === 6) break;
        }
      }
    }
    // キャスリング: 王手されておらず、通るマスもねらわれていない
    const home = side ? 4 : 60;
    if (board[home] === 6 * k && !attacked(board, home, 1 - side)) {
      const [short, long] = side ? ['k', 'q'] : ['K', 'Q'];
      const free = (...list) => list.every(d => !board[home + d]);
      const safe = d => !attacked(board, home + d, 1 - side);
      if (s.castle.includes(short) && board[home + 3] === 4 * k && free(1, 2) && safe(1) && safe(2)) out.push({ from: home, to: home + 2 });
      if (s.castle.includes(long) && board[home - 4] === 4 * k && free(-1, -2, -3) && safe(-1) && safe(-2)) out.push({ from: home, to: home - 2 });
    }
    return out;
  }

  function make(s, m) {
    const board = s.board.slice();
    const k = sign(s.side);
    const t = board[m.from] * k;
    const taken = board[m.to];
    board[m.to] = m.promote ? m.promote * k : board[m.from];
    board[m.from] = 0;
    let ep = -1;
    if (t === 1) {
      if (m.to === s.ep) board[m.to + 8 * k] = 0;
      if (Math.abs(m.to - m.from) === 16) ep = (m.to + m.from) / 2;
    } else if (t === 6 && Math.abs(m.to - m.from) === 2) {
      const short = m.to > m.from;
      board[short ? m.from + 1 : m.from - 1] = 4 * k;
      board[short ? m.from + 3 : m.from - 4] = 0;
    }
    let castle = s.castle;
    for (const sq of [m.from, m.to]) {
      if (RIGHTS[sq]) for (const x of RIGHTS[sq]) castle = castle.replace(x, '');
    }
    return { size: 8, board, side: 1 - s.side, castle, ep, half: t === 1 || taken ? 0 : s.half + 1, ply: s.ply + 1, over: false, winner: null, reason: '', last: m, history: s.history };
  }

  const illegal = child => inCheck(child, 1 - child.side);
  const legal = s => (s.over ? [] : pseudo(s).filter(m => !illegal(make(s, m))));
  const same = (a, b) => a.from === b.from && a.to === b.to && a.promote === b.promote;

  // 王のほかが、ないか、ビショップかナイト1つだけ
  function bare(board) {
    const rest = board.map(Math.abs).filter(t => t && t !== 6);
    return !rest.length || (rest.length === 1 && (rest[0] === 2 || rest[0] === 3));
  }

  function play(s, move) {
    const m = legal(s).find(x => same(x, move));
    if (!m) return false;
    const next = make(s, m);
    Object.assign(s, next, { history: s.history.concat(key(next)) });
    const end = (winner, reason) => Object.assign(s, { over: true, winner, reason });
    const now = s.history[s.history.length - 1];
    if (!legal(s).length) {
      if (inCheck(s, s.side)) end(1 - s.side, 'チェックメイト');
      else end(-1, 'ステイルメイト（動かせる駒がない）');
    } else if (bare(s.board)) end(-1, '駒が足りない');
    else if (s.half >= 100) end(-1, '50手ルール');
    else if (s.history.filter(h => h === now).length >= 3) end(-1, '同じ形が3回');
    return true;
  }

  function evaluate(s) {
    const { board } = s;
    const queens = board.includes(5) && board.includes(-5);
    let score = 0;
    for (let i = 0; i < 64; i++) {
      const v = board[i];
      if (!v) continue;
      const t = Math.abs(v);
      const r = v > 0 ? 7 - (i >> 3) : i >> 3; // 自分の側から数えた段
      const c = i & 7;
      // 中央に近いほど大きい（0〜6）
      const mid = 6 - Math.abs(3.5 - r) - Math.abs(3.5 - c);
      let p = VALUE[t];
      if (t === 1) p += r * r * 3 + (c === 3 || c === 4 ? r * 6 : 0);
      else if (t === 2 || t === 3) p += mid * 8 - (r === 0 ? 20 : 0);
      else if (t === 6) p += queens ? -r * 20 + (c < 3 || c > 5 ? 30 : 0) : mid * 10;
      else p += mid * 2;
      score += v > 0 ? p : -p;
    }
    return s.side ? -score : score;
  }

  const G = {
    legal, pseudo, make, illegal, evaluate,
    capture: (s, m) => (s.board[m.to] ? VALUE[Math.abs(s.board[m.to])] * 10 - VALUE[Math.abs(s.board[m.from])] / 10 + 1 : m.promote === 5 ? 800 : 0),
    lost: (s, ply) => (inCheck(s, s.side) ? -AI.MATE + ply : 0),
    repeated: child => child.history.includes(key(child)),
  };
  const cpuMove = (s, level, rng) => AI.think(G, s, level, rng);

  const api = { createGame, legal, pseudo, make, illegal, play, inCheck, cpuMove };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Chess = api;
})(this);
