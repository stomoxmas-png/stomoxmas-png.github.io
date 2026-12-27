// 「フレックス」モードのルールとCPU。画面に触らないので Node でも動く
// log の {0}・{1}… はプレイヤーの番号（画面で名前にする）
(function (root) {
  const COLORS = ['red', 'blue', 'green', 'yellow'];
  const NAME = { red: '赤', blue: '青', green: '緑', yellow: '黄' };
  const HAND = 7;

  // 104枚: 色ごとに 1〜8がふつう1枚+フレックス1枚、休み・逆回り・+2もふつう1枚+フレックス1枚。
  // ワイルドは ねらい2・全員2・+4・全員パワー反転が4枚ずつ。内訳はこのゲームの決め
  // flex はもう1つの色（ワイルドは true）。flip は自分のパワーを裏返すしるし（ふつうの 3 と 6）
  function makeDeck() {
    const deck = [];
    const add = card => deck.push({ id: deck.length, flex: null, flip: false, ...card });
    COLORS.forEach((color, ci) => {
      const other = k => COLORS[(ci + 1 + (k % 3)) % 4];
      for (let n = 1; n <= 8; n++) {
        add({ color, value: String(n), flip: n === 3 || n === 6 });
        add({ color, value: String(n), flex: other(n) });
      }
      ['skip', 'rev', 'd2'].forEach((value, i) => {
        add({ color, value });
        add({ color, value, flex: other(i) });
      });
    });
    for (let i = 0; i < 4; i++) {
      for (const value of ['tgt', 'wall', 'fw4']) add({ color: null, value, flex: true });
      add({ color: null, value: 'aflip' });
    }
    return deck;
  }

  function shuffle(a, rng) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function createGame({ players, rng = Math.random }) {
    const deck = shuffle(makeDeck(), rng);
    const hands = Array.from({ length: players }, () => deck.splice(0, HAND));
    const first = deck.splice(deck.findIndex(c => /^\d$/.test(c.value)), 1)[0];
    return {
      n: players, rng, hands, deck, discard: [first], color: first.color, colors: COLORS,
      turn: 0, dir: 1, drawnId: null, power: hands.map(() => true),
      ask: null, winner: null, passes: 0, log: [],
    };
  }

  const top = s => s.discard[s.discard.length - 1];
  const nextOf = (s, p, step = 1) => (((p + s.dir * step) % s.n) + s.n) % s.n;

  // ふつうの面で出せるか
  const regular = (s, c) => c.color === null || c.color === s.color || c.value === top(s).value;
  // フレックスの色で合わせられるか（パワーがオンのとき）
  const byFlex = (s, p, c) => s.power[p] && c.flex === s.color;
  // フレックスの面の効果を使えるか（記号とワイルドだけ。数字は色合わせのみ）
  const hasEffect = (s, p, c) => s.power[p] && !!c.flex && !/^\d$/.test(c.value) && (regular(s, c) || byFlex(s, p, c));

  function canPlay(s, p, card) {
    if (s.winner !== null || s.ask || p !== s.turn) return false;
    if (s.drawnId !== null && card.id !== s.drawnId) return false;
    return regular(s, card) || byFlex(s, p, card);
  }

  const playable = s => s.hands[s.turn].filter(c => canPlay(s, s.turn, c));

  function take(s, p, count) {
    const got = [];
    for (let i = 0; i < count; i++) {
      if (!s.deck.length) s.deck = shuffle(s.discard.splice(0, s.discard.length - 1), s.rng);
      if (!s.deck.length) break;
      got.push(s.deck.pop());
    }
    s.hands[p].push(...got);
    return got;
  }

  function moveTo(s, p) {
    s.drawnId = null;
    s.turn = p;
  }

  const WORDS = { skip: '休み', rev: '逆回り', d2: '+2', tgt: 'ねらい2', wall: '全員2', fw4: '+4', aflip: '全員パワー反転' };
  const describe = c => (c.color ? `${NAME[c.color]}の` : '') + (WORDS[c.value] || c.value);

  // opt: { flex, color, target, called }。flex はフレックスの面を使う。出せないときは false
  function play(s, cardId, opt = {}) {
    const p = s.turn;
    const hand = s.hands[p];
    const card = hand.find(c => c.id === cardId);
    if (!card || !canPlay(s, p, card)) return false;
    const v = card.value;
    // ふつうの面で合わないときは、フレックスを使うしかない
    const flex = !!opt.flex || !regular(s, card);
    if (flex && !(byFlex(s, p, card) || hasEffect(s, p, card))) return false;
    if (card.color === null && !COLORS.includes(opt.color)) return false;
    if (flex && (v === 'tgt' || v === 'fw4')
      && !(Number.isInteger(opt.target) && opt.target !== p && opt.target >= 0 && opt.target < s.n)) return false;
    // +4 の反則: 場の色かワイルドを、ほかに持っている
    const guilty = hand.some(c => c !== card && (c.color === null || c.color === s.color));
    s.log = [];
    s.passes = 0;
    hand.splice(hand.indexOf(card), 1);
    s.discard.push(card);
    s.color = card.color || opt.color;
    s.log.push(`{${p}}が「${describe(card)}」を${flex ? 'フレックスで' : ''}出した`);
    if (card.color === null) s.log.push(`色は${NAME[s.color]}`);
    if (flex) s.power[p] = false;
    if (card.flip) {
      s.power[p] = !s.power[p];
      s.log.push(`{${p}}のパワーが${s.power[p] ? 'オン' : 'オフ'}になった`);
    }
    if (v === 'aflip') {
      s.power = s.power.map(on => !on);
      s.log.push('全員のパワーが裏返った');
    }
    if (s.power.every(on => !on)) {
      s.power = s.power.map(() => true);
      s.log.push('全員オフになったので、全員オンにもどる');
    }

    const won = !hand.length;
    if (!won && hand.length === 1) {
      if (opt.called) s.log.push(`{${p}}「ラストワン！」`);
      else { take(s, p, 2); s.log.push('「ラストワン！」を言い忘れて2枚引いた'); }
    }

    const others = count => { for (let k = 1; k < s.n; k++) take(s, nextOf(s, p, k), count); };
    let next = nextOf(s, p);
    if (v === 'skip') {
      if (flex) { s.log.push(`全員休み！ もう一度{${p}}の番`); next = p; }
      else { s.log.push(`{${next}}は1回休み`); next = nextOf(s, p, 2); }
    } else if (v === 'rev') {
      s.dir *= -1;
      next = nextOf(s, p);
      if (flex) { s.log.push(`{${next}}は1回休み`); next = nextOf(s, p, 2); }
      else if (s.n === 2) next = p;
    } else if (v === 'd2') {
      if (flex) {
        others(1);
        s.log.push(`{${p}}以外の全員が1枚引いた`);
      } else {
        take(s, next, 2);
        s.log.push(`{${next}}は2枚引いて休み`);
        next = nextOf(s, p, 2);
      }
    } else if (flex && (v === 'tgt' || v === 'fw4')) {
      const count = v === 'tgt' ? 2 : 4;
      take(s, opt.target, count);
      s.log.push(`{${opt.target}}は${count}枚引いた`);
    } else if (flex && v === 'wall') {
      others(2);
      s.log.push(`{${p}}以外の全員が2枚引いた`);
    } else if (v === 'fw4') {
      if (won) {
        take(s, next, 4);
      } else {
        moveTo(s, next);
        s.ask = { type: 'challenge', player: next, from: p, guilty };
        // CPU は、ときどきチャレンジする
        if (next !== 0) answer(s, s.rng() < 0.25, true);
        return true;
      }
    }
    if (won) s.winner = p;
    moveTo(s, next);
    return true;
  }

  // +4 を受けた人の返事。yes はチャレンジする
  function answer(s, yes, keepLog) {
    if (!s.ask) return false;
    const { player, from, guilty } = s.ask;
    s.ask = null;
    if (!keepLog) s.log = [];
    let next = nextOf(s, player);
    if (!yes) {
      take(s, player, 4);
      s.log.push(`{${player}}は4枚引いて休み`);
    } else if (guilty) {
      take(s, from, 4);
      s.log.push(`{${player}}のチャレンジ成功！ {${from}}が4枚引いた`);
      next = player;
    } else {
      take(s, player, 6);
      s.log.push(`{${player}}のチャレンジ失敗！ 6枚引いて休み`);
    }
    moveTo(s, next);
    return true;
  }

  // 1枚引く（出せるカードがあっても引ける）。引いたカードが出せれば、出すか pass
  function draw(s) {
    const p = s.turn;
    if (s.winner !== null || s.ask || s.drawnId !== null) return false;
    s.log = [];
    const card = take(s, p, 1)[0];
    s.log.push(card ? `{${p}}が1枚引いた` : `山札がないので、{${p}}はパス`);
    if (card && canPlay(s, p, card)) {
      s.drawnId = card.id;
      s.passes = 0;
      return true;
    }
    if (card) s.passes = 0;
    else if (++s.passes >= s.n) {
      s.winner = s.hands.map(h => h.length).indexOf(Math.min(...s.hands.map(h => h.length)));
    }
    moveTo(s, nextOf(s, p));
    return true;
  }

  function pass(s) {
    if (s.winner !== null || s.drawnId === null) return false;
    s.log = [`{${s.turn}}は出さなかった`];
    moveTo(s, nextOf(s, s.turn));
    return true;
  }

  function cpuMove(s) {
    const p = s.turn;
    const list = playable(s);
    if (!list.length) return { type: s.drawnId === null ? 'draw' : 'pass' };
    const hand = s.hands[p];
    const held = color => hand.filter(c => c.color === color).length;
    const others = [...Array(s.n).keys()].filter(i => i !== p);
    const fewest = others.reduce((a, b) => (s.hands[b].length < s.hands[a].length ? b : a));
    const near = s.hands[fewest].length <= 2;
    // パワーを使わずに出せるカード、次にワイルド以外を先に出す
    const score = c => (regular(s, c) ? 10 : 0) + (c.color === null ? (near ? 8 : -5) : held(c.color)) + s.rng() * 2;
    const card = list.map(c => [score(c), c]).sort((a, b) => b[0] - a[0])[0][1];
    const flex = !regular(s, card) || (hasEffect(s, p, card) && s.rng() < (near ? 0.9 : 0.4));
    return { type: 'play', id: card.id, flex, color: COLORS.slice().sort((a, b) => held(b) - held(a))[0], target: fewest, called: true };
  }

  const api = { COLORS, makeDeck, createGame, canPlay, playable, play, draw, pass, answer, cpuMove, nextOf, top, regular, byFlex, hasEffect };
  if (typeof module !== 'undefined') module.exports = api;
  else root.LastOneFlex = api;
})(this);
