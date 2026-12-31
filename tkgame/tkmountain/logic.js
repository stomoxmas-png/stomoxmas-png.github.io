// 山の生活のルール。画面は使わないので Node で確認できる（座標はマス。0〜6 の 7×7）
(function (root) {
  const SIDE = 7, DAY = 40, SAFE = 90, SPEED = 3; // SAFE 秒までは、寒くならず、おなかもへらず、熊も来ない
  const HOME = { x: 3, y: 3 };
  const MAX_MATES = 2;  // 仲間は2人まで。速さも食べる量・飲む量も、自分の半分
  const FISH_TIME = 4;  // 仲間が1匹釣る手間（速さは半分なので、8秒かかる）
  const COOKED_LIFE = 60;  // 焼いた肉や魚は1分でくさる
  const SMOKE_TIME = 90;   // 燻製ができるまで（食べられない）
  const SMOKED_LIFE = 300; // できた燻製は5分食べられる
  const POND = { x: 1, y: 5 }; // 池。どの高さにもある
  const BITE_TIME = 1.2;       // 「！」が出ている秒
  const DRIP = 18, MAX_BOTTLE = 3; // 浄水器は18秒で水が1つ。3つまで
  const atPond = s => s.me.x === POND.x && s.me.y === POND.y;
  const MOVE_HP = 10; // となりの高さへ移るのにへる体力
  // 標高。cold は1秒にへる あたたかさ（夜は1.5倍）、bear は熊が出る間かくの秒
  const ALTS = [
    { name: '低い', icon: '🌳', cold: 0, bear: 18 },
    { name: '中くらい', icon: '⛰️', cold: 0.8, bear: 35 },
    { name: '高い', icon: '🏔️', cold: 2, bear: 80 },
  ];
  const ITEM = { wood: '木', stone: '石', meat: '生肉', fish: '魚' };
  const COSTS = {
    fire: { wood: 2 },
    cook: { wood: 1, meat: 1 },
    cookfish: { wood: 1, fish: 1 },
    smoker: { wood: 9, stone: 4 },
    purifier: { wood: 6, stone: 5 },
    mate: { cooked: 2 },
    smoke: { wood: 2 }, // ほかに、生肉か生魚が1つ
    tent: { wood: 10 },
    axe: { wood: 6, stone: 6 },
    spear: { wood: 8, stone: 5 },
  };
  const WORK = { tree: 2, rock: 2.5, rabbit: 0.5 };

  const fresh = () => ({
    time: 0, hp: 100, food: 80, water: 80, warm: 100, over: null, alt: 1, // 最初は中くらい
    fires: [0, 60, 0], // 高さごとの、たき火の残り秒
    things: [[], [], []],
    bag: { wood: 0, stone: 0, meat: 0, fish: 0, bottle: 0 }, fishing: null, purifier: false, drips: 0, mates: [],
    meals: [], smoker: false, // meals は焼いた物と燻製。wait は食べられるまで、left はくさるまでの秒
    tent: false, axe: false, spear: false,
    me: { ...HOME }, goal: null, work: 0, spawnIn: 0, bear: null, bearIn: ALTS[1].bear,
  });
  const restore = saved => {
    const s = fresh();
    Object.assign(s, saved, { bag: { ...s.bag, ...saved.bag } });
    // 前の保存にあった焼いた物の数は、meals に移す
    for (let i = 0; i < (s.bag.cooked || 0); i++) s.meals.push({ smoked: false, wait: 0, left: COOKED_LIFE });
    delete s.bag.cooked;
    return s;
  };
  const ready = s => s.meals.filter(m => m.wait <= 0);
  // 燻製にする材料。肉があれば肉、なければ魚
  const rawFood = s => (s.bag.meat ? 'meat' : s.bag.fish ? 'fish' : null);

  const day = s => Math.floor(s.time / DAY) + 1;
  const isNight = s => (s.time % DAY) / DAY > 0.6;
  // cooked は、食べられる焼いた物と燻製の数
  const canPay = (s, c) => Object.entries(c).every(([k, n]) => (k === 'cooked' ? ready(s).length : s.bag[k]) >= n);
  // 早くくさる物を1つ使う（なければ false）
  function takeMeal(s) {
    const meal = ready(s).sort((a, b) => a.left - b.left)[0];
    if (meal) s.meals.splice(s.meals.indexOf(meal), 1);
    return !!meal;
  }
  const cost = (s, what) => {
    if (what === 'mate') return s.mates.length < MAX_MATES ? COSTS.mate : null;
    return ['tent', 'axe', 'spear', 'smoker', 'purifier'].includes(what) && s[what] ? null : COSTS[what];
  };

  function build(s, what) {
    const c = cost(s, what);
    if (s.over || !c || !canPay(s, c) || (what.startsWith('cook') && s.fires[s.alt] <= 0)) return false;
    if (what === 'smoke' && !(s.smoker && rawFood(s))) return false;
    for (const [k, n] of Object.entries(c)) {
      if (k === 'cooked') for (let i = 0; i < n; i++) takeMeal(s);
      else s.bag[k] -= n;
    }
    if (what === 'fire') s.fires[s.alt] = Math.min(120, s.fires[s.alt] + 30);
    else if (what === 'mate') s.mates.push({ ...HOME, goal: null, work: 0, food: 40, water: 40, stop: false, fish: false });
    else if (what.startsWith('cook')) s.meals.push({ smoked: false, wait: 0, left: COOKED_LIFE });
    else if (what === 'smoke') {
      s.bag[rawFood(s)]--;
      s.meals.push({ smoked: true, wait: SMOKE_TIME, left: SMOKED_LIFE });
    }
    else s[what] = true;
    return true;
  }

  function eat(s) {
    // 早くくさる物から食べる
    if (s.over || !takeMeal(s)) return false;
    s.food = Math.min(100, s.food + 40);
    return true;
  }

  function drink(s) {
    if (s.over || !s.bag.bottle) return false;
    s.bag.bottle--;
    s.water = Math.min(100, s.water + 40);
    return true;
  }

  // 高さを移る（1段ずつ）。体力がたりないと移れない。熊からは、にげられる
  function move(s, alt) {
    if (s.over || !ALTS[alt] || Math.abs(alt - s.alt) !== 1 || s.hp <= MOVE_HP) return false;
    s.hp -= MOVE_HP;
    s.alt = alt;
    s.me = { ...HOME };
    s.goal = s.bear = s.fishing = null;
    // 仲間もいっしょに移る
    for (const m of s.mates) Object.assign(m, HOME, { goal: null, work: 0 });
    s.work = 0;
    s.bearIn = ALTS[alt].bear;
    return true;
  }

  function tap(s, x, y) {
    if (s.over || x < 0 || y < 0 || x >= SIDE || y >= SIDE) return null;
    const b = s.bear;
    if (b && b.x === x && b.y === y) {
      if (++b.hits < (s.spear ? 2 : 4)) return 'poke';
      s.bear = null;
      return 'repel';
    }
    // 釣っている池をもう一度おすと、引き上げる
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

  const thingAt = (s, p) => p && s.things[s.alt].find(o => o.x === p.x && o.y === p.y);
  const isPond = p => p.x === POND.x && p.y === POND.y;
  // 物をとるのに必要な時間（斧があると、うさぎ以外は半分）
  const need = (s, t) => WORK[t.kind] / (s.axe && t.kind !== 'rabbit' ? 2 : 1);

  // 物をとる時間をすすめる。とれたら、その名前を返す
  function harvest(s, who, t, dt, speed) {
    who.work += dt * speed;
    if (who.work < need(s, t)) return null;
    const got = { tree: 'wood', rock: 'stone', rabbit: 'meat' }[t.kind];
    s.bag[got] += t.kind === 'rabbit' ? 1 : 3;
    s.things[s.alt].splice(s.things[s.alt].indexOf(t), 1);
    who.work = 0;
    return got;
  }

  // メーター用。取っている途中なら { done: 0〜1, left: あと何秒 }、そうでなければ null
  function progress(s, who) {
    const me = who === s;
    const pos = me ? s.me : who;
    if (!who.goal || who.stop || pos.x !== who.goal.x || pos.y !== who.goal.y) return null;
    const t = thingAt(s, who.goal);
    const fishing = !me && isPond(who.goal); // 仲間の釣り
    if (!t && !fishing) return null;
    const total = fishing ? FISH_TIME : need(s, t);
    return { done: Math.min(1, who.work / total), left: Math.max(0, (total - who.work) / (me ? 1 : 0.5)) };
  }

  // 仲間は、物を1回とったら次は釣り、と交互に働く。食べ物（浄水器を作ったあとは水も）がないと手を止める
  function work(s, m, dt, events) {
    if (s.time > SAFE) {
      m.food = Math.max(0, m.food - 0.3 * dt);
      if (s.purifier) m.water = Math.max(0, m.water - 0.4 * dt);
    }
    if (m.food <= 0 && takeMeal(s)) m.food = 40;
    if (m.water <= 0 && s.bag.bottle > 0) { s.bag.bottle--; m.water = 40; }
    if (m.food <= 0 || m.water <= 0) {
      if (!m.stop) events.push('mateHungry');
      m.stop = true;
      return;
    }
    m.stop = false;
    let t = null;
    if (!m.fish) {
      t = thingAt(s, m.goal);
      if (!t) {
        const taken = o => [s.goal, ...s.mates.map(n => n.goal)].some(g => g && g.x === o.x && g.y === o.y);
        t = s.things[s.alt].filter(o => !taken(o)).sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y))[0];
        if (t) { m.goal = { x: t.x, y: t.y }; m.work = 0; }
        else m.fish = true; // とる物がないときは釣る
      }
    }
    if (m.fish && !(m.goal && isPond(m.goal))) { m.goal = { ...POND }; m.work = 0; }
    if (!walk(m, m.goal, SPEED / 2 * dt)) return;
    if (m.fish) {
      m.work += dt * 0.5;
      if (m.work < FISH_TIME) return;
      s.bag.fish++;
      m.work = 0;
      m.goal = null;
      m.fish = false;
      events.push('mate:fish');
      return;
    }
    const got = harvest(s, m, t, dt, 0.5);
    if (got) { m.goal = null; m.fish = true; events.push(`mate:${got}`); }
  }

  function tick(s, dt, rng) {
    const events = [];
    if (s.over) return events;
    const before = day(s);
    s.time += dt;
    if (day(s) > before) events.push('day');
    const things = s.things[s.alt];

    for (const m of s.meals) {
      if (m.wait > 0) { m.wait -= dt; if (m.wait <= 0) events.push('smoked'); }
      else m.left -= dt;
    }
    const good = s.meals.filter(m => m.left > 0);
    if (good.length < s.meals.length) events.push('rotten');
    s.meals = good;

    s.spawnIn -= dt;
    if (s.spawnIn <= 0) {
      s.spawnIn = 2;
      const x = Math.floor(rng() * SIDE), y = Math.floor(rng() * SIDE), r = rng();
      if (things.length < 10 && !(x === HOME.x && y === HOME.y) && !(x === POND.x && y === POND.y) && !things.some(t => t.x === x && t.y === y)) {
        things.push({ x, y, kind: r < 0.55 ? 'tree' : r < 0.8 ? 'rock' : 'rabbit' });
      }
    }

    if (s.goal) {
      const dx = s.goal.x - s.me.x, dy = s.goal.y - s.me.y, d = Math.hypot(dx, dy), step = SPEED * dt;
      if (d > step) { s.me.x += dx / d * step; s.me.y += dy / d * step; }
      else {
        s.me = { ...s.goal };
        const t = things.find(o => o.x === s.goal.x && o.y === s.goal.y);
        if (atPond(s)) {
          const f = s.fishing;
          if (!f) s.fishing = { wait: 2 + rng() * 3, bite: 0 };
          else if (f.wait > 0) {
            f.wait -= dt;
            if (f.wait <= 0) { f.bite = BITE_TIME; events.push('bite'); }
          } else if ((f.bite -= dt) <= 0) { s.fishing = null; events.push('escape'); }
        } else if (!t) s.goal = null;
        else {
          const got = harvest(s, s, t, dt, 1); // 自分の手間は s.work
          if (got) { s.goal = null; events.push(`got:${got}`); }
        }
      }
    }
    for (const m of s.mates) work(s, m, dt, events);

    const was = s.fires[s.alt];
    s.fires = s.fires.map(f => Math.max(0, f - dt));
    if (was > 0 && s.fires[s.alt] === 0) events.push('fireOut');

    if (s.time > SAFE) {
      s.food = Math.max(0, s.food - 0.6 * dt);
      if (s.purifier) s.water = Math.max(0, s.water - 0.8 * dt); // 浄水器を作るまで、へらない
      // 火のまわり1マスはあたたまる。寒くない高さでは、火がなくても少しずつあたたまる
      const near = s.fires[s.alt] > 0 && Math.max(Math.abs(s.me.x - HOME.x), Math.abs(s.me.y - HOME.y)) <= 1;
      const cold = ALTS[s.alt].cold * (isNight(s) ? 1.5 : 1) * (s.tent ? 0.7 : 1);
      s.warm = Math.max(0, Math.min(100, s.warm + (near ? 6 : cold ? -cold : 2) * dt));
    }
    if (s.purifier && s.bag.bottle < MAX_BOTTLE && (s.drips += dt) >= DRIP) {
      s.drips = 0;
      s.bag.bottle++;
      events.push('bottle');
    }
    const hurt = (s.food <= 0 ? 3 : 0) + (s.water <= 0 ? 4 : 0) + (s.warm <= 0 ? 6 : 0);
    s.hp = Math.max(0, Math.min(100, s.hp + (hurt ? -hurt : s.food > 40 && s.water > 40 && s.warm > 40 ? 1 : 0) * dt));

    if (!s.bear) {
      if (s.time > SAFE && (s.bearIn -= dt) <= 0) {
        s.bear = { x: rng() < 0.5 ? 0 : SIDE - 1, y: Math.floor(rng() * SIDE), hits: 0, left: 7 };
        s.bearIn = ALTS[s.alt].bear * (0.8 + rng() * 0.4);
        events.push('bear');
      }
    } else if ((s.bear.left -= dt) <= 0) {
      s.hp = Math.max(0, s.hp - 25);
      s.bear = null;
      events.push('bitten');
    }

    if (s.hp <= 0) { s.over = s.warm <= 0 ? 'cold' : s.water <= 0 ? 'thirst' : s.food <= 0 ? 'hunger' : 'bear'; events.push('lose'); }
    return events;
  }

  const api = { progress, MAX_MATES, drink, ready, rawFood, COOKED_LIFE, SMOKE_TIME, SMOKED_LIFE, POND, SIDE, DAY, SAFE, HOME, ALTS, MOVE_HP, ITEM, restore, fresh, day, isNight, cost, canPay, build, eat, move, tap, tick };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Mountain = api;
})(this);
