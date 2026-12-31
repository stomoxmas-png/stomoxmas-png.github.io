(function () {
  const F = window.Factory;
  const $ = id => document.getElementById(id);
  const ctx = $('view').getContext('2d');
  const STORE = 'tkfactory-save';
  const NAMES = { belt: '➡️ ベルト', miner: '⛏️ 採掘機', furnace: '🔥 炉', assembler: '⚙️ 組立機', seller: '💰 出荷口', remove: '🧹 こわす' };
  const ICON = { miner: '⛏️', furnace: '🔥', assembler: '⚙️', seller: '💰' };
  const COLOR = { miner: '#8a6d3b', furnace: '#a3432f', assembler: '#39699e', seller: '#2f7d4f' };
  const ARROW = ['⬆️', '➡️', '⬇️', '⬅️'];
  // 目標。上から順に
  const GOALS = [
    ['鉱石を出荷しよう（採掘機を鉱石の上に置き、ベルトで出荷口へ）', s => s.total > 0],
    ['鉄板を出荷しよう（採掘機 → 炉 → 出荷口）', s => s.sold.ironPlate],
    ['銅板を出荷しよう', s => s.sold.copperPlate],
    ['部品を出荷しよう（鉄板と銅板を組立機へ）', s => s.sold.part],
    ['ロボットを出荷しよう（部品と鉄板を組立機へ）', s => s.sold.robot],
    ['工場をいちばん広くしよう', s => s.step >= 2],
    ['合計 100,000円かせごう', s => s.total >= 100000],
  ];

  let state = F.fresh();
  try {
    const saved = JSON.parse(localStorage.getItem(STORE));
    if (saved) state = F.restore(saved);
  } catch (e) { /* 保存がなくても遊べる */ }
  let tool = 'belt';
  let dir = 1;
  let drag = null;  // なぞっている途中の、直前のマス
  let start = null; // ベルトをなぞり始めたマス
  let recent = [];  // 直近60秒の売上 [時刻, 金額]
  let goal = -1;
  let last = 0;
  let erased = false;

  const say = text => { $('message').textContent = text; };
  const sound = name => window.TKSound?.play(name);
  function save() {
    if (erased) return;
    try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* 保存できなくても遊べる */ }
  }
  // 変わったときだけ書きかえる
  function put(id, text, disabled) {
    const el = $(id);
    if (el.textContent !== text) el.textContent = text;
    if (disabled !== undefined && el.disabled !== disabled) el.disabled = disabled;
  }
  const yen = n => `${Math.floor(n).toLocaleString('ja-JP')}円`;

  function hud() {
    put('money', `💰 ${yen(state.money)}`);
    put('rate', `この1分 +${yen(recent.reduce((a, r) => a + r[1], 0))}　合計 ${yen(state.total)}`);
    const n = GOALS.findIndex(([, done]) => !done(state));
    put('goal', n < 0 ? '🎉 目標をすべて達成！' : `目標: ${GOALS[n][0]}`);
    if (goal >= 0 && (n < 0 || n > goal)) sound('levelup');
    goal = n < 0 ? GOALS.length : n;
    for (const [key, name] of Object.entries(NAMES)) {
      put(key, key in F.TOOLS ? `${name}\n${F.TOOLS[key]}円` : name);
      $(key).className = tool === key ? 'on' : '';
    }
    put('turn', `🔄 向き ${ARROW[dir]}`);
    for (const [key, u] of Object.entries(F.UPGRADES)) {
      const lv = state.levels[key];
      const cost = F.upgradeCost(state, key);
      put(`up-${key}`, lv >= 5 ? `${u.name}\n最大` : `${u.name} Lv${lv + 1}\n${yen(cost)}`, lv >= 5 || state.money < cost);
    }
    const e = F.EXPAND[state.step];
    put('expand', e ? `工場を広げる\n${yen(e)}` : '工場は最大', !e || state.money < e);
  }

  function emoji(text, x, y, size) {
    ctx.font = `${size}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    ctx.fillText(text, x, y);
  }

  function item(kind, x, y, r) {
    ctx.fillStyle = { iron: '#6f7b8a', copper: '#b8733a', ironPlate: '#d7dde6', copperPlate: '#ffa45c' }[kind] || '#222b';
    if (kind === 'part' || kind === 'robot') emoji(kind === 'part' ? '🔩' : '🤖', x, y, r * 2.4);
    else if (kind.endsWith('Plate')) ctx.fillRect(x - r, y - r * 0.6, r * 2, r * 1.2);
    else {
      ctx.beginPath();
      ctx.arc(x, y, r * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function draw(now) {
    const n = F.size(state);
    const cell = 700 / n;
    ctx.fillStyle = '#2b3040';
    ctx.fillRect(0, 0, 700, 700);
    ctx.strokeStyle = 'rgba(255,255,255,.1)';
    ctx.lineWidth = 1;
    const spot = i => [(i % F.MAP) * cell, Math.floor(i / F.MAP) * cell];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) ctx.strokeRect(x * cell, y * cell, cell, cell);
    for (const [key, kind] of Object.entries(F.DEPOSITS)) {
      const [x, y] = spot(Number(key));
      if (x >= 700 || y >= 700) continue;
      ctx.fillStyle = kind === 'iron' ? '#56657a' : '#8a5630';
      ctx.fillRect(x + 2, y + 2, cell - 4, cell - 4);
      emoji(kind === 'iron' ? '鉄' : '銅', x + cell / 2, y + cell / 2, cell * 0.4);
    }
    for (const [key, c] of Object.entries(state.cells)) {
      const [x, y] = spot(Number(key));
      const mx = x + cell / 2;
      const my = y + cell / 2;
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(c.dir * Math.PI / 2);
      if (c.type === 'belt') {
        ctx.fillStyle = '#555d73';
        ctx.fillRect(-cell * 0.34, -cell / 2, cell * 0.68, cell);
        // 流れる矢じるし
        ctx.strokeStyle = '#ffd84a';
        ctx.lineWidth = 3;
        for (let k = 0; k < 2; k++) {
          const p = cell / 2 - ((now / 800 + k / 2) % 1) * cell * 0.8;
          ctx.beginPath();
          ctx.moveTo(-cell * 0.14, p); ctx.lineTo(0, p - cell * 0.12); ctx.lineTo(cell * 0.14, p);
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = COLOR[c.type];
        ctx.fillRect(-cell * 0.44, -cell * 0.44, cell * 0.88, cell * 0.88);
        if (c.type !== 'seller') {
          // 出口の向き
          ctx.fillStyle = '#ffd84a';
          ctx.beginPath();
          ctx.moveTo(-cell * 0.16, -cell * 0.34); ctx.lineTo(0, -cell * 0.52); ctx.lineTo(cell * 0.16, -cell * 0.34);
          ctx.fill();
        }
      }
      ctx.restore();
      if (c.type === 'belt') {
        if (c.item) {
          const step = c.t - 0.5;
          item(c.item, mx + [0, 1, 0, -1][c.dir] * step * cell, my + [-1, 0, 1, 0][c.dir] * step * cell, cell * 0.18);
        }
        continue;
      }
      emoji(ICON[c.type], mx, my, cell * 0.45);
      // 中に入っている材料と、できた物
      c.held.forEach((h, k) => item(h, x + cell * (0.2 + k * 0.3), y + cell * 0.82, cell * 0.1));
      if (c.out) item(c.out, x + cell * 0.8, y + cell * 0.82, cell * 0.12);
    }
  }

  function frame(now) {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    for (const e of F.tick(state, dt)) recent.push([now, e.got]);
    recent = recent.filter(r => now - r[0] < 60000);
    draw(now);
    hud();
    requestAnimationFrame(frame);
  }

  function cellAt(e) {
    const r = $('view').getBoundingClientRect();
    const n = F.size(state);
    const x = Math.floor((e.clientX - r.left) / r.width * n);
    const y = Math.floor((e.clientY - r.top) / r.height * n);
    return x >= 0 && y >= 0 && x < n && y < n ? y * F.MAP + x : -1;
  }

  function put1(i, d) {
    if (tool === 'remove') {
      if (F.remove(state, i)) sound('drop');
      return;
    }
    if (tool === 'miner' && !F.DEPOSITS[i]) { say('採掘機は「鉄」「銅」のマスに置こう'); sound('miss'); return; }
    if (F.place(state, i, tool, d)) {
      sound('click');
      // 採掘機をベルトのとなりに置いたら、出口をベルトへ
      if (tool === 'miner') for (let k = 0; k < 4; k++) F.connect(state, F.next(state, i, k), 'miner');
    }
    else { say('お金が足りない'); sound('miss'); }
  }

  $('view').addEventListener('pointerdown', e => {
    const i = cellAt(e);
    if (i < 0) return;
    $('view').setPointerCapture?.(e.pointerId);
    drag = i;
    const c = state.cells[i];
    // 同じ物をもう一度おすと、向きが回る
    if (c && c.type === tool) { c.dir = (c.dir + 1) % 4; dir = c.dir; sound('click'); }
    // ベルトは、機械の上からなぞり始めても機械を残す
    else if (!(tool === 'belt' && c && c.type !== 'belt')) put1(i, dir);
    start = tool === 'belt' ? i : null;
    say('');
  });
  // ベルトと「こわす」は、なぞって続けて置ける
  $('view').addEventListener('pointermove', e => {
    if (drag === null || (tool !== 'belt' && tool !== 'remove')) return;
    const i = cellAt(e);
    if (i < 0 || i === drag) return;
    const d = [-F.MAP, 1, F.MAP, -1].indexOf(i - drag);
    if (tool === 'belt') {
      if (d < 0) return;
      dir = d;
      // 通ってきたベルトと機械の出口は、進む向きにそろえる
      if (state.cells[drag]) state.cells[drag].dir = d;
      const c = state.cells[i];
      if (!c) put1(i, d);
      else if (c.type === 'belt') c.dir = d;
    } else put1(i, dir);
    drag = i;
  });
  for (const type of ['pointerup', 'pointercancel']) $('view').addEventListener(type, () => {
    if (start !== null) F.connect(state, start);
    drag = start = null;
  });

  for (const key of Object.keys(NAMES)) $(key).onclick = () => { tool = key; };
  $('turn').onclick = () => { dir = (dir + 1) % 4; };
  for (const key of Object.keys(F.UPGRADES)) $(`up-${key}`).onclick = () => { if (F.upgrade(state, key)) sound('levelup'); };
  $('expand').onclick = () => { if (F.expand(state)) { sound('levelup'); say('工場が広くなった！'); } };
  $('erase').onclick = () => {
    if (!confirm('記録を消して、最初からにしますか？')) return;
    erased = true;
    try { localStorage.removeItem(STORE); } catch (e) { /* 保存できなくても遊べる */ }
    location.reload();
  };
  window.addEventListener('pagehide', save);
  setInterval(save, 5000);
  requestAnimationFrame(now => { last = now; frame(now); });
})();
