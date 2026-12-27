// ブラックジャックとポーカーのルールとCPU。画面に触らないので Node でも動く
// カードと log の書き方は logicTrump.js と同じ
(function (root) {
  const T = typeof module !== 'undefined' ? require('./logicTrump.js') : root.Trump;
  const START = 1000;
  const ANTE = 10;
  const BETS = [10, 50, 100];
  const MAX_RAISES = 3;

  function shuffled(decks, rng) {
    const a = [];
    for (let d = 0; d < decks; d++) a.push(...T.makeDeck(0).map(c => ({ ...c, id: c.id + d * 52 })));
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // ---- ブラックジャック（相手はディーラー） ----

  function createBlackjack({ players, rng = Math.random }) {
    return { type: 'bj', n: players, rng, chips: Array(players).fill(START), seats: [], dealer: [], phase: 'bet', turn: 0, hand: 0, log: [] };
  }

  // A は、21をこえなければ11
  function total(cards) {
    let sum = cards.reduce((a, c) => a + Math.min(10, c.r), 0);
    const soft = cards.some(c => c.r === 1) && sum + 10 <= 21;
    if (soft) sum += 10;
    return { total: sum, soft };
  }
  const natural = h => h.cards.length === 2 && !h.split && total(h.cards).total === 21;

  function bjStart(s, bet) {
    if (s.phase === 'play' || !BETS.includes(bet) || bet > s.chips[0]) return false;
    // カードは毎回、4組をまぜなおす
    s.deck = shuffled(4, s.rng);
    s.log = [];
    s.seats = s.chips.map((chips, i) => {
      const list = BETS.filter(b => b <= chips);
      if (!list.length) return [];
      const stake = i === 0 ? bet : list[Math.floor(s.rng() * list.length)];
      s.chips[i] -= stake;
      return [{ cards: [s.deck.pop(), s.deck.pop()], bet: stake, done: false, split: false }];
    });
    s.dealer = [s.deck.pop(), s.deck.pop()];
    s.phase = 'play';
    s.turn = 0;
    s.hand = 0;
    for (const h of s.seats.flat()) h.done = total(h.cards).total === 21;
    // ディーラーがブラックジャックなら、すぐに清算
    if (total(s.dealer).total === 21) bjSettle(s);
    else bjSeek(s);
    return true;
  }

  // まだ終わっていない手をさがす。なければディーラーの番
  function bjSeek(s) {
    for (let p = 0; p < s.n; p++) {
      const i = s.seats[p].findIndex(h => !h.done);
      if (i >= 0) { s.turn = p; s.hand = i; return; }
    }
    // ディーラーは17以上で止まる
    if (s.seats.flat().some(h => total(h.cards).total <= 21)) {
      while (total(s.dealer).total < 17) s.dealer.push(s.deck.pop());
    }
    bjSettle(s);
  }

  function bjSettle(s) {
    const dealer = total(s.dealer).total;
    const dealerNatural = s.dealer.length === 2 && dealer === 21;
    s.seats.forEach((seat, p) => seat.forEach(h => {
      const mine = total(h.cards).total;
      let pay = 0;
      if (mine > 21) h.result = 'バースト';
      else if (natural(h) && !dealerNatural) { pay = h.bet * 2.5; h.result = 'ブラックジャック'; }
      else if (dealerNatural && !natural(h)) h.result = '負け';
      else if (dealer > 21 || mine > dealer) { pay = h.bet * 2; h.result = '勝ち'; }
      else if (mine === dealer) { pay = h.bet; h.result = '引き分け'; }
      else h.result = '負け';
      h.done = true;
      h.gain = pay - h.bet;
      s.chips[p] += pay;
    }));
    s.phase = 'done';
    s.log.push(dealer > 21 ? `ディーラーはバースト（${dealer}）` : `ディーラーは${dealer}`);
    for (const h of s.seats[0]) s.log.push(`あなたは${h.result}（${h.gain > 0 ? '+' : ''}${h.gain}）`);
  }

  const current = s => s.seats[s.turn][s.hand];
  const canDouble = s => s.phase === 'play' && current(s).cards.length === 2 && s.chips[s.turn] >= current(s).bet;
  // 分けるのは1回だけ（10・J・Q・K は同じ点なので分けられる）
  const canSplit = s => canDouble(s) && s.seats[s.turn].length === 1
    && Math.min(10, current(s).cards[0].r) === Math.min(10, current(s).cards[1].r);

  // action: hit / stand / double / split
  function bjAct(s, action) {
    if (s.phase !== 'play') return false;
    const p = s.turn;
    const h = current(s);
    if (action === 'double' && !canDouble(s)) return false;
    if (action === 'split' && !canSplit(s)) return false;
    s.log = [];
    if (action === 'hit') {
      h.cards.push(s.deck.pop());
      h.done = total(h.cards).total >= 21;
      s.log.push(`{${p}}はヒット`);
      if (total(h.cards).total > 21) s.log.push('バースト！');
    } else if (action === 'stand') {
      h.done = true;
      s.log.push(`{${p}}はスタンド`);
    } else if (action === 'double') {
      s.chips[p] -= h.bet;
      h.bet *= 2;
      h.cards.push(s.deck.pop());
      h.done = true;
      s.log.push(`{${p}}はダブル`);
    } else if (action === 'split') {
      s.chips[p] -= h.bet;
      const hands = h.cards.map(c => ({ cards: [c, s.deck.pop()], bet: h.bet, done: false, split: true }));
      // A を分けたときは、1枚ずつ配って終わり
      for (const x of hands) x.done = h.cards[0].r === 1 || total(x.cards).total === 21;
      s.seats[p] = hands;
      s.log.push(`{${p}}はスプリット`);
    } else return false;
    bjSeek(s);
    return true;
  }

  function bjCpu(s) {
    const h = current(s);
    const { total: t, soft } = total(h.cards);
    const up = s.dealer[0].r === 1 ? 11 : Math.min(10, s.dealer[0].r);
    if (canSplit(s) && (h.cards[0].r === 1 || h.cards[0].r === 8)) return 'split';
    if (canDouble(s) && !soft && (t === 10 || t === 11) && up < 10) return 'double';
    if (soft) return t < 18 ? 'hit' : 'stand';
    return t < 12 || (t < 17 && up >= 7) ? 'hit' : 'stand';
  }

  // ---- ポーカー（5枚配って1回交換） ----

  const HANDS = ['ハイカード', 'ワンペア', 'ツーペア', 'スリーカード', 'ストレート', 'フラッシュ', 'フルハウス', 'フォーカード', 'ストレートフラッシュ'];

  // 強さを [役, 比べる数字…] にする。A は14
  function rate(cards) {
    const ranks = cards.map(c => (c.r === 1 ? 14 : c.r));
    const count = r => ranks.filter(x => x === r).length;
    const groups = [...new Set(ranks)].sort((a, b) => count(b) - count(a) || b - a);
    const flush = cards.every(c => c.s === cards[0].s);
    let high = 0;
    if (groups.length === 5) {
      if (groups[0] - groups[4] === 4) high = groups[0];
      else if (groups.join() === '14,5,4,3,2') high = 5;
    }
    if (high) return [flush ? 8 : 4, high];
    const n = count(groups[0]);
    const kind = n === 4 ? 7 : n === 3 ? (groups.length === 2 ? 6 : 3) : flush ? 5 : n === 2 ? (groups.length === 3 ? 2 : 1) : 0;
    return [kind, ...groups];
  }

  function compare(a, b) {
    for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] - b[i];
    return 0;
  }

  const handName = cards => {
    const r = rate(cards);
    return r[0] === 8 && r[1] === 14 ? 'ロイヤルストレートフラッシュ' : HANDS[r[0]];
  };

  function createPoker({ players, rng = Math.random }) {
    return { type: 'poker', n: players, rng, chips: Array(players).fill(START), button: players - 1, hands: [], phase: 'ready', log: [] };
  }

  const all = s => [...Array(s.n).keys()];
  const live = s => all(s).filter(i => s.hands[i].length && !s.folded[i]);
  // まだ賭けられる人
  const able = s => live(s).filter(i => s.chips[i] > 0);
  const pot = s => (s.total ? s.total.reduce((a, b) => a + b, 0) : 0);

  function pay(s, p, amount) {
    const x = Math.min(amount, s.chips[p]);
    s.chips[p] -= x;
    s.bets[p] += x;
    s.total[p] += x;
  }

  function pkStart(s) {
    if (s.phase !== 'ready' && s.phase !== 'done') return false;
    const seated = all(s).filter(i => s.chips[i] > 0);
    if (seated.length < 2 || !s.chips[0]) return false;
    s.deck = shuffled(1, s.rng);
    s.discard = [];
    s.hands = all(s).map(i => (s.chips[i] > 0 ? s.deck.splice(0, 5) : []));
    s.folded = all(s).map(() => false);
    s.total = all(s).map(() => 0);
    s.bets = all(s).map(() => 0);
    do { s.button = (s.button + 1) % s.n; } while (!s.hands[s.button].length);
    for (const i of seated) pay(s, i, ANTE);
    // 参加料は、賭けの額には数えない
    s.bets.fill(0);
    s.log = [`参加料${ANTE}を出した`];
    s.result = null;
    startRound(s, 'bet1');
    return true;
  }

  function startRound(s, phase) {
    s.phase = phase;
    s.bets = all(s).map(() => 0);
    s.current = 0;
    s.raises = 0;
    s.acted = all(s).map(() => false);
    s.turn = s.button;
    seek(s);
  }

  // 次に賭ける人へ。いなければ次の段階へ
  function seek(s) {
    if (live(s).length === 1) { showdown(s); return; }
    const wait = able(s).filter(i => s.bets[i] < s.current || !s.acted[i]);
    const alone = able(s).length === 1 && s.bets[able(s)[0]] >= s.current;
    if (!wait.length || alone) {
      if (s.phase === 'bet1') {
        s.phase = 'draw';
        s.drawn = all(s).map(() => false);
        s.turn = s.button;
        seekDraw(s);
      } else showdown(s);
      return;
    }
    do { s.turn = (s.turn + 1) % s.n; } while (!wait.includes(s.turn));
  }

  const unit = s => (s.phase === 'bet1' ? 20 : 40);
  const toCall = (s, p) => s.current - s.bets[p];
  const canRaise = s => s.raises < MAX_RAISES && s.chips[s.turn] > toCall(s, s.turn) && able(s).length > 1;

  // action: fold / call（0なら「チェック」） / raise
  function pkBet(s, action) {
    if (s.phase !== 'bet1' && s.phase !== 'bet2') return false;
    const p = s.turn;
    if (action === 'raise' && !canRaise(s)) return false;
    if (action === 'fold') {
      s.folded[p] = true;
      s.log = [`{${p}}はおりた`];
    } else if (action === 'call') {
      const need = toCall(s, p);
      pay(s, p, need);
      s.log = [`{${p}}は${need ? 'コール' : 'チェック'}`];
    } else if (action === 'raise') {
      const first = !s.current;
      s.current += unit(s);
      s.raises++;
      pay(s, p, toCall(s, p));
      s.log = [`{${p}}は${s.current}に${first ? 'ベット' : 'レイズ'}`];
    } else return false;
    s.acted[p] = true;
    seek(s);
    return true;
  }

  function seekDraw(s) {
    const wait = live(s).filter(i => !s.drawn[i]);
    if (!wait.length) { startRound(s, 'bet2'); return; }
    do { s.turn = (s.turn + 1) % s.n; } while (!wait.includes(s.turn));
  }

  // ids の札を捨てて、同じ枚数を引く
  function pkDraw(s, ids) {
    if (s.phase !== 'draw') return false;
    const p = s.turn;
    const out = ids.map(id => s.hands[p].find(c => c.id === id));
    if (out.includes(undefined) || new Set(ids).size !== ids.length) return false;
    for (const c of out) {
      if (!s.deck.length) s.deck = s.discard.splice(0).sort(() => s.rng() - 0.5);
      s.hands[p][s.hands[p].indexOf(c)] = s.deck.pop();
    }
    s.discard.push(...out);
    s.drawn[p] = true;
    s.log = [`{${p}}は${ids.length}枚交換した`];
    seekDraw(s);
    return true;
  }

  // 出した額の少ない順に分けて配る（オールインした人は、出した分までしか取れない）
  function showdown(s) {
    const players = live(s);
    const won = all(s).map(() => 0);
    let paid = 0;
    const levels = [...new Set(players.map(i => s.total[i]))].sort((a, b) => a - b);
    levels.forEach((level, k) => {
      let part = s.total.reduce((a, x) => a + Math.max(0, Math.min(x, level) - paid), 0);
      // おりた人が多く出していた分は、最後の山に入れる
      if (k === levels.length - 1) part += s.total.reduce((a, x) => a + Math.max(0, x - level), 0);
      paid = level;
      const rivals = players.filter(i => s.total[i] >= level);
      const best = rivals.reduce((a, b) => (compare(rate(s.hands[b]), rate(s.hands[a])) > 0 ? b : a));
      const winners = rivals.filter(i => !compare(rate(s.hands[i]), rate(s.hands[best])));
      const share = Math.floor(part / winners.length);
      winners.forEach((i, j) => { won[i] += share + (j < part - share * winners.length ? 1 : 0); });
    });
    for (const i of players) s.chips[i] += won[i];
    s.result = { shown: players.length > 1, won };
    s.phase = 'done';
    for (const i of all(s)) {
      if (won[i]) s.log.push(`{${i}}が${s.result.shown ? `${handName(s.hands[i])}で` : ''}${won[i]}獲得`);
    }
  }

  // CPU は自分の手札だけを見て決める
  function pkCpu(s) {
    const p = s.turn;
    const hand = s.hands[p];
    const r = rate(hand);
    if (s.phase === 'draw') {
      if (r[0] >= 4 && r[0] !== 7) return { type: 'draw', ids: [] };
      const value = c => (c.r === 1 ? 14 : c.r);
      const paired = c => hand.filter(x => x.r === c.r).length > 1;
      let keep = hand.filter(paired);
      if (!keep.length) {
        const suit = [0, 1, 2, 3].find(k => hand.filter(c => c.s === k).length === 4);
        keep = suit !== undefined ? hand.filter(c => c.s === suit) : hand.filter(c => value(c) >= 13);
      }
      return { type: 'draw', ids: hand.filter(c => !keep.includes(c)).map(c => c.id) };
    }
    const need = toCall(s, p);
    const x = s.rng();
    if (canRaise(s) && (r[0] >= 3 || (r[0] === 2 && x < 0.6) || x < 0.07)) return { type: 'bet', action: 'raise' };
    if (need && r[0] === 0 && x < (need > 20 ? 0.8 : 0.55)) return { type: 'bet', action: 'fold' };
    if (need > 60 && r[0] === 1 && x < 0.5) return { type: 'bet', action: 'fold' };
    return { type: 'bet', action: 'call' };
  }

  const api = { START, ANTE, BETS, total, createBlackjack, bjStart, bjAct, bjCpu, current, canDouble, canSplit,
    rate, compare, handName, createPoker, pkStart, pkBet, pkDraw, pkCpu, pot, toCall, canRaise, unit };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Casino = api;
})(this);
