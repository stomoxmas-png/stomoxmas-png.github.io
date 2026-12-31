// 将棋（9×9）と五五将棋（5×5）のルール。画面に触らないので Node でも動く
// 駒は 1歩 2香 3桂 4銀 5金 6角 7飛 8王。成ると +8。先手は正、後手は負。side は 0=先手、1=後手
(function (root) {
  const AI = typeof module !== 'undefined' ? require('../tkboard/ai.js') : root.BoardAI;
  const NAME = { 1: '歩', 2: '香', 3: '桂', 4: '銀', 5: '金', 6: '角', 7: '飛', 8: '王', 9: 'と', 10: '杏', 11: '圭', 12: '全', 14: '馬', 15: '龍' };
  const VALUE = { 1: 100, 2: 300, 3: 350, 4: 500, 5: 550, 6: 800, 7: 950, 8: 0, 9: 600, 10: 550, 11: 550, 12: 550, 14: 1100, 15: 1300 };

  // 動き（先手の向き。前が -1）
  const F = [-1, 0], B = [1, 0], L = [0, -1], R = [0, 1], FL = [-1, -1], FR = [-1, 1], BL = [1, -1], BR = [1, 1];
  const GOLD = [F, FL, FR, L, R, B];
  const ORTH = [F, B, L, R];
  const DIAG = [FL, FR, BL, BR];
  const STEP = { 1: [F], 3: [[-2, -1], [-2, 1]], 4: [F, FL, FR, BL, BR], 5: GOLD, 8: [...ORTH, ...DIAG], 9: GOLD, 10: GOLD, 11: GOLD, 12: GOLD, 14: ORTH, 15: DIAG };
  const SLIDE = { 2: [F], 6: DIAG, 7: ORTH, 14: DIAG, 15: ORTH };

  function createGame(size = 9) {
    const board = Array(size * size).fill(0);
    const put = (r, c, t) => {
      board[r * size + c] = t;
      board[(size - 1 - r) * size + size - 1 - c] = -t; // 後手は点対称
    };
    if (size === 5) {
      [7, 6, 4, 5, 8].forEach((t, c) => put(4, c, t));
      put(3, 4, 1);
    } else {
      [2, 3, 4, 5, 8, 5, 4, 3, 2].forEach((t, c) => put(8, c, t));
      put(7, 1, 6);
      put(7, 7, 7);
      for (let c = 0; c < 9; c++) put(6, c, 1);
    }
    const s = { size, board, hands: [Array(8).fill(0), Array(8).fill(0)], side: 0, ply: 0, over: false, winner: null, reason: '', last: null };
    s.history = [{ key: key(s), check: false }];
    return s;
  }

  const key = s => `${s.board.join(',')}/${s.hands[0].join('')}/${s.hands[1].join('')}/${s.side}`;
  const sign = side => (side ? -1 : 1);
  // 敵陣（成れる段）
  const zone = (size, side, r) => (side ? r >= size - (size === 9 ? 3 : 1) : r < (size === 9 ? 3 : 1));
  // その段に置くと、もう動けない駒
  function stuck(size, side, t, r) {
    const depth = side ? size - 1 - r : r;
    return ((t === 1 || t === 2) && depth === 0) || (t === 3 && depth <= 1);
  }

  // sq が by（0/1）の駒にねらわれているか。sq から外へ向かって調べる
  function attacked(s, sq, by) {
    const { size, board } = s;
    const r = Math.floor(sq / size);
    const c = sq % size;
    const k = sign(by);
    for (const [dr, dc] of [...ORTH, ...DIAG]) {
      let y = r + dr;
      let x = c + dc;
      for (let d = 1; y >= 0 && y < size && x >= 0 && x < size; d++, y += dr, x += dc) {
        const v = board[y * size + x];
        if (!v) continue;
        if (v * k > 0) {
          const t = v * k;
          const hit = list => !!list && list.some(([a, b]) => a * k === -dr && b * k === -dc);
          if ((d === 1 && hit(STEP[t])) || hit(SLIDE[t])) return true;
        }
        break;
      }
    }
    // 桂
    const y = r + 2 * k;
    if (y >= 0 && y < size) {
      for (const x of [c - 1, c + 1]) if (x >= 0 && x < size && board[y * size + x] === 3 * k) return true;
    }
    return false;
  }

  const inCheck = (s, side) => {
    const king = s.board.indexOf(8 * sign(side));
    return king < 0 || attacked(s, king, 1 - side);
  };

  // 王手放置をまだ調べていない手
  function pseudo(s) {
    const { size, board, side } = s;
    const k = sign(side);
    const out = [];
    const add = (from, to, t) => {
      const r = Math.floor(to / size);
      const can = t <= 7 && t !== 5 && (zone(size, side, r) || zone(size, side, Math.floor(from / size)));
      if (can) out.push({ from, to, promote: true });
      if (!stuck(size, side, t, r)) out.push({ from, to, promote: false });
    };
    for (let from = 0; from < board.length; from++) {
      const t = board[from] * k;
      if (t <= 0) continue;
      const r = Math.floor(from / size);
      const c = from % size;
      for (const [list, far] of [[STEP[t], false], [SLIDE[t], true]]) {
        if (!list) continue;
        for (const [dr, dc] of list) {
          for (let y = r + dr * k, x = c + dc * k; y >= 0 && y < size && x >= 0 && x < size; y += dr * k, x += dc * k) {
            const v = board[y * size + x] * k;
            if (v > 0) break;
            add(from, y * size + x, t);
            if (v < 0 || !far) break;
          }
        }
      }
    }
    for (let t = 1; t <= 7; t++) {
      if (!s.hands[side][t]) continue;
      // 二歩: 自分の歩がある筋には打てない
      const files = new Set();
      if (t === 1) board.forEach((v, i) => { if (v === k) files.add(i % size); });
      for (let to = 0; to < board.length; to++) {
        if (!board[to] && !stuck(size, side, t, Math.floor(to / size)) && !files.has(to % size)) out.push({ drop: t, to });
      }
    }
    return out;
  }

  function make(s, m) {
    const board = s.board.slice();
    const hands = [s.hands[0].slice(), s.hands[1].slice()];
    const k = sign(s.side);
    if (m.drop) {
      board[m.to] = m.drop * k;
      hands[s.side][m.drop]--;
    } else {
      const got = Math.abs(board[m.to]);
      if (got && got !== 8) hands[s.side][got % 8]++;
      board[m.to] = board[m.from] + (m.promote ? 8 * k : 0);
      board[m.from] = 0;
    }
    return { size: s.size, board, hands, side: 1 - s.side, ply: s.ply + 1, over: false, winner: null, reason: '', last: m, history: s.history };
  }

  // 指したあと、自分の王が取られる形
  const illegal = child => inCheck(child, 1 - child.side);
  const escapes = s => pseudo(s).some(m => !illegal(make(s, m)));

  function legal(s) {
    if (s.over) return [];
    return pseudo(s).filter(m => {
      const child = make(s, m);
      if (illegal(child)) return false;
      // 打ち歩詰め
      return !(m.drop === 1 && inCheck(child, child.side) && !escapes(child));
    });
  }

  const same = (a, b) => a.from === b.from && a.to === b.to && a.drop === b.drop && !!a.promote === !!b.promote;

  function play(s, move) {
    const m = legal(s).find(x => same(x, move));
    if (!m) return false;
    const next = make(s, m);
    const check = inCheck(next, next.side);
    Object.assign(s, next, { history: s.history.concat({ key: key(next), check }) });
    const end = (winner, reason) => Object.assign(s, { over: true, winner, reason });
    if (!escapes(s)) return end(1 - s.side, check ? '詰み' : '指せる手がない'), true;
    // 千日手（同じ形が4回）。王手を続けていた側は負け
    const now = s.history[s.history.length - 1].key;
    const seen = s.history.map((h, i) => (h.key === now ? i : -1)).filter(i => i >= 0);
    if (seen.length >= 4) {
      const mover = 1 - s.side;
      const all = start => s.history.slice(seen[0] + 1).filter((h, i) => (i + start) % 2 === 0).every(h => h.check);
      const length = s.history.length - seen[0] - 1;
      if (all((length - 1) % 2)) end(1 - mover, '連続王手の千日手');
      else if (all(length % 2)) end(mover, '連続王手の千日手');
      else end(-1, '千日手');
    }
    return true;
  }

  // 指す側から見た点
  function evaluate(s) {
    const { size, board } = s;
    let score = 0;
    const kings = [board.indexOf(8), board.indexOf(-8)];
    for (let i = 0; i < board.length; i++) {
      const v = board[i];
      if (!v) continue;
      const side = v > 0 ? 0 : 1;
      const t = Math.abs(v);
      const r = Math.floor(i / size);
      let p = VALUE[t];
      if (t !== 8) {
        p += (side ? r : size - 1 - r) * (t === 1 ? 4 : t <= 5 ? 6 : 2);
        // 王のそばの金銀は守り、敵の王に近い駒は攻め
        const near = king => Math.max(Math.abs(Math.floor(king / size) - r), Math.abs((king % size) - (i % size)));
        if ((t === 4 || t === 5) && near(kings[side]) <= 1) p += 40;
        if (near(kings[1 - side]) <= 2) p += 25;
      }
      score += side ? -p : p;
    }
    for (let t = 1; t <= 7; t++) score += (s.hands[0][t] - s.hands[1][t]) * VALUE[t] * 1.1;
    return s.side ? -score : score;
  }

  const G = {
    legal, pseudo, make, illegal, evaluate,
    capture: (s, m) => (m.drop || !s.board[m.to] ? (m.promote ? 200 : 0) : VALUE[Math.abs(s.board[m.to])] + 1),
    lost: (s, ply) => -AI.MATE + ply,
    repeated: child => child.history.filter(h => h.key === key(child)).length >= 2,
  };
  const cpuMove = (s, level, rng) => AI.think(G, s, level, rng);

  const api = { NAME, createGame, legal, pseudo, make, illegal, play, inCheck, zone, cpuMove };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Shogi = api;
})(this);
