// 「最高難易度」モードのルールとCPU。画面に触らないので Node でも動く
// log の {0}・{1}… はプレイヤーの番号（画面で名前にする）
(function (root) {
  const COLORS = ['red', 'blue', 'green', 'yellow'];
  const NAME = { red: '赤', blue: '青', green: '緑', yellow: '黄' };
  const HAND = 7;
  const MERCY = 25;
  const PENALTY = { d2: 2, d4: 4, w4r: 4, w6: 6 };

  // 164枚: 色ごとに 0〜9が2枚、全捨て・+2・逆回り・休みが3枚、+4・全員休みが2枚。
  // ワイルドは 色ルーレット8枚・逆回り+4が8枚・+6が4枚（+10は入れない）
  function makeDeck() {
    const deck = [];
    const add = (color, value, count) => { for (let i = 0; i < count; i++) deck.push({ id: deck.length, color, value }); };
    for (const c of COLORS) {
      for (let v = 0; v <= 9; v++) add(c, String(v), 2);
      for (const v of ['dall', 'd2', 'rev', 'skip']) add(c, v, 3);
      add(c, 'd4', 2);
      add(c, 'every', 2);
    }
    add(null, 'roul', 8);
    add(null, 'w4r', 8);
    add(null, 'w6', 4);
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
      n: players, rng, hands, deck, discard: [first], aside: [], color: first.color, colors: COLORS,
      turn: 0, dir: 1, drawnId: null, stack: 0, level: 0, out: hands.map(() => false),
      ask: null, winner: null, passes: 0, log: [],
    };
  }

  const top = s => s.discard[s.discard.length - 1];
  const alive = s => [...Array(s.n).keys()].filter(i => !s.out[i]);

  // 脱落した人は飛ばす
  function nextOf(s, p, step = 1) {
    let i = p;
    for (let k = 0; k < step; k++) {
      do { i = (i + s.dir + s.n) % s.n; } while (s.out[i] && alive(s).length);
    }
    return i;
  }

  function canPlay(s, p, card) {
    if (s.winner !== null || s.ask || p !== s.turn) return false;
    // 重ねがけ中は、同じか大きい「引く」カードだけ（色は問わない）
    if (s.stack) return PENALTY[card.value] >= s.level;
    // 引いて出せるカードが出たら、それを出す
    if (s.drawnId !== null) return card.id === s.drawnId;
    return card.color === null || card.color === s.color || card.value === top(s).value;
  }

  const playable = s => s.hands[s.turn].filter(c => canPlay(s, s.turn, c));

  function take(s, p, count) {
    const got = [];
    for (let i = 0; i < count; i++) {
      // 山札がなくなったら、捨て札と脱落した人の手札をまぜる
      if (!s.deck.length) s.deck = shuffle([...s.discard.splice(0, s.discard.length - 1), ...s.aside.splice(0)], s.rng);
      if (!s.deck.length) break;
      got.push(s.deck.pop());
    }
    s.hands[p].push(...got);
    return got;
  }

  // 25枚以上で脱落。残り1人になったら勝ち
  function mercy(s) {
    for (const i of alive(s)) {
      if (s.hands[i].length < MERCY) continue;
      s.out[i] = true;
      s.aside.push(...s.hands[i].splice(0));
      s.log.push(`{${i}}は手札が${MERCY}枚以上になって脱落！`);
    }
    if (s.winner === null && alive(s).length === 1) s.winner = alive(s)[0];
  }

  function moveTo(s, p) {
    s.drawnId = null;
    s.turn = s.out[p] ? nextOf(s, p) : p;
  }

  // opt: { color, target, called }。出せないときは false
  function play(s, cardId, opt = {}) {
    const p = s.turn;
    const hand = s.hands[p];
    const card = hand.find(c => c.id === cardId);
    if (!card || !canPlay(s, p, card)) return false;
    const v = card.value;
    if (card.color === null && v !== 'roul' && !COLORS.includes(opt.color)) return false;
    if (v === '7' && hand.length > 1
      && !(Number.isInteger(opt.target) && opt.target !== p && opt.target >= 0 && opt.target < s.n && !s.out[opt.target])) return false;
    s.log = [];
    s.passes = 0;
    hand.splice(hand.indexOf(card), 1);
    s.discard.push(card);
    if (card.color) s.color = card.color;
    else if (v !== 'roul') s.color = opt.color;
    s.log.push(`{${p}}が「${describe(card)}」を出した`);
    if (card.color === null && v !== 'roul') s.log.push(`色は${NAME[s.color]}`);
    if (v === 'dall') {
      const same = hand.filter(c => c.color === card.color);
      for (const c of same) hand.splice(hand.indexOf(c), 1);
      s.discard.splice(s.discard.length - 1, 0, ...same);
      if (same.length) s.log.push(`${NAME[card.color]}を${same.length}枚まとめて捨てた`);
    }
    if (!hand.length) {
      s.winner = p;
      s.drawnId = null;
      return true;
    }
    if (v === '7') {
      [s.hands[p], s.hands[opt.target]] = [s.hands[opt.target], s.hands[p]];
      s.log.push(`{${p}}と{${opt.target}}が手札を交換！`);
    } else if (v === '0') {
      const old = s.hands.slice();
      for (const i of alive(s)) s.hands[nextOf(s, i)] = old[i];
      s.log.push('全員の手札がまわった！');
    } else if (hand.length === 1) {
      if (opt.called) s.log.push(`{${p}}「ラストワン！」`);
      else { take(s, p, 2); s.log.push('「ラストワン！」を言い忘れて2枚引いた'); }
    }

    const two = alive(s).length === 2;
    let next = nextOf(s, p);
    if (PENALTY[v]) {
      if (v === 'w4r') {
        s.dir *= -1;
        // 2人のときは、自分が引く（重ねれば返せる）
        next = two ? p : nextOf(s, p);
      }
      s.stack += PENALTY[v];
      s.level = PENALTY[v];
      s.log.push(`{${next}}に+${s.stack}`);
    } else if (v === 'rev') {
      s.dir *= -1;
      next = two ? p : nextOf(s, p);
    } else if (v === 'skip') {
      s.log.push(`{${next}}は1回休み`);
      next = nextOf(s, p, 2);
    } else if (v === 'every') {
      s.log.push(`全員休み！ もう一度{${p}}の番`);
      next = p;
    } else if (v === 'roul') {
      moveTo(s, next);
      s.ask = { type: 'color', player: next };
      if (next !== 0) answer(s, favorite(s, next), true);
      mercy(s);
      return true;
    }
    moveTo(s, next);
    mercy(s);
    if (s.winner === null && s.out[s.turn]) moveTo(s, s.turn);
    return true;
  }

  // 色ルーレット: えらんだ色が出るまで表にして、全部引き取り、1回休み
  function answer(s, color, keepLog) {
    if (!s.ask || !COLORS.includes(color)) return false;
    const p = s.ask.player;
    s.ask = null;
    if (!keepLog) s.log = [];
    let count = 0;
    let card;
    do {
      card = take(s, p, 1)[0];
      if (card) count++;
    } while (card && card.color !== color);
    s.color = color;
    s.log.push(`{${p}}は${NAME[color]}を指定して、出るまで${count}枚引いた`);
    moveTo(s, nextOf(s, p));
    mercy(s);
    return true;
  }

  // 重ねがけ中は引き取る。ふつうは、出せるカードが出るまで引く
  function draw(s) {
    const p = s.turn;
    if (s.winner !== null || s.ask || s.drawnId !== null) return false;
    if (!s.stack && playable(s).length) return false;
    s.log = [];
    if (s.stack) {
      const count = take(s, p, s.stack).length;
      s.log.push(`{${p}}は${count}枚引いて休み`);
      s.stack = 0;
      s.level = 0;
      moveTo(s, nextOf(s, p));
      mercy(s);
      return true;
    }
    let count = 0;
    let found = null;
    while (!found && s.hands[p].length < MERCY) {
      const card = take(s, p, 1)[0];
      if (!card) break;
      count++;
      if (canPlay(s, p, card)) found = card;
    }
    s.log.push(`{${p}}が${count}枚引いた`);
    mercy(s);
    if (found && !s.out[p]) {
      s.drawnId = found.id;
      s.passes = 0;
    } else {
      // 山札も出せる人もないときは、手札がいちばん少ない人の勝ち
      if (count) s.passes = 0;
      else if (++s.passes >= alive(s).length) s.winner = alive(s).sort((a, b) => s.hands[a].length - s.hands[b].length)[0];
      moveTo(s, nextOf(s, p));
    }
    return true;
  }

  const WORDS = { dall: '全捨て', d2: '+2', d4: '+4', rev: '逆回り', skip: '休み', every: '全員休み', roul: '色ルーレット', w4r: '逆回り+4', w6: '+6' };
  const describe = c => (c.color ? `${NAME[c.color]}の` : '') + (WORDS[c.value] || c.value);

  const favorite = (s, p) => {
    const held = color => s.hands[p].filter(c => c.color === color).length;
    return COLORS.slice().sort((a, b) => held(b) - held(a))[0];
  };

  function cpuMove(s) {
    const p = s.turn;
    const list = playable(s);
    if (!list.length) return { type: 'draw' };
    const hand = s.hands[p];
    const held = color => hand.filter(c => c.color === color).length;
    const others = alive(s).filter(i => i !== p);
    const fewest = others.reduce((a, b) => (s.hands[b].length < s.hands[a].length ? b : a));
    const next = s.hands[nextOf(s, p)].length;
    const score = c => {
      // 重ねるときは、小さいカードから使う
      if (s.stack) return -PENALTY[c.value] + s.rng();
      let v = held(c.color) + s.rng() * 2;
      if (c.value === 'dall') v += held(c.color) * 4 - 2;
      // 次の人が多く持っていれば、脱落をねらって引かせる
      if (PENALTY[c.value]) v += next >= 15 ? 12 : next <= 3 ? 8 : -1;
      if (c.value === 'every' || c.value === 'skip') v += 3;
      if (c.value === 'roul') v += next >= 15 ? 10 : 1;
      if (c.value === '7') v += (hand.length - 1 - s.hands[fewest].length) * 2;
      return v;
    };
    const card = list.map(c => [score(c), c]).sort((a, b) => b[0] - a[0])[0][1];
    return { type: 'play', id: card.id, color: favorite(s, p), target: fewest, called: true };
  }

  const api = { COLORS, makeDeck, createGame, canPlay, playable, play, draw, answer, cpuMove, nextOf, top };
  if (typeof module !== 'undefined') module.exports = api;
  else root.LastOneHard = api;
})(this);
