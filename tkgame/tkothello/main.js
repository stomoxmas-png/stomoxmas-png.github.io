(function () {
  const O = window.Othello;
  const V = window.Vector;
  const Q = window.Quantum;
  const $ = id => document.getElementById(id);
  const STORE = 'tkothello-settings';
  const CPU_WAIT = 800;
  const CHOICES = {
    rule: [['normal', 'ふつう'], ['vector', '特殊（ベクトル）'], ['quantum', 'シュレディンガー']],
    size: [[8, '8×8'], [10, '10×10']],
    mode: [['cpu', 'CPUと対戦'], ['two', '2人で対戦']],
    level: [['easy', 'よわい'], ['normal', 'ふつう'], ['hard', 'つよい']],
    color: [[1, '黒（先）'], [2, '白（後）']],
  };
  const COLOR = { 1: '黒', 2: '白', 3: '量子' };

  const settings = { rule: 'normal', size: 8, mode: 'cpu', level: 'normal', color: 1 };
  try { Object.assign(settings, JSON.parse(localStorage.getItem(STORE))); } catch (e) { /* 保存がなくても遊べる */ }

  let game = null;
  let rule = 'normal';
  let timer = null;
  let plan = [];     // ベクトル: CPU のこのあとの手順
  let picked = null; // ベクトル: 動かす石
  let piece = 1;     // シュレディンガー: 置くコマ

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

  const cpuTurn = () => settings.mode === 'cpu' && game.turn !== settings.color;
  const name = color => (settings.mode === 'two' ? COLOR[color] : color === settings.color ? `あなた（${COLOR[color]}）` : `CPU（${COLOR[color]}）`);

  function renderSetup() {
    for (const key of Object.keys(CHOICES)) {
      $(key).replaceChildren(...CHOICES[key].map(([value, text]) =>
        button(text, settings[key] === value ? 'on' : '', () => { settings[key] = value; renderSetup(); })));
    }
    $('cpuOptions').hidden = settings.mode !== 'cpu';
    // シュレディンガーは 7×7 だけ
    $('sizeOptions').hidden = settings.rule === 'quantum';
    for (const [id] of CHOICES.rule) $(`rules-${id}`).hidden = id !== settings.rule;
  }

  function showSetup() {
    clearTimeout(timer);
    game = null;
    $('modal').hidden = true;
    $('game').hidden = true;
    $('setup').hidden = false;
    renderSetup();
  }

  function start() {
    clearTimeout(timer);
    try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch (e) { /* 保存できなくても遊べる */ }
    rule = settings.rule;
    game = rule === 'vector' ? V.createGame(settings.size) : rule === 'quantum' ? Q.createGame() : O.createGame(settings.size);
    plan = [];
    picked = null;
    $('board').className = game.size === 10 ? 'big-board' : '';
    $('board').style.gridTemplateColumns = $('board').style.gridTemplateRows = `repeat(${game.size}, 1fr)`;
    $('modal').hidden = true;
    $('setup').hidden = true;
    $('game').hidden = false;
    proceed();
  }

  function proceed() {
    // シュレディンガーは、番のはじめに自分の色のコマをえらんでおく（置けなければ、置けるコマ）
    if (rule === 'quantum' && !game.over) {
      const list = Q.moves(game);
      piece = list.some(m => m.color === game.turn) ? game.turn : list[0].color;
    }
    // ベクトル: 動かせる石が1つなら、はじめからえらぶ
    if (rule === 'vector') picked = game.targets.length === 1 ? game.targets[0] : null;
    render();
    if (game.over) showResult();
    else if (cpuTurn()) timer = setTimeout(cpuMove, CPU_WAIT);
  }

  function cpuMove() {
    if (rule === 'normal') move(O.cpuMove(game, settings.level));
    else if (rule === 'quantum') {
      const m = Q.cpuMove(game, settings.level);
      piece = m.color;
      move(m.i);
    } else {
      if (!plan.length) plan = V.cpuTurn(game, settings.level);
      const a = plan.shift();
      if (V.act(game, a)) moved();
    }
  }

  // 置いたあと
  function moved() {
    window.TKSound?.play(game.flipped.length >= 6 ? 'ok' : 'card');
    proceed();
  }

  function move(i) {
    const ok = rule === 'quantum' ? Q.play(game, i, piece) : rule === 'vector' ? V.place(game, i) : O.play(game, i);
    if (ok) moved();
  }

  // いま押せるマスと、押したときの動き
  function targets() {
    const map = new Map();
    if (game.over || cpuTurn()) return map;
    if (rule === 'quantum') {
      for (const m of Q.moves(game)) if (m.color === piece) map.set(m.i, ['hint', () => move(m.i)]);
    } else if (rule === 'vector' && game.step === 'pick') {
      for (const i of game.targets) map.set(i, ['pick', () => { picked = i; render(); }]);
      if (picked !== null) {
        for (const to of V.spots(game.board, picked)) map.set(to, ['hint', () => { if (V.moveStone(game, picked, to)) moved(); }]);
      }
    } else {
      for (const i of O.moves(game.board, game.turn)) map.set(i, ['hint', () => move(i)]);
    }
    return map;
  }

  function disc(v, i) {
    const look = v === 1 ? 'black' : v === 2 ? 'white' : 'gray';
    const extra = `${game.flipped.includes(i) ? ' turned' : ''}${game.last === i ? ' last' : ''}`;
    return el('span', `disc ${look}${extra}`, v >= 3 ? '⚛' : '');
  }

  // ベクトルの外周と拠点
  function ground(i) {
    if (rule !== 'vector') return '';
    if (!V.inner(game.size, i)) return ' outer';
    return V.corners(game.size).includes(i) ? ' base' : V.center(game.size).includes(i) ? ' base center' : '';
  }

  function render() {
    const map = targets();
    $('board').replaceChildren(...game.board.map((v, i) => {
      const [kind, onClick] = map.get(i) || ['', null];
      const b = button('', `cell${ground(i)}${kind ? ` ${kind}` : ''}${picked === i && !cpuTurn() ? ' picked' : ''}`, onClick);
      b.disabled = !onClick;
      const seen = v >= 3 ? '灰' : COLOR[v];
      b.ariaLabel = `${Math.floor(i / game.size) + 1}行${(i % game.size) + 1}列${v ? ` ${seen}` : ''}`;
      if (v) b.appendChild(disc(v, i));
      return b;
    }));
    for (const color of [1, 2]) {
      const box = $(color === 1 ? 'black' : 'white');
      const stones = O.count(game.board, color);
      box.textContent = `${name(color)}　${rule === 'vector' ? `拠点${V.points(game.board, color)}・石${stones}` : stones}`;
      box.className = !game.over && game.turn === color ? 'score turn' : 'score';
    }
    const myQuantum = rule === 'quantum' && !game.over;
    $('pieces').replaceChildren(...(myQuantum ? [1, 2, 3].map(color => {
      const b = button(`${COLOR[color]}を置く（残り${game.stock[color]}）`, piece === color && !cpuTurn() ? 'on' : '', () => { piece = color; render(); });
      b.disabled = cpuTurn() || !Q.moves(game).some(m => m.color === color);
      return b;
    }) : []));
    const passed = game.passed ? `${name(game.passed)}は置けないのでパス。` : '';
    const doing = rule === 'vector' && game.step === 'pick'
      ? `${name(game.turn)}: 挟んだ石を1つえらんで、となりの空きマスへ` : `${passed}${name(game.turn)}の番です`;
    $('message').textContent = game.over ? 'おわり' : doing;
  }

  function showResult() {
    const black = O.count(game.board, 1);
    const white = O.count(game.board, 2);
    const winner = rule === 'normal' ? (black === white ? 0 : black > white ? 1 : 2) : game.winner;
    const lost = winner && settings.mode === 'cpu' && winner !== settings.color;
    window.TKSound?.play(!winner ? 'even' : lost ? 'lose' : 'win');
    $('modal-title').textContent = !winner ? '引き分け'
      : settings.mode === 'two' ? `🎉 ${COLOR[winner]}の勝ち！` : lost ? 'あなたの負け…' : '🎉 あなたの勝ち！';
    $('modal-score').textContent = rule === 'vector'
      ? `拠点 黒 ${V.points(game.board, 1)} － 白 ${V.points(game.board, 2)}（石 ${black} － ${white}）`
      : game.allGray ? `盤が灰だけになった。最後に量子コマを置いた${COLOR[game.lastQuantum]}の負け` : `黒 ${black} － 白 ${white}`;
    $('modal').hidden = false;
  }

  $('start').onclick = start;
  $('again').onclick = start;
  $('quit').onclick = showSetup;
  $('back').onclick = showSetup;
  renderSetup();
})();
