// ケシバトの計算。画面に触らないので Node でも動く
(function (root) {
  const W = 1000;
  const H = 700;
  // 机の大きさ（ここから中心が出たら落ちる）。どれも画面のまん中に置く
  const desk = (name, w, h) => ({ name, x1: (W - w) / 2, y1: (H - h) / 2, x2: (W + w) / 2, y2: (H + h) / 2 });
  const SIZES = { small: desk('小', 600, 430), medium: desk('中', 770, 540), large: desk('大', 940, 650) };
  const SHAPES = { square: '正方形', rect: '長方形', circle: '円', tri: '三角', squarehole: '穴あき（正）', rechole: '穴あき（直）', squarerandom: 'ランダム穴あき（正）', recrandom: 'ランダム穴あき（直）', squaremove: '穴移動（正）', recmove: '穴移動（直）' };
  // 消しゴムの形は、穴のない4つ
  const ERASER_NAMES = { square: '正方形', rect: '長方形', circle: '円', tri: '三角' };

  // 消しゴムの形（机と同じ4つ）。大きさ（面積）はだいたい同じで、重さも同じ。
  // pts は中心から見た角、inertia は回りにくさ。円は、ぶつかりの計算だけ24角形にする
  const around = (n, r, a0 = 0) => Array.from({ length: n }, (_, i) => [r * Math.cos(a0 + i * 2 * Math.PI / n), r * Math.sin(a0 + i * 2 * Math.PI / n)]);
  const ERASERS = {
    square: { pts: around(4, 46, -3 * Math.PI / 4), inertia: 704 },
    rect: { pts: [[-46, -23], [46, -23], [46, 23], [-46, 23]], inertia: 881 },
    circle: { pts: around(24, 37), r: 37, inertia: 684 },
    tri: { pts: around(3, 57), inertia: 817 },
  };
  // 机の形。row は消しゴムを置く高さ、span はその高さでの机のはば
  // opened は、ランダム穴あきで開いたマスの番号（左上から右へ 0〜35）
  // k は、緊張モードで縮んだ割合（横も縦も、最初の k 倍。まん中はそのまま）
  function table(size = 'large', shape = 'rect', opened = [], k = 1) {
    const s = SIZES[size];
    const w = (s.x2 - s.x1) * k;
    const h = (s.y2 - s.y1) * k;
    const cx = W / 2;
    const cy = H / 2;
    const x1 = cx - w / 2, x2 = cx + w / 2, y1 = cy - h / 2, y2 = cy + h / 2;
    const box = (bw) => [[cx - bw / 2, y1], [cx + bw / 2, y1], [cx + bw / 2, y2], [cx - bw / 2, y2]];
    if (shape === 'circle') return { r: h / 2, cx, cy, row: cy, span: h };
    if (shape === 'tri') return { pts: [[cx, y1], [x2, y2], [x1, y2]], row: y1 + h * 0.68, span: w * 0.68 };
    const bw = shape.startsWith('square') ? h : w;
    const d = { pts: box(bw), row: cy, span: bw };
    // 穴あき: 5×5の25マスに分けて、まん中の1マスが穴
    // ランダム穴あきと穴移動は、6×6の36マス
    const grid = /random$|move$/.test(shape) ? 6 : shape.endsWith('hole') ? 5 : 0;
    if (!grid) return d;
    const cell = n => {
      const x = cx - bw / 2 + (n % grid) * bw / grid;
      const y = y1 + Math.floor(n / grid) * h / grid;
      return { x1: x, x2: x + bw / grid, y1: y, y2: y + h / grid };
    };
    d.grid = grid;
    d.holes = (grid === 5 ? [12] : opened).map(cell);
    d.cell = cell;
    return d;
  }
  const inHole = (d, x, y) => !!d.holes && d.holes.some(o => x >= o.x1 && x < o.x2 && y >= o.y1 && y < o.y2);
  const onDesk = (d, x, y) => (d.r ? Math.hypot(x - d.cx, y - d.cy) <= d.r : inside(d.pts, [x, y])) && !inHole(d, x, y);

  // drag はすべりを止める力（px/秒²）。小さいほどよくすべる
  const STAGES = {
    normal: { name: '普通', drag: 600, text: 'いつもの机' },
    ice: { name: '氷', drag: 220, scale: 0.7, text: 'つるつる。よくすべる' },
    rubber: { name: 'ゴム', drag: 800, text: 'すべりにくい' },
  };

  const eraser = (x, y, a, kind, s) => ({ x, y, a, kind, s, vx: 0, vy: 0, w: 0, out: false });
  // 消しゴムは、机の大きさに合わせて左右に向かい合わせる
  // kinds は [1P の形, 2P の形]。長方形はたてに置き、三角は相手の方へ先を向ける
  // scale は消しゴムの大きさ（氷では小さい）
  const fresh = (size, shape, kinds = ['rect', 'rect'], scale = 1) => {
    const { row, span } = table(size, shape);
    return kinds.map((kind, i) => eraser(W / 2 + (i ? 1 : -1) * span * 0.27, row, kind === 'rect' ? Math.PI / 2 : kind === 'tri' && i ? Math.PI : 0, kind, scale));
  };

  const speedFor = power => 80 * power;

  // angle は度。0 が右、90 が下
  function flick(e, angle, power) {
    const rad = angle * Math.PI / 180;
    e.vx = Math.cos(rad) * speedFor(power);
    e.vy = Math.sin(rad) * speedFor(power);
  }

  function corners(e) {
    const c = Math.cos(e.a);
    const s = Math.sin(e.a);
    return ERASERS[e.kind].pts.map(([x, y]) => [e.x + (x * c - y * s) * e.s, e.y + (x * s + y * c) * e.s]);
  }

  function inside(poly, [x, y]) {
    return poly.every(([ax, ay], i) => {
      const [bx, by] = poly[(i + 1) % poly.length];
      return (bx - ax) * (y - ay) - (by - ay) * (x - ax) >= 0;
    });
  }

  // 重なり（分離軸）。n は a から b への向き
  function overlap(pa, pb) {
    let best = null;
    for (const poly of [pa, pb]) {
      for (let i = 0; i < poly.length; i++) {
        const [ax, ay] = poly[i];
        const [bx, by] = poly[(i + 1) % poly.length];
        const len = Math.hypot(bx - ax, by - ay);
        let nx = (by - ay) / len;
        let ny = -(bx - ax) / len;
        const range = p => { const d = p.map(([x, y]) => x * nx + y * ny); return [Math.min(...d), Math.max(...d)]; };
        const [a1, a2] = range(pa);
        const [b1, b2] = range(pb);
        const forward = a2 - b1;
        const back = b2 - a1;
        if (forward <= 0 || back <= 0) return null;
        const depth = Math.min(forward, back);
        if (back < forward) { nx = -nx; ny = -ny; }
        if (!best || depth < best.depth) best = { nx, ny, depth };
      }
    }
    return best;
  }

  function hit(a, b) {
    const pa = corners(a);
    const pb = corners(b);
    const o = overlap(pa, pb);
    if (!o) return 0;
    const { nx, ny, depth } = o;
    a.x -= nx * depth / 2; a.y -= ny * depth / 2;
    b.x += nx * depth / 2; b.y += ny * depth / 2;
    // ぶつかった場所は、相手の中に入った角の平均
    let pts = [...pa.filter(p => inside(pb, p)), ...pb.filter(p => inside(pa, p))];
    if (!pts.length) pts = [[(a.x + b.x) / 2, (a.y + b.y) / 2]];
    const px = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const py = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    const rax = px - a.x, ray = py - a.y, rbx = px - b.x, rby = py - b.y;
    const rvx = (b.vx - b.w * rby) - (a.vx - a.w * ray);
    const rvy = (b.vy + b.w * rbx) - (a.vy + a.w * rax);
    const vn = rvx * nx + rvy * ny;
    if (vn >= 0) return 0;
    const ca = rax * ny - ray * nx;
    const cb = rbx * ny - rby * nx;
    const ia = ERASERS[a.kind].inertia * a.s * a.s, ib = ERASERS[b.kind].inertia * b.s * b.s;
    const j = -(1 + 0.5) * vn / (2 + ca * ca / ia + cb * cb / ib);
    a.vx -= j * nx; a.vy -= j * ny; a.w -= ca * j / ia;
    b.vx += j * nx; b.vy += j * ny; b.w += cb * j / ib;
    return -vn;
  }

  function slow(e, drag, dt) {
    const v = Math.hypot(e.vx, e.vy);
    const k = v ? Math.max(0, v - drag * dt) / v : 0;
    e.vx *= k; e.vy *= k;
    // 回転も、同じ机の上で止まっていく
    const turn = drag / 45 * dt;
    e.w = Math.abs(e.w) <= turn ? 0 : e.w - Math.sign(e.w) * turn;
  }

  // dt 秒すすめる。返り値は、ぶつかった強さ（ぶつからなければ 0）
  function step(list, stage, dt, size, shape, opened, k) {
    const d = table(size, shape, opened, k);
    let bang = 0;
    const n = 6;
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      for (const e of list) {
        if (e.out) continue;
        e.x += e.vx * h; e.y += e.vy * h; e.a += e.w * h;
      }
      if (!list[0].out && !list[1].out) bang = Math.max(bang, hit(list[0], list[1]));
      for (const e of list) {
        if (e.out) continue;
        slow(e, STAGES[stage].drag, h);
        if (!onDesk(d, e.x, e.y)) e.out = true;
      }
    }
    return bang;
  }

  const moving = list => list.some(e => !e.out && (e.vx || e.vy || e.w));

  // 机のふちまでの距離
  function room(d, e) {
    if (d.r) return d.r - Math.hypot(e.x - d.cx, e.y - d.cy);
    const edge = Math.min(...d.pts.map(([ax, ay], i) => {
      const [bx, by] = d.pts[(i + 1) % d.pts.length];
      return ((bx - ax) * (e.y - ay) - (by - ay) * (e.x - ax)) / Math.hypot(bx - ax, by - ay);
    }));
    return Math.min(edge, ...(d.holes || []).map(({ x1, y1, x2, y2 }) => Math.hypot(Math.max(x1 - e.x, 0, e.x - x2), Math.max(y1 - e.y, 0, e.y - y2))));
  }

  // 緊張モード: 2手ごとに、最初の 14/15、13/15 … に縮む（いちばん小さくて 1/15）
  const shrink = moves => Math.max(1, 15 - Math.floor(moves / 2)) / 15;

  // ランダム穴あき: 次に開くマスを選ぶ。消しゴムの中心があるマスには開けない。開けられなければ null
  function nextHole(list, size, shape, opened, rng = Math.random, k = 1) {
    const d = table(size, shape, opened, k);
    if (d.grid !== 6) return null;
    const free = [...Array(36).keys()].filter(n => {
      const c = d.cell(n);
      return !opened.includes(n) && !list.some(e => e.x >= c.x1 && e.x < c.x2 && e.y >= c.y1 && e.y < c.y2);
    });
    return free.length ? free[Math.floor(rng() * free.length)] : null;
  }

  // CPU の手。相手の方へ打つ手をいくつも試して、いちばんよいものを選ぶ。ねらいは少しぶれる
  // k は今の机、after はこの手のあとの机（緊張モードで縮むとき）
  function cpuMove(list, me, stage, size, shape, rng = Math.random, opened = [], k = 1, after = k) {
    const d = table(size, shape, opened, after);
    const foe = 1 - me;
    const toFoe = Math.atan2(list[foe].y - list[me].y, list[foe].x - list[me].x) * 180 / Math.PI;
    let best = null;
    const wide = d.holes ? 60 : 30; // 穴があると、よけて打つので、広く試す
    for (let off = -wide; off <= wide; off += 3) {
      for (let power = 1; power <= 10; power++) {
        const sim = list.map(e => ({ ...e }));
        flick(sim[me], toFoe + off, power);
        for (let i = 0; i < 300 && moving(sim); i++) step(sim, stage, 1 / 30, size, shape, opened, k);
        for (const e of sim) if (!onDesk(d, e.x, e.y)) e.out = true;
        let score;
        if (sim[me].out) score = sim[foe].out ? -500 : -1000;
        else if (sim[foe].out) score = 1000 + room(d, sim[me]);
        else score = room(d, sim[me]) - 2 * room(d, sim[foe]);
        if (!best || score > best.score) best = { score, angle: toFoe + off, power };
      }
    }
    const angle = Math.round(best.angle + (rng() - 0.5) * 8);
    return { angle: ((angle % 360) + 360) % 360, power: best.power };
  }

  const api = { shrink, nextHole, cpuMove, W, H, ERASERS, ERASER_NAMES, SIZES, SHAPES, table, onDesk, STAGES, fresh, speedFor, flick, corners, step, moving };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Keshi = api;
})(this);
