(function () {
  const C = window.Clicker;
  const $ = id => document.getElementById(id);
  const STORE = 'tkclicker-yen';

  let state = C.fresh();
  try { Object.assign(state, JSON.parse(localStorage.getItem(STORE))); } catch (e) { /* 保存がなくても遊べる */ }

  // フィーバーは持ちこさない
  state.wait = 0;
  state.fever = 0;
  let last = Date.now();

  function save() {
    try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* 保存できなくても遊べる */ }
  }

  // 施設の行は最初に1回だけ作る。カーソルもほかの施設と同じ形にする
  function element(tag, parent) {
    const e = document.createElement(tag);
    parent.appendChild(e);
    return e;
  }

  const rows = [null, ...C.FACILITIES].map(f => {
    const id = f ? f.id : 'cursor';
    const row = element('div', $('facilities'));
    row.className = 'facility';
    const title = element('p', row);
    const add = element('button', row);
    const up = element('button', row);
    add.type = up.type = 'button';
    add.onclick = () => { if (f ? C.buy(state, id) : C.addCursor(state)) { window.TKSound?.play('ok'); save(); render(); } };
    up.onclick = () => { if (C.levelUp(state, id)) { window.TKSound?.play('levelup'); save(); render(); } };
    return { f, id, title, add, up };
  });

  function render() {
    document.body.classList.toggle('fever', state.fever > 0); // フィーバー中だけ、背景が金になる
    for (const { f, id, title, add, up } of rows) {
      const name = f ? C.facilityName(state, f) : C.cursorName(state);
      const rate = f ? C.facilityRate(state, f) : C.cursorRate(state);
      const cost = f ? C.facilityCost(state, id) : C.cursorCost(state);
      title.textContent = `${name}　Lv${C.levelOf(state, id)}・${C.countOf(state, id)}個（1個 毎秒${C.format(rate)}）`;
      add.textContent = `増やす ${C.format(cost)}`;
      add.disabled = state.yen < cost;
      up.textContent = `Lv上げ ${C.format(C.levelCost(state, id))}`;
      up.disabled = !C.countOf(state, id) || state.yen < C.levelCost(state, id);
    }
    $('fever').textContent = state.fever > 0 ? `フィーバー！ ${C.FEVER.power}倍 あと${Math.ceil(state.fever)}秒` : '';
    $('yen').textContent = C.format(state.yen);
    $('rate').textContent = `ボタンLv${state.level}　／　1回押すと ${C.format(C.perPress(state))}　／　毎秒 ${C.format(C.perSecond(state))}`;
    $('upgrade').textContent = `ボタン強化（${C.format(C.upgradeCost(state))}）`;
    $('upgrade').disabled = state.yen < C.upgradeCost(state);
    // 絵は100個まで
    $('cursors').textContent = (C.levelOf(state, 'cursor') >= C.SECOND.level ? '✌️' : '👆').repeat(Math.min(100, state.cursors));
  }

  $('press').onclick = () => { C.press(state); window.TKSound?.play('coin'); render(); };
  $('upgrade').onclick = () => { if (C.upgrade(state)) { window.TKSound?.play('levelup'); save(); render(); } };
  $('erase').onclick = () => {
    if (!confirm('記録を消して、最初からにしますか？')) return;
    state = C.fresh();
    save();
    render();
  };

  window.addEventListener('pagehide', save);
  render();
  setInterval(() => {
    const now = Date.now();
    const calm = !(state.fever > 0);
    C.tick(state, (now - last) / 1000);
    if (calm && state.fever > 0) window.TKSound?.play('fever');
    last = now;
    render();
  }, 100);
  setInterval(save, 5000);
})();
