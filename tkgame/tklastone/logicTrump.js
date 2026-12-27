// トランプ（7並べ・大富豪・ババ抜き・じじぬき）のルールとCPU。画面に触らないので Node でも動く
// log の {0}・{1}… はプレイヤーの番号（画面で名前にする）
(function (root) {
  const SUIT = ['♠', '♥', '♦', '♣'];
  const RANK = ['JOKER', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const PASSES = 3;

  const cardName = c => (c.r ? SUIT[c.s] + RANK[c.r] : 'ジョーカー');

  // r は 1〜13。ジョーカーは r が 0
  function makeDeck(jokers) {
    const deck = [];
    for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) deck.push({ id: deck.length, s, r });
    for (let i = 0; i < jokers; i++) deck.push({ id: deck.length, s: null, r: 0 });
    return deck;
  }

  function shuffle(a, rng) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function deal(deck, n) {
    const hands = Array.from({ length: n }, () => []);
    deck.forEach((c, i) => hands[i % n].push(c));
    return hands;
  }

  const bySuit = (a, b) => (a.r ? a.s : 4) - (b.r ? b.s : 4) || a.r - b.r;
  const active = s => [...Array(s.n).keys()].filter(i => !s.done[i]);
  const nextActive = (s, p) => {
    let i = p;
    do { i = (i + 1) % s.n; } while (s.done[i] && i !== p);
    return i;
  };

  // order は順位の上から。bottom は下から（7並べの脱落）
  function base(type, n, rng) {
    return { type, n, rng, turn: 0, done: Array(n).fill(false), order: [], bottom: [], over: false, log: [] };
  }

  function goOut(s, p) {
    s.done[p] = true;
    s.order.push(p);
    s.log.push(`{${p}}が上がり！`);
  }

  function checkOver(s) {
    const rest = active(s);
    if (rest.length > 1) return;
    s.over = true;
    s.order.push(...rest, ...s.bottom.slice().reverse());
  }

  // ---- 7並べ ----

  function createSevens({ players, rng = Math.random }) {
    const s = base('sevens', players, rng);
    s.hands = deal(shuffle(makeDeck(0), rng), players);
    s.placed = SUIT.map(() => []);
    s.passes = Array(players).fill(0);
    // ♦7 を持っていた人から。7はすべて最初に並べる
    s.turn = s.hands.findIndex(h => h.some(c => c.s === 2 && c.r === 7));
    for (const h of s.hands) {
      for (const c of h.filter(x => x.r === 7)) {
        h.splice(h.indexOf(c), 1);
        s.placed[c.s].push(7);
      }
      h.sort(bySuit);
    }
    for (let i = 0; i < players; i++) if (!s.hands[i].length) goOut(s, i);
    checkOver(s);
    if (!s.over && s.done[s.turn]) s.turn = nextActive(s, s.turn);
    return s;
  }

  // 7からつながっている列の、すぐ外側だけ出せる
  function fits(s, c) {
    const placed = s.placed[c.s];
    if (placed.includes(c.r)) return false;
    const step = c.r < 7 ? 1 : -1;
    for (let r = c.r + step; r !== 7; r += step) if (!placed.includes(r)) return false;
    return true;
  }

  function playSevens(s, id) {
    const p = s.turn;
    const c = s.hands[p].find(x => x.id === id);
    if (s.over || !c || !fits(s, c)) return false;
    s.hands[p].splice(s.hands[p].indexOf(c), 1);
    s.placed[c.s].push(c.r);
    s.log = [`{${p}}が${cardName(c)}を出した`];
    if (!s.hands[p].length) goOut(s, p);
    checkOver(s);
    if (!s.over) s.turn = nextActive(s, p);
    return true;
  }

  // パスは3回まで。4回目は脱落して、手札を場に並べる
  function passSevens(s) {
    if (s.over) return false;
    const p = s.turn;
    if (s.passes[p] < PASSES) {
      s.passes[p]++;
      s.log = [`{${p}}はパス（${s.passes[p]}回目）`];
    } else {
      for (const c of s.hands[p].splice(0)) s.placed[c.s].push(c.r);
      s.done[p] = true;
      s.bottom.push(p);
      s.log = [`{${p}}はパスが足りず脱落！`];
    }
    checkOver(s);
    if (!s.over) s.turn = nextActive(s, p);
    return true;
  }

  function cpuSevens(s) {
    const hand = s.hands[s.turn];
    const list = hand.filter(c => fits(s, c));
    if (!list.length) return { type: 'pass' };
    // 出した先の札を自分が多く持っている列から。持っていなければ、少しだけ止める
    const beyond = c => hand.filter(x => x.s === c.s && (c.r < 7 ? x.r < c.r : x.r > c.r)).length;
    const card = list.map(c => [beyond(c) * 3 + s.rng(), c]).sort((a, b) => b[0] - a[0])[0][1];
    if (!beyond(card) && s.passes[s.turn] < 2 && s.rng() < 0.3) return { type: 'pass' };
    return { type: 'play', id: card.id };
  }

  // ---- ババ抜き・じじぬき ----

  // 同じ数字の2枚を捨てる
  function dropPairs(hand) {
    let count = 0;
    for (let i = 0; i < hand.length; i++) {
      const j = hand.findIndex((c, k) => k > i && c.r === hand[i].r);
      if (j < 0) continue;
      hand.splice(j, 1);
      hand.splice(i, 1);
      i--;
      count++;
    }
    return count;
  }

  function createOld({ players, jiji, rng = Math.random }) {
    const s = base(jiji ? 'jiji' : 'baba', players, rng);
    const deck = shuffle(makeDeck(jiji ? 0 : 1), rng);
    // じじぬきは、だれも知らない1枚を抜く
    s.hidden = jiji ? deck.pop() : null;
    s.hands = deal(deck, players);
    for (let i = 0; i < players; i++) {
      dropPairs(s.hands[i]);
      shuffle(s.hands[i], rng);
      if (!s.hands[i].length) goOut(s, i);
    }
    checkOver(s);
    if (!s.over && s.done[s.turn]) s.turn = nextActive(s, s.turn);
    return s;
  }

  // 次の人の手札の index 番目を引く
  function drawOld(s, index) {
    const p = s.turn;
    const from = nextActive(s, p);
    if (s.over || !(Number.isInteger(index) && index >= 0 && index < s.hands[from].length)) return false;
    const [card] = s.hands[from].splice(index, 1);
    s.hands[p].push(card);
    s.log = [`{${p}}が{${from}}から1枚引いた`];
    s.last = card;
    s.paired = !!dropPairs(s.hands[p]);
    if (s.paired) s.log.push('そろったので捨てた');
    shuffle(s.hands[p], s.rng);
    if (!s.hands[from].length) goOut(s, from);
    if (!s.hands[p].length) goOut(s, p);
    checkOver(s);
    if (!s.over) s.turn = s.done[from] ? nextActive(s, p) : from;
    return true;
  }

  const cpuOld = s => ({ type: 'draw', index: Math.floor(s.rng() * s.hands[nextActive(s, s.turn)].length) });

  // ---- 大富豪 ----

  // 強さ: 3が0、…、Kが10、Aが11、2が12、ジョーカーだけは13
  const power = c => (c.r ? (c.r + 10) % 13 : 13);

  // options: { skip5, cut8, jback, stairs }
  function createRich({ players, skip5, cut8, jback, stairs, rng = Math.random }) {
    const s = base('rich', players, rng);
    s.options = { skip5: !!skip5, cut8: !!cut8, jback: !!jback, stairs: !!stairs };
    s.hands = deal(shuffle(makeDeck(2), rng), players);
    for (const h of s.hands) h.sort((a, b) => power(a) - power(b) || a.s - b.s);
    // ♦3 を持っている人から
    s.turn = s.hands.findIndex(h => h.some(c => c.s === 2 && c.r === 3));
    s.field = null;
    s.passed = Array(players).fill(false);
    s.revolution = false;
    s.back = false;
    s.last = null;
    return s;
  }

  const reversed = s => s.revolution !== s.back;

  // 出し方: 同じ数字（set）か、同じマークの3枚以上の続き（stair）。どちらでもなければ null
  function shape(s, cards) {
    if (!cards.length) return null;
    const plain = cards.filter(c => c.r);
    const n = cards.length;
    if (!plain.length) return { type: 'set', n, power: 13 };
    if (plain.every(c => c.r === plain[0].r)) return { type: 'set', n, power: power(plain[0]) };
    if (!s.options.stairs || n < 3 || plain.some(c => c.s !== plain[0].s)) return null;
    const ps = plain.map(power);
    const min = Math.min(...ps);
    const max = Math.max(...ps);
    if (new Set(ps).size !== ps.length || max - min + 1 > n) return null;
    // ジョーカーで足すところは、いちばん強くなる側にする
    const lows = [];
    for (let lo = Math.max(0, max - n + 1); lo <= Math.min(min, 13 - n); lo++) lows.push(lo);
    if (!lows.length) return null;
    return { type: 'stair', n, power: reversed(s) ? lows[0] : lows[lows.length - 1] };
  }

  function beats(s, next) {
    const now = s.field;
    if (!now) return true;
    if (next.type !== now.type || next.n !== now.n) return false;
    // ジョーカーだけの出し方は、革命中でもいちばん強い
    if (next.type === 'set' && (next.power === 13 || now.power === 13)) return next.power === 13 && now.power !== 13;
    return reversed(s) ? next.power < now.power : next.power > now.power;
  }

  function clearField(s) {
    s.field = null;
    s.back = false;
    s.passed.fill(false);
  }

  // 次の番。skip 人ぶん飛ばす
  function advance(s, p, skip = 0) {
    // 最後に出した人のほかが全員パスしたら、場を流す
    if (s.field && active(s).every(i => i === s.last || s.passed[i])) {
      clearField(s);
      s.log.push('場が流れた');
      s.turn = s.done[s.last] ? nextActive(s, s.last) : s.last;
      return;
    }
    let i = p;
    for (let k = 0; k <= skip; k++) {
      do { i = (i + 1) % s.n; } while (s.done[i] || s.passed[i]);
    }
    s.turn = i;
  }

  function playRich(s, ids) {
    const p = s.turn;
    const hand = s.hands[p];
    const cards = ids.map(id => hand.find(c => c.id === id));
    if (s.over || cards.includes(undefined) || new Set(ids).size !== ids.length) return false;
    const next = shape(s, cards);
    if (!next || !beats(s, next)) return false;
    for (const c of cards) hand.splice(hand.indexOf(c), 1);
    s.field = { ...next, cards };
    s.last = p;
    s.log = [`{${p}}が${cards.map(cardName).join(' ')}を出した`];
    const has = r => cards.some(c => c.r === r);
    if (next.type === 'set' && next.n >= 4) {
      s.revolution = !s.revolution;
      s.log.push(s.revolution ? '革命！' : '革命返し！');
    }
    if (s.options.jback && has(11)) {
      s.back = !s.back;
      s.log.push('11バック！');
    }
    if (!hand.length) goOut(s, p);
    checkOver(s);
    if (s.over) return true;
    if (s.options.cut8 && has(8)) {
      s.log.push('8ぎり！');
      clearField(s);
      s.turn = s.done[p] ? nextActive(s, p) : p;
      return true;
    }
    const skip = s.options.skip5 && has(5) ? 5 : 0;
    if (skip) s.log.push('5回し！ 5人飛ばす');
    advance(s, p, skip);
    return true;
  }

  function passRich(s) {
    if (s.over || !s.field) return false;
    const p = s.turn;
    s.passed[p] = true;
    s.log = [`{${p}}はパス`];
    advance(s, p);
    return true;
  }

  // いま出せる組み合わせ
  function richMoves(s) {
    const hand = s.hands[s.turn];
    const jokers = hand.filter(c => !c.r);
    const moves = [];
    const add = cards => {
      const next = shape(s, cards);
      if (next && beats(s, next)) moves.push({ cards, shape: next });
    };
    for (let r = 1; r <= 13; r++) {
      const same = hand.filter(c => c.r === r);
      for (let a = 1; a <= same.length; a++) {
        for (let j = 0; j <= jokers.length; j++) add([...same.slice(0, a), ...jokers.slice(0, j)]);
      }
    }
    for (let j = 1; j <= jokers.length; j++) add(jokers.slice(0, j));
    if (s.options.stairs) {
      for (let suit = 0; suit < 4; suit++) {
        for (let lo = 0; lo <= 10; lo++) {
          const cards = [];
          let used = 0;
          for (let v = lo; v <= 12; v++) {
            const c = hand.find(x => x.r && x.s === suit && power(x) === v) || jokers[used++];
            if (!c) break;
            cards.push(c);
            if (cards.length >= 3) add(cards.slice());
          }
        }
      }
    }
    return moves;
  }

  function cpuRich(s) {
    const hand = s.hands[s.turn];
    const moves = richMoves(s);
    if (!moves.length) return { type: 'pass' };
    const strength = m => (reversed(s) ? 12 - m.shape.power : m.shape.power);
    // 弱いものから。場がないときは、まとめて出せるものを優先
    const score = m => -strength(m) + (s.field ? 0 : m.cards.length * 6)
      - m.cards.filter(c => !c.r).length * 10 + s.rng();
    const best = moves.map(m => [score(m), m]).sort((a, b) => b[0] - a[0])[0][1];
    // 手札が多いうちは、強いカードをとっておく
    if (s.field && hand.length > 5 && strength(best) >= 11 && s.rng() < 0.6) return { type: 'pass' };
    return { type: 'play', ids: best.cards.map(c => c.id) };
  }

  const api = { SUIT, RANK, PASSES, cardName, makeDeck, createSevens, fits, playSevens, passSevens, cpuSevens,
    createOld, drawOld, cpuOld, createRich, shape, beats, reversed, playRich, passRich, richMoves, cpuRich, nextActive };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Trump = api;
})(this);
