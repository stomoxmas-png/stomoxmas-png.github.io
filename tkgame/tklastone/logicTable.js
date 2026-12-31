// 神経衰弱・豚のしっぽ・たこ焼き・スピード・ソリティアのルールとCPU。画面に触らないので Node でも動く
// カードと log の書き方は logicTrump.js と同じ
(function (root) {
  const T = typeof module !== 'undefined' ? require('./logicTrump.js') : root.Trump;

  function shuffle(a, rng) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  const deck = rng => shuffle(T.makeDeck(0), rng);
  const pick = (list, rng) => list[Math.floor(rng() * list.length)];
  const red = c => c.s === 1 || c.s === 2;

  // ---- 神経衰弱 ----

  // CPU が覚えていられる枚数
  const MEMORY = 8;

  function createMemory({ players, rng = Math.random }) {
    return { type: 'memory', n: players, rng, cards: deck(rng), taken: Array(52).fill(false), open: [], seen: [], scores: Array(players).fill(0), turn: 0, over: false, log: [] };
  }

  function flipMemory(s, i) {
    if (s.over || s.open.length >= 2 || !s.cards[i] || s.taken[i] || s.open.includes(i)) return false;
    s.open.push(i);
    // 新しく見たものほど前
    s.seen = [i, ...s.seen.filter(x => x !== i)];
    return true;
  }

  // 2枚めくったあと。そろえば取って続ける
  function resolveMemory(s) {
    if (s.open.length !== 2) return false;
    const [a, b] = s.open;
    const match = s.cards[a].r === s.cards[b].r;
    if (match) {
      s.taken[a] = s.taken[b] = true;
      s.scores[s.turn] += 2;
      s.log = [`{${s.turn}}がそろえた！`];
      s.over = s.taken.every(Boolean);
    } else {
      s.turn = (s.turn + 1) % s.n;
      s.log = [`ちがった。{${s.turn}}の番`];
    }
    s.open = [];
    return match;
  }

  function cpuMemory(s) {
    const known = s.seen.slice(0, MEMORY).filter(i => !s.taken[i] && !s.open.includes(i));
    const rank = i => s.cards[i].r;
    if (s.open.length) {
      const mate = known.find(i => rank(i) === rank(s.open[0]));
      if (mate !== undefined) return mate;
    } else {
      const first = known.find(i => known.some(j => j !== i && rank(j) === rank(i)));
      if (first !== undefined) return first;
    }
    const rest = [...Array(52).keys()].filter(i => !s.taken[i] && !s.open.includes(i));
    const unknown = rest.filter(i => !known.includes(i));
    return pick(unknown.length ? unknown : rest, s.rng);
  }

  // ---- 豚のしっぽ ----

  function createPig({ players, rng = Math.random }) {
    return { type: 'pig', n: players, rng, ring: deck(rng), pile: [], hands: Array.from({ length: players }, () => []), turn: 0, over: false, log: [] };
  }

  // 場に1枚出す。直前と同じマークなら、場を全部引き取る
  function putPig(s, c) {
    const top = s.pile[s.pile.length - 1];
    const p = s.turn;
    s.pile.push(c);
    s.log = [`{${p}}が${T.cardName(c)}を出した`];
    s.ate = !!top && top.s === c.s;
    if (s.ate) {
      s.log.push(`同じマーク！ ${s.pile.length}枚引き取り`);
      s.hands[p].push(...s.pile.splice(0));
      s.hands[p].sort((a, b) => a.s - b.s || a.r - b.r);
    }
    // 輪がなくなったら終わり
    s.over = s.ring.every(x => !x);
    if (!s.over) s.turn = (p + 1) % s.n;
  }

  function drawPig(s, slot) {
    const c = s.ring[slot];
    if (s.over || !c) return false;
    s.ring[slot] = null;
    putPig(s, c);
    return true;
  }

  function playPig(s, id) {
    const hand = s.hands[s.turn];
    const i = hand.findIndex(c => c.id === id);
    if (s.over || i < 0) return false;
    putPig(s, hand.splice(i, 1)[0]);
    return true;
  }

  // 手札に、場とちがうマークがあれば出す。なければ輪からめくる
  function cpuPig(s) {
    const top = s.pile[s.pile.length - 1];
    const safe = s.hands[s.turn].filter(c => !top || c.s !== top.s);
    if (safe.length) return { type: 'play', id: pick(safe, s.rng).id };
    const slots = s.ring.map((c, i) => (c ? i : -1)).filter(i => i >= 0);
    return { type: 'draw', slot: pick(slots, s.rng) };
  }

  // ---- たこ焼き ----

  // 1〜10 の場所に伏せて並べる。3人以上は2組使う
  function createTako({ players, rng = Math.random }) {
    const cards = players > 2 ? [...T.makeDeck(0), ...T.makeDeck(0).map(c => ({ ...c, id: c.id + 52 }))] : T.makeDeck(0);
    shuffle(cards, rng);
    const boards = Array.from({ length: players }, () => Array.from({ length: 10 }, () => ({ card: cards.pop(), up: false })));
    return { type: 'tako', n: players, rng, boards, stock: cards, discard: [], hold: null, turn: 0, over: false, winner: null, log: [] };
  }

  function drawTako(s) {
    if (s.over || s.hold) return false;
    if (!s.stock.length) s.stock = shuffle(s.discard.splice(0), s.rng);
    s.hold = s.stock.pop();
    s.log = [`{${s.turn}}が${T.cardName(s.hold)}を手にした`];
    return true;
  }

  // 持っているカードを置けるか（J・Q・K と、もう表の場所は置けない）
  const canPlace = s => !!s.hold && s.hold.r <= 10 && !s.boards[s.turn][s.hold.r - 1].up;

  // 置いて、そこにあったカードを手にする
  function placeTako(s) {
    if (s.over || !canPlace(s)) return false;
    const slot = s.boards[s.turn][s.hold.r - 1];
    const old = slot.card;
    slot.card = s.hold;
    slot.up = true;
    s.hold = old;
    s.log = [`{${s.turn}}がひっくり返した！`];
    if (s.boards[s.turn].every(x => x.up)) {
      s.over = true;
      s.winner = s.turn;
      s.hold = null;
    }
    return true;
  }

  function endTako(s) {
    if (s.over || !s.hold || canPlace(s)) return false;
    s.discard.push(s.hold);
    s.log = [`{${s.turn}}は${T.cardName(s.hold)}で番が終わり`];
    s.hold = null;
    s.turn = (s.turn + 1) % s.n;
    return true;
  }

  // ---- スピード（2人） ----

  // 0 が赤（あなた）、1 が黒（CPU）
  function createSpeed({ rng = Math.random }) {
    const all = deck(rng);
    const decks = [all.filter(red), all.filter(c => !red(c))];
    const field = decks.map(d => d.splice(0, 4));
    return { type: 'speed', n: 2, rng, decks, field, piles: [null, null], over: false, winner: null };
  }

  const near = (a, b) => !!a && !!b && [1, 12].includes(Math.abs(a.r - b.r));
  const left = (s, p) => s.decks[p].length + s.field[p].filter(Boolean).length;

  function speedMoves(s, p) {
    const moves = [];
    s.field[p].forEach((c, i) => s.piles.forEach((top, k) => { if (near(c, top)) moves.push({ i, k }); }));
    return moves;
  }

  const speedStuck = s => !speedMoves(s, 0).length && !speedMoves(s, 1).length;

  function speedCheck(s) {
    const out = [0, 1].filter(p => !left(s, p));
    if (!out.length) return;
    s.over = true;
    s.winner = out.length === 2 ? -1 : out[0];
  }

  function playSpeed(s, p, i, k) {
    const c = s.field[p][i];
    if (s.over || !near(c, s.piles[k])) return false;
    s.piles[k] = c;
    s.field[p][i] = s.decks[p].pop() || null;
    speedCheck(s);
    return true;
  }

  // 「せーの」で、おたがい1枚ずつ台札に出す。山札がなければ場の札から
  function flipSpeed(s) {
    if (s.over || !speedStuck(s)) return false;
    for (const p of [0, 1]) {
      let c = s.decks[p].pop();
      if (!c) {
        const i = s.field[p].findIndex(Boolean);
        c = s.field[p][i];
        s.field[p][i] = null;
      }
      s.piles[p] = c;
    }
    speedCheck(s);
    return true;
  }

  // ---- ソリティア（クロンダイク） ----

  function createSolitaire({ draw = 1, rng = Math.random }) {
    const stock = deck(rng);
    const cols = Array.from({ length: 7 }, (_, i) => {
      const down = stock.splice(0, i + 1);
      return { down, up: [down.pop()] };
    });
    return { type: 'sol', draw, cols, stock, waste: [], found: [[], [], [], []], history: [], moves: 0, over: false };
  }

  const snap = s => JSON.stringify([s.cols, s.stock, s.waste, s.found]);
  function save(s) {
    s.history.push(snap(s));
    s.moves++;
  }

  function undoSol(s) {
    if (s.over || !s.history.length) return false;
    [s.cols, s.stock, s.waste, s.found] = JSON.parse(s.history.pop());
    s.moves++;
    return true;
  }

  function drawSol(s) {
    if (s.over || (!s.stock.length && !s.waste.length)) return false;
    save(s);
    if (!s.stock.length) s.stock = s.waste.splice(0).reverse();
    else s.waste.push(...s.stock.splice(-s.draw).reverse());
    return true;
  }

  // from: {type:'waste'} / {type:'col', col, index}（up の何枚目から）/ {type:'found', suit}
  function solCards(s, from) {
    if (from.type === 'waste') return s.waste.slice(-1);
    if (from.type === 'found') return s.found[from.suit].slice(-1);
    return s.cols[from.col].up.slice(from.index);
  }

  // to: {type:'found'} / {type:'col', col}
  function canMove(s, from, to) {
    const cards = solCards(s, from);
    const c = cards[0];
    if (s.over || !c) return false;
    if (to.type === 'found') return from.type !== 'found' && cards.length === 1 && s.found[c.s].length === c.r - 1;
    if (from.type === 'col' && from.col === to.col) return false;
    const dest = s.cols[to.col].up;
    const top = dest[dest.length - 1];
    return top ? red(top) !== red(c) && top.r === c.r + 1 : c.r === 13;
  }

  function moveSol(s, from, to) {
    if (!canMove(s, from, to)) return false;
    const cards = solCards(s, from);
    save(s);
    if (from.type === 'waste') s.waste.pop();
    else if (from.type === 'found') s.found[from.suit].pop();
    else {
      const col = s.cols[from.col];
      col.up.splice(from.index);
      if (!col.up.length && col.down.length) col.up.push(col.down.pop());
    }
    if (to.type === 'found') s.found[cards[0].s].push(cards[0]);
    else s.cols[to.col].up.push(...cards);
    s.over = s.found.every(f => f.length === 13);
    return true;
  }

  // 伏せた札がなくなれば、あとは自動で組み上げられる
  const canFinish = s => !s.over && s.cols.every(c => !c.down.length);

  // 1手だけ進める
  function finishSol(s) {
    if (!canFinish(s)) return false;
    const froms = [{ type: 'waste' }, ...s.cols.map((c, col) => ({ type: 'col', col, index: c.up.length - 1 }))];
    const from = froms.find(f => canMove(s, f, { type: 'found' }));
    return from ? moveSol(s, from, { type: 'found' }) : drawSol(s);
  }

  const api = { createMemory, flipMemory, resolveMemory, cpuMemory, createPig, drawPig, playPig, cpuPig,
    createTako, drawTako, canPlace, placeTako, endTako, createSpeed, near, left, speedMoves, speedStuck, playSpeed, flipSpeed,
    createSolitaire, drawSol, undoSol, solCards, canMove, moveSol, canFinish, finishSol };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Table = api;
})(this);
