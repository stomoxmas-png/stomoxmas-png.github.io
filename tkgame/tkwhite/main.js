(function () {
  const W = window.White;
  const $ = id => document.getElementById(id);
  const ctx = $('view').getContext('2d');
  const CELL = 700 / W.SIDE;
  const STORE = 'tkwhite-save', BEST = 'tkwhite-best';
  const MAT = { wood: '🪵', stone: '🪨', meat: '🥩', fish: '🐟', cooked: '🍖' };
  const NAMES = { fire: '🔥 木をくべる', cook: '🍳 肉を焼く', cookfish: '🐟 魚を焼く', tent: '⛺ テント', cabin: '🏠 小屋', axe: '🪓 斧', spear: '🔱 槍', mate: '🧑‍🤝‍🧑 仲間を呼ぶ', grow: '🔥 火を広げる', smoker: '💨 燻製機', smoke: '🥓 燻製にする' };
  const ICON = { tree: '🌲', rock: '🪨', rabbit: '🐇' };
  const LOSE = { cold: 'こごえて、たおれた…', hunger: 'おなかがすいて、たおれた…', wolf: 'オオカミにやられた…' };

  let state = W.fresh();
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
    if (W.day(state) > (load(BEST) || 0)) store(BEST, W.day(state));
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
    for (const k of ['hp', 'food', 'warm']) $(k).value = state[k];
    put('day', `${W.day(state)}日目　${W.isBlizzard(state) ? '🌨️吹雪' : W.isNight(state) ? '🌙夜' : '☀️昼'}　たき火Lv${state.level + 1}`);
    put('bag', `🪵${b.wood}　🪨${b.stone}　🥩${b.meat}　🐟${b.fish}　🔥あと${Math.ceil(state.fire)}秒`);
    // 焼き肉と燻製の数と、いちばん早い残り時間
    const clock = sec => `${Math.floor(Math.ceil(sec) / 60)}:${String(Math.ceil(sec) % 60).padStart(2, '0')}`;
    const list = (name, meals, key, word) => meals.length ? `${name}×${meals.length}（${word}${clock(Math.min(...meals.map(m => m[key])))}）` : '';
    const ready = W.ready(state);
    put('meals', [
      list('🍖焼き肉', ready.filter(m => !m.smoked), 'left', 'くさるまで'),
      list('🥓燻製', ready.filter(m => m.smoked), 'left', 'くさるまで'),
      list('💨燻製中', state.meals.filter(m => m.wait > 0), 'wait', 'あと'),
    ].filter(Boolean).join('　'));
    put('eat', `🍴 食べる\n${ready.length}こ`, !playing || !ready.length);
    for (const [what, name] of Object.entries(NAMES)) {
      const c = W.cost(state, what);
      let price = c ? Object.entries(c).map(([k, n]) => `${MAT[k]}${n}`).join(' ') : 'できた！';
      if (what === 'smoke') price = `${price} 🥩か🐟1`;
      const count = what === 'mate' ? ` ${state.mates.length}/${W.MAX_MATES}` : what === 'grow' ? ` ${state.cells}/${W.MERGE}` : '';
      put(what, `${name}${count}\n${price}`, !playing || !c || !W.canPay(state, c) || (what.startsWith('cook') && state.fire <= 0) || (what === 'smoke' && !(state.smoker && W.rawFood(state))));
    }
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

  function draw(now) {
    ctx.fillStyle = W.isNight(state) ? '#8fa0c8' : '#eef4fb';
    ctx.fillRect(0, 0, 700, 700);
    ctx.strokeStyle = 'rgba(60,90,140,.2)';
    ctx.lineWidth = 2;
    for (let i = 1; i < W.SIDE; i++) {
      ctx.beginPath();
      ctx.moveTo(i * CELL, 0); ctx.lineTo(i * CELL, 700);
      ctx.moveTo(0, i * CELL); ctx.lineTo(700, i * CELL);
      ctx.stroke();
    }
    // あたたまれる場所
    // 氷の穴
    ctx.fillStyle = '#2f6fa8';
    ctx.beginPath();
    ctx.ellipse(at(W.POND.x), at(W.POND.y), CELL * 0.44, CELL * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,150,40,.22)';
    for (let y = 0; y < W.SIDE; y++) {
      for (let x = 0; x < W.SIDE; x++) if (W.isWarm(state, x, y)) ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
    }
    for (const c of W.fireCells(state)) emoji(state.fire > 0 ? '🔥' : '🪵', at(c.x), at(c.y), 54);
    if (state.tent) emoji('⛺', at(2), at(2), 60);
    if (state.cabin) emoji('🏠', at(4), at(2), 66);
    if (state.smoker) emoji('💨', at(2), at(4), 54);
    for (const t of state.things) emoji(ICON[t.kind], at(t.x), at(t.y), 56);
    state.mates.forEach((m, i) => {
      // 同じマスでも重ならないように、左右にずらす
      const x = at(m.x) + (i ? 26 : -26), y = at(m.y) + 12;
      emoji(i ? '👧' : '👦', x, y, 40);
      if (m.fish && m.x === W.POND.x && m.y === W.POND.y) emoji('🎣', x + 22, y - 18, 24);
      if (m.stop) emoji('💤', x, y - 30, 22);
    });
    emoji('🧍', at(state.me.x), at(state.me.y), 58);
    const mine = W.progress(state, state);
    if (mine) meter(at(state.me.x), at(state.me.y) - 34, mine, '#ffe066');
    // 仲間のメーターは、下に出して重ならないようにする
    state.mates.forEach((m, i) => {
      const p = W.progress(state, m);
      if (p) meter(at(m.x) + (i ? 26 : -26), at(m.y) + 36, p, i ? '#ff8ad8' : '#38e8ff');
    });
    const f = state.fishing;
    if (f) {
      emoji('🎣', at(W.POND.x) + 34, at(W.POND.y) - 20, 34);
      if (f.bite > 0) emoji('❗', at(W.POND.x), at(W.POND.y) - 62, 50);
    }
    const w = state.wolf;
    if (w) {
      ctx.fillStyle = 'rgba(255,60,60,.4)';
      ctx.fillRect(w.x * CELL, w.y * CELL, CELL, CELL);
      emoji('🐺', at(w.x), at(w.y), 60);
      emoji(`あと${(state.spear ? 2 : 4) - w.hits}回`, at(w.x), at(w.y) + 38, 20);
    }
    if (W.isBlizzard(state)) {
      ctx.fillStyle = '#fff';
      for (let i = 0; i < 90; i++) ctx.fillRect((i * 97 + now / 4) % 700, (i * 53 + now / 7) % 700, 5, 5);
    }
  }

  function handle(e) {
    if (e === 'day') { say(`${W.day(state)}日目の朝`); sound('even'); }
    else if (e === 'blizzard') { say('🌨️ 吹雪だ！ 火のそばにいよう'); sound('alert'); }
    else if (e === 'fireOut') { say('たき火が消えた！ 木をくべよう'); sound('miss'); }
    else if (e === 'wolf') { say('🐺 オオカミだ！ タップして追い払え！'); sound('alert'); }
    else if (e === 'bitten') { say('オオカミにかまれた…'); sound('boom'); }
    else if (e === 'bite') { say('引いてる！ 氷の穴をタップ！'); sound('call'); }
    else if (e === 'escape') { say('魚ににげられた'); sound('miss'); }
    else if (e === 'smoked') { say('🥓 燻製ができた！'); sound('ok'); }
    else if (e === 'rotten') { say('肉がくさってしまった…'); sound('miss'); }
    else if (e === 'mateHungry') { say('仲間がおなかをすかせて手を止めた（焼き肉か燻製がいる）'); sound('miss'); }
    else if (e.startsWith('mate:')) { say(`仲間が${W.ITEM[e.slice(5)]}を持ってきた`); sound('coin'); }
    else if (e.startsWith('got:')) { say(`${W.ITEM[e.slice(4)]}を手に入れた`); sound('coin'); }
  }

  function finish() {
    playing = false;
    clear();
    if (W.day(state) > (load(BEST) || 0)) store(BEST, W.day(state));
    put('title', `${W.day(state)}日目まで生き残った`);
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
      for (const e of W.tick(state, dt, Math.random)) handle(e);
      if (state.over) finish();
    }
    draw(now);
    hud();
    requestAnimationFrame(frame);
  }

  function start(saved) {
    state = saved ? W.restore(saved) : W.fresh();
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
    const hit = W.tap(state, Math.floor((e.clientX - r.left) / r.width * W.SIDE), Math.floor((e.clientY - r.top) / r.height * W.SIDE));
    if (hit === 'poke') sound('hit');
    if (hit === 'catch') { say('魚が釣れた！'); sound('coin'); }
    if (hit === 'empty') { say('まだ早かった'); sound('miss'); }
    if (hit === 'repel') { say('オオカミを追い払った！'); sound('ok'); }
  });
  $('eat').onclick = () => { if (playing) W.eat(state); };
  for (const what of Object.keys(NAMES)) {
    $(what).onclick = () => {
      const level = state.level;
      if (!playing || !W.build(state, what)) return;
      if (state.level > level) { say(`🔥 たき火が Lv${state.level + 1} になった！ あたたまれる場所が広がった`); sound('levelup'); }
      else sound('ok');
    };
  }

  showBest();
  const saved = load(STORE);
  if (saved) {
    state = W.restore(saved);
    put('title', `${W.day(state)}日目の続き`);
    put('start', 'つづきから');
  }
  requestAnimationFrame(now => { last = now; frame(now); });
})();
