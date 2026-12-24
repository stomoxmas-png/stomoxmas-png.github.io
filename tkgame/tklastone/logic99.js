// 「99」モードのルール。順番にカードを出して合計を足し、99をこえないようにする
(function (root) {
  const HAND = 4;
  const MAX = 99;
  const COLORS = ['red', 'blue', 'green', 'yellow'];
  const isNumber = v => /^\d$/.test(v);

  // 数字 0〜9 が6枚ずつ、+10・−10・逆回り・休み・99
  function makeDeck() {
    const deck = [];
    const add = (value, count) => {
      for (let i = 0; i < count; i++) deck.push({ id: deck.length, value, color: isNumber(value) ? COLORS[i % 4] : null });
    };
    for (let v = 0; v <= 9; v++) add(String(v), 6);
    add('p10', 8); add('m10', 6); add('rev', 5); add('skip', 5); add('max', 3);
    return deck;
  }

  function shuffle(a, rng) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function createGame({ players, swap7, rotate0, rng = Math.random }) {
    const deck = shuffle(makeDeck(), rng);
    return {
      n: players, swap7: !!swap7, rotate0: !!rotate0, rng,
      hands: Array.from({ length: players }, () => deck.splice(0, HAND)),
      deck, discard: [], total: 0, turn: 0, dir: 1,
      out: Array(players).fill(false), winner: null,
    };
  }

  function nextOf(s, p) {
    do p = (p + s.dir + s.n) % s.n; while (s.out[p]);
    return p;
  }

  const sameNumber = (hand, card) =>
    (isNumber(card.value) ? hand.filter(c => c !== card && c.value === card.value) : []);

  // そのカードを出したあとの合計
  function totalAfter(total, cards) {
    return cards.reduce((t, c) => {
      if (isNumber(c.value)) return t + Number(c.value);
      if (c.value === 'p10') return t + 10;
      if (c.value === 'm10') return Math.max(0, t - 10);
      return c.value === 'max' ? MAX : t;
    }, total);
  }

  const canPlay = (s, p, card) => s.winner === null && p === s.turn && totalAfter(s.total, [card]) <= MAX;
  const playable = s => s.hands[s.turn].filter(c => canPlay(s, s.turn, c));

  function refill(s, p) {
    while (s.hands[p].length < HAND) {
      if (!s.deck.length) s.deck = shuffle(s.discard.splice(0, s.discard.length - 1), s.rng);
      if (!s.deck.length) break;
      s.hands[p].push(s.deck.pop());
    }
  }

  // opt: { target, extra }。出せないときは null
  function play(s, cardId, opt = {}) {
    const p = s.turn;
    const hand = s.hands[p];
    const card = hand.find(c => c.id === cardId);
    if (!card || s.winner !== null) return null;
    const same = sameNumber(hand, card);
    const extra = (opt.extra || []).map(id => same.find(c => c.id === id));
    if (extra.includes(undefined) || new Set(extra).size !== extra.length) return null;
    const cards = [card, ...extra];
    const total = totalAfter(s.total, cards);
    if (total > MAX) return null;
    const swaps = s.swap7 && card.value === '7';
    if (swaps && !(opt.target >= 0 && opt.target < s.n && opt.target !== p && !s.out[opt.target])) return null;

    for (const c of cards) hand.splice(hand.indexOf(c), 1);
    s.discard.push(...cards);
    s.total = total;
    refill(s, p);
    const ev = { player: p, cards };

    if (swaps) {
      [s.hands[p], s.hands[opt.target]] = [s.hands[opt.target], s.hands[p]];
      ev.swapWith = opt.target;
    } else if (s.rotate0 && card.value === '0') {
      const old = s.hands.slice();
      for (let i = 0; i < s.n; i++) if (!s.out[i]) s.hands[nextOf(s, i)] = old[i];
      ev.rotated = true;
    }

    const alive = s.out.filter(o => !o).length;
    if (card.value === 'rev') s.dir *= -1;
    s.turn = nextOf(s, p);
    // 2人のときの逆回りは、休みと同じ
    if (card.value === 'skip' || (card.value === 'rev' && alive === 2)) {
      ev.skipped = s.turn;
      s.turn = nextOf(s, s.turn);
    }
    return ev;
  }

  // 出せるカードがない人は脱落する
  function drop(s) {
    if (s.winner !== null || playable(s).length) return null;
    const p = s.turn;
    s.out[p] = true;
    s.discard.unshift(...s.hands[p].splice(0));
    s.turn = nextOf(s, p);
    const alive = s.out.map((o, i) => (o ? -1 : i)).filter(i => i >= 0);
    if (alive.length === 1) s.winner = alive[0];
    return { player: p };
  }

  function cpuMove(s) {
    const p = s.turn;
    const hand = s.hands[p];
    const list = playable(s);
    if (!list.length) return { type: 'drop' };
    // 数字から先に使い、−10や99は苦しいときのために残す
    const keep = { p10: 1, rev: 3, skip: 3, m10: 5, max: s.total >= 80 ? 2 : 4 };
    const score = c => (keep[c.value] === undefined ? Number(c.value) / 10 : -keep[c.value]) + s.rng() * 1.5;
    const card = list.map(c => [score(c), c]).sort((a, b) => b[0] - a[0])[0][1];
    const extra = [];
    for (const c of sameNumber(hand, card)) {
      if (totalAfter(s.total, [card, ...extra.map(id => hand.find(x => x.id === id)), c]) <= MAX) extra.push(c.id);
    }
    const others = [...Array(s.n).keys()].filter(i => i !== p && !s.out[i]);
    const target = others[Math.floor(s.rng() * others.length)];
    return { type: 'play', id: card.id, extra, target };
  }

  const api = { createGame, canPlay, playable, play, drop, cpuMove, sameNumber, totalAfter, makeDeck };
  if (typeof module !== 'undefined') module.exports = api;
  else root.LastOne99 = api;
})(this);
