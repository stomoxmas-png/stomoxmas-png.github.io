(function () {
  const M = window.Mountain;
  const $ = id => document.getElementById(id);
  const ctx = $('view').getContext('2d');
  const CELL = 700 / M.SIDE;
  const STORE = 'tkmountain-save', BEST = 'tkmountain-best';
  const MAT = { wood: '🪵', stone: '🪨', meat: '🥩', fish: '🐟', cooked: '🍖' };
  const NAMES = { fire: '🔥 木をくべる', cook: '🍳 肉を焼く', cookfish: '🐟 魚を焼く', tent: '⛺ テント', axe: '🪓 斧', spear: '🔱 槍', smoker: '💨 燻製機', purifier: '🚰 浄水器', mate: '🧑‍🤝‍🧑 仲間を呼ぶ', smoke: '🥓 燻製にする' };
  const ICON = { tree: '🌲', rock: '🪨', rabbit: '🐇' };
  const GROUND = [['#cfe8b0', '#6f8a78'], ['#d9d2bd', '#7d7f96'], ['#eef4fb', '#8fa0c8']]; // 高さごとの、昼と夜の地面
  const LOSE = { cold: 'こごえて、たおれた…', hunger: 'おなかがすいて、たおれた…', thirst: 'のどがかわいて、たおれた…', bear: '熊にやられた…' };

  let state = M.fresh();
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
    if (M.day(state) > (load(BEST) || 0)) store(BEST, M.day(state));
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
    for (const k of ['hp', 'food', 'water', 'warm']) $(k).value = state[k];
    put('day', `${M.day(state)}日目　${M.isNight(state) ? '🌙夜' : '☀️昼'}　${M.ALTS[state.alt].name}`);
    put('bag', `🪵${b.wood}　🪨${b.stone}　🥩${b.meat}　🐟${b.fish}　💧${b.bottle}　🔥あと${Math.ceil(state.fires[state.alt])}秒`);
    const ready = M.ready(state);
    // 焼いた物と燻製の数と、いちばん早い残り時間
    const clock = sec => `${Math.floor(Math.ceil(sec) / 60)}:${String(Math.ceil(sec) % 60).padStart(2, '0')}`;
    const list = (name, meals, key, word) => meals.length ? `${name}×${meals.length}（${word}${clock(Math.min(...meals.map(m => m[key])))}）` : '';
    put('meals', [
      list('🍖焼き', ready.filter(m => !m.smoked), 'left', 'くさるまで'),
      list('🥓燻製', ready.filter(m => m.smoked), 'left', 'くさるまで'),
      list('💨燻製中', state.meals.filter(m => m.wait > 0), 'wait', 'あと'),
    ].filter(Boolean).join('　'));
    put('drink', state.purifier ? `💧 水を飲む\n${b.bottle}こ` : '💧 飲む\n（浄水器必要）', !playing || !b.bottle);
    put('eat', `🍴 食べる\n${ready.length}こ`, !playing || !ready.length);
    for (const [what, name] of Object.entries(NAMES)) {
      const c = M.cost(state, what);
      let price = c ? Object.entries(c).map(([k, n]) => `${MAT[k]}${n}`).join(' ') : 'できた！';
      if (what === 'smoke') price = `${price} 🥩か🐟1`;
      const count = what === 'mate' ? ` ${state.mates.length}/${M.MAX_MATES}` : '';
      put(what, `${name}${count}\n${price}`, !playing || !c || !M.canPay(state, c) || (what.startsWith('cook') && state.fires[state.alt] <= 0) || (what === 'smoke' && !(state.smoker && M.rawFood(state))));
    }
    M.ALTS.forEach((a, i) => {
      const here = i === state.alt;
      const near = Math.abs(i - state.alt) === 1;
      put(`alt${i}`, `${a.icon} ${a.name}\n${here ? 'いまここ' : near ? `体力-${M.MOVE_HP}` : '中を通る'}`, !playing || (!here && (!near || state.hp <= M.MOVE_HP)));
      $(`alt${i}`).classList.toggle('on', here);
    });
  }

  function emoji(text, x, y, size) {
    ctx.font = `${size}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#1a1446';
    ctx.fillText(text, x, y);
  }
  const at = v => (v + 0.5) * CELL; // マスのまん中

  // 取り終わるまでのメーター
  function meter(x, y, p, color) {
    ctx.fillStyle = 'rgba(0,0,0,.55)';
    ctx.fillRect(x - 36, y, 72, 12);
    ctx.fillStyle = color;
    ctx.fillRect(x - 34, y + 2, 68 * p.done, 8);
    emoji(`あと${Math.ceil(p.left)}秒`, x, y - 10, 18);
  }

  function draw() {
    const fire = state.fires[state.alt] > 0;
    ctx.fillStyle = GROUND[state.alt][M.isNight(state) ? 1 : 0];
    ctx.fillRect(0, 0, 700, 700);
    ctx.strokeStyle = 'rgba(60,70,110,.2)';
    ctx.lineWidth = 2;
    for (let i = 1; i < M.SIDE; i++) {
      ctx.beginPath();
      ctx.moveTo(i * CELL, 0); ctx.lineTo(i * CELL, 700);
      ctx.moveTo(0, i * CELL); ctx.lineTo(700, i * CELL);
      ctx.stroke();
    }
    if (fire) {
      ctx.fillStyle = 'rgba(255,150,40,.25)';
      ctx.fillRect(2 * CELL, 2 * CELL, 3 * CELL, 3 * CELL);
    }
    // 池
    ctx.fillStyle = '#3d8fd1';
    ctx.beginPath();
    ctx.ellipse(at(M.POND.x), at(M.POND.y), CELL * 0.48, CELL * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    emoji(fire ? '🔥' : '🪵', at(3), at(3), 54);
    if (state.tent) emoji('⛺', at(2), at(2), 60);
    if (state.smoker) emoji('💨', at(4), at(2), 54);
    if (state.purifier) emoji('🚰', at(2), at(4), 54);
    for (const t of state.things[state.alt]) emoji(ICON[t.kind], at(t.x), at(t.y), 56);
    state.mates.forEach((m, i) => {
      // 同じマスでも重ならないように、左右にずらす
      const x = at(m.x) + (i ? 26 : -26), y = at(m.y) + 12;
      emoji(i ? '👧' : '👦', x, y, 40);
      if (m.stop) emoji('💤', x, y - 30, 22);
      if (m.fish && m.x === M.POND.x && m.y === M.POND.y) emoji('🎣', x + 22, y - 18, 24);
    });
    emoji('🧍', at(state.me.x), at(state.me.y), 58);
    const mine = M.progress(state, state);
    if (mine) meter(at(state.me.x), at(state.me.y) - 34, mine, '#ffe066');
    state.mates.forEach((m, i) => {
      const p = M.progress(state, m);
      if (p) meter(at(m.x) + (i ? 26 : -26), at(m.y) + 36, p, i ? '#ff8ad8' : '#38e8ff');
    });
    const f = state.fishing;
    if (f) {
      emoji('🎣', at(M.POND.x) + 34, at(M.POND.y) - 20, 34);
      if (f.bite > 0) emoji('❗', at(M.POND.x), at(M.POND.y) - 62, 50);
    }
    const b = state.bear;
    if (b) {
      ctx.fillStyle = 'rgba(255,60,60,.4)';
      ctx.fillRect(b.x * CELL, b.y * CELL, CELL, CELL);
      emoji('🐻', at(b.x), at(b.y), 60);
      emoji(`あと${(state.spear ? 2 : 4) - b.hits}回`, at(b.x), at(b.y) + 38, 20);
    }
  }

  function handle(e) {
    if (e === 'day') { say(`${M.day(state)}日目の朝`); sound('even'); }
    else if (e === 'fireOut') { say('たき火が消えた！'); sound('miss'); }
    else if (e === 'bottle') { say('浄水器に水がたまった'); sound('drop'); }
    else if (e === 'smoked') { say('🥓 燻製ができた！'); sound('ok'); }
    else if (e === 'rotten') { say('食べ物がくさってしまった…'); sound('miss'); }
    else if (e === 'bite') { say('引いてる！ 池をタップ！'); sound('call'); }
    else if (e === 'escape') { say('魚ににげられた'); sound('miss'); }
    else if (e === 'bear') { say('🐻 熊だ！ タップして追い払え！'); sound('alert'); }
    else if (e === 'bitten') { say('熊にやられた…'); sound('boom'); }
    else if (e === 'mateHungry') { say('仲間が「食べ物か水がほしい」と手を止めた'); sound('miss'); }
    else if (e.startsWith('mate:')) { say(`仲間が${M.ITEM[e.slice(5)]}を持ってきた`); sound('coin'); }
    else if (e.startsWith('got:')) { say(`${M.ITEM[e.slice(4)]}を手に入れた`); sound('coin'); }
  }

  function finish() {
    playing = false;
    clear();
    if (M.day(state) > (load(BEST) || 0)) store(BEST, M.day(state));
    put('title', `${M.day(state)}日目まで生き残った`);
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
      for (const e of M.tick(state, dt, Math.random)) handle(e);
      if (state.over) finish();
    }
    draw();
    hud();
    requestAnimationFrame(frame);
  }

  function start(saved) {
    state = saved ? M.restore(saved) : M.fresh();
    playing = true;
    $('cover').hidden = true;
    say(saved ? '続きから' : '木や岩をタップして集めよう');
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
    const hit = M.tap(state, Math.floor((e.clientX - r.left) / r.width * M.SIDE), Math.floor((e.clientY - r.top) / r.height * M.SIDE));
    if (hit === 'poke') sound('hit');
    if (hit === 'catch') { say('魚が釣れた！'); sound('coin'); }
    if (hit === 'empty') { say('まだ早かった'); sound('miss'); }
    if (hit === 'repel') { say('熊を追い払った！'); sound('ok'); }
  });
  $('drink').onclick = () => { if (playing && M.drink(state)) sound('drop'); };
  $('eat').onclick = () => { if (playing) M.eat(state); };
  for (const what of Object.keys(NAMES)) {
    $(what).onclick = () => { if (playing && M.build(state, what)) sound('ok'); };
  }
  M.ALTS.forEach((a, i) => {
    $(`alt${i}`).onclick = () => {
      if (playing && M.move(state, i)) { say(`${a.name}所へ移った（体力-${M.MOVE_HP}）`); sound('jump'); }
    };
  });

  showBest();
  const saved = load(STORE);
  if (saved) {
    state = M.restore(saved);
    put('title', `${M.day(state)}日目の続き`);
    put('start', 'つづきから');
  }
  requestAnimationFrame(now => { last = now; frame(now); });
})();
