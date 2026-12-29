(function () {
  const K = window.Keshi;
  const $ = id => document.getElementById(id);
  const canvas = $('view');
  const g = canvas.getContext('2d');
  const PLAYERS = [{ name: '1P', color: '#ff5d6c' }, { name: '2P', color: '#3d9bff' }];
  const LOOK = {
    normal: { desk: '#c89a62', line: '#b58550' },
    ice: { desk: '#cdefff', line: '#ffffff' },
    rubber: { desk: '#4b5560', line: '#3a434d' },
  };

  let stage = 'normal';
  let size = 'large';
  let shape = 'rect';
  const MODES = { cpu: '1人（CPUと）', two: '2人' };
  let mode = 'two';
  const kinds = ['rect', 'rect']; // 1P と 2P（CPU）の消しゴムの形
  let timer = null; // CPU が考えている間
  const isCpu = () => mode === 'cpu' && turn === 1;
  let list;
  let opened = []; // ランダム穴あきで開いたマス
  let tense = false; // 緊張モード
  let moves = 0;
  const scaleAt = n => (tense ? K.shrink(n) : 1);
  let turn = 0;
  let first = 0;
  let phase; // aim（ねらう） | move（すべる） | over
  let angle = [0, 180];
  let power = [5, 5];
  const wins = [0, 0];

  function newGame() {
    list = K.fresh(size, shape, kinds, K.STAGES[stage].scale);
    opened = [];
    moves = 0;
    turn = first;
    phase = 'aim';
    angle = [0, 180];
    $('result').hidden = true;
    show();
    cpuTurn();
  }

  // CPU の番: 少し待って、ねらいを見せてから打つ
  function cpuTurn() {
    clearTimeout(timer);
    if (!isCpu() || phase !== 'aim') return;
    timer = setTimeout(() => {
      const m = K.cpuMove(list, turn, stage, size, shape, Math.random, opened, scaleAt(moves), scaleAt(moves + 1));
      angle[turn] = m.angle;
      power[turn] = m.power;
      show();
      timer = setTimeout(fire, 700);
    }, 400);
  }

  const nameOf = i => (mode === 'cpu' && i === 1 ? 'CPU' : PLAYERS[i].name);

  function show() {
    $('turn').textContent = phase === 'move' ? '…' : `${nameOf(turn)} の番`;
    if (tense && phase === 'aim') $('turn').textContent += `　机 ${Math.round(scaleAt(moves) * 15)}/15（あと${2 - moves % 2}手で縮む）`;
    $('turn').style.color = PLAYERS[turn].color;
    $('wins').textContent = `1P ${wins[0]}勝・${nameOf(1)} ${wins[1]}勝`;
    $('angle').value = angle[turn];
    $('deg').textContent = `${angle[turn]}°`;
    for (const b of $('powers').children) b.classList.toggle('on', Number(b.textContent) === power[turn]);
    for (const b of $('stages').children) b.classList.toggle('on', b.dataset.stage === stage);
    for (const b of $('sizes').children) b.classList.toggle('on', b.dataset.size === size);
    for (const b of $('shapes').children) b.classList.toggle('on', b.dataset.shape === shape);
    for (const [i, id] of ['eraser1', 'eraser2'].entries()) {
      $(id).firstElementChild.textContent = `${nameOf(i)}の消しゴム`;
      for (const b of $(id).querySelectorAll('button')) b.classList.toggle('on', b.dataset.kind === kinds[i]);
    }
    for (const b of $('tense').querySelectorAll('button')) b.classList.toggle('on', (b.dataset.on === '1') === tense);
    for (const b of $('modes').children) b.classList.toggle('on', b.dataset.mode === mode);
    for (const id of ['go', 'left', 'right', 'angle']) $(id).disabled = phase !== 'aim' || isCpu();
    for (const b of $('powers').children) b.disabled = isCpu();
  }

  function aim(deg) {
    if (phase !== 'aim' || isCpu()) return;
    angle[turn] = ((Math.round(deg) % 360) + 360) % 360;
    show();
  }

  function setPower(p) {
    if (phase !== 'aim' || isCpu()) return;
    power[turn] = Math.max(1, Math.min(10, p));
    show();
  }

  function go() {
    if (!isCpu()) fire();
  }

  function fire() {
    if (phase !== 'aim') return;
    K.flick(list[turn], angle[turn], power[turn]);
    phase = 'move';
    window.TKSound?.play('shoot');
    show();
  }

  function settle() {
    // 緊張モード: 2手ごとに机が縮み、外に出た消しゴムは落ちる
    if (!list.some(e => e.out)) {
      const before = scaleAt(moves);
      moves++;
      if (scaleAt(moves) !== before) {
        const d = K.table(size, shape, opened, scaleAt(moves));
        for (const e of list) if (!K.onDesk(d, e.x, e.y)) e.out = true;
        window.TKSound?.play('alert');
      }
    }
    const [a, b] = list.map(e => e.out);
    if (!a && !b) {
      // ランダム穴あきは、1手ごとに穴が1つ増える。穴移動は、前の穴が閉まって、別のマスが開く
      const hole = K.nextHole(list, size, shape, opened, Math.random, scaleAt(moves));
      if (hole !== null) {
        if (shape.endsWith('move')) opened = [hole];
        else opened.push(hole);
        window.TKSound?.play('boom');
      }
      turn = 1 - turn;
      phase = 'aim';
    } else {
      phase = 'over';
      if (a && b) $('winner').textContent = '引き分け！';
      else {
        const w = a ? 1 : 0;
        wins[w]++;
        $('winner').textContent = `${nameOf(w)} の勝ち！`;
      }
      first = 1 - first; // 次は、もう一人が先
      $('result').hidden = false;
      window.TKSound?.play(mode === 'cpu' && a && !b ? 'lose' : 'win');
    }
    show();
    cpuTurn();
  }

  function drawDesk() {
    const { x1, y1, x2, y2 } = K.SIZES[size];
    const d = K.table(size, shape, opened, scaleAt(moves));
    const path = (d2 = d) => {
      const d = d2;
      g.beginPath();
      if (d.r) g.arc(d.cx, d.cy, d.r, 0, Math.PI * 2);
      else d.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
    };
    g.fillStyle = '#1b1430';
    g.fillRect(0, 0, K.W, K.H);
    g.fillStyle = LOOK[stage].desk;
    path();
    g.fill();
    g.strokeStyle = LOOK[stage].line;
    g.lineWidth = 3;
    g.save();
    path();
    g.clip(); // もようは机の上だけ
    g.beginPath();
    if (stage === 'normal') for (let y = y1 + 60; y < y2; y += 60) { g.moveTo(x1, y); g.lineTo(x2, y); }
    if (stage === 'ice') for (let x = x1 + 40; x < x2 - 100; x += 130) { g.moveTo(x, y1 + 120); g.lineTo(x + 90, y1 + 30); g.moveTo(x + 40, y2 - 40); g.lineTo(x + 90, y2 - 90); }
    if (stage === 'rubber') for (let x = x1 + 40; x < x2; x += 40) { g.moveTo(x, y1); g.lineTo(x, y2); }
    g.stroke();
    g.restore();
    g.strokeStyle = '#fff';
    path();
    g.stroke();
    if (d.grid) {
      // マスの線と、穴
      g.save();
      g.lineWidth = 1;
      g.strokeStyle = 'rgba(0, 0, 0, 0.25)';
      const [[left, top], , [right, bottom]] = d.pts;
      g.beginPath();
      for (let i = 1; i < d.grid; i++) {
        const x = left + (right - left) * i / d.grid, y = top + (bottom - top) * i / d.grid;
        g.moveTo(x, top); g.lineTo(x, bottom); g.moveTo(left, y); g.lineTo(right, y);
      }
      g.stroke();
      g.lineWidth = 3;
      g.strokeStyle = '#fff';
      g.fillStyle = '#1b1430';
      for (const o of d.holes) {
        g.fillRect(o.x1, o.y1, o.x2 - o.x1, o.y2 - o.y1);
        g.strokeRect(o.x1, o.y1, o.x2 - o.x1, o.y2 - o.y1);
      }
      g.restore();
    }
  }

  // 緊張モード: 次に縮む大きさを、赤い点線で見せる
  function drawNext() {
    if (!tense || phase !== 'aim' || scaleAt(moves + 1) === scaleAt(moves)) return;
    const d = K.table(size, shape, opened, scaleAt(moves + 1));
    g.save();
    g.setLineDash([12, 8]);
    g.lineWidth = 3;
    g.strokeStyle = '#ff2d2d';
    g.beginPath();
    if (d.r) g.arc(d.cx, d.cy, d.r, 0, Math.PI * 2);
    else d.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.stroke();
    g.restore();
  }

  function drawEraser(e, i) {
    const kind = K.ERASERS[e.kind];
    const path = () => {
      g.beginPath();
      if (kind.r) g.arc(0, 0, kind.r, 0, Math.PI * 2);
      else kind.pts.forEach(([x, y], n) => (n ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
    };
    g.save();
    g.translate(e.x, e.y);
    if (e.out) { g.globalAlpha = 0.4; g.scale(0.7, 0.7); }
    g.save();
    g.rotate(e.a);
    g.scale(e.s, e.s);
    path();
    g.fillStyle = '#fbfbf6';
    g.fill();
    g.save();
    g.clip();
    g.fillStyle = PLAYERS[i].color; // 紙のカバー
    g.fillRect(-20, -60, 52, 120);
    g.restore();
    path();
    g.strokeStyle = '#333';
    g.lineWidth = 2;
    g.stroke();
    g.restore();
    // 名前は、回っても読めるように、まっすぐ書く
    g.font = `bold ${Math.round(20 * e.s)}px sans-serif`;
    g.fillStyle = '#fff';
    g.strokeStyle = '#333';
    g.lineWidth = 3;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.strokeText(nameOf(i), 0, 0);
    g.fillText(nameOf(i), 0, 0);
    g.restore();
  }

  function drawArrow() {
    const e = list[turn];
    const len = 40 + power[turn] * 14;
    g.save();
    g.translate(e.x, e.y);
    g.rotate(angle[turn] * Math.PI / 180);
    g.strokeStyle = g.fillStyle = '#ffe066';
    g.lineWidth = 6;
    g.shadowColor = '#000';
    g.shadowBlur = 4;
    g.beginPath(); g.moveTo(30, 0); g.lineTo(len, 0); g.stroke();
    g.beginPath(); g.moveTo(len + 18, 0); g.lineTo(len - 2, -12); g.lineTo(len - 2, 12); g.closePath(); g.fill();
    g.restore();
  }

  function draw() {
    drawDesk();
    drawNext();
    list.forEach(drawEraser);
    if (phase === 'aim') drawArrow();
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (phase === 'move') {
      if (K.step(list, stage, dt, size, shape, opened, scaleAt(moves)) > 40) window.TKSound?.play('hit');
      if (!K.moving(list)) settle();
    }
    draw();
    requestAnimationFrame(frame);
  }

  // ステージをえらぶと、はじめから
  for (const [key, name] of Object.entries(MODES)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.mode = key;
    b.textContent = name;
    b.onclick = () => { mode = key; wins[0] = wins[1] = 0; first = 0; b.blur(); newGame(); };
    $('modes').appendChild(b);
  }
  for (const [i, id] of ['eraser1', 'eraser2'].entries()) {
    for (const [key, name] of Object.entries(K.ERASER_NAMES)) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.kind = key;
      b.textContent = name;
      b.onclick = () => { kinds[i] = key; b.blur(); newGame(); };
      $(id).appendChild(b);
    }
  }
  for (const [on, name] of [[false, 'なし'], [true, 'あり']]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.on = on ? '1' : '0';
    b.textContent = name;
    b.onclick = () => { tense = on; b.blur(); newGame(); };
    $('tense').appendChild(b);
  }
  for (const [key, s] of Object.entries(K.STAGES)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.stage = key;
    b.textContent = `${s.name}（${s.text}）`;
    b.onclick = () => { stage = key; b.blur(); newGame(); };
    $('stages').appendChild(b);
  }
  for (const [key, s] of Object.entries(K.SIZES)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.size = key;
    b.textContent = s.name;
    b.onclick = () => { size = key; b.blur(); newGame(); };
    $('sizes').appendChild(b);
  }
  for (const [key, name] of Object.entries(K.SHAPES)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.shape = key;
    b.textContent = name;
    b.onclick = () => { shape = key; b.blur(); newGame(); };
    $('shapes').appendChild(b);
  }
  for (let p = 1; p <= 10; p++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = p;
    b.onclick = () => { b.blur(); setPower(p); };
    $('powers').appendChild(b);
  }
  $('angle').oninput = e => aim(Number(e.target.value));
  $('left').onclick = () => aim(angle[turn] - 5);
  $('right').onclick = () => aim(angle[turn] + 5);
  $('go').onclick = go;
  $('again').onclick = newGame;

  // ドラッグした向きが、そのまま角度になる
  let dragging = false;
  function pointAt(e) {
    const r = canvas.getBoundingClientRect();
    const x = (e.clientX - r.left) * K.W / r.width;
    const y = (e.clientY - r.top) * K.H / r.height;
    const me = list[turn];
    if (Math.hypot(x - me.x, y - me.y) > 10) aim(Math.atan2(y - me.y, x - me.x) * 180 / Math.PI);
  }
  canvas.addEventListener('pointerdown', e => { dragging = true; canvas.setPointerCapture?.(e.pointerId); pointAt(e); });
  canvas.addEventListener('pointermove', e => { if (dragging) pointAt(e); });
  for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, () => { dragging = false; });

  window.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (phase === 'over') newGame(); else if (!e.repeat) go();
      return;
    }
    const act = { ArrowLeft: () => aim(angle[turn] - (e.shiftKey ? 15 : 3)), ArrowRight: () => aim(angle[turn] + (e.shiftKey ? 15 : 3)), ArrowUp: () => setPower(power[turn] + 1), ArrowDown: () => setPower(power[turn] - 1) }[e.key];
    if (act) { e.preventDefault(); act(); }
  });

  newGame();
  requestAnimationFrame(frame);
})();
