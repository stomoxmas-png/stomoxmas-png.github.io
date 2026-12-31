(function () {
  const C = window.Cube;
  const $ = id => document.getElementById(id);
  const canvas = $('view');
  const ctx = canvas.getContext('2d');
  const STORE = 'tkcube-save';
  const W = 700;
  const DIST = 4.6;   // カメラまでの距離（キューブの半分の大きさが 1）
  const FOCAL = 850;
  // 右=赤、左=オレンジ、上=白、下=黄、手前=緑、奥=青
  const COLORS = ['#e0312f', '#ff8a1f', '#f7f7f2', '#ffd500', '#1fa84f', '#2463d6'];
  // キーで回す面: [軸, 外側の向き, 時計回りの d]
  const KEYS = { r: [0, 1, -1], l: [0, -1, 1], u: [1, 1, -1], d: [1, -1, 1], f: [2, 1, -1], b: [2, -1, 1] };

  const fresh = () => ({ size: 3, guide: true, stickers: C.create(3), path: [], moves: 0, time: 0, playing: false, helped: false, best: {} });
  let state = fresh();
  try {
    const saved = JSON.parse(localStorage.getItem(STORE));
    if (saved && saved.stickers) state = Object.assign(state, saved);
  } catch (e) { /* 保存がなくても遊べる */ }

  let yaw = -0.6;
  let pitch = 0.5;
  let queue = [];   // これから回す手
  let anim = null;  // 回している途中の手 { m, t, sec, kind }
  let drag = null;
  let drawn = [];   // 画面に出ているシール（手前ほど後ろ）
  let last = 0;

  const sound = name => window.TKSound?.play(name);
  const say = text => { $('message').textContent = text; };
  function save() {
    // 回っている途中の手は、先に反映してから保存する
    try {
      const copy = JSON.parse(JSON.stringify(state));
      for (const q of anim ? [anim, ...queue] : queue) {
        C.turn(copy.stickers, q.m);
        C.record(copy.path, q.m);
      }
      localStorage.setItem(STORE, JSON.stringify(copy));
    } catch (e) { /* 保存できなくても遊べる */ }
  }

  // ---- 3D ----
  function view(v) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const x = v[0] * cy + v[2] * sy;
    const z = -v[0] * sy + v[2] * cy;
    return [x, v[1] * cp - z * sp, v[1] * sp + z * cp];
  }
  function project(v) {
    const [x, y, z] = view(v);
    const k = FOCAL / (DIST - z);
    return [W / 2 + x * k, W / 2 - y * k];
  }
  function spin(v, a, angle) {
    const i = (a + 1) % 3, j = (a + 2) % 3, out = v.slice();
    out[i] = v[i] * Math.cos(angle) - v[j] * Math.sin(angle);
    out[j] = v[i] * Math.sin(angle) + v[j] * Math.cos(angle);
    return out;
  }
  // 面が見えているか
  function faces(center, normal) {
    const c = view(center), n = view(normal);
    return -c[0] * n[0] - c[1] * n[1] + (DIST - c[2]) * n[2] > 0;
  }
  function path2d(points) {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.closePath();
  }
  // 面の4つの角。c は面の中心、n は向き、r は半分の大きさ（どれもキューブの座標）
  function corners(c, n, r) {
    const a = n.findIndex(x => x);
    const i = (a + 1) % 3, j = (a + 2) % 3;
    return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => {
      const p = c.slice();
      p[i] += u * r;
      p[j] += v * r;
      return p;
    });
  }

  function draw() {
    const n = state.size;
    ctx.clearRect(0, 0, W, W);
    drawn = [];
    const colorAt = new Map(state.stickers.map(s => [`${s.p}|${s.n}`, s]));
    // 回す段があるときは、その軸で 3 つまでの板に分けて、奥の板から描く
    const a = anim ? anim.m.a : 0;
    const all = C.coords(n);
    let slabs = [all];
    if (anim) slabs = [all.filter(x => x < anim.m.l), [anim.m.l], all.filter(x => x > anim.m.l)].filter(s => s.length);
    const axis = [0, 0, 0];
    axis[a] = 1;
    const toCamera = view(axis);
    const eye = DIST * toCamera[2]; // 軸の上でのカメラの位置
    const far = slab => Math.abs((slab[0] + slab[slab.length - 1]) / 2 / n - eye);
    slabs.sort((x, y) => far(y) - far(x));

    for (const slab of slabs) {
      const angle = anim && slab[0] === anim.m.l && slab.length === 1
        ? anim.m.d * Math.PI / 2 * (1 - Math.cos(Math.PI * anim.t)) / 2 : 0;
      const place = v => spin(v.map(x => x / n), a, angle);
      for (const x of all) for (const y of all) for (const z of all) {
        const p = [x, y, z];
        if (!slab.includes(p[a])) continue;
        for (let k = 0; k < 6; k++) {
          const normal = [0, 0, 0];
          const ax = k >> 1, sign = k % 2 ? -1 : 1;
          normal[ax] = sign;
          // 同じ板の中の、となりに面している所は見えない
          const next = p[ax] + 2 * sign;
          if (Math.abs(next) <= n - 1 && (ax !== a || slab.includes(next))) continue;
          const c = p.map((q, i) => q + normal[i]);
          const turned = spin(normal, a, angle);
          if (!faces(place(c), turned)) continue;
          path2d(corners(c, normal, 1).map(v => project(place(v))));
          ctx.fillStyle = '#10131c';
          ctx.fill();
          const s = colorAt.get(`${p}|${normal}`);
          if (!s) continue;
          const points = corners(c, normal, 0.86).map(v => project(place(v)));
          path2d(points);
          ctx.fillStyle = COLORS[s.c];
          ctx.fill();
          drawn.push({ s, points });
        }
      }
    }
    if (!anim && !queue.length && state.guide) drawGuide();
  }

  // ガイド: 次に回す段を光らせて、動く向きを矢印で出す
  function drawGuide() {
    const m = C.hint(state.path);
    if (!m) return;
    const n = state.size;
    for (const { s, points } of drawn) {
      if (s.p[m.a] !== m.l) continue;
      const axis = [0, 0, 0];
      axis[m.a] = m.d;
      const c = s.p.map((q, i) => (q + s.n[i]) / n);
      // 動く向き = 軸 × 位置
      const v = [0, 1, 2].map(i => axis[(i + 1) % 3] * s.p[(i + 2) % 3] - axis[(i + 2) % 3] * s.p[(i + 1) % 3]);
      const t = [0, 1, 2].map(i => (s.n[i] ? 0 : Math.sign(v[i])));
      // 面の中で、回る向きにいちばん近い方向
      const main = t.map((x, i) => (Math.abs(v[i]) === Math.max(...v.map((y, j) => (s.n[j] ? 0 : Math.abs(y)))) && !s.n[i] ? x : 0));
      path2d(points);
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#ff3df0';
      ctx.stroke();
      const first = main.findIndex(x => x);
      if (first < 0) continue;
      const dir = [0, 0, 0];
      dir[first] = main[first];
      const tail = project(c.map((q, i) => q - dir[i] * 0.55 / n));
      const tip = project(c.map((q, i) => q + dir[i] * 0.6 / n));
      const ang = Math.atan2(tip[1] - tail[1], tip[0] - tail[0]);
      const size = Math.hypot(tip[0] - tail[0], tip[1] - tail[1]);
      const head = [ang + 2.5, ang - 2.5].map(q => [tip[0] + Math.cos(q) * size * 0.45, tip[1] + Math.sin(q) * size * 0.45]);
      for (const [width, color] of [[11, '#fff'], [6, '#111']]) {
        ctx.lineWidth = width;
        ctx.strokeStyle = color;
        ctx.lineCap = ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(...tail); ctx.lineTo(...tip);
        ctx.moveTo(...head[0]); ctx.lineTo(...tip); ctx.lineTo(...head[1]);
        ctx.stroke();
      }
    }
  }

  // ---- 進行 ----
  const busy = () => queue.some(q => q.kind === 'mix') || anim?.kind === 'mix';
  function push(m, kind = 'play') {
    if (busy() && kind !== 'mix') return;
    if (kind === 'help') state.helped = true;
    queue.push({ m, kind, t: 0, sec: kind === 'mix' ? 0.06 : 0.18 });
  }
  function finish(q) {
    C.turn(state.stickers, q.m);
    C.record(state.path, q.m);
    if (q.kind === 'mix') {
      if (!queue.length) { say(state.guide ? '矢印のとおりに回すと、そろうよ' : 'そろえよう！'); save(); }
      return;
    }
    sound('click');
    if (state.playing) state.moves++;
    if (C.solved(state.stickers)) {
      state.path = [];
      if (state.playing) win();
    }
    save();
  }
  const bestKey = () => `${state.size}${state.helped ? 'g' : ''}`;
  function win() {
    state.playing = false;
    queue = [];
    const key = bestKey();
    const old = state.best[key];
    if (!old || state.time < old) state.best[key] = state.time;
    sound('win');
    say(`そろった！ ${clock(state.time)}・${state.moves}手${!old || state.time < old ? '（新記録）' : ''}`);
  }
  function mix() {
    queue = [];
    anim = null;
    Object.assign(state, { stickers: C.create(state.size), path: [], moves: 0, time: 0, playing: true, helped: state.guide });
    say('まぜています…');
    for (const m of C.scramble(state.size)) push(m, 'mix');
    save();
  }
  function reset(size) {
    queue = [];
    anim = null;
    Object.assign(state, { size, stickers: C.create(size), path: [], moves: 0, time: 0, playing: false, helped: false });
    say('「まぜる」を押すと始まる');
    save();
  }

  const clock = sec => `${Math.floor(sec / 60)}:${(sec % 60).toFixed(1).padStart(4, '0')}`;
  function put(el, text) { if (el.textContent !== text) el.textContent = text; }
  function hud() {
    for (const n of C.SIZES) $(`size${n}`).className = state.size === n ? 'on' : '';
    $('on').className = state.guide ? 'on' : '';
    $('off').className = state.guide ? '' : 'on';
    put($('time'), `⏱ ${clock(state.time)}　${state.moves}手`);
    const best = state.best[`${state.size}${state.guide ? 'g' : ''}`];
    put($('best'), `ベスト（ガイド${state.guide ? '有り' : '無し'}） ${best ? clock(best) : '―'}`);
    const left = state.path.reduce((a, p) => a + (p.t === 2 ? 2 : 1), 0);
    put($('left'), state.guide && left ? `そろうまで あと${left}手` : '');
    $('step').hidden = !state.guide;
    $('step').disabled = !left || busy() || !!anim;
  }

  function frame(now) {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    // 時間は、まぜ終わって最初の1手から
    if (state.playing && !busy() && (state.moves || anim?.kind === 'play' || anim?.kind === 'help')) state.time += dt;
    if (anim && (anim.t += dt / anim.sec) >= 1) {
      const done = anim;
      anim = null;
      finish(done);
    }
    if (!anim && queue.length) anim = queue.shift();
    draw();
    hud();
    requestAnimationFrame(frame);
  }

  // ---- 操作: キューブの上をなぞると段が回り、外をなぞると見る向きが変わる ----
  const point = e => {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * W];
  };
  function inside([x, y], pts) {
    let hit = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [ax, ay] = pts[i], [bx, by] = pts[j];
      if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) hit = !hit;
    }
    return hit;
  }
  // シール s を、画面の g の向きになぞったときの手
  function swipe(s, g) {
    const n = state.size;
    const c = s.p.map((q, i) => (q + s.n[i]) / n);
    const from = project(c);
    let best = null;
    for (let i = 0; i < 3; i++) {
      if (s.n[i]) continue;
      for (const sign of [1, -1]) {
        const to = project(c.map((q, k) => q + (k === i ? sign * 0.2 : 0)));
        const v = [to[0] - from[0], to[1] - from[1]];
        const score = (v[0] * g[0] + v[1] * g[1]) / Math.hypot(...v);
        if (!best || score > best.score) best = { score, t: [0, 1, 2].map(k => (k === i ? sign : 0)) };
      }
    }
    // 回る軸 = 面の向き × なぞった向き
    const w = [0, 1, 2].map(i => s.n[(i + 1) % 3] * best.t[(i + 2) % 3] - s.n[(i + 2) % 3] * best.t[(i + 1) % 3]);
    const a = w.findIndex(x => x);
    return { a, l: s.p[a], d: w[a] };
  }

  canvas.addEventListener('pointerdown', e => {
    canvas.setPointerCapture?.(e.pointerId);
    const p = point(e);
    const hit = [...drawn].reverse().find(d => inside(p, d.points));
    drag = { from: p, prev: p, sticker: hit?.s };
  });
  canvas.addEventListener('pointermove', e => {
    if (!drag) return;
    const p = point(e);
    if (drag.sticker) {
      const g = [p[0] - drag.from[0], p[1] - drag.from[1]];
      if (Math.hypot(...g) < 30) return;
      if (!anim && !queue.length) push(swipe(drag.sticker, g));
      drag = null;
    } else {
      yaw += (p[0] - drag.prev[0]) * 0.008;
      pitch = Math.max(-1.4, Math.min(1.4, pitch + (p[1] - drag.prev[1]) * 0.008));
      drag.prev = p;
    }
  });
  for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, () => { drag = null; });

  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const arrow = { ArrowLeft: [-0.25, 0], ArrowRight: [0.25, 0], ArrowUp: [0, -0.25], ArrowDown: [0, 0.25] }[e.key];
    if (arrow) {
      e.preventDefault();
      yaw += arrow[0];
      pitch = Math.max(-1.4, Math.min(1.4, pitch + arrow[1]));
      return;
    }
    const key = KEYS[e.key.toLowerCase()];
    if (!key) return;
    const [a, sign, d] = key;
    push({ a, l: sign * (state.size - 1), d: e.shiftKey ? -d : d });
  });

  for (const n of C.SIZES) $(`size${n}`).onclick = () => {
    if (n === state.size) return;
    if (state.playing && state.moves && !confirm('今のキューブはやめて、大きさを変えますか？')) return;
    reset(n);
  };
  $('on').onclick = () => { state.guide = true; if (state.playing) state.helped = true; save(); };
  $('off').onclick = () => { state.guide = false; save(); };
  $('mix').onclick = () => { sound('card'); mix(); };
  $('back').onclick = () => { yaw = -0.6; pitch = 0.5; };
  $('step').onclick = () => {
    const m = C.hint(state.path);
    if (m && !anim && !queue.length) push(m, 'help');
  };
  window.addEventListener('pagehide', save);
  say(state.path.length ? 'つづきから' : '「まぜる」を押すと始まる');
  requestAnimationFrame(now => { last = now; frame(now); });
})();
