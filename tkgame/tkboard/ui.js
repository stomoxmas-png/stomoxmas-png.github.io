// 五目並べ・将棋・チェスで共通の画面（せってい・番の進行・けっか）
// TKBoard.start({ store, sides, create(), side(game), cpu(game, level), play(game, move), render(game, mine, commit), title() })
(function () {
  const $ = id => document.getElementById(id);
  const CPU_WAIT = 500;

  function el(tag, className, text) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text !== undefined) e.textContent = text;
    return e;
  }

  function button(text, className, onClick) {
    const b = el('button', className, text);
    b.type = 'button';
    b.onclick = onClick;
    return b;
  }

  // えらぶ画面。list は [[文字, 値]…]
  function ask(title, list, onPick) {
    $('modal-title').textContent = title;
    $('modal-score').textContent = '';
    $('modal-buttons').replaceChildren(...list.map(([text, value]) => button(text, '', () => {
      $('modal').hidden = true;
      onPick(value);
    })));
    $('modal').hidden = false;
  }

  function start(config) {
    const settings = { mode: 'cpu', level: 'normal', you: 0 };
    try { Object.assign(settings, JSON.parse(localStorage.getItem(config.store))); } catch (e) { /* 保存がなくても遊べる */ }
    const CHOICES = {
      mode: [['cpu', 'CPUと対戦'], ['two', '2人で対戦']],
      level: [['easy', 'よわい'], ['normal', 'ふつう'], ['hard', 'つよい']],
      you: [[0, `${config.sides[0]}（先）`], [1, `${config.sides[1]}（後）`]],
    };
    let game = null;
    let timer = null;

    const cpuTurn = () => settings.mode === 'cpu' && config.side(game) !== settings.you;
    const name = side => (settings.mode === 'two' ? config.sides[side]
      : side === settings.you ? `あなた（${config.sides[side]}）` : `CPU（${config.sides[side]}）`);

    function renderSetup() {
      for (const key of Object.keys(CHOICES)) {
        $(key).replaceChildren(...CHOICES[key].map(([value, text]) =>
          button(text, settings[key] === value ? 'on' : '', () => { settings[key] = value; renderSetup(); })));
      }
      $('cpuOptions').hidden = settings.mode !== 'cpu';
    }

    function showSetup() {
      clearTimeout(timer);
      game = null;
      $('modal').hidden = true;
      $('game').hidden = true;
      $('setup').hidden = false;
      renderSetup();
    }

    function begin() {
      clearTimeout(timer);
      try { localStorage.setItem(config.store, JSON.stringify(settings)); } catch (e) { /* 保存できなくても遊べる */ }
      game = config.create();
      // 後手を持つときは、自分の側を下にする
      game.flip = settings.mode === 'cpu' && settings.you === 1;
      $('modal').hidden = true;
      $('setup').hidden = true;
      $('game').hidden = false;
      proceed();
    }

    function commit(move) {
      if (!game || !config.play(game, move)) return;
      window.TKSound?.play('card');
      proceed();
    }

    function proceed() {
      const mine = !game.over && !cpuTurn();
      config.render(game, mine, commit);
      for (const side of [0, 1]) {
        const box = $(`side${side}`);
        box.textContent = name(side);
        box.className = !game.over && config.side(game) === side ? 'score turn' : 'score';
      }
      $('message').textContent = game.over ? 'おわり'
        : `${config.check?.(game) ? '王手！　' : ''}${name(config.side(game))}の番です${cpuTurn() ? '（考え中…）' : ''}`;
      if (game.over) showResult();
      else if (cpuTurn()) timer = setTimeout(() => commit(config.cpu(game, settings.level)), CPU_WAIT);
    }

    function showResult() {
      const { side, reason } = config.result(game);
      const lost = side >= 0 && settings.mode === 'cpu' && side !== settings.you;
      window.TKSound?.play(side < 0 ? 'even' : lost ? 'lose' : 'win');
      ask(side < 0 ? '引き分け' : settings.mode === 'two' ? `🎉 ${config.sides[side]}の勝ち！` : lost ? 'あなたの負け…' : '🎉 あなたの勝ち！',
        [['もう一度', begin], ['盤を見る', () => {}], ['せっていにもどる', showSetup]], action => action());
      $('modal-score').textContent = reason;
    }

    $('start').onclick = begin;
    $('quit').onclick = showSetup;
    renderSetup();
  }

  window.TKBoard = { start, el, button, ask };
})();
