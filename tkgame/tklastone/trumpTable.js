// 神経衰弱・豚のしっぽ・たこ焼き・スピード・ソリティアの画面。trump.js から start / stop で呼ぶ
(function () {
  const T = window.Trump;
  const G = window.Table;
  const $ = id => document.getElementById(id);
  const CPU_WAIT = 900;
  // スピードの CPU が1枚出すまでの目安
  const SPEED_WAIT = { slow: 2800, normal: 1900, fast: 1200 };

  let ui = null; // trump.js の部品 { el, button, cardEl, back, name, fill, result }
  let game = null;
  let timers = [];
  let message = '';
  let picked = null;
  let settings = null;

  const later = (fn, ms) => {
    const id = setTimeout(() => {
      timers = timers.filter(x => x !== id);
      fn();
    }, ms);
    timers.push(id);
  };

  function stop() {
    timers.forEach(clearTimeout);
    timers = [];
    game = null;
    $('board').className = 'row';
    $('hand').className = 'row';
  }

  const sound = name => window.TKSound?.play(name);
  const note = text => ui.el('div', 'note', text);
  const say = text => { message = ui.fill(text); };

  function player(i, value, turn) {
    const box = ui.el('div', turn ? 'player turn' : 'player', ui.name(i));
    box.appendChild(ui.el('b', '', value));
    return box;
  }

  // score が大きい順（low なら小さい順）に順位を出す
  function ranking(scores, unit, low) {
    const better = (a, b) => (low ? a < b : a > b);
    const rank = i => 1 + scores.filter(x => better(x, scores[i])).length;
    const rows = scores.map((v, i) => [rank(i), i, v]).sort((a, b) => a[0] - b[0])
      .map(([r, i, v]) => ui.el('p', '', `${r}位　${ui.name(i)}　${v}${unit}`));
    const mine = rank(0);
    ui.result(mine === 1 ? '🎉 あなたが1位！' : `あなたは${mine}位`, rows, mine === 1);
  }

  const draw = () => {
    $('message').textContent = message;
    $('actions').replaceChildren();
    VIEWS[game.type]();
  };

  // ---- 神経衰弱 ----

  function memoryView() {
    const myTurn = !game.over && game.turn === 0 && game.open.length < 2;
    $('others').replaceChildren(...game.scores.map((v, i) => player(i, `${v}枚`, !game.over && game.turn === i)));
    const grid = ui.el('div', 'memory');
    grid.replaceChildren(...game.cards.map((c, i) => {
      if (game.taken[i]) return ui.el('span', 'gap');
      if (game.open.includes(i)) return ui.cardEl(c, null);
      return ui.back(myTurn ? () => memoryFlip(i) : null);
    }));
    $('board').replaceChildren(grid);
    $('hand').replaceChildren();
  }

  function memoryFlip(i) {
    if (!G.flipMemory(game, i)) return;
    sound('card');
    draw();
    if (game.open.length === 2) {
      later(() => {
        if (G.resolveMemory(game)) sound('ok');
        say(game.log.join('。'));
        draw();
        if (game.over) ranking(game.scores, '枚');
        else if (game.turn !== 0) later(memoryCpu, CPU_WAIT);
      }, 1200);
    } else if (game.turn !== 0) later(memoryCpu, CPU_WAIT);
  }

  const memoryCpu = () => memoryFlip(G.cpuMemory(game));

  // ---- 豚のしっぽ ----

  function pigView() {
    const myTurn = !game.over && game.turn === 0;
    $('others').replaceChildren(...game.hands.slice(1).map((h, k) => player(k + 1, `${h.length}枚`, !game.over && game.turn === k + 1)));
    const ring = ui.el('div', 'ring');
    game.ring.forEach((c, i) => {
      if (!c) return;
      const b = ui.back(myTurn ? () => pigMove({ type: 'draw', slot: i }) : null);
      const a = (i / 52) * Math.PI * 2;
      b.textContent = '';
      b.style.left = `${50 + 43 * Math.sin(a)}%`;
      b.style.top = `${50 - 43 * Math.cos(a)}%`;
      b.style.transform = `translate(-50%, -50%) rotate(${a}rad)`;
      ring.appendChild(b);
    });
    const center = ui.el('div', 'center');
    const top = game.pile[game.pile.length - 1];
    center.append(top ? ui.cardEl(top, null) : note('場は空'), note(`場 ${game.pile.length}枚`));
    ring.appendChild(center);
    $('board').replaceChildren(ring);
    const hand = game.hands[0];
    $('hand').className = hand.length > 16 ? 'row lots' : hand.length > 7 ? 'row many' : 'row';
    $('hand').replaceChildren(note(`あなたの手札 ${hand.length}枚`),
      ...hand.map(c => ui.cardEl(c, myTurn ? () => pigMove({ type: 'play', id: c.id }) : null)));
  }

  function pigMove(m) {
    if (!(m.type === 'draw' ? G.drawPig(game, m.slot) : G.playPig(game, m.id))) return;
    sound(game.ate ? 'boom' : 'card');
    say(game.log.join('。'));
    draw();
    if (game.over) ranking(game.hands.map(h => h.length), '枚', true);
    else if (game.turn !== 0) later(() => pigMove(G.cpuPig(game)), CPU_WAIT);
  }

  // ---- たこ焼き ----

  function takoPlate(i) {
    const open = i === game.turn && G.canPlace(game);
    const plate = ui.el('div', i === 0 ? 'plate mine' : 'plate');
    plate.replaceChildren(...game.boards[i].map((x, k) => {
      const target = open && game.hold.r === k + 1;
      const onClick = target && i === 0 ? () => takoStep(G.placeTako) : null;
      const b = x.up ? ui.cardEl(x.card, null) : ui.back(onClick);
      if (!x.up) b.textContent = k === 0 ? 'A' : String(k + 1);
      if (target) b.className += ' picked';
      return b;
    }));
    return plate;
  }

  function takoView() {
    const mine = !game.over && game.turn === 0;
    $('others').replaceChildren(...game.boards.slice(1).map((_, k) => {
      const box = ui.el('div', !game.over && game.turn === k + 1 ? 'player turn' : 'player', ui.name(k + 1));
      box.appendChild(takoPlate(k + 1));
      return box;
    }));
    const hold = game.hold ? ui.cardEl(game.hold, null) : ui.back(mine ? () => takoStep(G.drawTako) : null);
    if (!game.hold) hold.textContent = '山札';
    $('board').replaceChildren(hold);
    $('hand').replaceChildren(takoPlate(0));
    if (mine && game.hold && !G.canPlace(game)) $('actions').replaceChildren(ui.button('次の人へ', 'on', () => takoStep(G.endTako)));
    else if (mine) $('actions').replaceChildren(note(game.hold ? '光っている場所を押して置く' : '山札を押して引く'));
  }

  function takoStep(move) {
    if (!move(game)) return;
    sound(move === G.drawTako ? 'draw' : move === G.placeTako ? 'ok' : 'click');
    say(game.log.join('。'));
    draw();
    if (game.over) {
      ranking(game.boards.map(b => b.filter(x => x.up).length), '個');
    } else if (game.turn !== 0) {
      later(() => takoStep(!game.hold ? G.drawTako : G.canPlace(game) ? G.placeTako : G.endTako), CPU_WAIT);
    }
  }

  // ---- スピード ----

  function speedView() {
    const count = p => note(`${ui.name(p)}の残り ${G.left(game, p)}枚`);
    const slot = (c, onClick) => (c ? ui.cardEl(c, onClick) : ui.el('span', 'gap'));
    $('others').replaceChildren(count(1), ...game.field[1].map(c => slot(c, null)));
    $('board').replaceChildren(...game.piles.map((c, k) => {
      if (!c) return ui.el('span', 'gap');
      const can = picked !== null && G.near(game.field[0][picked], c);
      const b = ui.cardEl(c, can ? () => speedPlay(0, picked, k) : null);
      b.className += can ? ' picked' : '';
      return b;
    }));
    $('hand').replaceChildren(...game.field[0].map((c, i) => {
      const b = slot(c, game.over ? null : () => speedTap(i));
      if (c && picked === i) b.className += ' picked';
      return b;
    }), count(0));
  }

  // 出せる台札が1つならすぐ出す。2つなら、次に台札を押す
  function speedTap(i) {
    const piles = G.speedMoves(game, 0).filter(m => m.i === i);
    if (!piles.length) { sound('miss'); return; }
    if (piles.length === 1) { speedPlay(0, i, piles[0].k); return; }
    picked = i;
    draw();
  }

  function speedPlay(p, i, k) {
    if (!G.playSpeed(game, p, i, k)) return;
    sound('card');
    if (p === 0 || (picked !== null && !G.speedMoves(game, 0).some(m => m.i === picked))) picked = null;
    message = '';
    speedNext();
  }

  // 終わりか、おたがい出せないかを見る
  function speedNext() {
    draw();
    if (game.over) {
      timers.forEach(clearTimeout);
      timers = [];
      const title = game.winner === 0 ? '🎉 あなたの勝ち！' : game.winner === 1 ? 'あなたの負け…' : '引き分け';
      ui.result(title, [ui.el('p', '', `CPU1の残り ${G.left(game, 1)}枚`)], game.winner === 0);
    } else if (G.speedStuck(game) && !game.waiting) {
      game.waiting = true;
      message = 'せーの…';
      draw();
      later(() => {
        game.waiting = false;
        picked = null;
        if (G.flipSpeed(game)) sound('draw');
        message = 'スピード！';
        speedNext();
      }, 1400);
    }
  }

  function speedCpu() {
    const base = SPEED_WAIT[settings.level] || SPEED_WAIT.normal;
    later(() => {
      const moves = G.speedMoves(game, 1);
      speedCpu();
      if (moves.length) {
        const m = moves[Math.floor(Math.random() * moves.length)];
        speedPlay(1, m.i, m.k);
      }
    }, base * (0.7 + Math.random() * 0.6));
  }

  // ---- ソリティア ----

  const same = (a, b) => !!a && !!b && a.type === b.type && a.col === b.col && a.index === b.index && a.suit === b.suit;

  // 1回目でえらび、2回目で行き先。同じ札をもう一度押すと、組札へ
  function solTap(from, to) {
    if (picked && to && !same(picked, from) && G.moveSol(game, picked, to)) return solDone('card');
    if (same(picked, from)) {
      if (G.moveSol(game, picked, { type: 'found' })) return solDone('ok');
      picked = null;
    } else {
      picked = from && G.solCards(game, from).length ? from : null;
    }
    draw();
  }

  function solDone(name) {
    picked = null;
    sound(name);
    draw();
    if (game.over) ui.result('🎉 クリア！', [ui.el('p', '', `${game.moves}手でそろいました`)], true);
  }

  function solCard(c, from, to) {
    const b = ui.cardEl(c, () => solTap(from, to));
    if (same(picked, from)) b.className += ' picked';
    return b;
  }

  function solSpace(text, onClick) {
    const b = ui.button(text, 'space', onClick);
    b.disabled = !onClick;
    return b;
  }

  function solView() {
    $('others').replaceChildren();
    const table = ui.el('div', 'sol');
    const turn = () => { if (G.drawSol(game)) solDone('draw'); };
    const stock = game.stock.length ? ui.back(turn) : solSpace('↻', game.waste.length ? turn : null);
    if (game.stock.length) stock.textContent = String(game.stock.length);
    const waste = ui.el('div', 'waste');
    const shown = game.waste.slice(-game.draw);
    if (!shown.length) waste.appendChild(solSpace('', null));
    shown.forEach((c, i) => waste.appendChild(i === shown.length - 1
      ? solCard(c, { type: 'waste' }) : ui.cardEl(c, null)));
    const founds = game.found.map((f, suit) => {
      const from = { type: 'found', suit };
      const to = { type: 'found' };
      return f.length ? solCard(f[f.length - 1], from, to)
        : solSpace(T.SUIT[suit], () => solTap(null, to));
    });
    table.append(stock, waste, ui.el('span'), ...founds);
    table.append(...game.cols.map((col, k) => {
      const box = ui.el('div', 'column');
      const to = { type: 'col', col: k };
      for (let i = 0; i < col.down.length; i++) box.appendChild(ui.el('span', 'card back'));
      col.up.forEach((c, index) => box.appendChild(solCard(c, { type: 'col', col: k, index }, to)));
      if (!col.up.length) box.appendChild(solSpace('K', () => solTap(null, to)));
      return box;
    }));
    $('board').replaceChildren(table);
    $('hand').replaceChildren();
    const undo = ui.button('1手もどす', '', () => { if (G.undoSol(game)) solDone('click'); });
    undo.disabled = !game.history.length || game.over;
    const buttons = [undo, ui.button('配りなおす', '', () => start('sol', settings, ui))];
    if (G.canFinish(game)) buttons.push(ui.button('自動で組み上げる', 'on', solFinish));
    $('actions').replaceChildren(...buttons);
  }

  function solFinish() {
    if (timers.length || !G.finishSol(game)) return;
    solDone('card');
    if (!game.over) later(solFinish, 80);
  }

  const VIEWS = { memory: memoryView, pig: pigView, tako: takoView, speed: speedView, sol: solView };

  function start(type, opt, parts) {
    stop();
    ui = parts;
    settings = opt;
    picked = null;
    $('board').className = 'row';
    if (type === 'memory') game = G.createMemory(opt);
    else if (type === 'pig') game = G.createPig(opt);
    else if (type === 'tako') game = G.createTako(opt);
    else if (type === 'speed') game = G.createSpeed(opt);
    else game = G.createSolitaire(opt);
    message = {
      memory: 'あなたの番です。2枚めくってね',
      pig: 'あなたの番です。輪から1枚めくってね',
      tako: 'あなたの番です',
      speed: '',
      sol: '札を押してから、行き先を押す（2回押すと組札へ）',
    }[type];
    if (type === 'speed') {
      speedCpu();
      speedNext();
    } else draw();
  }

  window.TrumpTable = { start, stop, types: Object.keys(VIEWS) };
})();
