// ラストワンのルール。画面に触らないので Node でも動く
(function (root) {
  const COLORS = ['red', 'blue', 'green', 'yellow'];
  const DARK = ['pink', 'teal', 'orange', 'purple'];
  const HAND = 7;
  const DRAW = { d2: 2, w4: 4, d5: 5 };

  // 108枚: 色ごとに 0が1枚、1〜9・休み・逆回り・+2が2枚。色かえ・+4が4枚ずつ
  // party のときは、指さし（色ごとに2枚）・道づれ4枚・つみあげ4枚を足す
  function makeDeck(party, superParty, friend) {
    const deck = [];
    const add = (color, value) => deck.push({ id: deck.length, color, value });
    for (const c of COLORS) {
      add(c, '0');
      for (const v of ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'skip', 'rev', 'd2']) { add(c, v); add(c, v); }
    }
    for (let i = 0; i < 4; i++) { add(null, 'wild'); add(null, 'w4'); }
    if (party) {
      for (const c of COLORS) { add(c, 'point'); add(c, 'point'); }
      for (let i = 0; i < 4; i++) { add(null, 'link'); add(null, 'pile'); }
    }
    // スーパーパーティーは、拡散+2（赤と青に1枚ずつ。多いと大人数で終わらなくなる）・−2（各色2枚）・色引き4枚も足す
    if (superParty) {
      add('red', 'spread'); add('blue', 'spread');
      for (const c of COLORS) { add(c, 'm2'); add(c, 'm2'); }
      for (let i = 0; i < 4; i++) add(null, 'hunt');
    }
    // フレンドは、フレンドプレイとフレンド+4 を4枚ずつ足す
    if (friend) {
      for (let i = 0; i < 4; i++) { add(null, 'fplay'); add(null, 'f4'); }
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

  // フリップ: 1枚に表と裏がある116枚。組み合わせは毎回まざる
  function makeFlipDeck(rng) {
    const faces = (colors, marks, wilds) => {
      const list = [];
      for (const color of colors) {
        list.push({ color, value: '0' });
        for (const value of ['1', '2', '3', '4', '5', '6', '7', '8', '9', ...marks]) list.push({ color, value }, { color, value });
      }
      for (let i = 0; i < 4; i++) for (const value of wilds) list.push({ color: null, value });
      return list;
    };
    const light = faces(COLORS, ['d2', 'rev', 'skip', 'flip'], ['wild', 'w4']);
    const dark = shuffle(faces(DARK, ['d5', 'rev', 'all', 'flip'], ['wild', 'hunt']), rng);
    return light.map((face, id) => ({ id, ...face, light: face, dark: dark[id] }));
  }

  // 手札・山札・捨て札をぜんぶ裏返す。重ねた束は上下が逆になる
  function flipAll(s, p) {
    s.side = s.side === 'light' ? 'dark' : 'light';
    s.colors = s.side === 'light' ? COLORS : DARK;
    s.discard.reverse();
    s.deck.reverse();
    for (const c of [...s.deck, ...s.discard, ...s.hands.flat()]) Object.assign(c, c[s.side]);
    // 一番上がワイルドなら、出した人の手札にいちばん多い色
    const held = color => s.hands[p].filter(c => c.color === color).length;
    s.color = top(s).color || s.colors.slice().sort((a, b) => held(b) - held(a))[0];
  }

  function createGame({ players, swap7, rotate0, party, superParty, friend, flip, lie, rng = Math.random }) {
    const deck = shuffle(flip ? makeFlipDeck(rng) : makeDeck(party || superParty, superParty, friend), rng);
    const hands = Array.from({ length: players }, () => deck.splice(0, HAND));
    // 最初の場札は数字のカード
    const first = deck.splice(deck.findIndex(c => /^\d$/.test(c.value)), 1)[0];
    return {
      n: players, swap7: !!swap7, rotate0: !!rotate0, rng,
      hands, deck, discard: [first], color: first.color,
      turn: 0, dir: 1, drawnId: null, passes: 0, winner: null,
      link: null, pile: null, pending: false, mirrored: [], friend: !!friend, rally: null, flip: !!flip, side: 'light', colors: COLORS,
      lie: !!lie, claim: null, shown: { color: first.color, value: first.value },
    };
  }

  // フレンド: 向かい合う席の2人がペア。ペアがなければ -1
  const partner = (s, p) => (s.friend ? (p + s.n / 2) % s.n : -1);

  const top = s => s.discard[s.discard.length - 1];
  const nextOf = (s, p, step = 1) => (((p + s.dir * step) % s.n) + s.n) % s.n;

  function canPlay(s, p, card) {
    if (s.winner !== null || s.pending || p !== s.turn) return false;
    // 嘘モードは伏せて出すので、どのカードでも出せる（宣言が場に合っていればいい）
    if (s.lie) return !s.claim && (s.drawnId === null || card.id === s.drawnId);
    // つみあげ中は、その色かワイルドだけ
    if (s.pile) return card.color === null || card.color === s.pile.color;
    if (s.drawnId !== null && card.id !== s.drawnId) return false;
    if (['wild', 'link', 'pile', 'hunt', 'fplay', 'f4'].includes(card.value)) return true;
    // +4 は、場の色のカードを持っていないときだけ
    if (card.value === 'w4') return !s.hands[p].some(c => c.color === s.color);
    return card.color === s.color || card.value === top(s).value;
  }

  const playable = s => s.hands[s.turn].filter(c => canPlay(s, s.turn, c));

  // いっしょに出せるカード（同じ数字。記号のカードはまとめられない）
  const sameNumber = (hand, card) =>
    (/^\d$/.test(card.value) ? hand.filter(c => c !== card && c.value === card.value) : []);

  // 引く。道づれの相手も同じ枚数を引く
  function give(s, p, count) {
    const got = take(s, p, count);
    mirror(s, p, got.length);
    return got;
  }

  function mirror(s, p, count) {
    if (!count || !s.link || !s.link.includes(p)) return;
    const other = s.link[0] === p ? s.link[1] : s.link[0];
    s.mirrored.push({ player: other, count: take(s, other, count).length });
  }

  // 指定の色が出るまで引く（山札も捨て札もなくなったら終わり）
  function hunt(s, p, color) {
    let count = 0;
    let card;
    do {
      card = take(s, p, 1)[0];
      if (card) count++;
    } while (card && card.color !== color);
    mirror(s, p, count);
    return count;
  }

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

  function endTurn(s, step = 1) {
    s.drawnId = null;
    s.turn = nextOf(s, s.turn, step);
  }

  // opt: { color, target, called, extra, link, discard, pair }。出せないときは null
  // extra は、まとめて出す同じ数字のカードの id（並べた順。最後が場の一番上になる）
  function play(s, cardId, opt = {}) {
    const p = s.turn;
    const hand = s.hands[p];
    const card = hand.find(c => c.id === cardId);
    // 嘘モードは claim と judge で出す
    if (s.lie || !card || !canPlay(s, p, card)) return null;
    s.mirrored = [];
    if (s.pile) return playOnPile(s, p, card, opt);
    const isWild = card.color === null;
    if (isWild && card.value !== 'pile' && !s.colors.includes(opt.color)) return null;
    const link = opt.link || [];
    if (card.value === 'link' && hand.length > 1
      && !(link.length === 2 && link[0] !== link[1] && link.every(i => Number.isInteger(i) && i >= 0 && i < s.n))) return null;
    const same = sameNumber(hand, card);
    const extra = (opt.extra || []).map(id => same.find(c => c.id === id));
    if (extra.includes(undefined) || new Set(extra).size !== extra.length) return null;
    const cards = [card, ...extra];
    // フレンドプレイ中に出したカードは、効果が出ない
    const inRally = !!s.rally;
    const swaps = !inRally && s.swap7 && card.value === '7' && hand.length > cards.length;
    // フレンド+4 は、相手のペアの番号をえらぶ
    const half = s.n / 2;
    if (!inRally && card.value === 'f4'
      && !(Number.isInteger(opt.pair) && opt.pair >= 0 && opt.pair < half && opt.pair !== p % half)) return null;
    if (swaps && !(opt.target >= 0 && opt.target < s.n && opt.target !== p)) return null;

    // −2 は、ほかに2枚（手札が足りなければ残り全部）えらんで捨てる
    let thrown = [];
    if (card.value === 'm2') {
      const ids = opt.discard || [];
      thrown = ids.map(id => hand.find(c => c.id === id && c !== card));
      if (thrown.includes(undefined) || new Set(thrown).size !== thrown.length
        || thrown.length !== Math.min(2, hand.length - 1)) return null;
    }

    for (const c of [...cards, ...thrown]) hand.splice(hand.indexOf(c), 1);
    // 捨てたカードは、場の一番上にはしない
    s.discard.push(...thrown);
    s.discard.push(...cards);
    if (card.value !== 'pile') s.color = isWild ? opt.color : cards[cards.length - 1].color;
    s.passes = 0;
    // 裏返ると中身が変わるので、出したときの写しを返す
    const ev = { player: p, card: { ...card }, cards: cards.map(c => ({ ...c })) };
    if (card.value === 'm2') ev.thrown = thrown.length;

    // フレンド: なくなった人は、相方の手札の半分（端数は切り捨て）をもらう。もらえなければペアの勝ち
    let shared = 0;
    if (!hand.length && s.friend) {
      const mate = s.hands[partner(s, p)];
      shared = Math.floor(mate.length / 2);
      for (let i = 0; i < shared; i++) hand.push(...mate.splice(Math.floor(s.rng() * mate.length), 1));
      if (shared) ev.shared = shared;
    }

    if (!hand.length) {
      // 最後の1枚。+2 と +4 は次の人が引いてから終わる（点数に入る）
      if (DRAW[card.value]) give(s, nextOf(s, p), DRAW[card.value]);
      if (card.value === 'spread') spread(s, p);
      if (card.value === 'hunt') hunt(s, nextOf(s, p), s.color);
      if (card.value === 'f4' && !inRally) pairDraw(s, opt.pair);
      s.winner = p;
      s.drawnId = null;
      return ev;
    }

    let step = 1;
    if (swaps) {
      [s.hands[p], s.hands[opt.target]] = [s.hands[opt.target], s.hands[p]];
      ev.swapWith = opt.target;
    } else if (!inRally && s.rotate0 && card.value === '0') {
      const old = s.hands.slice();
      for (let i = 0; i < s.n; i++) s.hands[nextOf(s, i)] = old[i];
      ev.rotated = true;
    } else {
      if (hand.length === 1 && !opt.called && !shared) { give(s, p, 2); ev.forgot = true; }
      if (inRally) {
        ev.rally = true;
        s.drawnId = null;
        if (--s.rally.left) s.turn = partner(s, p);
        else { ev.rallyEnd = true; endRally(s); }
        return ev;
      }
      if (card.value === 'fplay') {
        // 相方から、2人で交互に3回出す
        s.rally = { owner: p, left: 3 };
        s.turn = partner(s, p);
        s.drawnId = null;
        ev.rallyStart = true;
        return ev;
      }
      if (card.value === 'f4') {
        pairDraw(s, opt.pair);
        ev.pair = opt.pair;
      } else if (card.value === 'point') {
        // 全員が指さすまで待つ（resolvePoint で手番が進む）
        s.pending = true;
        s.drawnId = null;
        ev.point = true;
        return ev;
      }
      if (card.value === 'spread') {
        spread(s, p);
        ev.spread = true;
      } else if (card.value === 'link') {
        s.link = link.slice();
        ev.link = s.link;
      } else if (card.value === 'pile') {
        ev.piled = startPile(s);
      } else if (card.value === 'rev') {
        s.dir *= -1;
        if (s.n === 2) step = 2;
      } else if (card.value === 'skip') {
        ev.skipped = nextOf(s, p);
        step = 2;
      } else if (card.value === 'hunt') {
        ev.victim = nextOf(s, p);
        ev.drew = hunt(s, ev.victim, s.color);
        step = 2;
      } else if (card.value === 'flip') {
        flipAll(s, p);
        ev.flipped = s.side;
      } else if (card.value === 'all') {
        // 全員休みは、もう一度自分の番
        ev.allSkipped = true;
        step = s.n;
      } else if (DRAW[card.value]) {
        ev.victim = nextOf(s, p);
        ev.drew = give(s, ev.victim, DRAW[card.value]).length;
        step = 2;
      }
    }
    endTurn(s, step);
    return ev;
  }

  // ペアの2人が2枚ずつ引く
  function pairDraw(s, pair) {
    give(s, pair, 2);
    give(s, pair + s.n / 2, 2);
  }

  // フレンドプレイのあとは、出した人の次の番
  function endRally(s) {
    s.turn = nextOf(s, s.rally.owner);
    s.rally = null;
    s.drawnId = null;
  }

  // 自分以外の全員が、順番に2枚引く
  function spread(s, p) {
    for (let step = 1; step < s.n; step++) give(s, nextOf(s, p, step), 2);
  }

  // 山札の上から、色のあるカードが出るまで表にする
  function startPile(s) {
    const cards = [];
    let got = null;
    do {
      if (!s.deck.length) s.deck = shuffle(s.discard.splice(0, s.discard.length - 1), s.rng);
      got = s.deck.pop();
      if (got) cards.push(got);
    } while (got && got.color === null);
    if (!cards.length) return 0;
    if (got) s.color = got.color;
    s.pile = { color: s.color, cards };
    return cards.length;
  }

  // つみあげ中に出したカードは、重ねるだけで効果はない
  function playOnPile(s, p, card, opt) {
    const hand = s.hands[p];
    if (opt.extra && opt.extra.length) return null;
    hand.splice(hand.indexOf(card), 1);
    s.pile.cards.push(card);
    s.passes = 0;
    const ev = { player: p, card, cards: [card], onPile: true };
    if (!hand.length) {
      s.winner = p;
      return ev;
    }
    if (hand.length === 1 && !opt.called) { give(s, p, 2); ev.forgot = true; }
    endTurn(s);
    return ev;
  }

  // choice は、あなた（0番）が指さす人。CPU はここで決める
  function resolvePoint(s, choice) {
    if (!s.pending || !(Number.isInteger(choice) && choice > 0 && choice < s.n)) return null;
    const votes = s.hands.map((h, i) => (i === 0 ? choice : cpuPoint(s, i)));
    s.pending = false;
    s.link = null;
    s.mirrored = [];
    const draws = [];
    for (let step = 1; step <= s.n; step++) {
      const i = nextOf(s, s.turn, step);
      const count = Math.min(5, votes.filter(v => v === i).length);
      if (count) draws.push({ player: i, count: give(s, i, count).length });
    }
    endTurn(s);
    return { votes, draws };
  }

  function cpuPoint(s, p) {
    const others = [...Array(s.n).keys()].filter(i => i !== p);
    if (s.rng() < 0.5) return others.reduce((a, b) => (s.hands[b].length < s.hands[a].length ? b : a));
    return others[Math.floor(s.rng() * others.length)];
  }

  // 1枚引く。つみあげ中は、積まれたカードを全部引き取る。引いたカードが出せれば手番のまま（出すか pass）
  function draw(s) {
    if (s.winner !== null || s.pending || s.claim || s.drawnId !== null) return null;
    const p = s.turn;
    s.mirrored = [];
    if (s.rally) {
      // 出せなければミス。引かずにフレンドプレイが終わる
      if (playable(s).length) return null;
      endRally(s);
      return { player: p, missed: true, canPlay: false };
    }
    if (s.pile) {
      if (playable(s).length) return null;
      const got = s.pile.cards;
      s.hands[p].push(...got);
      s.pile = null;
      endTurn(s);
      return { player: p, took: got.length, canPlay: false };
    }
    const card = give(s, p, 1)[0] || null;
    if (card && canPlay(s, p, card)) {
      s.drawnId = card.id;
      s.passes = 0;
      return { player: p, card, canPlay: true };
    }
    if (card) s.passes = 0;
    else if (++s.passes >= s.n) {
      // 山札も出せる人もないときは、点数がいちばん少ない人の勝ち
      const scores = s.hands.map((h, i) => points(h) + (s.friend ? points(s.hands[partner(s, i)]) : 0));
      s.winner = scores.indexOf(Math.min(...scores));
    }
    endTurn(s);
    return { player: p, card, canPlay: false };
  }

  function pass(s) {
    if (s.winner !== null || s.claim || s.drawnId === null) return false;
    endTurn(s);
    return true;
  }

  function points(hand) {
    return hand.reduce((sum, c) => sum + (c.color === null ? 50 : /^\d$/.test(c.value) ? Number(c.value) : 20), 0);
  }

  // ---- 嘘モード: 伏せて出して宣言し、「嘘！」がなければ宣言どおりになる ----

  // 嘘で言えるカードの全部
  const FACES = [...COLORS.flatMap(color => ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'skip', 'rev', 'd2']
    .map(value => ({ color, value }))), { color: null, value: 'wild' }, { color: null, value: 'w4' }];

  // いまの場に出せると宣言できるカード
  const claimable = s => FACES.filter(f => f.color === null || f.color === s.color || f.value === s.shown.value);

  const same = (a, b) => a.value === b.value && a.color === b.color;

  // opt: { face, color, target, called }。face は宣言するカード。出せないときは null
  function claim(s, cardId, opt = {}) {
    const p = s.turn;
    const hand = s.hands[p];
    const card = hand.find(c => c.id === cardId);
    if (!s.lie || !card || !canPlay(s, p, card)) return null;
    const face = opt.face && claimable(s).find(f => same(f, opt.face));
    if (!face || (face.color === null && !COLORS.includes(opt.color))) return null;
    if (s.swap7 && face.value === '7' && hand.length > 1
      && !(opt.target >= 0 && opt.target < s.n && opt.target !== p)) return null;
    hand.splice(hand.indexOf(card), 1);
    s.claim = { player: p, card, face, color: face.color || opt.color, target: opt.target, called: !!opt.called };
    s.drawnId = null;
    s.passes = 0;
    return s.claim;
  }

  // challenger は「嘘！」と言った人。だれも言わなければ null
  function judge(s, challenger = null) {
    if (!s.claim || challenger === s.claim.player) return null;
    const { player: p, card, face, color, target, called } = s.claim;
    const truth = same(card, face);
    const ev = { player: p, card, face, challenger, truth };
    const hand = s.hands[p];
    s.claim = null;
    s.mirrored = [];
    if (challenger !== null && !truth) {
      // 嘘がばれた: カードは手札に戻り、2枚引いて番が終わる。場は変わらない
      hand.push(card);
      ev.drew = take(s, p, 2).length;
      endTurn(s);
      return ev;
    }
    if (challenger !== null) ev.drew = take(s, challenger, 2).length;
    s.discard.push(card);
    s.shown = { ...face };
    s.color = color;
    if (!hand.length) {
      if (DRAW[face.value]) take(s, nextOf(s, p), DRAW[face.value]);
      s.winner = p;
      return ev;
    }
    let step = 1;
    if (s.swap7 && face.value === '7') {
      [s.hands[p], s.hands[target]] = [s.hands[target], s.hands[p]];
      ev.swapWith = target;
    } else if (s.rotate0 && face.value === '0') {
      const old = s.hands.slice();
      for (let i = 0; i < s.n; i++) s.hands[nextOf(s, i)] = old[i];
      ev.rotated = true;
    } else {
      if (hand.length === 1 && !called) { take(s, p, 2); ev.forgot = true; }
      if (face.value === 'rev') {
        s.dir *= -1;
        if (s.n === 2) step = 2;
      } else if (face.value === 'skip') {
        ev.skipped = nextOf(s, p);
        step = 2;
      } else if (DRAW[face.value]) {
        ev.victim = nextOf(s, p);
        ev.drew2 = take(s, ev.victim, DRAW[face.value]).length;
        step = 2;
      }
    }
    endTurn(s, step);
    return ev;
  }

  // CPU のだれが「嘘！」と言うか。伏せたカードは見ない。言わなければ null
  function cpuChallenge(s) {
    const { player: p, face } = s.claim;
    const cpus = [...Array(s.n).keys()].filter(i => i !== 0 && i !== p);
    if (!cpus.length) return null;
    // 宣言されたカードを全部自分で持っていれば、嘘だと分かる
    const copies = face.color === null ? 4 : face.value === '0' ? 1 : 2;
    const sure = cpus.find(i => s.hands[i].filter(c => same(c, face)).length >= copies);
    if (sure !== undefined) return sure;
    // 人数が多くても言われすぎないように、「だれかが言う確率」で決める
    const victim = DRAW[face.value] ? nextOf(s, p) : -1;
    let chance = 0.15;
    if (!s.hands[p].length) chance = 0.6;
    else if (s.hands[p].length <= 2) chance += 0.15;
    if (face.color === null || !/^\d$/.test(face.value)) chance += 0.1;
    if (cpus.includes(victim)) chance += 0.15;
    if (s.rng() >= chance) return null;
    return cpus.includes(victim) && s.rng() < 0.6 ? victim : cpus[Math.floor(s.rng() * cpus.length)];
  }

  function cpuLie(s) {
    const p = s.turn;
    const hand = s.hands[p];
    const list = playable(s);
    const faces = claimable(s);
    const held = color => hand.filter(c => c.color === color).length;
    const pick = a => a[Math.floor(s.rng() * a.length)];
    const honest = list.filter(c => faces.some(f => same(f, c)));
    // 正直に出せても、ときどきは嘘をつく
    const tell = honest.length && s.rng() < 0.85;
    if (!tell && !honest.length && s.rng() >= 0.6 && (s.deck.length || s.discard.length > 1 || s.drawnId !== null)) {
      return { type: s.drawnId === null ? 'draw' : 'pass' };
    }
    let card;
    let face;
    if (tell) {
      card = honest.slice().sort((a, b) => held(b.color) - held(a.color))[0];
      face = card;
    } else {
      // 嘘のときは、点数の高いカードを捨てて、ばれにくい数字を言うことが多い
      card = list.slice().sort((a, b) => points([b]) - points([a]))[0];
      const lies = faces.filter(f => !same(f, card));
      const numbers = lies.filter(f => /^\d$/.test(f.value) && f.color === s.color);
      face = numbers.length && s.rng() < 0.8 ? pick(numbers) : pick(lies);
    }
    const color = COLORS.slice().sort((a, b) => held(b) - held(a))[0];
    const others = [...Array(s.n).keys()].filter(i => i !== p);
    const target = others.reduce((a, b) => (s.hands[b].length < s.hands[a].length ? b : a));
    return { type: 'claim', id: card.id, face: { color: face.color, value: face.value }, color, target, called: true };
  }

  function cpuMove(s) {
    if (s.lie) return cpuLie(s);
    const p = s.turn;
    const hand = s.hands[p];
    const list = playable(s);
    if (!list.length) return { type: s.drawnId === null ? 'draw' : 'pass' };
    if (s.pile) {
      const card = list.find(c => c.color !== null) || list[0];
      return { type: 'play', id: card.id, called: true };
    }
    const count = c => hand.filter(x => x.color === c).length;
    const mate = partner(s, p);
    const others = [...Array(s.n).keys()].filter(i => i !== p && i !== mate);
    const fewest = others.reduce((a, b) => (s.hands[b].length < s.hands[a].length ? b : a));
    const mateNext = nextOf(s, p) === mate;
    const danger = !mateNext && s.hands[nextOf(s, p)].length <= 2;
    const score = c => {
      const n = 1 + sameNumber(hand, c).length;
      const left = hand.length - n;
      let v = count(c.color) + (n - 1) * 4 + s.rng() * 2;
      if (c.value === 'm2') v += 8;
      // 次が相方なら、引かせたり休ませたりしない
      if (mateNext && ['d2', 'w4', 'skip'].includes(c.value)) v -= 12;
      if (c.value === 'spread') v += 6;
      if (c.color === null) v = danger ? 8 : -5;
      if (c.value === 'hunt') v += 3;
      if (c.value === 'f4' || c.value === 'fplay') v += 5;
      else if (danger && ['d2', 'd5', 'all', 'skip', 'rev'].includes(c.value)) v += 8;
      // 手札が増える交換・回しはさける
      if (s.swap7 && c.value === '7' && left > 0) v += (left - s.hands[fewest].length) * 2;
      if (s.rotate0 && c.value === '0' && left > 0) v += (left - s.hands[nextOf(s, p, -1)].length) * 2;
      return v;
    };
    const card = list.map(c => [score(c), c]).sort((a, b) => b[0] - a[0])[0][1];
    // 場の色は最後に重ねたカードで決まるので、手札に多い色を上にする
    const same = sameNumber(hand, card);
    const rest = hand.filter(c => c !== card && !same.includes(c));
    const held = c => rest.filter(x => x.color === c.color).length;
    const extra = same.sort((a, b) => held(a) - held(b)).map(c => c.id);
    // 色をえらぶときは、相方の手札も見る
    const weight = color => rest.filter(c => c.color === color).length
      + (mate < 0 ? 0 : s.hands[mate].filter(c => c.color === color).length / 2);
    const color = s.colors.slice().sort((a, b) => weight(b) - weight(a))[0];
    const few = others.slice().sort((a, b) => s.hands[a].length - s.hands[b].length);
    const link = [few[0], few.length > 1 ? few[1] : p];
    // −2 で捨てるのは、点数の高いカードから
    const discard = card.value === 'm2'
      ? rest.slice().sort((a, b) => points([b]) - points([a])).slice(0, 2).map(c => c.id) : [];
    // フレンド+4 は、残りがいちばん少ないペアをねらう
    let pair;
    if (s.friend) {
      const half = s.n / 2;
      const size = i => s.hands[i].length + s.hands[i + half].length;
      pair = [...Array(half).keys()].filter(i => i !== p % half).sort((a, b) => size(a) - size(b))[0];
    }
    return { type: 'play', id: card.id, extra, color, target: fewest, link, discard, pair, called: true };
  }

  const api = { COLORS, DARK, makeDeck, createGame, canPlay, playable, play, draw, pass, points, cpuMove, top, nextOf, sameNumber, resolvePoint, partner, claimable, claim, judge, cpuChallenge };
  if (typeof module !== 'undefined') module.exports = api;
  else root.LastOne = api;
})(this);
