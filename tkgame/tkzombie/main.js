(function () {
  const Z = window.Zombie;
  const $ = id => document.getElementById(id);
  const ctx = $('view').getContext('2d');
  const CELL = 700 / Z.SIDE;
  const STORE = 'tkzombie-save', BEST = 'tkzombie-best';
  const MAT = { wood: '🪵', iron: '🔩', can: '🥫', water: '💧', med: '💊' };
  const NAMES = { fence: '🚧 さくを直す', wall: '🧱 さくを強化', bat: '🏏 バット', gun: '🔫 銃', ammo: '🎯 弾を作る', bed: '🛏️ ベッド', mate: '🧑‍🤝‍🧑 仲間を呼ぶ' };
  const USE = { eat: ['🥫 食べる', 'can'], drink: ['💧 飲む', 'water'], heal: ['💊 薬を使う', 'med'] };
  const ICON = { crate: '📦', car: '🚗', shop: '🏪', tap: '🚰', box: '🧰' };
  const LOSE = { infect: '感染して、ゾンビになってしまった…', zombie: 'ゾンビにやられた…', thirst: 'のどがかわいて、たおれた…', hunger: 'おなかがすいて、たおれた…' };

  let state = Z.fresh();
  let playing = false;
  let last = 0;

  const say = text => { $('message').textContent = text; };
  const sound = name => window.TKSound?.play(name);
  const load = key => { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } };
  const store = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* 保存できなくても遊べる */ } };
  const clear = () => { try { localStorage.removeItem(STORE); } catch (e) { /* 保存できなくても遊べる */ } };
  const showBest = () => { const b = load(BEST); $('best').textContent = b ? `いちばん長く生きた日: ${b}日目` : ''; };
  function save() {
    if (!playing) return;
    if (Z.day(state) > (load(BEST) || 0)) store(BEST, Z.day(state));
    store(STORE, state);
  }

  // 変わったときだけ書きかえる
  function put(id, text, disabled) {
    const el = $(id);
    if (el.textContent !== text) el.textContent = text;
    if (disabled !== undefined && el.disabled !== disabled) el.disabled = disabled;
  }

  function hud() {
    const b = state.bag;
    for (const k of ['hp', 'food', 'water', 'infect']) $(k).value = state[k];
    put('day', `${Z.day(state)}日目　${Z.isHorde(state) ? '🧟大群' : Z.isNight(state) ? '🌙夜' : '☀️昼'}　たおした数${state.kills}`);
    put('bag', `🪵${b.wood}　🔩${b.iron}　🥫${b.can}　💧${b.water}　💊${b.med}`);
    put('base', `🚧さく ${Math.ceil(state.fence)}/${Z.fenceMax(state)}${state.gun ? `　🔫弾 ${state.ammo}` : ''}`);
    for (const [what, [name, key]] of Object.entries(USE)) put(what, `${name}\n${b[key]}こ`, !playing || !b[key]);
    for (const [what, name] of Object.entries(NAMES)) {
      const c = Z.cost(state, what);
      const price = c ? Object.entries(c).map(([k, n]) => `${MAT[k]}${n}`).join(' ')
        : what === 'ammo' ? '銃がいる' : what === 'fence' ? '満タン' : 'できた！';
      const count = what === 'mate' ? ` ${state.mates.length}/${Z.MAX_MATES}` : what === 'wall' ? ` Lv${state.level + 1}` : '';
      put(what, `${name}${count}\n${price}`, !playing || !c || !Z.canPay(state, c));
    }
  }

  function emoji(text, x, y, size) {
    ctx.font = `${size}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    ctx.fillText(text, x, y);
  }
  const at = v => (v + 0.5) * CELL; // マスのまん中

  // 取り終わるまでのメーター
  function meter(x, y, p, color) {
    ctx.fillStyle = 'rgba(0,0,0,.65)';
    ctx.fillRect(x - 36, y, 72, 12);
    ctx.fillStyle = color;
    ctx.fillRect(x - 34, y + 2, 68 * p.done, 8);
    emoji(`あと${Math.ceil(p.left)}秒`, x, y - 10, 18);
  }

  function draw() {
    ctx.fillStyle = Z.isNight(state) ? '#23262f' : '#6b6f66';
    ctx.fillRect(0, 0, 700, 700);
    ctx.strokeStyle = 'rgba(255,255,255,.12)';
    ctx.lineWidth = 2;
    for (let i = 1; i < Z.SIDE; i++) {
      ctx.beginPath();
      ctx.moveTo(i * CELL, 0); ctx.lineTo(i * CELL, 700);
      ctx.moveTo(0, i * CELL); ctx.lineTo(700, i * CELL);
      ctx.stroke();
    }
    // 家と、さく
    ctx.fillStyle = 'rgba(255,220,120,.16)';
    ctx.fillRect(2 * CELL, 2 * CELL, 3 * CELL, 3 * CELL);
    if (state.fence > 0) {
      ctx.strokeStyle = state.fence < Z.fenceMax(state) * 0.3 ? '#ff5a5a' : state.level ? '#c9ced8' : '#c99a5b';
      ctx.lineWidth = 6 + Math.min(3, state.level) * 3;
      ctx.strokeRect(2 * CELL, 2 * CELL, 3 * CELL, 3 * CELL);
    }
    emoji(state.bed ? '🏠' : '⛺', at(Z.HOME.x), at(Z.HOME.y), 62);
    for (const t of state.things) emoji(ICON[t.kind], at(t.x), at(t.y), 52);
    state.mates.forEach((m, i) => {
      // 同じマスでも重ならないように、左右にずらす
      const x = at(m.x) + (i ? 26 : -26), y = at(m.y) + 12;
      emoji(i ? '👧' : '👦', x, y, 40);
      if (m.stop) emoji('💤', x, y - 30, 22);
    });
    emoji('🧍', at(state.me.x), at(state.me.y), 58);
    for (const z of state.zombies) {
      emoji('🧟', at(z.x), at(z.y), z.big ? 76 : 52);
      emoji('●'.repeat(Math.ceil(z.hp / (z.big ? 2 : 1))), at(z.x), at(z.y) - (z.big ? 46 : 34), 14);
    }
    const mine = Z.progress(state, state);
    if (mine) meter(at(state.me.x), at(state.me.y) - 34, mine, '#ffe066');
    // 仲間のメーターは、下に出して重ならないようにする
    state.mates.forEach((m, i) => {
      const p = Z.progress(state, m);
      if (p) meter(at(m.x) + (i ? 26 : -26), at(m.y) + 36, p, i ? '#ff8ad8' : '#38e8ff');
    });
  }

  function handle(e) {
    if (e === 'day') { say(`${Z.day(state)}日目の朝`); sound('even'); }
    else if (e === 'horde') { say('🧟 大群が来る！ 家にこもって備えよう'); sound('alert'); }
    else if (e === 'zombie') { if (state.zombies.length === 1) { say('🧟 ゾンビだ！ タップして攻撃'); sound('alert'); } }
    else if (e === 'bitten') { say('かまれてる！ ゾンビをタップ！'); sound('boom'); }
    else if (e === 'fenceDown') { say('さくがこわされた！'); sound('miss'); }
    else if (e === 'mateHungry') { say('仲間がおなかをすかせて手を止めた（缶詰がいる）'); sound('miss'); }
    else if (e === 'mateKill') { say('仲間がゾンビをたおした'); sound('ok'); }
    else if (e.startsWith('mate:')) { say(`仲間が${Z.ITEM[e.slice(5)]}を持ってきた`); sound('coin'); }
    else if (e.startsWith('got:')) { say(`${Z.ITEM[e.slice(4)]}を手に入れた`); sound('coin'); }
  }

  function finish() {
    playing = false;
    clear();
    if (Z.day(state) > (load(BEST) || 0)) store(BEST, Z.day(state));
    put('title', `${Z.day(state)}日目まで生き残った`);
    say(LOSE[state.over]);
    put('start', 'もう一度');
    showBest();
    $('cover').hidden = false;
    sound('lose');
  }

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (playing) {
      for (const e of Z.tick(state, dt, Math.random)) handle(e);
      if (state.over) finish();
    }
    draw();
    hud();
    requestAnimationFrame(frame);
  }

  function start(saved) {
    state = saved ? Z.restore(saved) : Z.fresh();
    playing = true;
    $('cover').hidden = true;
    say(saved ? '続きから' : '今のうちに、まわりの物を集めよう');
    save();
  }
  $('start').onclick = () => start(load(STORE));
  $('erase').onclick = () => {
    if (!confirm('記録を消して、最初からにしますか？')) return;
    clear();
    start(null);
  };
  window.addEventListener('pagehide', save);
  setInterval(save, 5000);

  $('view').addEventListener('pointerdown', e => {
    if (!playing) return;
    const r = $('view').getBoundingClientRect();
    const hit = Z.tap(state, Math.floor((e.clientX - r.left) / r.width * Z.SIDE), Math.floor((e.clientY - r.top) / r.height * Z.SIDE));
    if (hit === 'hit') sound('hit');
    if (hit === 'shot') sound('shoot');
    if (hit === 'kill') { say('ゾンビをたおした！'); sound('ok'); }
    if (hit === 'far') { say('とどかない！ 近づくか、銃がいる'); sound('miss'); }
  });
  for (const what of Object.keys(USE)) $(what).onclick = () => { if (playing && Z.use(state, what)) sound('ok'); };
  for (const what of Object.keys(NAMES)) {
    $(what).onclick = () => { if (playing && Z.build(state, what)) sound(what === 'wall' ? 'levelup' : 'ok'); };
  }

  showBest();
  const saved = load(STORE);
  if (saved) {
    state = Z.restore(saved);
    put('title', `${Z.day(state)}日目の続き`);
    put('start', 'つづきから');
  }
  requestAnimationFrame(now => { last = now; frame(now); });
})();
