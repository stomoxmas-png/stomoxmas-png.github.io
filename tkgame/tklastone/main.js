(function () {
  const L = window.LastOne;
  const N = window.LastOne99;
  const T = window.LastTwo;
  const $ = id => document.getElementById(id);
  const COLOR_NAME = { red: '赤', blue: '青', green: '緑', yellow: '黄', pink: 'ピンク', teal: '水色', orange: 'オレンジ', purple: '紫' };
  const MARK = { red: '●', blue: '▲', green: '■', yellow: '★', pink: '♥', teal: '◆', orange: '✚', purple: '☾' };
  const LABEL = { skip: '休', rev: '⇄', d2: '+2', wild: '色', w4: '+4', p10: '+10', m10: '−10', max: '99', point: '指', link: '道', pile: '積', spread: '全+2', m2: '−2', hunt: '色引', fplay: '友▶', f4: '友+4', d5: '+5', all: '全休', flip: '裏', d4: '+4', dall: '全捨', every: '全休', roul: '色回', w4r: '⇄+4', w6: '+6', tgt: '狙2', wall: '全2', fw4: '+4', aflip: '反転', two: '2' };
  const CPU_WAIT = 900;
  const STORE = 'tklastone-settings';

  let settings = { mode: 'normal', players: 4, swap7: false, rotate0: false };
  try { Object.assign(settings, JSON.parse(localStorage.getItem(STORE))); } catch (e) { /* 保存がなくても遊べる */ }

  let game = null;
  let is99 = false;
  // 最高難易度とフレックスは、別のルールのファイルを使う
  let X = null;
  let isTwo = false;
  let picked = [];
  let timer = null;
  let called = false;
  let message = '';

  const name = i => (i === 0 ? 'あなた' : `CPU${i}`);
  const isMate = i => !is99 && L.partner(game, 0) === i;
  const pairName = i => 'ABCDE'[i % (game.n / 2)];
  const label = c => LABEL[c.value] || c.value;
  const WORDS = { skip: '休み', rev: '逆回り', wild: '色かえ', point: '指さし', link: '道づれ', pile: 'つみあげ', spread: '拡散+2', m2: '−2', hunt: '色引き', fplay: 'フレンドプレイ', f4: 'フレンド+4', all: '全員休み', flip: 'フリップ', dall: '全捨て', every: '全員休み', roul: '色ルーレット', w4r: '逆回り+4', w6: '+6', tgt: 'ねらい2', wall: '全員2', fw4: '+4', aflip: '全員パワー反転', two: 'ワイルド2' };
  const cardName = c => (c.color ? `${COLOR_NAME[c.color]}の${WORDS[c.value] || label(c)}` : WORDS[c.value] || label(c));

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
    const b = button(label(c), `card ${c.color || 'wild'}`, onClick);
    // 色が見分けにくくても分かるように、色ごとの印をつける
    if (c.color) b.appendChild(el('small', '', MARK[c.color]));
    b.title = cardName(c);
    // フレックス: もう1つの色と、パワーを裏返すしるし
    if (typeof c.flex === 'string') {
      b.appendChild(el('span', `flexmark ${c.flex}`, MARK[c.flex]));
      b.title += `（フレックス: ${COLOR_NAME[c.flex]}）`;
    } else if (c.flex) b.appendChild(el('span', 'flexmark', 'F'));
    if (c.flip) b.appendChild(el('span', 'flip', '↻'));
    b.disabled = !onClick;
    return b;
  }

  function openModal(title, children) {
    $('modal-title').textContent = title;
    $('modal-body').replaceChildren(...children);
    $('modal').hidden = false;
  }
  const closeModal = () => { $('modal').hidden = true; };

  function renderSetup() {
    $('modes').replaceChildren(...[['normal', 'ふつう'], ['party', 'パーティー'], ['super', 'スーパーパーティー'], ['99', '99'], ['friend', 'フレンド'], ['flip', 'フリップ'], ['lie', '嘘'], ['flex', 'フレックス'], ['hard', '最高難易度'], ['two', 'ラストツー']].map(([mode, text]) =>
      button(text, mode === settings.mode ? 'on' : '', () => {
        settings.mode = mode;
        settings.swap7 = $('swap7').checked;
        settings.rotate0 = $('rotate0').checked;
        // フレンドは2人1組なので、人数は 4・6・8・10
        if (mode === 'friend' && (settings.players < 4 || settings.players % 2)) {
          settings.players = Math.max(4, settings.players + (settings.players % 2));
        }
        // フレックスはパワーカードの数で8人まで
        if (mode === 'flex') settings.players = Math.min(8, settings.players);
        if (mode === 'two') settings.players = Math.min(4, settings.players);
        renderSetup();
      })));
    $('rulesFriend').hidden = settings.mode !== 'friend';
    $('rulesFlip').hidden = settings.mode !== 'flip';
    $('rulesLie').hidden = settings.mode !== 'lie';
    $('rulesHard').hidden = settings.mode !== 'hard';
    $('rulesFlex').hidden = settings.mode !== 'flex';
    $('rulesTwo').hidden = settings.mode !== 'two';
    const fixed = ['hard', 'flex', 'two'].includes(settings.mode);
    $('options').hidden = fixed;
    $('rules').hidden = settings.mode === '99' || settings.mode === 'lie' || fixed;
    $('rules99').hidden = settings.mode !== '99';
    $('rulesParty').hidden = settings.mode !== 'party' && settings.mode !== 'super';
    $('rulesSuper').hidden = settings.mode !== 'super';
    $('counts').replaceChildren(...(settings.mode === 'friend' ? [4, 6, 8, 10] : settings.mode === 'two' ? [2, 3, 4] : settings.mode === 'flex' ? [2, 3, 4, 5, 6, 7, 8] : [2, 3, 4, 5, 6, 7, 8, 9, 10]).map(n =>
      button(`${n}人`, n === settings.players ? 'on' : '', () => { settings.players = n; renderSetup(); })));
    $('swap7').checked = settings.swap7;
    $('rotate0').checked = settings.rotate0;
  }

  function showSetup() {
    clearTimeout(timer);
    game = null;
    closeModal();
    $('game').hidden = true;
    $('setup').hidden = false;
    renderSetup();
  }

  function start() {
    if (settings.mode === 'two') { startTwo(); return; }
    clearTimeout(timer);
    settings.swap7 = $('swap7').checked;
    settings.rotate0 = $('rotate0').checked;
    try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch (e) { /* 保存できなくても遊べる */ }
    is99 = settings.mode === '99';
    isTwo = false;
    X = { hard: window.LastOneHard, flex: window.LastOneFlex }[settings.mode] || null;
    game = (X || (is99 ? N : L)).createGame({ ...settings, party: settings.mode === 'party', superParty: settings.mode === 'super', friend: settings.mode === 'friend', flip: settings.mode === 'flip', lie: settings.mode === 'lie' });
    called = false;
    message = 'あなたの番です';
    window.TKSound?.play('draw');
    closeModal();
    $('setup').hidden = true;
    $('game').hidden = false;
    render();
  }

  // 次に出すと残り1枚になれるときだけ「ラストワン！」を押せる
  function canCall() {
    const hand = game.hands[0];
    if (X) return hand.length >= 2 && hand.some(c => hand.length - 1 - (c.value === 'dall' ? hand.filter(x => x !== c && x.color === c.color).length : 0) <= 1);
    const also = c => (game.lie ? 0 : c.value === 'm2' ? 2 : L.sameNumber(hand, c).length);
    return hand.length >= 2 && hand.some(c => hand.length - 1 - also(c) <= 1);
  }

  // 手札が多いときはカードを小さくして、まとめて見えるようにする
  function fitHand() {
    const n = game.hands[0].length;
    $('hand').className = n > 16 ? 'row lots' : n > 7 ? 'row many' : 'row';
  }

  const order = c => (c.color ? game.colors.indexOf(c.color) : 4);
  const sorted = cards => cards.slice().sort((a, b) => order(a) - order(b) || a.value.localeCompare(b.value));

  // 相方の手札は見える
  function renderPartner() {
    const show = !is99 && game.friend;
    $('partner').hidden = !show;
    if (!show) return;
    const mate = L.partner(game, 0);
    $('partner').replaceChildren(el('span', 'label', `相方 ${name(mate)}の手札`),
      ...sorted(game.hands[mate]).map(c => cardEl(c, null)));
  }

  function render() {
    fitHand();
    $('call').hidden = is99;
    // ラストツーで書きかえる文字をもどす
    $('call').textContent = isTwo ? 'ラストツー！' : 'ラストワン！';
    $('pass').textContent = '出さずに次へ';
    if (isTwo) { renderTwo(); return; }
    const judging = !!game.claim && game.claim.player !== 0;
    $('lie').hidden = !judging;
    $('accept').hidden = !judging;
    if (X) { renderExtra(); return; }
    if (is99) { render99(); return; }
    const mine = game.turn === 0 && game.winner === null;

    $('others').replaceChildren(...game.hands.slice(1).map((h, i) => {
      const linked = game.link && game.link.includes(i + 1) ? ' 🔗' : '';
      const pair = game.friend ? ` ${isMate(i + 1) ? '🤝相方' : `ペア${pairName(i + 1)}`}` : '';
      const box = el('div', game.turn === i + 1 ? 'player turn' : 'player', name(i + 1) + linked + pair);
      box.appendChild(el('b', '', `${h.length}枚`));
      return box;
    }));

    const stack = game.pile ? game.pile.cards : [];
    const face = game.lie ? game.shown : L.top(game);
    $('pile').replaceChildren(game.claim ? el('div', 'card back', '伏せ札')
      : cardEl(game.pile ? stack[stack.length - 1] : face, null));
    const info = [
      el('span', `now ${game.color}`, `${MARK[game.color]} ${COLOR_NAME[game.color]}`),
      el('span', '', game.dir === 1 ? '順番 1→2→3' : '順番 3→2→1')];
    if (game.flip) info.push(el('span', 'note', game.side === 'dark' ? '🌙 裏面' : '☀ 表面'));
    if (game.rally) info.push(el('span', 'note', `フレンドプレイ中 あと${game.rally.left}回`));
    if (game.pile) info.push(el('span', 'note', `つみあげ中 ${stack.length}枚`));
    if (game.link) info.push(el('span', 'note', `🔗 ${game.link.map(name).join('と')}`));
    if (game.claim) info.push(el('span', 'note', `宣言「${cardName(game.claim.face)}」`));
    $('info').replaceChildren(...info);
    $('message').textContent = message;

    const canDraw = mine && !game.pending && !game.claim && game.drawnId === null && !((game.pile || game.rally) && L.playable(game).length);
    $('deck').textContent = mine && game.rally ? '出せない（終了）' : mine && game.pile ? '引き取る' : '山札';
    $('deck').disabled = !canDraw;
    $('deck').className = canDraw && !game.lie && !L.playable(game).length ? 'card back ready' : 'card back';
    $('pass').hidden = !(mine && !game.claim && game.drawnId !== null);
    $('call').className = called ? 'on' : '';
    $('call').disabled = !!game.claim || !canCall();

    renderPartner();
    $('hand').replaceChildren(...sorted(game.hands[0]).map(c =>
      cardEl(c, L.canPlay(game, 0, c) ? () => choose(c) : null)));
  }

  // いっしょに出すカードを、重ねる順にえらぶ
  function chooseExtra(card, opt, picked) {
    const cards = (is99 ? N : L).sameNumber(game.hands[0], card).map(c => {
      const i = picked.indexOf(c.id);
      const b = cardEl(c, () => chooseExtra(card, opt,
        i < 0 ? picked.concat(c.id) : picked.filter(id => id !== c.id)));
      if (i >= 0) {
        b.className += ' picked';
        b.appendChild(el('span', 'order', String(i + 2)));
      }
      return b;
    });
    const after = is99
      ? N.totalAfter(game.total, [card, ...game.hands[0].filter(c => picked.includes(c.id))]) : 0;
    const go = button(`${picked.length + 1}枚出す${is99 ? `（合計${after}）` : ''}`, 'on',
      () => choose(card, { ...opt, extra: picked }));
    go.disabled = after > 99;
    openModal(`${card.value}をまとめて出す？（押した順に重ねる）`, cards.concat(go,
      button('もどる', '', closeModal)));
  }

  function render99() {
    $('partner').hidden = true;
    const mine = game.turn === 0 && game.winner === null;
    $('others').replaceChildren(...game.hands.slice(1).map((h, i) => {
      const box = el('div', game.turn === i + 1 ? 'player turn' : game.out[i + 1] ? 'player out' : 'player', name(i + 1));
      box.appendChild(el('b', '', game.out[i + 1] ? '脱落' : `${h.length}枚`));
      return box;
    }));
    const last = game.discard[game.discard.length - 1];
    $('pile').replaceChildren(...(game.total || last ? [cardEl(last, null)] : []));
    const total = el('span', game.total >= 90 ? 'total danger' : 'total', String(game.total));
    $('info').replaceChildren(el('span', '', '合計'), total,
      el('span', '', game.dir === 1 ? '順番 1→2→3' : '順番 3→2→1'));
    $('message').textContent = message;
    $('deck').disabled = true;
    $('deck').textContent = '山札';
    $('deck').className = 'card back';
    $('pass').hidden = true;
    $('hand').replaceChildren(...game.hands[0].map(c =>
      cardEl(c, mine && N.canPlay(game, 0, c) ? () => choose(c) : null)));
  }

  // フレンド+4 で引かせるペアをえらぶ
  function choosePair(card, opt) {
    const half = game.n / 2;
    openModal('どのペアに2枚ずつ引かせる？', [...Array(half).keys()].filter(i => i !== 0).map(i =>
      button(`${name(i)}（${game.hands[i].length}枚）・${name(i + half)}（${game.hands[i + half].length}枚）`, '',
        () => choose(card, { ...opt, pair: i }))).concat(button('もどる', '', closeModal)));
  }

  // −2 で捨てるカードをえらぶ
  function chooseDiscard(card, opt, picked) {
    const rest = game.hands[0].filter(c => c !== card);
    const need = Math.min(2, rest.length);
    const cards = rest.map(c => {
      const b = cardEl(c, () => {
        if (picked.includes(c.id)) chooseDiscard(card, opt, picked.filter(id => id !== c.id));
        else if (picked.length < need) chooseDiscard(card, opt, picked.concat(c.id));
      });
      if (picked.includes(c.id)) b.className += ' picked';
      return b;
    });
    const go = button('捨てる', 'on', () => choose(card, { ...opt, discard: picked }));
    go.disabled = picked.length !== need;
    openModal(`捨てるカードを${need}枚えらんでね`, cards.concat(go, button('もどる', '', closeModal)));
  }

  // 道づれにする2人をえらぶ（自分もえらべる）
  function chooseLink(card, opt) {
    const picked = opt.link || [];
    openModal(`道づれにする2人をえらんでね（あと${2 - picked.length}人）`, [...game.hands.keys()].map(i =>
      button(`${name(i)}（${game.hands[i].length}枚）`, picked.includes(i) ? 'on' : '', () => choose(card, {
        ...opt, link: picked.includes(i) ? picked.filter(x => x !== i) : picked.concat(i),
      }))).concat(button('もどる', '', closeModal)));
  }

  // 指さし: 3・2・1 で、だれか1人を指さす
  function showPoint() {
    window.TKSound?.play('alert');
    openModal('指さし！ 3・2・1… だれを指さす？', game.hands.slice(1).map((h, i) =>
      button(`👉 ${name(i + 1)}（${h.length}枚）`, '', () => doPoint(i + 1))));
  }

  function doPoint(choice) {
    const by = game.turn;
    const ev = L.resolvePoint(game, choice);
    if (!ev) return;
    window.TKSound?.play('hit');
    closeModal();
    message = ev.draws.map(d => `${name(d.player)}が${d.count}枚`).join('、') + '引いた';
    after(by);
  }

  // 出すカードに必要な選択（まとめ出し・色・交換相手）を聞いてから出す
  function choose(card, opt = {}) {
    if (game.lie) { chooseClaim(card, opt); return; }
    if (X) { chooseMore(card, opt); return; }
    if (game.pile) {
      doPlay(card.id, { called });
      return;
    }
    if (card.value === 'm2' && game.hands[0].length > 1 && !opt.discard) {
      chooseDiscard(card, opt, []);
      return;
    }
    if (card.value === 'link' && game.hands[0].length > 1 && !(opt.link && opt.link.length === 2)) {
      chooseLink(card, opt);
      return;
    }
    if (!opt.extra && (is99 ? N : L).sameNumber(game.hands[0], card).length) {
      chooseExtra(card, opt, []);
      return;
    }
    if (!is99 && card.color === null && !opt.color) {
      openModal('何色にする？', game.colors.map(color =>
        button(`${MARK[color]} ${COLOR_NAME[color]}`, color, () => choose(card, { ...opt, color })))
        .concat(button('もどる', '', closeModal)));
      return;
    }
    if (card.value === 'f4' && !game.rally && opt.pair === undefined) {
      choosePair(card, opt);
      return;
    }
    if (game.swap7 && !game.rally && card.value === '7' && opt.target === undefined
      && (is99 || game.hands[0].length > 1 + (opt.extra || []).length)) {
      const targets = [...game.hands.keys()].filter(i => i > 0 && !(is99 && game.out[i]));
      openModal('だれと手札を交換する？', targets.map(i =>
        button(`${name(i)}（${game.hands[i].length}枚）`, '', () => choose(card, { ...opt, target: i })))
        .concat(button('もどる', '', closeModal)));
      return;
    }
    closeModal();
    doPlay(card.id, { ...opt, called });
  }

  // 嘘モード: 何と言って出すかをえらぶ。本当のことが言えるときは、先頭に置く
  function chooseClaim(card, opt) {
    const back = button('もどる', '', closeModal);
    if (!opt.face) {
      const truth = f => f.color === card.color && f.value === card.value;
      const faces = L.claimable(game).sort((a, b) => truth(b) - truth(a));
      openModal(`${cardName(card)}を伏せて出す。何と言う？`, faces.map(face => {
        const b = cardEl(face, () => chooseClaim(card, { ...opt, face }));
        if (truth(face)) {
          b.className += ' picked';
          b.appendChild(el('span', 'order', '本当'));
        }
        return b;
      }).concat(back));
      return;
    }
    if (opt.face.color === null && !opt.color) {
      openModal('何色にする？', game.colors.map(color =>
        button(`${MARK[color]} ${COLOR_NAME[color]}`, color, () => chooseClaim(card, { ...opt, color }))).concat(back));
      return;
    }
    if (game.swap7 && opt.face.value === '7' && game.hands[0].length > 1 && opt.target === undefined) {
      openModal('だれと手札を交換する？', [...game.hands.keys()].slice(1).map(i =>
        button(`${name(i)}（${game.hands[i].length}枚）`, '', () => chooseClaim(card, { ...opt, target: i }))).concat(back));
      return;
    }
    closeModal();
    doClaim(card.id, { ...opt, called });
  }

  function doClaim(id, opt) {
    const claim = L.claim(game, id, opt);
    if (!claim) return;
    window.TKSound?.play('card');
    if (claim.called && game.hands[claim.player].length === 1) window.TKSound?.play('call');
    const who = name(claim.player);
    const color = claim.face.color === null ? `（色は${COLOR_NAME[claim.color]}）` : '';
    message = `${who}「${cardName(claim.face)}！」${color}`;
    if (claim.called && game.hands[claim.player].length === 1) message += `。${who}「ラストワン！」`;
    render();
    // CPU が出したときは、あなたが「嘘！」か「通す」を押すまで待つ
    if (claim.player === 0) timer = setTimeout(() => doJudge(L.cpuChallenge(game)), CPU_WAIT);
  }

  function doJudge(challenger) {
    const ev = L.judge(game, challenger);
    if (!ev) return;
    const who = name(ev.player);
    const lines = [];
    if (ev.challenger === null) lines.push(`「${cardName(ev.face)}」が通った`);
    else {
      lines.push(`${name(ev.challenger)}「嘘！」`, `伏せ札は「${cardName(ev.card)}」`);
      lines.push(ev.truth ? `本当だった！ ${name(ev.challenger)}が${ev.drew}枚引いた`
        : `嘘がばれた！ ${who}はカードを戻して${ev.drew}枚引いた`);
    }
    if (ev.swapWith !== undefined) lines.push(`${who}と${name(ev.swapWith)}が手札を交換！`);
    if (ev.rotated) lines.push('全員の手札がまわった！');
    if (ev.skipped !== undefined) lines.push(`${name(ev.skipped)}は1回休み`);
    if (ev.victim !== undefined) lines.push(`${name(ev.victim)}は${ev.drew2}枚引いて休み`);
    if (ev.forgot) lines.push('「ラストワン！」を言い忘れて2枚引いた');
    window.TKSound?.play(ev.challenger === null ? 'ok' : ev.truth ? 'miss' : 'boom');
    if (ev.forgot) window.TKSound?.play('miss');
    message = lines.join('。');
    after(ev.player);
  }

  // ---- 最高難易度・フレックス ----

  const fill = text => text.replace(/\{(\d+)\}/g, (m, i) => name(Number(i)));

  function renderExtra() {
    $('partner').hidden = true;
    const mine = game.turn === 0 && game.winner === null && !game.ask;
    const powerText = i => (game.power ? (game.power[i] ? ' ✅' : ' ❌') : '');
    $('others').replaceChildren(...game.hands.slice(1).map((h, k) => {
      const i = k + 1;
      const out = game.out && game.out[i];
      const box = el('div', game.turn === i ? 'player turn' : out ? 'player out' : 'player', name(i) + powerText(i));
      box.appendChild(el('b', '', out ? '脱落' : `${h.length}枚`));
      return box;
    }));
    $('pile').replaceChildren(cardEl(X.top(game), null));
    const info = [
      el('span', `now ${game.color}`, `${MARK[game.color]} ${COLOR_NAME[game.color]}`),
      el('span', '', game.dir === 1 ? '順番 1→2→3' : '順番 3→2→1')];
    if (game.stack) info.push(el('span', 'total danger', `+${game.stack}`));
    if (game.power) info.push(el('span', 'note', `あなたのパワー ${game.power[0] ? '✅オン' : '❌オフ'}`));
    $('info').replaceChildren(...info);
    $('message').textContent = message;

    const can = mine ? X.playable(game).length : 0;
    // 最高難易度は、出せるカードがあるときは引けない（重ねがけは引き取ってもいい）
    const canDraw = mine && game.drawnId === null && (game.power || game.stack || !can);
    $('deck').textContent = mine && game.stack ? `+${game.stack}引く` : '山札';
    $('deck').disabled = !canDraw;
    $('deck').className = canDraw && !can ? 'card back ready' : 'card back';
    $('pass').hidden = !(mine && game.power && game.drawnId !== null);
    $('call').className = called ? 'on' : '';
    $('call').disabled = !canCall();

    fitHand();
    $('hand').replaceChildren(...sorted(game.hands[0]).map(c =>
      cardEl(c, X.canPlay(game, 0, c) ? () => choose(c) : null)));
  }

  function chooseMore(card, opt) {
    const back = button('もどる', '', closeModal);
    if (game.power && opt.flex === undefined) {
      const plain = X.regular(game, card);
      if (plain && X.hasEffect(game, 0, card)) {
        openModal(`${cardName(card)}をどう出す？`, [
          button('ふつうに出す', '', () => chooseMore(card, { ...opt, flex: false })),
          button('フレックスで出す', 'on', () => chooseMore(card, { ...opt, flex: true })), back]);
        return;
      }
      opt = { ...opt, flex: !plain };
    }
    if (card.color === null && card.value !== 'roul' && !opt.color) {
      openModal('何色にする？', game.colors.map(color =>
        button(`${MARK[color]} ${COLOR_NAME[color]}`, color, () => chooseMore(card, { ...opt, color }))).concat(back));
      return;
    }
    const swap = !game.power && card.value === '7' && game.hands[0].length > 1;
    const aim = opt.flex && (card.value === 'tgt' || card.value === 'fw4');
    if ((swap || aim) && opt.target === undefined) {
      openModal(swap ? 'だれと手札を交換する？' : 'だれに引かせる？',
        [...game.hands.keys()].filter(i => i > 0 && !(game.out && game.out[i])).map(i =>
          button(`${name(i)}（${game.hands[i].length}枚）`, '', () => chooseMore(card, { ...opt, target: i }))).concat(back));
      return;
    }
    closeModal();
    doMore(X.play(game, card.id, { ...opt, called }), 'card');
  }

  function doMore(ok, sound) {
    if (!ok) return;
    window.TKSound?.play(sound);
    const heard = text => game.log.some(line => line.includes(text));
    if (heard('言い忘れ')) window.TKSound?.play('miss');
    else if (heard('「ラストワン！」')) window.TKSound?.play('call');
    closeModal();
    message = fill(game.log.join('。'));
    if (game.turn !== 0 || !canCall()) called = false;
    render();
    if (game.winner !== null || (game.out && game.out[0])) showResultMore();
    else if (game.ask && game.ask.player === 0) askMe();
    else if (game.turn !== 0) timer = setTimeout(cpuTurn, CPU_WAIT);
  }

  // あなたがえらぶ: 色ルーレットの色か、+4 へのチャレンジ
  function askMe() {
    if (game.ask.type === 'color') {
      openModal('色ルーレット！ 色を指定してね', game.colors.map(color =>
        button(`${MARK[color]} ${COLOR_NAME[color]}`, color, () => doMore(X.answer(game, color), 'draw'))));
      return;
    }
    openModal(`${name(game.ask.from)}の+4（色は${COLOR_NAME[game.color]}）`, [
      button('4枚引く', '', () => doMore(X.answer(game, false), 'draw')),
      button('チャレンジする', 'on', () => doMore(X.answer(game, true), 'draw'))]);
  }

  function showResultMore() {
    const lost = game.out && game.out[0];
    const title = game.winner === 0 ? '🎉 あなたの勝ち！'
      : game.winner !== null ? `${name(game.winner)}の勝ち` : 'あなたは脱落…';
    window.TKSound?.play(game.winner === 0 ? 'win' : 'lose');
    const rows = game.hands
      .map((h, i) => ({ i, n: h.length, pt: L.points(h), out: game.out && game.out[i] }))
      .sort((a, b) => (b.i === game.winner) - (a.i === game.winner) || !!a.out - !!b.out || a.pt - b.pt)
      .map((r, rank) => el('p', '', lost && game.winner === null
        ? `${name(r.i)}（${r.out ? '脱落' : `残り${r.n}枚`}）`
        : `${rank + 1}位　${name(r.i)}（${r.out ? '脱落' : `残り${r.n}枚・${r.pt}点`}）`));
    openModal(title, rows.concat(button('もう一度', 'on', start), button('せっていにもどる', '', showSetup)));
  }

  // ---- ラストツー ----

  // 次のラウンドは、得点を引きついで、上がった人から始める
  function startTwo(next) {
    clearTimeout(timer);
    try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch (e) { /* 保存できなくても遊べる */ }
    is99 = false;
    isTwo = true;
    X = null;
    const keep = next === true ? { scores: game.scores, starter: game.winner } : {};
    game = T.createGame({ players: settings.players, ...keep });
    called = false;
    picked = [];
    closeModal();
    $('setup').hidden = true;
    $('game').hidden = false;
    message = `${name(game.turn)}の番です`;
    render();
    if (game.turn !== 0) timer = setTimeout(cpuTurn, CPU_WAIT);
  }

  function renderTwo() {
    $('partner').hidden = true;
    $('lie').hidden = true;
    $('accept').hidden = true;
    const mine = game.turn === 0 && game.winner === null;
    $('others').replaceChildren(...game.hands.slice(1).map((h, i) => {
      const box = el('div', game.turn === i + 1 ? 'player turn' : 'player', `${name(i + 1)}（${game.scores[i + 1]}点）`);
      box.appendChild(el('b', '', `${h.length}枚`));
      return box;
    }));
    const chosen = game.hands[0].filter(c => picked.includes(c.id));
    $('pile').replaceChildren(...game.row.map(target =>
      cardEl(target, mine && game.phase === 'play' && T.matchOf(chosen, target)
        ? () => stepTwo({ type: 'match', ids: picked, row: target.id }) : null)));
    $('info').replaceChildren(
      el('span', '', `あなた ${game.scores[0]}点`),
      el('span', 'note', game.bonus ? `色ボーナス ${game.bonus}` : ''));
    $('message').textContent = mine && game.phase === 'bonus' ? '色ボーナス！ 場に置くカードを押してね' : message;

    $('deck').textContent = '山札';
    $('deck').disabled = !(mine && game.phase === 'play' && !game.drew && !game.used.length);
    $('deck').className = !$('deck').disabled && !T.options(game).length ? 'card back ready' : 'card back';
    const placing = game.drew && !game.used.length && game.phase === 'play';
    $('pass').hidden = !(mine && (game.phase === 'bonus' || game.used.length || (placing && picked.length === 1)));
    $('pass').textContent = game.phase === 'bonus' ? 'ボーナスを使わない' : placing ? '選んだ1枚を場に置く' : '番を終える';
    $('call').className = called ? 'on' : '';
    $('call').disabled = !mine;

    fitHand();
    const value = c => (c.value === '#' ? 11 : Number(c.value) || 12);
    const hand = game.hands[0].slice().sort((a, b) => order(a) - order(b) || value(a) - value(b));
    $('hand').replaceChildren(...hand.map(c => {
      const b = cardEl(c, mine ? () => pickTwo(c.id) : null);
      if (picked.includes(c.id)) b.className += ' picked';
      return b;
    }));
  }

  // 手札をえらぶ（2枚まで）。ボーナスのときは、押したカードをそのまま置く
  function pickTwo(id) {
    if (game.phase === 'bonus') { stepTwo({ type: 'bonus', id, called }); return; }
    picked = picked.includes(id) ? picked.filter(x => x !== id) : picked.concat(id).slice(-2);
    render();
  }

  function passTwo() {
    if (game.phase === 'bonus') stepTwo({ type: 'bonus', id: null, called });
    else if (game.used.length) stepTwo({ type: 'end', called });
    else stepTwo({ type: 'place', id: picked[0], called });
  }

  function stepTwo(move) {
    const by = game.turn;
    const ok = move.type === 'match' ? T.match(game, move.ids, move.row)
      : move.type === 'draw' ? T.draw(game)
        : move.type === 'place' ? T.place(game, move.id, move.called)
          : move.type === 'end' ? T.end(game, move.called)
            : T.bonus(game, move.id, move.called);
    if (!ok) return;
    const heard = text => game.log.some(line => line.includes(text));
    window.TKSound?.play(move.type === 'draw' ? 'draw' : move.type === 'end' || (move.type === 'bonus' && move.id === null) ? 'click' : 'card');
    if (heard('言い忘れ')) window.TKSound?.play('miss');
    else if (heard('「ラストツー！」')) window.TKSound?.play('call');
    else if (heard('色もそろった') || heard('色がそろった')) window.TKSound?.play('ok');
    picked = [];
    if (game.log.length) message = fill(game.log.join('。'));
    if (game.turn !== by) {
      called = false;
      if (game.turn === 0) message += '。あなたの番です';
    }
    render();
    if (game.winner !== null) showResultTwo();
    else if (game.turn !== 0) timer = setTimeout(cpuTurn, CPU_WAIT);
  }

  function showResultTwo() {
    const done = game.scores[game.winner] >= T.GOAL;
    window.TKSound?.play(game.winner === 0 ? 'win' : 'lose');
    const who = game.winner === 0 ? 'あなた' : name(game.winner);
    const rows = game.scores.map((pt, i) => ({ i, pt })).sort((a, b) => b.pt - a.pt)
      .map((r, rank) => el('p', '', `${rank + 1}位　${name(r.i)}（${r.pt}点・残り${game.hands[r.i].length}枚）`));
    openModal(done ? `🎉 ${who}の優勝！` : `${who}がこのラウンドの勝ち`, rows.concat(
      done ? button('もう一度', 'on', () => startTwo()) : button('次のラウンド', 'on', () => startTwo(true)),
      button('せっていにもどる', '', showSetup)));
  }

  function doPlay99(id, opt) {
    const ev = N.play(game, id, opt);
    if (!ev) return;
    const who = name(ev.player);
    const lines = [`${who}が「${ev.cards.map(cardName).join('・')}」を出した`, `合計${game.total}`];
    if (ev.swapWith !== undefined) lines.push(`${who}と${name(ev.swapWith)}が手札を交換！`);
    if (ev.rotated) lines.push('全員の手札がまわった！');
    if (ev.skipped !== undefined) lines.push(`${name(ev.skipped)}は1回休み`);
    window.TKSound?.play('card');
    if (game.total >= 90) window.TKSound?.play('alert');
    message = lines.join('。');
    after99();
  }

  function doDrop() {
    const ev = N.drop(game);
    if (!ev) return;
    window.TKSound?.play('boom');
    message = `${name(ev.player)}は出せるカードがなくて脱落！`;
    after99();
  }

  // あなたが脱落したら、そこで終わり。出せるカードがないときは少し待って脱落する
  function after99() {
    render();
    if (game.out[0] || game.winner !== null) showResult99();
    else if (game.turn !== 0) timer = setTimeout(cpuTurn, CPU_WAIT);
    else if (!N.playable(game).length) timer = setTimeout(doDrop, CPU_WAIT * 2);
  }

  function showResult99() {
    const left = game.out.filter(o => !o).length;
    window.TKSound?.play(game.winner === 0 ? 'win' : 'lose');
    const title = game.winner === 0 ? '🎉 あなたの勝ち！'
      : game.winner !== null ? `${name(game.winner)}の勝ち` : 'あなたは脱落…';
    const rows = [el('p', '', game.winner === null ? `残り${left}人のところで脱落しました` : `合計${game.total}で決着`)];
    openModal(title, rows.concat(button('もう一度', 'on', start), button('せっていにもどる', '', showSetup)));
  }

  function doPlay(id, opt) {
    if (is99) { doPlay99(id, opt); return; }
    const ev = L.play(game, id, opt);
    if (!ev) return;
    const who = name(ev.player);
    const lines = [`${who}が「${ev.cards.map(cardName).join('・')}」を出した`];
    if (ev.onPile) lines[0] = `${who}が「${cardName(ev.card)}」を積んだ`;
    else if (ev.card.color === null && ev.card.value !== 'pile') lines.push(`色は${COLOR_NAME[game.color]}`);
    if (ev.thrown) lines.push(`${who}は手札を${ev.thrown}枚捨てた`);
    if (ev.spread) lines.push(`${who}以外の全員が2枚引いた`);
    if (ev.shared) lines.push(`${who}は手札がなくなって、相方から${ev.shared}枚もらった`);
    if (ev.pair !== undefined) lines.push(`${name(ev.pair)}と${name(ev.pair + game.n / 2)}が2枚ずつ引いた`);
    if (ev.rallyStart) lines.push(`フレンドプレイ開始！ ${who}のペアだけで3回`);
    if (ev.rallyEnd) lines.push('フレンドプレイ成功！ 終了');
    if (ev.flipped) lines.push(`フリップ！ ${ev.flipped === 'dark' ? '裏面' : '表面'}になった（${COLOR_NAME[game.color]}）`);
    if (ev.allSkipped) lines.push(`全員休み！ もう一度${who}の番`);
    if (ev.link) lines.push(`${ev.link.map(name).join('と')}が道づれになった`);
    if (ev.piled) lines.push(`つみあげ開始！ ${COLOR_NAME[game.color]}かワイルドを出せない人が、全部引き取る`);
    if (ev.swapWith !== undefined) lines.push(`${who}と${name(ev.swapWith)}が手札を交換！`);
    if (ev.rotated) lines.push('全員の手札がまわった！');
    if (ev.skipped !== undefined) lines.push(`${name(ev.skipped)}は1回休み`);
    if (ev.victim !== undefined) lines.push(`${name(ev.victim)}は${ev.drew}枚引いて休み`);
    if (ev.forgot) lines.push('「ラストワン！」を言い忘れて2枚引いた');
    else if (game.winner === null && !ev.shared && game.hands[ev.player].length === 1 && ev.swapWith === undefined && !ev.rotated) {
      lines.push(`${who}「ラストワン！」`);
    }
    window.TKSound?.play('card');
    if (ev.forgot || ev.victim !== undefined || ev.pair !== undefined || ev.spread) window.TKSound?.play('miss');
    if (lines.some(line => line.endsWith('「ラストワン！」'))) window.TKSound?.play('call');
    message = lines.concat(mirrorText()).join('。');
    after(ev.player);
  }

  const mirrorText = () => game.mirrored.map(m => `道づれで${name(m.player)}も${m.count}枚引いた`);

  function doDraw() {
    if (isTwo) { stepTwo({ type: 'draw' }); return; }
    if (X) { doMore(X.draw(game), 'draw'); return; }
    const ev = L.draw(game);
    if (!ev) return;
    const who = name(ev.player);
    if (ev.missed) message = `${who}が出せずに、フレンドプレイ終了`;
    else if (ev.took) message = `${who}が${ev.took}枚を引き取った`;
    else if (!ev.card) message = `山札がないので、${who}はパス`;
    else if (ev.player !== 0) message = `${who}が1枚引いた`;
    else message = `「${cardName(ev.card)}」を引いた${ev.canPlay ? '。出すか、次へをえらんでね' : ''}`;
    window.TKSound?.play(ev.took || ev.missed ? 'miss' : ev.card ? 'draw' : 'click');
    message = [message].concat(mirrorText()).join('。');
    after(ev.player);
  }

  function doPass() {
    if (isTwo) { passTwo(); return; }
    if (X) { doMore(X.pass(game), 'click'); return; }
    const p = game.turn;
    if (!L.pass(game)) return;
    window.TKSound?.play('click');
    message = `${name(p)}は出さなかった`;
    after(p);
  }

  function after(player) {
    if (player === 0 && game.turn !== 0) called = false;
    if (!canCall()) called = false;
    render();
    if (game.winner !== null) showResult();
    else if (game.pending) showPoint();
    else if (game.turn !== 0) timer = setTimeout(cpuTurn, CPU_WAIT);
  }

  function cpuTurn() {
    if (isTwo) { stepTwo(T.cpuMove(game)); return; }
    const move = (X || (is99 ? N : L)).cpuMove(game);
    if (X) {
      if (move.type === 'play') doMore(X.play(game, move.id, move), 'card');
      else if (move.type === 'draw') doDraw();
      else doPass();
      return;
    }
    if (move.type === 'drop') doDrop();
    else if (move.type === 'claim') doClaim(move.id, move);
    else if (move.type === 'play') doPlay(move.id, move);
    else if (move.type === 'draw') doDraw();
    else doPass();
  }

  function showPairResult() {
    const half = game.n / 2;
    const won = game.winner % half;
    window.TKSound?.play(won === 0 ? 'win' : 'lose');
    const pairs = [...Array(half).keys()].map(i => ({
      i, pt: L.points(game.hands[i]) + L.points(game.hands[i + half]),
    })).sort((a, b) => (b.i === won) - (a.i === won) || a.pt - b.pt);
    const rows = pairs.map((r, rank) => el('p', '', `${rank + 1}位　${name(r.i)}・${name(r.i + half)}（${r.pt}点）`));
    openModal(won === 0 ? '🎉 あなたのペアの勝ち！' : `${name(won)}・${name(won + half)}のペアの勝ち`,
      rows.concat(button('もう一度', 'on', start), button('せっていにもどる', '', showSetup)));
  }

  function showResult() {
    if (game.friend) { showPairResult(); return; }
    window.TKSound?.play(game.winner === 0 ? 'win' : 'lose');
    const rows = game.hands
      .map((h, i) => ({ i, n: h.length, pt: L.points(h) }))
      .sort((a, b) => (b.i === game.winner) - (a.i === game.winner) || a.pt - b.pt)
      .map((r, rank) => el('p', '', `${rank + 1}位　${name(r.i)}（残り${r.n}枚・${r.pt}点）`));
    openModal(game.winner === 0 ? '🎉 あなたの勝ち！' : `${name(game.winner)}の勝ち`,
      rows.concat(button('もう一度', 'on', start), button('せっていにもどる', '', showSetup)));
  }

  $('start').onclick = start;
  $('quit').onclick = showSetup;
  $('deck').onclick = doDraw;
  $('pass').onclick = doPass;
  $('lie').onclick = () => doJudge(0);
  $('accept').onclick = () => doJudge(L.cpuChallenge(game));
  $('call').onclick = () => { called = !called; render(); };
  renderSetup();
})();
