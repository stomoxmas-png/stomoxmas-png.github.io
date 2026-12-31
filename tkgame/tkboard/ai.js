// 将棋とチェスで共通の CPU（アルファベータ法。時間がきたら、読み終わった深さの手を使う）
// G: { legal(s), pseudo(s), make(s, m), illegal(child), evaluate(s), capture(s, m), lost(s, ply), repeated(child) }
(function (root) {
  const TIMEUP = {};
  const MATE = 1e7;

  function think(G, s, level, rng = Math.random) {
    const list = G.legal(s);
    if (!list.length) return null;
    // よわいは、取れる駒があれば取ることが多いが、ほかはでたらめ
    if (level === 'easy') {
      const takes = list.filter(m => G.capture(s, m));
      const from = takes.length && rng() < 0.6 ? takes : list;
      return from[Math.floor(rng() * from.length)];
    }
    const maxDepth = level === 'hard' ? 6 : 2;
    const deadline = Date.now() + (level === 'hard' ? 1500 : 800);
    let order = list.map(m => ({ m, v: G.capture(s, m) }));
    let best = list[Math.floor(rng() * list.length)];
    let nodes = 0;

    function quiet(state, alpha, beta, left) {
      const stand = G.evaluate(state);
      if (!left || stand >= beta) return stand;
      if (stand > alpha) alpha = stand;
      let top = stand;
      const takes = G.pseudo(state).map(m => [G.capture(state, m), m]).filter(x => x[0]).sort((a, b) => b[0] - a[0]);
      for (const [, m] of takes) {
        const child = G.make(state, m);
        if (G.illegal(child)) continue;
        const v = -quiet(child, -beta, -alpha, left - 1);
        if (v > top) top = v;
        if (v > alpha) alpha = v;
        if (alpha >= beta) break;
      }
      return top;
    }

    function search(state, depth, alpha, beta, ply) {
      if (++nodes % 256 === 0 && Date.now() > deadline) throw TIMEUP;
      if (depth <= 0) return quiet(state, alpha, beta, 4);
      const moves = G.pseudo(state).map(m => [G.capture(state, m), m]).sort((a, b) => b[0] - a[0]);
      let top = -Infinity;
      for (const [, m] of moves) {
        const child = G.make(state, m);
        if (G.illegal(child)) continue;
        const v = -search(child, depth - 1, -beta, -alpha, ply + 1);
        if (v > top) top = v;
        if (v > alpha) alpha = v;
        if (alpha >= beta) break;
      }
      return top === -Infinity ? G.lost(state, ply) : top;
    }

    for (let depth = 1; depth <= maxDepth; depth++) {
      try {
        let alpha = -Infinity;
        for (const x of order) {
          const child = G.make(s, x.m);
          // 同じ形のくり返しは、引き分けとみる
          x.v = G.repeated(child) ? 0 : -search(child, depth - 1, -Infinity, -alpha + 1, 1);
          // 同じような手は、少しだけ散らす
          x.v += rng() * 0.5;
          if (x.v > alpha) alpha = x.v;
        }
      } catch (e) {
        if (e !== TIMEUP) throw e;
        break;
      }
      order = order.slice().sort((a, b) => b.v - a.v);
      best = order[0].m;
      if (order[0].v > MATE / 2 || Date.now() > deadline) break;
    }
    return best;
  }

  const api = { think, MATE };
  if (typeof module !== 'undefined') module.exports = api;
  else root.BoardAI = api;
})(this);
