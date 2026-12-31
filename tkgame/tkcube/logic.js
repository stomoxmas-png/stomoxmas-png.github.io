// TKキューブのルール。画面は使わないので Node で確認できる
// 座標は x=右、y=上、z=手前。小さいキューブの中心は -(n-1) から 2 ずつ。シールは位置 p と向き n を持つ
(function (root) {
  const SIZES = [2, 3, 4];
  const SCRAMBLE = { 2: 11, 3: 25, 4: 40 }; // まぜる手数

  const coords = n => Array.from({ length: n }, (_, i) => 2 * i - (n - 1));

  function create(n) {
    const stickers = [];
    for (let axis = 0; axis < 3; axis++) {
      for (const sign of [1, -1]) {
        for (const u of coords(n)) {
          for (const v of coords(n)) {
            const p = [u, v];
            p.splice(axis, 0, sign * (n - 1));
            const normal = [0, 0, 0];
            normal[axis] = sign;
            // 色は、はじめの向きで決まる 0〜5（右・左・上・下・手前・奥）
            stickers.push({ p, n: normal, c: axis * 2 + (sign > 0 ? 0 : 1) });
          }
        }
      }
    }
    return stickers;
  }

  // 軸 a のまわりに 90°（d=1 は右ねじ、-1 は逆）
  function rotate(v, a, d) {
    const i = (a + 1) % 3;
    const j = (a + 2) % 3;
    const out = v.slice();
    out[i] = -d * v[j] || 0;
    out[j] = d * v[i] || 0;
    return out;
  }

  // 手 m = { a: 軸, l: 段の座標, d: 向き }
  function turn(stickers, m) {
    for (const s of stickers) {
      if (s.p[m.a] !== m.l) continue;
      s.p = rotate(s.p, m.a, m.d);
      s.n = rotate(s.n, m.a, m.d);
    }
  }

  // どの面も1色ならそろっている
  function solved(stickers) {
    const face = {};
    return stickers.every(s => (face[s.n.join()] ??= s.c) === s.c);
  }

  function scramble(n, rng = Math.random) {
    const moves = [];
    const used = new Set(); // 同じ軸が続くあいだに回した段（打ち消しを作らない）
    let axis = -1;
    while (moves.length < SCRAMBLE[n]) {
      const a = Math.floor(rng() * 3);
      const l = coords(n)[Math.floor(rng() * n)];
      if (a !== axis) used.clear();
      else if (used.has(l)) continue;
      axis = a;
      used.add(l);
      moves.push({ a, l, d: rng() < 0.5 ? 1 : -1 });
    }
    return moves;
  }

  // ガイド用の「もどり道」。手 m を回したら、それを打ち消すのに必要な回数を覚える
  // 同じ軸の段どうしは順番を入れかえられるので、まとめて数える（t は 1〜3）
  function record(path, m) {
    for (let i = path.length - 1; i >= 0 && path[i].a === m.a; i--) {
      if (path[i].l !== m.l) continue;
      path[i].t = (path[i].t - m.d + 4) % 4;
      if (!path[i].t) path.splice(i, 1);
      return;
    }
    path.push({ a: m.a, l: m.l, t: (4 - m.d) % 4 });
  }

  // 次に回す手。なければ null
  function hint(path) {
    const last = path[path.length - 1];
    return last ? { a: last.a, l: last.l, d: last.t === 3 ? -1 : 1 } : null;
  }

  const api = { SIZES, SCRAMBLE, coords, create, rotate, turn, solved, scramble, record, hint };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Cube = api;
})(this);
