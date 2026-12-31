(function () {
  const Y = window.Yatai;
  const $ = id => document.getElementById(id);
  const STORE = 'tkyatai-save';
  const FACES = ['🧒', '👦', '👧', '👨', '👩', '👵'];

  let state = Y.fresh();
  try {
    const saved = JSON.parse(localStorage.getItem(STORE));
    if (saved) state = Y.restore(saved);
  } catch (e) { /* 保存がなくても遊べる */ }
  let morning = null; // 営業中に閉じたら、その日の朝からやり直す
  let last = 0;
  let erased = false;

  const say = text => { $('message').textContent = text; };
  const sound = name => window.TKSound?.play(name);
  const yen = n => `${n.toLocaleString('ja-JP')}円`;
  function save() {
    if (erased) return;
    try { localStorage.setItem(STORE, state.phase === 'open' ? morning : JSON.stringify(state)); } catch (e) { /* 保存できなくても遊べる */ }
  }

  function el(tag, className, text) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function button(text, className, onClick, disabled) {
    const b = el('button', className, text);
    b.type = 'button';
    b.onclick = onClick;
    b.disabled = !!disabled;
    return b;
  }

  function header() {
    const now = Y.season(state.day);
    $('day').textContent = `${state.day}日目　${now.icon} ${now.name}　${Y.rank(state)}`;
    document.body.className = now.key;
    $('money').textContent = `💰 ${yen(state.money)}`;
  }

  // ---- 朝の仕入れ ----
  function renderBuy() {
    const w = Y.WEATHER[state.forecast];
    $('forecast').textContent = `天気予報: ${w.icon} ${w.name}（はずれることもある）`;
    const done = () => { sound('coin'); render(); save(); };
    $('goods').replaceChildren(...Object.entries(Y.MENU).map(([key, m]) => {
      const box = el('div', 'good');
      box.appendChild(el('b', '', `${m.icon} ${m.name}`));
      if (state.unlocked.includes(key)) {
        box.appendChild(el('span', '', `売値 ${yen(Y.sellPrice(state, key))}　在庫 ${state.stock[key]}`));
        box.appendChild(button(`${Y.PACK}食仕入れる\n${yen(m.cost * Y.PACK)}`, '', () => { if (Y.buy(state, key)) done(); }, state.money < m.cost * Y.PACK));
      } else {
        box.appendChild(el('span', '', 'まだ出せない'));
        box.appendChild(button(`メニューに足す\n${yen(m.unlock)}`, '', () => { if (Y.unlock(state, key)) done(); }, state.money < m.unlock));
      }
      return box;
    }));
    $('prices').replaceChildren(...Y.PRICES.map((p, i) => button(p.name, state.price === i ? 'on' : '', () => { state.price = i; render(); save(); })));
    $('upgrades').replaceChildren(...Object.entries(Y.UPGRADES).map(([key, u]) => {
      const cost = Y.upgradeCost(state, key);
      const level = u.costs.length > 1 ? ` ${state.up[key]}/${u.costs.length}` : '';
      return button(`${u.name}${level}\n${cost === undefined ? 'できた！' : yen(cost)}`, '',
        () => { if (Y.upgrade(state, key)) done(); }, cost === undefined || state.money < cost);
    }));
    $('open').disabled = !state.unlocked.some(k => state.stock[k] > 0);
  }

  // ---- 営業 ----
  // 客・コンロ・作るボタンは、中身が変わったときだけ作りなおす（押しそこねないように）
  let shape = '';
  let bars = [];

  function build() {
    const grills = state.grills.map((g, i) => {
      if (!g) return button('空き', 'grill', () => {}, true);
      const now = Y.status(state, g);
      const m = Y.MENU[g.item];
      const b = button(now === 'burnt' ? '💨 こげた\n押して捨てる' : `${m.icon}\n${now === 'ready' ? '出す！' : '調理中'}`, `grill ${now}`, () => serve(i), now === 'cooking');
      const meter = el('meter');
      meter.max = 1;
      b.appendChild(meter);
      bars.push(() => { meter.value = Math.min(1, state.grills[i]?.t / Y.cookTime(state, g.item)); });
      return b;
    });
    $('grills').replaceChildren(...grills);
    $('customers').replaceChildren(...state.customers.map(c => {
      const box = el('div', 'customer');
      box.appendChild(el('span', 'face', FACES[c.face]));
      box.appendChild(el('span', '', `${Y.MENU[c.item].icon} ${Y.MENU[c.item].name}`));
      const meter = el('meter');
      meter.max = c.max;
      meter.low = c.max * 0.3;
      meter.high = c.max * 0.6;
      meter.optimum = c.max;
      box.appendChild(meter);
      bars.push(() => { meter.value = c.left; });
      return box;
    }));
    const full = !state.grills.includes(null);
    $('cooks').replaceChildren(...state.unlocked.map(key => button(`${Y.MENU[key].icon} ${Y.MENU[key].name}を作る\n残り${state.stock[key]}`, 'cook',
      () => { if (Y.cook(state, key)) { sound('click'); render(); } }, full || !state.stock[key])));
  }

  function renderOpen() {
    const w = Y.WEATHER[state.weather];
    $('status').textContent = `${w.icon} ${w.name}　残り${Math.ceil(Y.DAY_TIME - state.time)}秒　売上 ${yen(state.result.sales)}`;
    const next = JSON.stringify([state.grills.map(g => g && [g.item, Y.status(state, g)]), state.customers.map(c => c.id), state.stock]);
    if (next !== shape) {
      shape = next;
      bars = [];
      build();
    }
    for (const update of bars) update();
  }

  function serve(i) {
    const got = Y.serve(state, i);
    if (got === 'sold') sound('coin');
    if (got === 'burnt') sound('miss');
    if (got === 'nobody') { say('それを待っている客がいない'); sound('miss'); }
    render();
  }

  // ---- 結果 ----
  function renderResult() {
    const r = state.result;
    $('report').replaceChildren(...[
      `売上 ${yen(r.sales)}（うちチップ ${yen(r.tips)}）`,
      `出した数 ${r.served}　帰った客 ${r.lost}　こがした ${r.burnt}`,
      `これまでの最高売上 ${yen(state.best)}　合計 ${yen(state.total)}`,
    ].map(text => el('p', '', text)));
  }

  function render() {
    header();
    for (const id of ['buy', 'shop', 'result']) $(id).hidden = id !== { buy: 'buy', open: 'shop', result: 'result' }[state.phase];
    if (state.phase === 'buy') renderBuy();
    else if (state.phase === 'open') renderOpen();
    else renderResult();
  }

  function frame(now) {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    if (state.phase === 'open') {
      for (const e of Y.tick(state, dt)) {
        if (e === 'customer') sound('spawn');
        if (e === 'ready') sound('ok');
        if (e === 'sold') sound('coin');
        if (e === 'burnt' || e === 'lost') sound('miss');
        if (e === 'close') { say('今日の営業はおわり！'); sound('win'); save(); }
      }
      render();
    }
    requestAnimationFrame(frame);
  }

  $('open').onclick = () => {
    morning = JSON.stringify(state);
    if (!Y.open(state)) return;
    shape = '';
    say(state.weather === state.forecast ? '開店！' : '開店！ 天気予報がはずれた…');
    sound('call');
    render();
  };
  $('next').onclick = () => {
    const r = Y.nextDay(state);
    if (!r) return;
    say(r.helped ? '仕入れのお金がないので、商店街が1,000円を貸してくれた' : r.thrown ? `残った材料を${r.thrown}食分すてた` : '');
    render();
    save();
  };
  $('erase').onclick = () => {
    if (!confirm('記録を消して、最初からにしますか？')) return;
    erased = true;
    try { localStorage.removeItem(STORE); } catch (e) { /* 保存できなくても遊べる */ }
    location.reload();
  };
  window.addEventListener('pagehide', save);
  render();
  requestAnimationFrame(now => { last = now; frame(now); });
})();
