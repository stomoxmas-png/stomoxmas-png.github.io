(function () {
  const T = window.Trump;
  const C = window.Casino;
  const Table = window.TrumpTable;
  const $ = id => document.getElementById(id);
  const CPU_WAIT = 900;
  const STORE = 'tklastone-trump';
  const GAMES = [['sevens', '7並べ'], ['rich', '大富豪'], ['baba', 'ババ抜き'], ['jiji', 'じじぬき'], ['bj', 'ブラックジャック'], ['poker', 'ポーカー'],
    ['speed', 'スピード'], ['memory', '神経衰弱'], ['tako', 'たこ焼き'], ['pig', '豚のしっぽ'], ['sol', 'ソリティア']];
  // 人数のはば（ないものは2〜8人）。ポーカーは、カードが足りるように6人まで
  const RANGE = { poker: [2, 6], speed: [2, 2], memory: [2, 6], tako: [2, 4], sol: [1, 1] };
  const range = () => RANGE[settings.game] || [2, 8];
  const players = () => Math.min(range()[1], Math.max(range()[0], settings.players));
  const OPTIONS = ['skip5', 'cut8', 'jback', 'stairs'];

  const settings = { game: 'sevens', players: 4, skip5: true, cut8: true, jback: true, stairs: true, level: 'normal', draw: 1 };
  try { Object.assign(settings, JSON.parse(localStorage.getItem(STORE))); } catch (e) { /* 保存がなくても遊べる */ }

  let game = null;
  let timer = null;
  let picked = [];
  let message = '';

  const name = i => (i === 0 ? 'あなた' : `CPU${i}`);
  const fill = text => text.replace(/\{(\d+)\}/g, (m, i) => name(Number(i)));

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

  function cardEl(c, onClick) {
    const color = !c.r ? 'joker' : c.s === 1 || c.s === 2 ? 'warm' : 'cool';
    const b = button(c.r ? T.RANK[c.r] : 'J', `card tc ${color}`, onClick);
    b.appendChild(el('small', '', c.r ? T.SUIT[c.s] : '★'));
    b.title = T.cardName(c);
    b.disabled = !onClick;
    return b;
  }

  const back = onClick => {
    const b = button('？', 'card back', onClick);
    b.disabled = !onClick;
    return b;
  };

  function renderSetup() {
    $('games').replaceChildren(...GAMES.map(([id, text]) =>
      button(text, id === settings.game ? 'on' : '', () => {
        readOptions();
        settings.game = id;
        renderSetup();
      })));
    const [min, max] = range();
    $('counts').replaceChildren(...Array.from({ length: max - min + 1 }, (_, k) => min + k).map(n =>
      button(`${n}人`, n === players() ? 'on' : '', () => { readOptions(); settings.players = n; renderSetup(); })));
    const choose = (id, key, list) => $(id).replaceChildren(...list.map(([value, text]) =>
      button(text, settings[key] === value ? 'on' : '', () => { readOptions(); settings[key] = value; renderSetup(); })));
    choose('levels', 'level', [['slow', 'ゆっくり'], ['normal', 'ふつう'], ['fast', 'はやい']]);
    choose('draws', 'draw', [[1, '1枚ずつ'], [3, '3枚ずつ']]);
    $('speedOptions').hidden = settings.game !== 'speed';
    $('solOptions').hidden = settings.game !== 'sol';
    $('richOptions').hidden = settings.game !== 'rich';
    for (const [id] of GAMES) $(`rules-${id}`).hidden = id !== settings.game;
    for (const key of OPTIONS) $(key).checked = settings[key];
  }

  const readOptions = () => { for (const key of OPTIONS) settings[key] = $(key).checked; };

  function showSetup() {
    clearTimeout(timer);
    Table.stop();
    game = null;
    window.TKSound?.bgm('cards');
    $('modal').hidden = true;
    $('game').hidden = true;
    $('setup').hidden = false;
    renderSetup();
  }

  function start() {
    clearTimeout(timer);
    Table.stop();
    readOptions();
    try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch (e) { /* 保存できなくても遊べる */ }
    const opt = { ...settings, players: players(), jiji: settings.game === 'jiji' };
    $('actions').replaceChildren();
    window.TKSound?.bgm(settings.game === 'bj' || settings.game === 'poker' ? 'lounge' : 'cards');
    window.TKSound?.play('draw');
    if (Table.types.includes(settings.game)) {
      game = null;
      $('modal').hidden = true;
      $('setup').hidden = true;
      $('game').hidden = false;
      $('play').hidden = true;
      $('pass').hidden = true;
      Table.start(settings.game, opt, parts);
      return;
    }
    if (settings.game === 'bj' || settings.game === 'poker') {
      game = settings.game === 'bj' ? C.createBlackjack(opt) : C.createPoker(opt);
      picked = [];
      message = game.type === 'bj' ? '賭けるチップをえらんでね' : '';
      $('modal').hidden = true;
      $('setup').hidden = true;
      $('game').hidden = false;
      if (game.type === 'poker') casino(C.pkStart(game), 'draw');
      else renderCasino();
      return;
    }
    game = settings.game === 'sevens' ? T.createSevens(opt) : settings.game === 'rich' ? T.createRich(opt) : T.createOld(opt);
    picked = [];
    message = fill(game.log.concat(`${name(game.turn)}の番です`).join('。'));
    $('modal').hidden = true;
    $('setup').hidden = true;
    $('game').hidden = false;
    proceed();
  }

  function proceed() {
    render();
    if (game.over) showResult();
    else if (game.turn !== 0) timer = setTimeout(cpuTurn, CPU_WAIT);
  }

  // 1手進んだあと
  function after(ok, sound = 'card') {
    if (!ok) return;
    const heard = text => game.log.some(line => line.includes(text));
    window.TKSound?.play(sound);
    if (heard('脱落')) window.TKSound?.play('boom');
    else if (heard('革命')) window.TKSound?.play('fever');
    else if (heard('8ぎり') || heard('そろった')) window.TKSound?.play('ok');
    picked = [];
    message = fill(game.log.join('。'));
    proceed();
  }

  function cpuTurn() {
    if (game.type === 'bj') {
      const a = C.bjCpu(game);
      casino(C.bjAct(game, a), a === 'stand' ? 'click' : 'draw');
      return;
    }
    if (game.type === 'poker') {
      const m = C.pkCpu(game);
      if (m.type === 'draw') casino(C.pkDraw(game, m.ids), 'draw');
      else casino(C.pkBet(game, m.action), m.action === 'fold' ? 'click' : 'coin');
      return;
    }
    if (game.type === 'sevens') {
      const m = T.cpuSevens(game);
      after(m.type === 'play' ? T.playSevens(game, m.id) : T.passSevens(game), m.type === 'play' ? 'card' : 'click');
    } else if (game.type === 'rich') {
      const m = T.cpuRich(game);
      after(m.type === 'play' ? T.playRich(game, m.ids) : T.passRich(game), m.type === 'play' ? 'card' : 'click');
    } else {
      after(T.drawOld(game, T.cpuOld(game).index), 'draw');
    }
  }

  function render() {
    if (game.type === 'bj' || game.type === 'poker') { renderCasino(); return; }
    const mine = game.turn === 0 && !game.over;
    $('others').replaceChildren(...game.hands.slice(1).map((h, k) => {
      const i = k + 1;
      const passed = game.type === 'rich' && game.passed[i] ? '（パス）' : '';
      const passes = game.type === 'sevens' ? ` パス${game.passes[i]}/${T.PASSES}` : '';
      const box = el('div', game.turn === i && !game.over ? 'player turn' : game.done[i] ? 'player out' : 'player', name(i) + passed + passes);
      const rank = game.order.indexOf(i);
      box.appendChild(el('b', '', game.done[i] ? (rank < 0 ? '脱落' : `${rank + 1}位`) : `${h.length}枚`));
      return box;
    }));
    $('message').textContent = message;
    $('play').hidden = true;
    $('pass').hidden = true;
    const hand = game.hands[0];
    $('hand').className = hand.length > 16 ? 'row lots' : hand.length > 7 ? 'row many' : 'row';
    if (game.type === 'sevens') renderSevens(mine);
    else if (game.type === 'rich') renderRich(mine);
    else renderOld(mine);
  }

  function renderSevens(mine) {
    $('board').replaceChildren(...T.SUIT.map((suit, s) => {
      const row = el('div', 'suit');
      for (let r = 1; r <= 13; r++) {
        const on = game.placed[s].includes(r);
        row.appendChild(el('span', on ? `cell on ${s === 1 || s === 2 ? 'warm' : 'cool'}` : 'cell', on ? suit + T.RANK[r] : ''));
      }
      return row;
    }));
    $('hand').replaceChildren(...game.hands[0].map(c =>
      cardEl(c, mine && T.fits(game, c) ? () => after(T.playSevens(game, c.id)) : null)));
    $('pass').hidden = !mine;
    const left = T.PASSES - game.passes[0];
    $('pass').textContent = left ? `パス（あと${left}回）` : 'パス（脱落）';
  }

  function renderRich(mine) {
    const state = [game.revolution ? '革命中' : '', game.back ? '11バック中' : ''].filter(Boolean).join('・');
    $('board').replaceChildren(el('div', 'note', state),
      ...(game.field ? game.field.cards.map(c => cardEl(c, null)) : [el('div', 'note', '場は空です')]));
    const chosen = game.hands[0].filter(c => picked.includes(c.id));
    const next = T.shape(game, chosen);
    $('hand').replaceChildren(...game.hands[0].map(c => {
      const b = cardEl(c, mine ? () => {
        picked = picked.includes(c.id) ? picked.filter(x => x !== c.id) : picked.concat(c.id);
        render();
      } : null);
      if (picked.includes(c.id)) b.className += ' picked';
      return b;
    }));
    $('play').hidden = !mine;
    $('play').disabled = !(next && T.beats(game, next));
    $('pass').hidden = !(mine && game.field);
    $('pass').textContent = 'パス';
  }

  function renderOld(mine) {
    const from = T.nextActive(game, 0);
    $('board').replaceChildren(...(mine
      ? [el('div', 'note', `${name(from)}の手札から1枚えらんでね`),
        ...game.hands[from].map((c, i) => back(() => {
          const card = game.hands[from][i];
          if (!T.drawOld(game, i)) return;
          window.TKSound?.play('draw');
          if (game.paired) window.TKSound?.play('ok');
          picked = [];
          message = `${T.cardName(card)}を引いた${game.paired ? '。そろったので捨てた' : ''}`;
          proceed();
        }))]
      : []));
    $('hand').replaceChildren(...game.hands[0].slice().sort((a, b) => a.r - b.r || a.s - b.s).map(c => cardEl(c, null)));
  }

  function showResult() {
    const rows = game.order.map((i, rank) => el('p', '', `${rank + 1}位　${name(i)}${title(rank)}`));
    const old = game.type === 'baba' || game.type === 'jiji';
    if (game.type === 'jiji') rows.unshift(el('p', '', `抜いていたカードは ${T.cardName(game.hidden)}`));
    const first = game.order.indexOf(0);
    window.TKSound?.play(first === 0 || (old && first !== game.n - 1) ? 'win' : 'lose');
    $('modal-title').textContent = old && first === game.n - 1 ? 'あなたの負け…'
      : first === 0 ? '🎉 あなたが1位！' : `あなたは${first + 1}位`;
    $('modal-body').replaceChildren(...rows, button('もう一度', 'on', start), button('せっていにもどる', '', showSetup));
    $('modal').hidden = false;
  }

  // trumpTable.js に渡す部品
  const parts = {
    el, button, cardEl, back, name, fill,
    result(text, rows, won) {
      window.TKSound?.play(won ? 'win' : 'lose');
      $('modal-title').textContent = text;
      $('modal-body').replaceChildren(...rows, button('もう一度', 'on', start), button('せっていにもどる', '', showSetup));
      $('modal').hidden = false;
    },
  };

  // 大富豪の呼び名
  function title(rank) {
    if (game.type !== 'rich') return '';
    if (rank === 0) return '（大富豪）';
    if (rank === game.n - 1) return '（大貧民）';
    if (game.n >= 4 && rank === 1) return '（富豪）';
    if (game.n >= 4 && rank === game.n - 2) return '（貧民）';
    return '（平民）';
  }

  // ---- ブラックジャック・ポーカー ----

  // 1手進んだあと。CPU の番なら少し待つ
  function casino(ok, sound) {
    if (!ok) return;
    window.TKSound?.play(sound);
    casinoResult();
    picked = [];
    message = fill(game.log.join('。'));
    renderCasino();
    const playing = game.type === 'bj' ? game.phase === 'play' : game.phase !== 'done';
    if (playing && game.turn !== 0) timer = setTimeout(cpuTurn, CPU_WAIT);
  }

  // 勝負がついたら、あなたの勝ち負けの音
  function casinoResult() {
    if (game.type === 'bj') {
      if (game.phase === 'play') return;
      const gain = (game.seats[0] || []).reduce((a, h) => a + h.gain, 0);
      window.TKSound?.play(gain > 0 ? 'win' : gain < 0 ? 'lose' : 'even');
    } else if (game.phase === 'done') {
      window.TKSound?.play(game.result.won[0] ? 'win' : 'lose');
    }
  }

  const cardsText = cards => cards.map(T.cardName).join(' ');

  function renderCasino() {
    $('play').hidden = true;
    $('pass').hidden = true;
    $('message').textContent = message;
    $('hand').className = 'row';
    if (game.type === 'bj') renderBlackjack();
    else renderPoker();
  }

  function seat(i, detail, note) {
    const box = el('div', note === 'turn' ? 'player turn' : note === 'out' ? 'player out' : 'player', name(i));
    box.appendChild(el('b', '', `${game.chips[i]}`));
    for (const text of detail) box.appendChild(el('span', 'line', text));
    return box;
  }

  function renderBlackjack() {
    const playing = game.phase === 'play';
    $('others').replaceChildren(...game.chips.slice(1).map((chips, k) => {
      const i = k + 1;
      const hands = game.seats[i] || [];
      return seat(i, hands.map(h => `${cardsText(h.cards)}（${C.total(h.cards).total}）${h.result || `賭${h.bet}`}`),
        playing && game.turn === i ? 'turn' : !hands.length && !chips ? 'out' : '');
    }));
    // ディーラーの2枚目は、終わるまで伏せる
    $('board').replaceChildren(el('div', 'note', game.dealer.length
      ? `ディーラー ${playing ? '' : C.total(game.dealer).total}` : 'ディーラー'),
    ...game.dealer.map((c, i) => (playing && i ? back(null) : cardEl(c, null))));
    const mine = game.seats[0] || [];
    const myTurn = playing && game.turn === 0;
    $('hand').replaceChildren(...mine.map((h, i) => {
      const box = el('div', myTurn && game.hand === i && mine.length > 1 ? 'seat on' : 'seat');
      box.appendChild(el('div', 'note', `${C.total(h.cards).total}・賭${h.bet}${h.result ? `・${h.result}` : ''}`));
      const row = el('div', 'row');
      row.replaceChildren(...h.cards.map(c => cardEl(c, null)));
      box.appendChild(row);
      return box;
    }), el('div', 'note', `あなたのチップ ${game.chips[0]}`));
    const act = action => () => casino(C.bjAct(game, action), action === 'stand' ? 'click' : 'draw');
    let buttons = [];
    if (myTurn) {
      buttons = [button('ヒット', 'on', act('hit')), button('スタンド', '', act('stand'))];
      if (C.canDouble(game)) buttons.push(button('ダブル', '', act('double')));
      if (C.canSplit(game)) buttons.push(button('スプリット', '', act('split')));
    } else if (!playing) {
      buttons = C.BETS.filter(b => b <= game.chips[0]).map(b => button(`${b}賭ける`, '', () => casino(C.bjStart(game, b), 'coin')));
      if (!buttons.length) buttons = [el('div', 'note', 'チップがなくなりました'), button('はじめから', 'on', start)];
    }
    $('actions').replaceChildren(...buttons);
  }

  function renderPoker() {
    const done = game.phase === 'done';
    const myTurn = !done && game.turn === 0;
    $('others').replaceChildren(...game.hands.slice(1).map((h, k) => {
      const i = k + 1;
      const detail = !h.length ? ['脱落'] : game.folded[i] ? ['おりた']
        : done && game.result.shown ? [cardsText(h), C.handName(h)] : game.bets[i] ? [`賭${game.bets[i]}`] : [];
      return seat(i, detail, !done && game.turn === i ? 'turn' : !h.length || game.folded[i] ? 'out' : '');
    }));
    const phase = { bet1: '賭け（交換前）', draw: 'カード交換', bet2: '賭け（交換後）', done: '勝負あり' }[game.phase];
    $('board').replaceChildren(el('div', 'note', phase), el('span', 'total', `ポット ${C.pot(game)}`));
    const drawing = myTurn && game.phase === 'draw';
    $('hand').replaceChildren(...game.hands[0].map(c => {
      const b = cardEl(c, drawing ? () => {
        picked = picked.includes(c.id) ? picked.filter(x => x !== c.id) : picked.concat(c.id);
        renderCasino();
      } : null);
      if (picked.includes(c.id)) b.className += ' picked';
      return b;
    }), el('div', 'note', `${game.hands[0].length ? C.handName(game.hands[0]) : ''}・あなたのチップ ${game.chips[0]}${game.folded[0] ? '・おりた' : ''}`));
    const act = action => () => casino(C.pkBet(game, action), action === 'fold' ? 'click' : 'coin');
    let buttons = [];
    if (drawing) {
      buttons = [button(picked.length ? `${picked.length}枚交換する` : '交換しない', 'on', () => casino(C.pkDraw(game, picked), 'draw'))];
    } else if (myTurn) {
      const need = Math.min(C.toCall(game, 0), game.chips[0]);
      buttons = [button(need ? `コール（${need}）` : 'チェック', 'on', act('call'))];
      if (C.canRaise(game)) buttons.push(button(`${game.current ? 'レイズ' : 'ベット'}（${game.current + C.unit(game)}）`, '', act('raise')));
      buttons.push(button('おりる', '', act('fold')));
    } else if (done) {
      const rivals = game.chips.slice(1).some(x => x > 0);
      buttons = game.chips[0] && rivals ? [button('次の勝負', 'on', () => casino(C.pkStart(game), 'draw'))]
        : [el('div', 'note', game.chips[0] ? '🎉 あなたの勝ち！' : 'チップがなくなりました'), button('はじめから', 'on', start)];
    }
    $('actions').replaceChildren(...buttons);
  }

  $('start').onclick = start;
  $('quit').onclick = showSetup;
  $('play').onclick = () => after(T.playRich(game, picked));
  $('pass').onclick = () => after(game.type === 'sevens' ? T.passSevens(game) : T.passRich(game), 'click');
  renderSetup();
})();
