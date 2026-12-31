// 雪原生活のルール。画面は使わないので Node で確認できる（座標はマス。0〜6 の 7×7）
(function (root) {
  const SIDE = 7, DAY = 40, SAFE = 90, SPEED = 3; // SAFE 秒までは、寒くならず、おなかもへらず、オオカミも来ない
  const MAX_MATES = 2; // 仲間は2人まで。速さも食べる量も、自分の半分
  const HOME = { x: 3, y: 3 };
  const POND = { x: 0, y: 6 }; // 氷の穴。たき火が広がる 5×5 の外
  const BITE_TIME = 1.2;       // 「！」が出ている秒
  const FISH_TIME = 4;         // 仲間が1匹釣る手間（速さは半分なので、8秒かかる） // たき火のあるマス
  const COOKED_LIFE = 60;  // 焼き肉は1分でくさる
  const SMOKE_TIME = 90;   // 燻製ができるまで（食べられない）
  const SMOKED_LIFE = 300; // できた燻製は5分食べられる
  const MERGE = 25; // たき火が 5×5（25マス）になると Lv アップ
  // たき火が広がる順番（まん中から外へ）
  const SPOTS = [];
  for (let y = 1; y <= 5; y++) for (let x = 1; x <= 5; x++) SPOTS.push({ x, y });
  const far = p => Math.max(Math.abs(p.x - 3), Math.abs(p.y - 3)) * 100 + Math.hypot(p.x - 3, p.y - 3);
  SPOTS.sort((a, b) => far(a) - far(b));
  const fireCells = s => SPOTS.slice(0, s.cells);
  const isFire = (s, x, y) => fireCells(s).some(c => c.x === x && c.y === y);
  // あたたまれる場所。火のまわり1マス（Lv が上がるごとに、さらに1マス広く）
  const isWarm = (s, x, y) => s.fire > 0 && fireCells(s).some(c => Math.max(Math.abs(x - c.x), Math.abs(y - c.y)) <= 1 + s.level);
  const ITEM = { wood: '木', stone: '石', meat: '生肉', fish: '魚', cooked: '焼き肉' };
  const COSTS = {
    fire: { wood: 2 },
    cook: { wood: 1, meat: 1 },
    tent: { wood: 10 },
    cabin: { wood: 30, stone: 15 },
    axe: { wood: 6, stone: 6 },
    spear: { wood: 8, stone: 5 },
    mate: { cooked: 2 },
    grow: { wood: 15 },
    smoker: { wood: 9, stone: 4 },
    smoke: { wood: 2 }, // ほかに、生肉か生魚が1つ
    cookfish: { wood: 1, fish: 1 },
  };
  const WORK = { tree: 2, rock: 2.5, rabbit: 0.5 }; // とるのにかかる秒

  const fresh = () => ({
    time: 0, hp: 100, food: 80, warm: 100, fire: 60, over: null,
    bag: { wood: 0, stone: 0, meat: 0, fish: 0 }, fishing: null,
    meals: [], smoker: false, // meals は焼き肉と燻製。wait は食べられるまで、left はくさるまでの秒
    tent: false, cabin: false, axe: false, spear: false,
    me: { x: 3, y: 3 }, goal: null, work: 0, cells: 1, level: 0,
    things: [], mates: [], spawnIn: 0, wolf: null, wolfIn: SAFE,
  });
  // 前の保存にあった焼き肉の数は、meals に移す
  function restore(saved) {
    const s = fresh();
    Object.assign(s, saved, { bag: { ...s.bag, ...saved.bag } });
    for (let i = 0; i < (s.bag.cooked || 0); i++) s.meals.push({ smoked: false, wait: 0, left: COOKED_LIFE });
    delete s.bag.cooked;
    return s;
  }

  const day = s => Math.floor(s.time / DAY) + 1;
  const isNight = s => (s.time % DAY) / DAY > 0.6;
  const isBlizzard = s => s.time > SAFE && day(s) % 3 === 0; // 3日ごとに吹雪
  const ready = s => s.meals.filter(m => m.wait <= 0);
  // 燻製にする材料。肉があれば肉、なければ魚
  const rawFood = s => (s.bag.meat ? 'meat' : s.bag.fish ? 'fish' : null);
  // cooked は、食べられる焼き肉と燻製の数
  const canPay = (s, c) => Object.entries(c).every(([k, n]) => (k === 'cooked' ? ready(s).length : s.bag[k]) >= n);
  // 早くくさる物を1つ使う（なければ false）
  function takeMeal(s) {
    const meal = ready(s).sort((a, b) => a.left - b.left)[0];
    if (meal) s.meals.splice(s.meals.indexOf(meal), 1);
    return !!meal;
  }
  const cost = (s, what) => {
    if (what === 'mate') return s.mates.length < MAX_MATES ? COSTS.mate : null;
    return ['tent', 'cabin', 'axe', 'spear', 'smoker'].includes(what) && s[what] ? null : COSTS[what];
  };

  // たき火にくべる・肉を焼く・建てる・道具を作る
  function build(s, what) {
    const c = cost(s, what);
    if (s.over || !c || !canPay(s, c) || (what.startsWith('cook') && s.fire <= 0) || (what === 'smoke' && !(s.smoker && rawFood(s)))) return false;
    for (const [k, n] of Object.entries(c)) {
      if (k === 'cooked') for (let i = 0; i < n; i++) takeMeal(s);
      else s.bag[k] -= n;
    }
    if (what === 'fire') s.fire = Math.min(120, s.fire + 30);
    else if (what.startsWith('cook')) s.meals.push({ smoked: false, wait: 0, left: COOKED_LIFE });
    else if (what === 'smoke') {
      s.bag[rawFood(s)]--;
      s.meals.push({ smoked: true, wait: SMOKE_TIME, left: SMOKED_LIFE });
    }
    else if (what === 'grow') {
      // 5×5 になったら Lv アップして、まん中の1マスにまとまる
      if (++s.cells >= MERGE) { s.level++; s.cells = 1; }
      s.things = s.things.filter(t => !isFire(s, t.x, t.y));
    }
    else if (what === 'mate') s.mates.push({ x: HOME.x, y: HOME.y, goal: null, work: 0, food: 40, stop: false });
    else s[what] = true;
    return true;
  }

  function eat(s) {
    if (s.over || !takeMeal(s)) return false;
    s.food = Math.min(100, s.food + 40);
    return true;
  }

  // (x, y) のマスをおす。オオカミなら追い払う。ほかは、そこへ歩いて、物があればとる
  function tap(s, x, y) {
    if (s.over || x < 0 || y < 0 || x >= SIDE || y >= SIDE) return null;
    const w = s.wolf;
    if (w && w.x === x && w.y === y) {
      if (++w.hits < (s.spear ? 2 : 4)) return 'poke';
      s.wolf = null;
      return 'repel';
    }
    // 釣っている穴をもう一度おすと、引き上げる
    if (s.fishing && x === POND.x && y === POND.y) {
      const got = s.fishing.bite > 0;
      s.fishing = null;
      if (got) s.bag.fish++;
      return got ? 'catch' : 'empty';
    }
    s.fishing = null;
    s.goal = { x, y };
    s.work = 0;
    return 'walk';
  }

  // 歩く。着いたら true
  function walk(who, to, step) {
    const dx = to.x - who.x, dy = to.y - who.y, d = Math.hypot(dx, dy);
    if (d > step) { who.x += dx / d * step; who.y += dy / d * step; return false; }
    who.x = to.x;
    who.y = to.y;
    return true;
  }

  // 物をとるのに必要な時間（斧があると、うさぎ以外は半分）
  const need = (s, t) => WORK[t.kind] / (s.axe && t.kind !== 'rabbit' ? 2 : 1);

  // メーター用。物のマスで取っている途中なら { done: 0〜1, left: あと何秒 }、そうでなければ null
  function progress(s, who) {
    const me = who === s;
    const pos = me ? s.me : who;
    if (!who.goal || who.stop || pos.x !== who.goal.x || pos.y !== who.goal.y) return null;
    const t = thingAt(s, who.goal);
    const fishing = !me && who.goal.x === POND.x && who.goal.y === POND.y; // 仲間の釣り
    if (!t && !fishing) return null;
    const total = fishing ? FISH_TIME : need(s, t);
    const speed = me ? 1 : 0.5;
    return { done: Math.min(1, who.work / total), left: Math.max(0, (total - who.work) / speed) };
  }

  // 物をとる時間をすすめる。とれたら、その名前を返す
  function harvest(s, who, t, dt, speed) {
    who.work += dt * speed;
    if (who.work < need(s, t)) return null;
    const got = { tree: 'wood', rock: 'stone', rabbit: 'meat' }[t.kind];
    s.bag[got] += t.kind === 'rabbit' ? 1 : 3;
    s.things.splice(s.things.indexOf(t), 1);
    who.work = 0;
    return got;
  }

  const thingAt = (s, p) => p && s.things.find(o => o.x === p.x && o.y === p.y);

  // 仲間は、近い物から自分でとりに行く。焼き肉がないと、おなかがすいて手を止める
  function work(s, m, dt, events) {
    if (s.time > SAFE) m.food = Math.max(0, m.food - 0.3 * dt);
    if (m.food <= 0 && takeMeal(s)) m.food = 40;
    if (m.food <= 0) {
      if (!m.stop) events.push('mateHungry');
      m.stop = true;
      return;
    }
    m.stop = false;
    // 物を1回とったら、次は釣り。とる物がないときも釣る
    if (m.fish) return angle(s, m, dt, events);
    let t = thingAt(s, m.goal);
    if (!t) {
      const taken = o => [s.goal, ...s.mates.map(n => n.goal)].some(g => g && g.x === o.x && g.y === o.y);
      t = s.things.filter(o => !taken(o)).sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y))[0];
      m.goal = t ? { x: t.x, y: t.y } : null;
      m.work = 0;
      if (!t) { m.fish = true; return; }
    }
    if (!walk(m, m.goal, SPEED / 2 * dt)) return;
    const got = harvest(s, m, t, dt, 0.5);
    if (got) { m.goal = null; m.fish = true; events.push(`mate:${got}`); }
  }

  // 仲間の釣り
  function angle(s, m, dt, events) {
    if (!m.goal || m.goal.x !== POND.x || m.goal.y !== POND.y) { m.goal = { ...POND }; m.work = 0; }
    if (!walk(m, POND, SPEED / 2 * dt)) return;
    m.work += dt * 0.5;
    if (m.work < FISH_TIME) return;
    s.bag.fish++;
    m.work = 0;
    m.goal = null;
    m.fish = false;
    events.push('mate:fish');
  }

  function tick(s, dt, rng) {
    const events = [];
    if (s.over) return events;
    const before = day(s);
    s.time += dt;
    if (day(s) > before) events.push(isBlizzard(s) ? 'blizzard' : 'day');

    for (const m of s.meals) {
      if (m.wait > 0) { m.wait -= dt; if (m.wait <= 0) events.push('smoked'); }
      else m.left -= dt;
    }
    const good = s.meals.filter(m => m.left > 0);
    if (good.length < s.meals.length) events.push('rotten');
    s.meals = good;

    s.spawnIn -= dt;
    if (s.spawnIn <= 0 && s.things.length < 12) {
      s.spawnIn = 2;
      const x = Math.floor(rng() * SIDE), y = Math.floor(rng() * SIDE), r = rng();
      if (!isFire(s, x, y) && !(x === POND.x && y === POND.y) && !s.things.some(t => t.x === x && t.y === y)) {
        s.things.push({ x, y, kind: r < 0.55 ? 'tree' : r < 0.8 ? 'rock' : 'rabbit' });
      }
    }

    if (s.goal && walk(s.me, s.goal, SPEED * dt)) {
      const t = thingAt(s, s.goal);
      const got = t && harvest(s, s, t, dt, 1); // 自分の手間は s.work
      // 穴のそばにいる間は、糸をたらし続ける
      if (s.me.x === POND.x && s.me.y === POND.y) {
        const f = s.fishing;
        if (!f) s.fishing = { wait: 2 + rng() * 3, bite: 0 };
        else if (f.wait > 0) {
          f.wait -= dt;
          if (f.wait <= 0) { f.bite = BITE_TIME; events.push('bite'); }
        } else if ((f.bite -= dt) <= 0) { s.fishing = null; events.push('escape'); }
      }
      if (got) events.push(`got:${got}`);
      if ((!t && !(s.me.x === POND.x && s.me.y === POND.y)) || got) s.goal = null;
    }
    for (const m of s.mates) work(s, m, dt, events);

    const was = s.fire;
    s.fire = Math.max(0, s.fire - dt);
    if (was > 0 && s.fire === 0) events.push('fireOut');

    if (s.time > SAFE) {
      s.food = Math.max(0, s.food - 0.6 * dt);
      // 火のそば（まわり1マス）はあたたまる。はなれると、ひえる
      const near = isWarm(s, Math.round(s.me.x), Math.round(s.me.y));
      const cold = (isNight(s) ? 1.5 : 1) * (isBlizzard(s) ? 2 : 1) * (s.cabin ? 0.4 : s.tent ? 0.7 : 1);
      s.warm = Math.max(0, Math.min(100, s.warm + (near ? 6 : -1.2 * cold) * dt));
    }
    const hurt = (s.food <= 0 ? 3 : 0) + (s.warm <= 0 ? 6 : 0);
    s.hp = Math.max(0, Math.min(100, s.hp + (hurt ? -hurt : s.food > 40 && s.warm > 40 ? 1 : 0) * dt));

    // 夜はオオカミが来る
    if (!s.wolf) {
      s.wolfIn -= dt;
      if (s.wolfIn <= 0 && isNight(s)) {
        const edge = Math.floor(rng() * SIDE);
        s.wolf = { x: rng() < 0.5 ? 0 : SIDE - 1, y: edge, hits: 0, left: 7 };
        s.wolfIn = 25 + rng() * 10;
        events.push('wolf');
      }
    } else if ((s.wolf.left -= dt) <= 0) {
      s.hp = Math.max(0, s.hp - (s.cabin ? 12 : 30));
      s.wolf = null;
      events.push('bitten');
    }

    if (s.hp <= 0) { s.over = s.warm <= 0 ? 'cold' : s.food <= 0 ? 'hunger' : 'wolf'; events.push('lose'); }
    return events;
  }

  const api = { progress, POND, rawFood, COOKED_LIFE, SMOKE_TIME, SMOKED_LIFE, ready, MERGE, fireCells, isFire, isWarm, MAX_MATES, SIDE, DAY, SAFE, HOME, ITEM, restore, fresh, day, isNight, isBlizzard, cost, canPay, build, eat, tap, tick };
  if (typeof module !== 'undefined') module.exports = api;
  else root.White = api;
})(this);
