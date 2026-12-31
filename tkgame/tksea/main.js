(function () {
  const S = window.Sea;
  const $ = id => document.getElementById(id);
  const ctx = $('view').getContext('2d');
  const BEST = 'tksea-best';
  const STORE = 'tksea-save';
  const ICON = { wood: '🪵', leaf: '🌿', plastic: '🧴', iron: '🔩', barrel: '🛢️', person: '🏊' };
  const NAMES = { expand: 'いかだを広げる', net: '網を作る', purifier: '浄水器', grill: 'グリル', smoker: '燻製機', bed: 'ベッド', engine: 'エンジン', house: '漂流部屋', spear: '銛を強く', rod: '竿を強く' };
  const MAT = { wood: '🪵', leaf: '🌿', plastic: '🧴', iron: '🔩' };

  let state = S.fresh();
  let playing = false;
  let last = 0;
  let placing = false; // 網を置くマスをえらんでいる
  let moving = null;   // 移そうとして持ち上げた網
  let zoom = null; // 視点が引く（寄る）動き

  const say = text => { $('message').textContent = text; };
  const sound = name => window.TKSound?.play(name);
  const loadBest = () => { try { return Number(localStorage.getItem(BEST)) || 0; } catch (e) { return 0; } };
  const saveBest = n => { try { localStorage.setItem(BEST, n); } catch (e) { /* 保存できなくても遊べる */ } };
  const showBest = () => { const b = loadBest(); $('best').textContent = b ? `いちばん長く生きた日: ${b}日目` : ''; };

  // 遊んでいる途中を保存する（終わったら消す）
  const loadSave = () => { try { const d = JSON.parse(localStorage.getItem(STORE)); return d && !d.over ? d : null; } catch (e) { return null; } };
  const clearSave = () => { try { localStorage.removeItem(STORE); } catch (e) { /* 保存できなくても遊べる */ } };
  function save() {
    if (!playing) return;
    if (S.day(state) > loadBest()) saveBest(S.day(state));
    try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* 保存できなくても遊べる */ }
  }

  // 変わったときだけ書きかえる（毎コマ書くと、おしている途中のボタンが反応しないことがある）
  function put(id, text, disabled) {
    const el = $(id);
    if (el.textContent !== text) el.textContent = text;
    if (disabled !== undefined && el.disabled !== disabled) el.disabled = disabled;
  }

  const price = c => Object.entries(c).map(([k, n]) => `${MAT[k]}${n}`).join(' ');

  function hud() {
    const b = state.bag;
    const off = !playing;
    for (const k of ['hp', 'food', 'water']) $(k).value = state[k];
    put('day', `${S.day(state)}日目　${S.isNight(state) ? '🌙夜' : '☀️昼'}　${state.engine ? '🚤エンジン付き ' : ''}${state.home ? '漂流家' : state.house ? '漂流部屋' : 'いかだ'}Lv${state.level + 1}`);
    put('bag', `🪵${b.wood}　🌿${b.leaf}　🧴${b.plastic}　🔩${b.iron}　🐟${b.raw}　💧${b.bottle}${state.level ? `　👥${state.people}/${S.room(state)}` : ''}`);
    // 焼き魚と燻製の数と、いちばん早い残り時間
    const clock = sec => `${Math.floor(Math.ceil(sec) / 60)}:${String(Math.ceil(sec) % 60).padStart(2, '0')}`;
    const list = (name, meals, key, word) => meals.length ? `${name}×${meals.length}（${word}${clock(Math.min(...meals.map(m => m[key])))}）` : '';
    const ready = S.ready(state);
    put('meals', [
      list('🍢焼き魚', ready.filter(m => !m.smoked), 'left', 'くさるまで'),
      list('🥓燻製', ready.filter(m => m.smoked), 'left', 'くさるまで'),
      list('💨燻製中', state.meals.filter(m => m.wait > 0), 'wait', 'あと'),
    ].filter(Boolean).join('　'));
    const bite = !!state.fishing && state.fishing.bite > 0;
    put('fish', bite ? '！今だ\n引き上げる' : state.fishing ? '🎣 待っている…' : '🎣 釣る', off || state.sleeping);
    $('fish').classList.toggle('bite', bite);
    put('eat', state.grill || state.smoker ? '🍴 食べる' : '🍴 食べる\n（グリル必要）', off || !ready.length);
    put('drink', state.purifier ? '💧 水を飲む' : '💧 飲む\n（浄水器必要）', off || !b.bottle);
    put('cook', state.grill ? `🔥 魚を焼く\n${price(S.cost(state, 'cook'))}` : '🔥 焼く\n（グリル必要）', off || !(state.grill && b.raw && S.canPay(state, S.cost(state, 'cook'))));
    put('smoke', state.smoker ? `💨 燻製にする\n${price(S.cost(state, 'smoke'))}` : '💨 燻製\n（燻製機必要）', off || !(state.smoker && b.raw && S.canPay(state, S.cost(state, 'smoke'))));
    put('sleep', !state.bed ? '🛏️ 寝る\n（ベッド必要）' : state.sleeping ? '⏰ 起きる' : '🛏️ 寝る', off || !state.bed);
    for (const what of Object.keys(NAMES)) {
      const c = S.cost(state, what);
      const label = what === 'net' && placing ? '置くマスを\nタップ（やめる）' : `${NAMES[what]}${what === 'net' ? ` ${S.netCount(state)}/${S.MAX_NETS}` : ''}\n${c ? price(c) : 'できた！'}`;
      // 漂流部屋は、条件がそろうまで、何がいるかを出す
      const locked = what === 'house' && !state.home && !(state.house ? S.ready4home(state) : S.ready4house(state));
      const need = state.house ? '漂流家\nLv5で進化' : '漂流部屋\nLv2+浄水器+\nグリル+燻製機';
      const next = what === 'house' && state.house && c ? `漂流家\n${price(c)}` : label;
      const noEngine = what === 'engine' && !state.engine && !S.ready4engine(state);
      put(what, noEngine ? 'エンジン\nLv4で作れる' : locked ? need : next, off || locked || noEngine || !c || !S.canPay(state, c));
    }
    // ページのボタン（エンジンを付けると出る）
    if ($('pages').hidden === state.engine) $('pages').hidden = !state.engine;
    for (let p = 0; p < S.PAGES; p++) {
      const shark = p === 0 && !!state.shark;
      put(`p${p}`, `${shark ? '🦈' : p ? '🌊' : '🛶'} ${p + 1}ページ\n網${S.netCount(state, p)}/${S.MAX_NETS}`, off);
      $(`p${p}`).classList.toggle('on', state.page === p);
      $(`p${p}`).classList.toggle('danger', shark);
    }
  }

  function emoji(text, x, y, size) {
    ctx.font = `${size}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    ctx.fillText(text, x, y);
  }

  function draw(now) {
    const mid = S.SIZE / 2;
    // 時間がすすむと、昼から夜の色になる
    const night = S.isNight(state);
    ctx.fillStyle = night ? '#173a66' : '#2386c8';
    ctx.fillRect(0, 0, S.SIZE, S.SIZE);
    ctx.save();
    if (zoom) {
      // まん中を中心に、3倍（または3分の1）の大きさから、もとの大きさへ
      const p = Math.min(1, (now - zoom.start) / 900);
      const k = zoom.from ** (1 - p);
      ctx.translate(mid, mid);
      ctx.scale(k, k);
      ctx.translate(-mid, -mid);
      if (p >= 1) zoom = null;
    }
    ctx.strokeStyle = 'rgba(255,255,255,.18)';
    ctx.lineWidth = 3;
    for (let y = 40; y < S.SIZE; y += 80) {
      for (let x = -80; x < S.SIZE; x += 120) {
        const px = x + (now / 30 + y) % 120;
        ctx.beginPath();
        ctx.arc(px, y, 18, Math.PI * 0.2, Math.PI * 0.8);
        ctx.stroke();
      }
    }

    // 7×7 のマス目
    ctx.strokeStyle = 'rgba(255,255,255,.22)';
    ctx.lineWidth = 2;
    for (let i = 1; i < S.SIDE; i++) {
      ctx.beginPath();
      ctx.moveTo(i * S.TILE, 0);
      ctx.lineTo(i * S.TILE, S.SIZE);
      ctx.moveTo(0, i * S.TILE);
      ctx.lineTo(S.SIZE, i * S.TILE);
      ctx.stroke();
    }

    const here = o => S.pageOf(o) === state.page;
    const home = !state.page; // いかだのあるページ
    for (const n of state.nets.filter(here)) {
      const c = S.center(n), h = S.TILE / 2;
      ctx.strokeStyle = '#e8d9a8';
      ctx.lineWidth = 4;
      ctx.strokeRect(c.x - h + 4, c.y - h + 4, S.TILE - 8, S.TILE - 8);
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 1; i < 5; i++) {
        const d = i * (S.TILE - 8) / 5;
        ctx.moveTo(c.x - h + 4 + d, c.y - h + 4);
        ctx.lineTo(c.x - h + 4 + d, c.y + h - 4);
        ctx.moveTo(c.x - h + 4, c.y - h + 4 + d);
        ctx.lineTo(c.x + h - 4, c.y - h + 4 + d);
      }
      ctx.stroke();
    }

    // 持ち上げた網は、ふちを黄色にする
    if (moving && here(moving)) {
      const c = S.center(moving);
      ctx.strokeStyle = '#ffe066';
      ctx.lineWidth = 7;
      ctx.strokeRect(c.x - S.TILE / 2 + 4, c.y - S.TILE / 2 + 4, S.TILE - 8, S.TILE - 8);
    }

    // 網を置けるマスを光らせる
    if (placing || moving) {
      ctx.fillStyle = 'rgba(255,224,102,.22)';
      for (let y = -3; y <= 3; y++) {
        for (let x = -3; x <= 3; x++) {
          if (!S.freeCell(state, x, y)) continue;
          const c = S.center({ x, y });
          ctx.fillRect(c.x - S.TILE / 2 + 3, c.y - S.TILE / 2 + 3, S.TILE - 6, S.TILE - 6);
        }
      }
    }

    if (home) {
      for (const t of state.tiles) {
        const c = S.center(t), h = S.TILE / 2;
        ctx.fillStyle = state.house ? '#d9b37a' : '#b07a3f';
        ctx.fillRect(c.x - h + 1, c.y - h + 1, S.TILE - 2, S.TILE - 2);
        ctx.fillStyle = '#7d5128';
        for (let i = 1; i < 4; i++) ctx.fillRect(c.x - h + 1, c.y - h + i * h / 2, S.TILE - 2, 3);
        // まとめたマスは、3×3 の区切りを出す
        if (state.level && !t.x && !t.y) {
          for (let i = 1; i < 3; i++) {
            ctx.fillRect(c.x - h + i * S.TILE / 3 - 2, c.y - h + 1, 4, S.TILE - 2);
            ctx.fillRect(c.x - h + 1, c.y - h + i * S.TILE / 3 - 2, S.TILE - 2, 4);
          }
        }
      }
      // 漂流部屋は、いかだのまわりに かべを立てる（となりにマスがない辺だけ）
      if (state.house) {
        const has = (x, y) => state.tiles.some(t => t.x === x && t.y === y);
        const h = S.TILE / 2;
        ctx.fillStyle = state.home ? '#2f5d3a' : '#8c3b2e';
        for (const t of state.tiles) {
          const c = S.center(t);
          if (!has(t.x, t.y - 1)) ctx.fillRect(c.x - h, c.y - h, S.TILE, 10);
          if (!has(t.x, t.y + 1)) ctx.fillRect(c.x - h, c.y + h - 10, S.TILE, 10);
          if (!has(t.x - 1, t.y)) ctx.fillRect(c.x - h, c.y - h, 10, S.TILE);
          if (!has(t.x + 1, t.y)) ctx.fillRect(c.x + h - 10, c.y - h, 10, S.TILE);
        }
        const top = Math.min(...state.tiles.map(t => S.center(t).y)) - h;
        emoji(state.home ? '🏡 漂流家' : '🏠 漂流部屋', mid, top - 18, 26);
      }
      if (state.tiles.length) {
        emoji(state.sleeping ? '😴' : '🧍', mid, mid, 54);
        if (state.bed) emoji('🛏️', mid - 30, mid - 30, 30);
        if (state.sleeping) {
          emoji('👦🎣', mid - 62, mid + 8, 30);
          emoji('👧🧹', mid + 62, mid + 8, 30);
        }
        if (state.purifier) emoji('🚰', mid + 30, mid - 30, 30);
        if (state.grill) emoji('🔥', mid - 30, mid + 30, 28);
        if (state.smoker) emoji('💨', mid + 30, mid + 30, 28);
      }

      // 助けた人は、まん中のほかのマスに1人ずつ。乗りきらない分は、まとめたマスに数で出す
      const seats = state.tiles.slice(1, 1 + state.people);
      for (const t of seats) emoji('🧑', S.center(t).x, S.center(t).y, 46);
      if (state.people > seats.length) emoji(`🧑×${state.people - seats.length}`, mid, mid + 38, 22);
    }

    for (const it of state.items.filter(here)) emoji(ICON[it.kind], it.x, it.y + Math.sin(now / 300 + it.x / 40) * 3, 44);

    if (state.hook && here(state.hook.item)) {
      ctx.strokeStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(mid, mid);
      ctx.lineTo(state.hook.x, state.hook.y);
      ctx.stroke();
      emoji(ICON[state.hook.item.kind], state.hook.x, state.hook.y, 44);
    }

    if (state.fishing && home) {
      const x = S.SIZE - S.TILE / 2, y = S.SIZE - S.TILE / 2;
      ctx.strokeStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(mid, mid);
      ctx.lineTo(x, y);
      ctx.stroke();
      const bite = state.fishing.bite > 0;
      emoji('🔴', x, y + (bite ? 8 : Math.sin(now / 250) * 3), 22);
      if (bite) emoji('❗', x, y - 40, 52);
    }

    const sh = state.shark;
    if (state.engine) emoji(`${state.page + 1}ページ`, 60, 28, 24);
    if (sh && !home) emoji('⚠ 1ページにサメ！', mid, 60, 34);
    if (sh && home) {
      ctx.fillStyle = 'rgba(255,60,60,.45)';
      ctx.beginPath();
      ctx.arc(sh.x, sh.y, 40 + Math.sin(now / 100) * 5, 0, Math.PI * 2);
      ctx.fill();
      emoji('🦈', sh.x, sh.y, 58);
      emoji(`あと${S.SHARK_HITS[state.spear] - sh.hits}回！ ${Math.ceil(sh.left)}秒`, sh.x, sh.y - 48, 22);
    }
    ctx.restore();
  }

  const LOSE = { sunk: 'いかだが全部こわされた…', thirst: 'のどがかわいて、たおれた…', hunger: 'おなかがすいて、たおれた…', tired: '体力がなくなって、たおれた…' };

  function finish() {
    playing = false;
    placing = false;
    moving = null;
    clearSave();
    const reached = S.day(state);
    if (reached > loadBest()) saveBest(reached);
    put('title', `${reached}日目まで生き残った`);
    $('text').textContent = LOSE[state.over] + (state.people ? `（助けた人: ${state.people}人）` : '');
    put('start', 'もう一度');
    showBest();
    $('cover').hidden = false;
    sound('lose');
  }

  function handle(e) {
    if (e === 'day') { say(`${S.day(state)}日目の朝`); sound('even'); }
    else if (e === 'bite') { say('引いてる！ 引き上げて！'); sound('call'); }
    else if (e === 'escape') { say('魚ににげられた'); sound('miss'); }
    else if (e === 'shark') { say('🦈 サメだ！ タップして追い払え！'); sound('alert'); }
    else if (e === 'bitten') { say('いかだを1マスかじられた…'); sound('boom'); }
    else if (e === 'split') { say('大きいマスがかじられて、小さいいかだにもどった'); sound('boom'); zoom = { from: 1 / 3, start: performance.now() }; }
    else if (e.startsWith('helper:')) { say(`仲間が魚を釣った（🐟+${e.slice(7)}）`); sound('coin'); }
    else if (e === 'crewHungry') { say('仲間が「食べ物か水がほしい」と手を止めた'); sound('miss'); }
    else if (e === 'fell') { say('乗れなくなった人が海に落ちた！'); sound('alert'); }
    else if (e === 'got:person') { say('人を助けた！'); sound('levelup'); }
    else if (e === 'smoked') { say('燻製ができた！'); sound('ok'); }
    else if (e === 'rotten') { say('魚がくさってしまった…'); sound('miss'); }
    else if (e === 'bottle') { say('浄水器に水がたまった'); sound('drop'); }
    else if (e.startsWith('got:')) { const k = e.slice(4); say(`${S.ITEM[k]}を手に入れた`); sound(k === 'barrel' ? 'levelup' : 'coin'); }
  }

  function frame(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    if (playing) {
      for (const e of S.tick(state, dt, Math.random)) handle(e);
      if (state.over) finish();
    }
    draw(now);
    hud();
    requestAnimationFrame(frame);
  }

  function start(saved) {
    state = saved ? S.restore(saved) : S.fresh();
    zoom = null;
    placing = false;
    moving = null;
    playing = true;
    $('cover').hidden = true;
    say(saved ? '続きから' : '流れてくる物をタップして集めよう');
    save();
  }
  $('start').onclick = () => start(loadSave());

  $('erase').onclick = () => {
    if (!confirm('記録を消して、最初からにしますか？')) return;
    clearSave();
    start(null);
  };
  window.addEventListener('pagehide', save);
  setInterval(save, 5000);

  $('view').addEventListener('pointerdown', e => {
    if (!playing) return;
    const r = $('view').getBoundingClientRect();
    const x = (e.clientX - r.left) * S.SIZE / r.width;
    const y = (e.clientY - r.top) * S.SIZE / r.height;
    const sh = state.shark;
    const onShark = !!sh && !state.page && Math.hypot(sh.x - x, sh.y - y) < 60;
    // 持ち上げた網を移す。同じ網をもう一度おすと、やめる
    if (moving && !onShark) {
      const net = S.netAt(state, x, y);
      if (net === moving) { moving = null; say(''); }
      else if (net) moving = net;
      else if (S.moveNet(state, moving, x, y)) { moving = null; say('網を移した！'); sound('drop'); }
      else say('光っているマスに移してね');
      return;
    }
    // 網を置くとき。サメをおしたときは、サメが先
    if (placing && !onShark) {
      if (S.placeNet(state, x, y)) { placing = false; say('網を置いた！'); sound('levelup'); }
      else say('光っているマスに置いてね');
      return;
    }
    const hit = S.tap(state, x, y);
    if (hit === 'poke') sound('hit');
    if (hit === 'repel') { say('サメを追い払った！'); sound('ok'); }
    if (hit === 'hook') sound('shoot');
    if (hit === 'full') { say('乗る場所がない。いかだを広げよう'); sound('miss'); }
    // 何もないところで網をおしたら、持ち上げる
    const net = !hit && !onShark && S.netAt(state, x, y);
    if (net) { moving = net; say('移す先のマスをタップしてね'); sound('click'); }
  });

  $('fish').onclick = () => {
    if (!playing) return;
    const r = S.fish(state, Math.random);
    if (r === 'cast') { say('「！」が出たら引き上げよう'); sound('drop'); }
    if (r && r.startsWith('catch:')) {
      const n = Number(r.slice(6));
      say(`${['小魚', '中魚', '大魚'][n - 1]}が釣れた！（🐟+${n}）`);
      sound(n === 3 ? 'levelup' : 'coin');
    }
    if (r === 'empty') { say('まだ早かった'); sound('miss'); }
  };
  $('sleep').onclick = () => {
    if (playing && S.sleep(state)) say(state.sleeping ? `ぐっすり… 仲間2人が釣りとゴミ拾い（速さ${Math.round(S.helperRate(state) * 100)}%）` : 'おはよう');
  };
  for (const what of ['eat', 'drink', 'cook', 'smoke']) $(what).onclick = () => { if (playing) S.use(state, what); };
  for (const what of Object.keys(NAMES)) {
    $(what).onclick = () => {
      if (what === 'net') {
        if (playing) { moving = null; placing = !placing; say(placing ? '光っているマスをタップして、網を置こう' : ''); }
        return;
      }
      const level = state.level;
      if (!playing || !S.build(state, what)) return;
      if (what === 'engine') { say('🚤 エンジン付きいかだになった！ 海が4ページに広がった'); sound('fever'); return; }
      if (state.level > level) { say(state.level === 1 ? 'Lv2！ 漂流している人を助けられるようになった' : 'いかだが大きくなった！ 3×3が1マスになった'); zoom = { from: 3, start: performance.now() }; }
      else say(`${NAMES[what]}：できた！`);
      sound('levelup');
      if (what === 'house') { say(state.home ? '🏡 漂流部屋が「漂流家」になった！' : '🏠 いかだが「漂流部屋」になった！'); sound('fever'); }
    };
  }

  for (let p = 0; p < S.PAGES; p++) {
    $(`p${p}`).onclick = () => { if (playing) S.turn(state, p); };
  }

  showBest();
  // 続きがあれば、止めた状態で見せる
  const saved = loadSave();
  if (saved) {
    state = S.restore(saved);
    put('title', `${S.day(state)}日目の続き`);
    put('start', 'つづきから');
  }
  requestAnimationFrame(now => { last = now; frame(now); });
})();
