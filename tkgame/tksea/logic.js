// いかだ生活のルール。画面は使わないので Node で確認できる（座標は 720×720 の海の中）
(function (root) {
  const SIZE = 720, SIDE = 7, TILE = SIZE / SIDE, MERGE = 9, MAX_NETS = 3, HOME_LEVEL = 4, // level 4 は、画面の Lv5
   
    TIRE = 0.5, NIGHT_TIRE = 1.5, SLEEP_HEAL = 5, DAY = 40, GOAL = 10; // 体力は1秒に TIRE へる（夜は1.5倍）。ベッドで寝ると SLEEP_HEAL ふえる
  const SAFE = 90; // はじめの90秒は、おなかと水分がへらず、サメも来ない
  const COOKED_LIFE = 60;  // 焼き魚は1分でくさる
  const SMOKE_TIME = 90;   // 燻製ができるまで（食べられない）
  const SMOKED_LIFE = 300; // できた燻製は5分食べられる
  const ITEM = { wood: '木', leaf: '葉っぱ', plastic: 'プラ', barrel: 'たる', person: '漂流者' };
  const COSTS = {
    expand: { wood: 4, leaf: 2, plastic: 1 },
    net: { wood: 3, leaf: 5, plastic: 1 },
    purifier: { wood: 6, plastic: 5 },
    grill: { wood: 6, plastic: 4 },
    smoker: { wood: 9, leaf: 6, plastic: 2 },
    spear: [{ wood: 6, plastic: 5 }, { wood: 12, plastic: 9 }],
    rod: [{ wood: 5, leaf: 6 }, { wood: 9, leaf: 12 }],
    cook: { wood: 1 },
    smoke: { wood: 2, leaf: 1 },
    bed: { leaf: 15 },
    house: { wood: 10, leaf: 8, plastic: 6 },
    home: { wood: 20, leaf: 16, plastic: 12 },
  };
  // 銛の強さごとの、サメを追い払うのに必要な回数と、竿の強さごとの「！」の長さ
  const SHARK_HITS = [4, 2, 1];
  const BITE_TIME = [0.9, 1.3, 1.8];

  // 海は 7×7 のマス。まん中の (0, 0) が最初のいかだで、外がわへ広げる
  const SPOTS = [];
  for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) SPOTS.push({ x, y });
  const dist = s => Math.max(Math.abs(s.x), Math.abs(s.y)) * 100 + Math.hypot(s.x, s.y);
  SPOTS.sort((a, b) => dist(a) - dist(b));
  const center = t => ({ x: SIZE / 2 + t.x * TILE, y: SIZE / 2 + t.y * TILE });

  const fresh = () => ({
    time: 0, hp: 100, food: 80, water: 80, over: null,
    bag: { wood: 0, leaf: 0, plastic: 0, raw: 0, bottle: 0 },
    meals: [], // 焼き魚と燻製。wait は食べられるまで、left はくさるまでの秒
    nets: [],
    tiles: [{ ...SPOTS[0] }], level: 0, // level は、3×3 を1マスにまとめた回数
    purifier: false, grill: false, smoker: false, bed: false, sleeping: false, spear: 0, rod: 0,
    drips: 0, items: [], spawnIn: 0, people: 0, rescueIn: 5, house: false, home: false, hook: null, fishing: null,
    shark: null, sharkIn: SAFE,
  });

  const day = s => Math.floor(s.time / DAY) + 1;
  const isNight = s => (s.time % DAY) / DAY > 0.75; // 1日の終わりの4分の1が夜
  const canPay = (s, cost) => Object.entries(cost).every(([k, n]) => s.bag[k] >= n);
  const pay = (s, cost) => { for (const [k, n] of Object.entries(cost)) s.bag[k] -= n; };

  const ready = s => s.meals.filter(m => m.wait <= 0);

  // 作るもの・ふやすもの。次の値段（もう作れないときは null）
  function cost(s, what) {
    // 漂流部屋の次は、同じボタンで漂流家
    if (what === 'house' && s.house) return s.home ? null : COSTS.home;
    if (what === 'net' && s.nets.length >= MAX_NETS) return null;
    if (['expand', 'net', 'cook', 'smoke'].includes(what)) return COSTS[what];
    if (['purifier', 'grill', 'smoker', 'bed', 'house'].includes(what)) return s[what] ? null : COSTS[what];
    return COSTS[what][s[what]] || null;
  }

  // 漂流部屋にするには、材料のほかに、Lv2・浄水器・グリル・燻製機がいる
  const ready4house = s => s.level > 0 && s.purifier && s.grill && s.smoker;

  // 漂流家にするには、Lv5 の漂流部屋がいる
  const ready4home = s => s.house && s.level >= HOME_LEVEL;

  function build(s, what) {
    if (what === 'house' && !(s.house ? ready4home(s) : ready4house(s))) return false;
    const c = cost(s, what);
    if (['net', 'cook', 'smoke'].includes(what) || s.over || !c || !canPay(s, c)) return false; // 網は placeNet で置く
    pay(s, c);
    if (what === 'expand') {
      const spot = SPOTS.find(p => !s.tiles.some(t => t.x === p.x && t.y === p.y));
      s.tiles.push({ ...spot });
      // 3×3 になったら、まとめて まん中の1マスにする（ねらっていたサメは、いなくなる）
      if (s.tiles.length === MERGE) { s.level++; s.tiles = [{ ...SPOTS[0] }]; s.shark = null; }
    } else if (what === 'house' && s.house) s.home = true;
    else if (['purifier', 'grill', 'smoker', 'bed', 'house'].includes(what)) s[what] = true;
    else s[what]++;
    return true;
  }

  // 網を置けるのは、まん中の 3×3（いかだが広がる場所）より外がわの、空いているマス
  const freeCell = (s, x, y) => Math.max(Math.abs(x), Math.abs(y)) >= 2 && Math.max(Math.abs(x), Math.abs(y)) <= 3
    && !s.nets.some(n => n.x === x && n.y === y);
  const canNet = (s, x, y) => s.nets.length < MAX_NETS && freeCell(s, x, y);
  // 海の座標が、どのマスか（まん中が 0, 0）
  const cell = v => Math.floor(v / TILE) - 3;

  // 海の (px, py) のマスに網を置く
  function placeNet(s, px, py) {
    const x = cell(px), y = cell(py);
    if (s.over || !canNet(s, x, y) || !canPay(s, COSTS.net)) return false;
    pay(s, COSTS.net);
    s.nets.push({ x, y });
    return true;
  }

  // 海の (px, py) にある網（なければ undefined）
  const netAt = (s, px, py) => s.nets.find(n => n.x === cell(px) && n.y === cell(py));

  // 網を (px, py) のマスへ移す。材料はいらない
  function moveNet(s, net, px, py) {
    const x = cell(px), y = cell(py);
    if (s.over || !s.nets.includes(net) || !freeCell(s, x, y)) return false;
    net.x = x;
    net.y = y;
    return true;
  }

  // ベッドで寝る・起きる。寝ている間は、物を拾うことと釣りはできない
  function sleep(s) {
    if (s.over || !s.bed) return false;
    s.sleeping = !s.sleeping;
    if (s.sleeping) s.fishing = null;
    return true;
  }

  // 乗せられる人数。Lv2 から、自分のほかに1マス1人。まとめたマスには、前に乗っていた8人がそのまま乗れる
  const room = s => s.level ? s.tiles.length - 1 + (s.level - 1) * (MERGE - 1) : 0;

  function use(s, what) {
    if (s.over) return false;
    const b = s.bag;
    if (what === 'drink' && b.bottle > 0) { b.bottle--; s.water = Math.min(100, s.water + 40); return true; }
    if (what === 'eat') {
      // 早くくさる物から食べる
      const meal = ready(s).sort((x, y) => x.left - y.left)[0];
      if (!meal) return false;
      s.meals.splice(s.meals.indexOf(meal), 1);
      s.food = Math.min(100, s.food + 45);
      return true;
    }
    const tool = { cook: s.grill, smoke: s.smoker }[what];
    if (tool && b.raw > 0 && canPay(s, COSTS[what])) {
      b.raw--;
      pay(s, COSTS[what]);
      s.meals.push(what === 'cook'
        ? { smoked: false, wait: 0, left: COOKED_LIFE }
        : { smoked: true, wait: SMOKE_TIME, left: SMOKED_LIFE });
      return true;
    }
    return false;
  }

  // 海の (x, y) をおしたとき。サメ → 流れてくる物、の順に調べる
  function tap(s, x, y) {
    if (s.over) return null;
    const sh = s.shark;
    if (sh && Math.hypot(sh.x - x, sh.y - y) < 60) {
      sh.hits++;
      if (sh.hits < SHARK_HITS[s.spear]) return 'poke';
      s.shark = null;
      return 'repel';
    }
    if (s.hook || s.sleeping) return null;
    let best = null, bd = 50;
    for (const it of s.items) {
      const d = Math.hypot(it.x - x, it.y - y);
      if (d < bd) { best = it; bd = d; }
    }
    if (!best) return null;
    if (best.kind === 'person' && s.people >= room(s)) return 'full';
    s.hook = { item: best, x: best.x, y: best.y };
    s.items.splice(s.items.indexOf(best), 1);
    return 'hook';
  }

  // 釣り。もう一度おすと引き上げる。「！」のときなら魚がとれる
  function fish(s, rng) {
    if (s.over || s.sleeping) return null;
    if (!s.fishing) { s.fishing = { wait: 2 + rng() * 3, bite: 0 }; return 'cast'; }
    const got = s.fishing.bite > 0;
    s.fishing = null;
    if (got) s.bag.raw++;
    return got ? 'catch' : 'empty';
  }

  function open(s, kind, rng) {
    if (kind === 'person') { s.people++; return; }
    if (kind !== 'barrel') { s.bag[kind]++; return; }
    for (let i = 0; i < 3; i++) s.bag[['wood', 'leaf', 'plastic'][Math.floor(rng() * 3)]]++;
    s.bag.raw++; // 水は、浄水器でしか手に入らない
  }

  // dt 秒すすめて、起きたことの一覧を返す
  function tick(s, dt, rng) {
    const events = [];
    if (s.over) return events;
    const before = day(s);
    s.time += dt;
    if (day(s) > before) {
      if (day(s) > GOAL) { s.over = 'win'; return ['win']; }
      events.push('day');
    }

    for (const m of s.meals) {
      if (m.wait > 0) { m.wait -= dt; if (m.wait <= 0) events.push('smoked'); }
      else m.left -= dt;
    }
    const good = s.meals.filter(m => m.left > 0);
    if (good.length < s.meals.length) events.push('rotten');
    s.meals = good;

    // グリルを作るまでおなかは、浄水器を作るまで水分は、へらない
    if (s.time > SAFE) {
      if (s.grill) s.food = Math.max(0, s.food - 0.9 * dt);
      if (s.purifier) s.water = Math.max(0, s.water - 1.1 * dt);
    }
    const hurt = (s.food <= 0 ? 4 : 0) + (s.water <= 0 ? 5 : 0);
    // 体力は、寝ていなければ、どんどんへる
    const tire = s.time > SAFE ? TIRE * (isNight(s) ? NIGHT_TIRE : 1) : 0;
    const change = (s.sleeping ? SLEEP_HEAL : -tire) - hurt;
    s.hp = Math.max(0, Math.min(100, s.hp + change * dt));

    if (s.purifier && s.bag.bottle < 3) {
      s.drips += dt;
      if (s.drips >= 18) { s.drips = 0; s.bag.bottle++; events.push('bottle'); }
    }

    s.spawnIn -= dt;
    if (s.spawnIn <= 0) {
      s.spawnIn = 1.1 + rng() * 0.9;
      const r = rng();
      const kind = r < 0.4 ? 'wood' : r < 0.65 ? 'leaf' : r < 0.93 ? 'plastic' : 'barrel';
      s.items.push({ kind, x: -30, y: 60 + rng() * (SIZE - 120), v: 45 + rng() * 30 });
    }
    for (const it of s.items) it.x += it.v * dt;
    // 網に当たった物は、勝手に回収する
    s.items = s.items.filter(it => {
      if (it.kind === 'person' || !s.nets.some(n => n.x === cell(it.x) && n.y === cell(it.y))) return true;
      open(s, it.kind, rng);
      events.push(`got:${it.kind}`);
      return false;
    });
    s.items = s.items.filter(it => it.x < SIZE + 30);

    // Lv2 から、人が流れてくる
    if (s.level) {
      s.rescueIn -= dt;
      if (s.rescueIn <= 0) {
        s.rescueIn = 12 + rng() * 8;
        s.items.push({ kind: 'person', x: -30, y: 60 + rng() * (SIZE - 120), v: 35 });
      }
    }

    if (s.hook) {
      const h = s.hook, dx = SIZE / 2 - h.x, dy = SIZE / 2 - h.y, d = Math.hypot(dx, dy), step = 420 * dt;
      if (d <= step + 20) { open(s, h.item.kind, rng); events.push(`got:${h.item.kind}`); s.hook = null; }
      else { h.x += dx / d * step; h.y += dy / d * step; }
    }

    const f = s.fishing;
    if (f) {
      if (f.wait > 0) {
        f.wait -= dt;
        if (f.wait <= 0) { f.bite = BITE_TIME[s.rod]; events.push('bite'); }
      } else {
        f.bite -= dt;
        if (f.bite <= 0) { s.fishing = null; events.push('escape'); }
      }
    }

    if (!s.shark) {
      s.sharkIn -= dt;
      if (s.sharkIn <= 0) {
        // いちばん外がわのマスをねらう
        const tile = s.tiles[s.tiles.length - 1];
        const c = center(tile), a = Math.atan2(tile.y, tile.x);
        const inside = v => Math.max(60, Math.min(SIZE - 60, v)); // 画面の外に出ないようにする
        s.shark = { tile, hits: 0, left: 6, x: inside(c.x + Math.cos(a) * 80), y: inside(c.y + Math.sin(a) * 80) };
        s.sharkIn = Math.max(16, 34 - day(s) * 1.8) + rng() * 8;
        events.push('shark');
      }
    } else {
      s.shark.left -= dt;
      if (s.shark.left <= 0) {
        if (s.tiles.length === 1 && s.level > 0) {
          // まとめた1マスは、もとの大きさにもどって、その中の1マスがなくなる
          s.level--;
          s.tiles = SPOTS.slice(0, MERGE - 1).map(p => ({ ...p }));
          events.push('split');
        } else {
          s.tiles.splice(s.tiles.indexOf(s.shark.tile), 1);
          events.push('bitten');
        }
        s.shark = null;
        if (!s.tiles.length) s.over = 'sunk';
      }
    }

    // いかだが小さくなって乗れなくなった人は、海に落ちる（また助けられる）
    while (s.people > room(s)) {
      s.people--;
      s.items.push({ kind: 'person', x: 40, y: 60 + rng() * (SIZE - 120), v: 35 });
      events.push('fell');
    }

    if (s.hp <= 0) s.over = s.water <= 0 ? 'thirst' : s.food <= 0 ? 'hunger' : 'tired';
    if (s.over) events.push('lose');
    return events;
  }

  const api = { ready4home, ready4house, room, isNight, sleep, freeCell, netAt, moveNet, MAX_NETS, canNet, placeNet, COOKED_LIFE, SMOKE_TIME, SMOKED_LIFE, ready, SAFE, SIZE, SIDE, TILE, DAY, GOAL, ITEM, SHARK_HITS, center, fresh, day, cost, canPay, build, use, tap, fish, tick };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Sea = api;
})(this);
