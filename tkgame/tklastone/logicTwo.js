// 「ラストツー」モードのルールとCPU。画面に触らないので Node でも動く
// log の {0}・{1}… はプレイヤーの番号（画面で名前にする）
(function (root) {
  const COLORS = ['red', 'blue', 'green', 'yellow'];
  const NAME = { red: '赤', blue: '青', green: '緑', yellow: '黄' };
  const HAND = 7;
  const GOAL = 200;

  // 108枚: 色ごとに 1・3・4・5が3枚、6〜10が2枚、#が2枚。ワイルド2が12枚
  function makeDeck() {
    const deck = [];
    const add = (color, value, count) => { for (let i = 0; i < count; i++) deck.push({ id: deck.length, color, value }); };
    for (const c of COLORS) {
      for (const v of ['1', '3', '4', '5']) add(c, v, 3);
      for (const v of ['6', '7', '8', '9', '10', '#']) add(c, v, 2);
    }
    add(null, 'two', 12);
    return deck;
  }

  function shuffle(a, rng) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // scores と starter は、次のラウンドに引きつぐ
  function createGame({ players, scores, starter = 0, rng = Math.random }) {
    const deck = shuffle(makeDeck(), rng);
    const hands = Array.from({ length: players }, () => deck.splice(0, HAND));
    return {
      n: players, rng, hands, deck, discard: [], row: deck.splice(0, 2), colors: COLORS,
      turn: starter, phase: 'play', drew: false, used: [], bonus: 0, winner: null,
      scores: scores ? scores.slice() : hands.map(() => 0), log: [],
    };
  }

  const numberOf = c => (c.value === 'two' ? 2 : c.value === '#' ? null : Number(c.value));

  // cards（1枚か2枚）が場の target に合えば { color }（色もそろったか）。合わなければ null
  // ワイルド2は何色にもなり、# は 1〜10 のどの数にもなる
  function matchOf(cards, target) {
    if (cards.length < 1 || cards.length > 2) return null;
    const free = cards.filter(c => c.value === '#').length;
    const sum = cards.reduce((a, c) => a + (numberOf(c) || 0), 0);
    const goal = numberOf(target);
    const ok = goal === null ? sum + free <= 10 : sum + free <= goal && goal <= sum + free * 10;
    if (!ok) return null;
    const colors = new Set([...cards, target].map(c => c.color).filter(Boolean));
    return { color: colors.size <= 1 };
  }

  function take(s, p, count) {
    let got = 0;
    for (; got < count; got++) {
      if (!s.deck.length) s.deck = shuffle(s.discard.splice(0), s.rng);
      if (!s.deck.length) break;
      s.hands[p].push(s.deck.pop());
    }
    return got;
  }

  const WORDS = c => (c.value === 'two' ? 'ワイルド2' : `${NAME[c.color]}の${c.value}`);
  const points = hand => hand.reduce((a, c) => a + (c.value === 'two' ? 20 : c.value === '#' ? 40 : Number(c.value)), 0);

  function goOut(s) {
    const p = s.turn;
    const got = s.hands.reduce((a, h) => a + points(h), 0);
    s.scores[p] += got;
    s.winner = p;
    s.log.push(`{${p}}が上がって ${got}点`);
  }

  // 手札の cardIds を、場の rowId に合わせる
  function match(s, cardIds, rowId) {
    const p = s.turn;
    const target = s.row.find(c => c.id === rowId);
    if (s.winner !== null || s.phase !== 'play' || !target || new Set(cardIds).size !== cardIds.length) return false;
    const cards = cardIds.map(id => s.hands[p].find(c => c.id === id));
    if (cards.includes(undefined)) return false;
    const found = matchOf(cards, target);
    if (!found) return false;
    s.log = [`{${p}}が ${WORDS(target)} に ${cards.map(WORDS).join('＋')} を合わせた`];
    for (const c of cards) s.hands[p].splice(s.hands[p].indexOf(c), 1);
    s.row.splice(s.row.indexOf(target), 1);
    s.used.push(target, ...cards);
    if (found.color) {
      s.bonus++;
      s.log.push('色もそろった！ 番の終わりに1枚を場に置ける');
      if (cards.length === 2) {
        for (let k = 1; k < s.n; k++) take(s, (p + k) % s.n, 1);
        s.log.push(`2枚で色がそろったので、ほかの全員が1枚引いた`);
      }
    }
    if (!s.hands[p].length) goOut(s);
    return true;
  }

  // 合わせない（合わせられない）ときは1枚引く
  function draw(s) {
    if (s.winner !== null || s.phase !== 'play' || s.drew || s.used.length) return false;
    s.drew = true;
    s.log = [take(s, s.turn, 1) ? `{${s.turn}}が1枚引いた` : `山札がないので、{${s.turn}}は引けない`];
    return true;
  }

  // 引いても合わせなかったら、1枚を場に置いて番が終わる
  function place(s, cardId, called) {
    const p = s.turn;
    const card = s.hands[p].find(c => c.id === cardId);
    if (s.winner !== null || s.phase !== 'play' || !s.drew || s.used.length || !card) return false;
    s.hands[p].splice(s.hands[p].indexOf(card), 1);
    s.row.push(card);
    s.log = [`{${p}}が ${WORDS(card)} を場に置いた`];
    if (!s.hands[p].length) goOut(s);
    else finish(s, called);
    return true;
  }

  function refill(s) {
    while (s.row.length < 2) {
      if (!s.deck.length) s.deck = shuffle(s.discard.splice(0), s.rng);
      if (!s.deck.length) break;
      s.row.push(s.deck.pop());
    }
  }

  // 合わせたあとに番を終える。色のボーナスがあれば、置くカードをえらぶ
  function end(s, called) {
    if (s.winner !== null || s.phase !== 'play' || !s.used.length) return false;
    s.discard.push(...s.used.splice(0));
    refill(s);
    s.log = [];
    if (s.bonus) s.phase = 'bonus';
    else finish(s, called);
    return true;
  }

  // cardId が null なら、残りのボーナスは使わない
  function bonus(s, cardId, called) {
    const p = s.turn;
    if (s.winner !== null || s.phase !== 'bonus') return false;
    if (cardId === null) {
      s.log = [];
      finish(s, called);
      return true;
    }
    const card = s.hands[p].find(c => c.id === cardId);
    if (!card) return false;
    s.hands[p].splice(s.hands[p].indexOf(card), 1);
    s.row.push(card);
    s.log = [`{${p}}がボーナスで ${WORDS(card)} を場に置いた`];
    if (!s.hands[p].length) goOut(s);
    else if (!--s.bonus) finish(s, called);
    return true;
  }

  function finish(s, called) {
    const p = s.turn;
    if (s.hands[p].length === 2) {
      if (called) s.log.push(`{${p}}「ラストツー！」`);
      else { take(s, p, 2); s.log.push(`{${p}}は「ラストツー！」を言い忘れて2枚引いた`); }
    }
    refill(s);
    s.phase = 'play';
    s.drew = false;
    s.bonus = 0;
    s.turn = (p + 1) % s.n;
  }

  // 出せる組み合わせの全部
  function options(s) {
    const hand = s.hands[s.turn];
    const groups = [...hand.map(c => [c]), ...hand.flatMap((a, i) => hand.slice(i + 1).map(b => [a, b]))];
    return s.row.flatMap(target => groups.map(cards => ({ cards, target, found: matchOf(cards, target) }))).filter(o => o.found);
  }

  // CPU の次の一手
  function cpuMove(s) {
    const hand = s.hands[s.turn];
    const heavy = () => hand.slice().sort((a, b) => points([b]) - points([a]))[0];
    if (s.phase === 'bonus') return { type: 'bonus', id: heavy().id, called: true };
    // 2枚・色ぞろいを優先して、# は残す
    const score = o => o.cards.length * 10 + (o.found.color ? 6 : 0)
      - o.cards.filter(c => c.value === '#').length * 8 + points(o.cards) / 100;
    const best = options(s).map(o => [score(o), o]).sort((a, b) => b[0] - a[0])[0];
    if (best) return { type: 'match', ids: best[1].cards.map(c => c.id), row: best[1].target.id };
    if (s.used.length) return { type: 'end', called: true };
    if (!s.drew) return { type: 'draw' };
    // # とワイルド2は合わせやすいので、数字のカードから置く
    const card = hand.filter(c => /^\d+$/.test(c.value)).sort((a, b) => Number(b.value) - Number(a.value))[0] || hand[0];
    return { type: 'place', id: card.id, called: true };
  }

  const api = { COLORS, GOAL, makeDeck, createGame, matchOf, match, draw, place, end, bonus, options, cpuMove, points };
  if (typeof module !== 'undefined') module.exports = api;
  else root.LastTwo = api;
})(this);
