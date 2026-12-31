// TK工場のルール。画面は使わないので Node で確認できる
// 地図は 12×12。はじめは左上の 8×8 だけ使える。マス番号は y*12+x。向きは 0=上、1=右、2=下、3=左
(function (root) {
  const MAP = 12;
  const SIZES = [8, 10, 12];
  const EXPAND = [1500, 8000]; // 8→10、10→12 の値段
  const START = 300;
  const BELT_TIME = 0.8; // ベルトが1マス運ぶ秒
  const TOOLS = { belt: 5, miner: 30, furnace: 60, assembler: 200, seller: 20 };
  const ITEMS = {
    iron: { name: '鉄鉱石', price: 1 },
    copper: { name: '銅鉱石', price: 2 },
    ironPlate: { name: '鉄板', price: 5 },
    copperPlate: { name: '銅板', price: 8 },
    part: { name: '部品', price: 30 },
    robot: { name: 'ロボット', price: 90 },
  };
  const SMELT = { iron: 'ironPlate', copper: 'copperPlate' };
  // 組立機の作り方（2つの材料 → 1つ）
  const RECIPES = [['ironPlate', 'copperPlate', 'part'], ['part', 'ironPlate', 'robot']];
  const TIME = { miner: 2, furnace: 2, assembler: 3 };
  const UPGRADES = {
    miner: { name: '採掘を速く', cost: 300 },
    furnace: { name: '炉と組立を速く', cost: 500 },
    price: { name: '高く売る', cost: 800 },
  };
  const at = (x, y) => y * MAP + x;
  const DEPOSITS = {};
  for (const [x, y] of [[1, 1], [2, 1], [1, 2], [1, 5], [9, 2], [9, 3], [2, 9], [10, 10]]) DEPOSITS[at(x, y)] = 'iron';
  for (const [x, y] of [[5, 1], [6, 1], [6, 5], [8, 7], [3, 9], [11, 10]]) DEPOSITS[at(x, y)] = 'copper';

  const fresh = () => ({ money: START, total: 0, sold: {}, step: 0, cells: {}, levels: { miner: 0, furnace: 0, price: 0 } });
  const restore = saved => {
    const s = fresh();
    return Object.assign(s, saved, { levels: { ...s.levels, ...saved.levels } });
  };

  const size = s => SIZES[s.step];
  const inside = (s, i) => i >= 0 && i < MAP * MAP && i % MAP < size(s) && Math.floor(i / MAP) < size(s);
  function next(s, i, dir) {
    const x = (i % MAP) + [0, 1, 0, -1][dir];
    const y = Math.floor(i / MAP) + [-1, 0, 1, 0][dir];
    return x >= 0 && x < size(s) && y >= 0 && y < size(s) ? at(x, y) : -1;
  }

  // 置く。同じ物があれば向きだけ変える。ちがう物があれば、こわしてから
  function place(s, i, type, dir) {
    if (!inside(s, i) || !(type in TOOLS) || (type === 'miner' && !DEPOSITS[i])) return false;
    const old = s.cells[i];
    if (old && old.type === type) {
      old.dir = dir;
      return true;
    }
    if (s.money + (old ? TOOLS[old.type] : 0) < TOOLS[type]) return false;
    remove(s, i);
    s.money -= TOOLS[type];
    s.cells[i] = { type, dir, item: null, t: 0, held: [], out: null };
    return true;
  }

  // となりの機械の出口が空いているマスを向いていたら、i のベルトへ向ける
  // type を指定すると、その機械だけ
  function connect(s, i, type) {
    if (s.cells[i]?.type !== 'belt') return;
    for (let d = 0; d < 4; d++) {
      const j = next(s, i, d);
      const c = j < 0 ? null : s.cells[j];
      if (!c || c.type === 'belt' || c.type === 'seller' || (type && c.type !== type)) continue;
      // ベルトがその機械に向かっている（入口の）ときは、そのまま
      if (next(s, i, s.cells[i].dir) === j) continue;
      if (!s.cells[next(s, j, c.dir)]) c.dir = (d + 2) % 4;
    }
  }

  // こわすと、値段はぜんぶもどる
  function remove(s, i) {
    const c = s.cells[i];
    if (!c) return false;
    s.money += TOOLS[c.type];
    delete s.cells[i];
    return true;
  }

  const price = (s, item) => Math.round(ITEMS[item].price * (1 + 0.25 * s.levels.price));
  const upgradeCost = (s, key) => UPGRADES[key].cost * 3 ** s.levels[key];
  function upgrade(s, key) {
    const cost = upgradeCost(s, key);
    if (s.levels[key] >= 5 || s.money < cost) return false;
    s.money -= cost;
    s.levels[key]++;
    return true;
  }
  function expand(s) {
    if (s.step >= EXPAND.length || s.money < EXPAND[s.step]) return false;
    s.money -= EXPAND[s.step];
    s.step++;
    return true;
  }

  // 組立機が、いまの中身に item を足せるか
  const fits = (held, item) => (held.length === 0 ? RECIPES.some(r => r[0] === item || r[1] === item)
    : held.length === 1 && RECIPES.some(([a, b]) => (a === held[0] && b === item) || (b === held[0] && a === item)));

  // i のマスに item を入れる。入ったら true
  function give(s, i, item, events) {
    const c = i < 0 ? null : s.cells[i];
    if (!c) return false;
    if (c.type === 'belt') {
      if (c.item) return false;
      c.item = item;
      c.t = 0;
      return true;
    }
    if (c.type === 'seller') {
      const got = price(s, item);
      s.money += got;
      s.total += got;
      s.sold[item] = (s.sold[item] || 0) + 1;
      events.push({ sold: item, got, at: i });
      return true;
    }
    if (c.type === 'furnace') {
      if (!SMELT[item] || c.held.length || c.out) return false;
      c.held = [item];
      c.t = 0;
      return true;
    }
    if (c.type === 'assembler') {
      if (c.out || !fits(c.held, item)) return false;
      c.held.push(item);
      c.t = 0;
      return true;
    }
    return false;
  }

  // 作るのにかかる秒
  const need = (s, type) => TIME[type] / (1 + 0.3 * s.levels[type === 'miner' ? 'miner' : 'furnace']);

  function tick(s, dt) {
    const events = [];
    for (const [key, c] of Object.entries(s.cells)) {
      const i = Number(key);
      if (c.type === 'belt') {
        if (!c.item) continue;
        c.t = Math.min(1, c.t + dt / BELT_TIME);
        if (c.t >= 1 && give(s, next(s, i, c.dir), c.item, events)) c.item = null;
        continue;
      }
      if (c.type === 'seller') continue;
      if (c.out) {
        if (give(s, next(s, i, c.dir), c.out, events)) c.out = null;
        continue;
      }
      if (c.type === 'miner') {
        if ((c.t += dt) >= need(s, c.type)) { c.t = 0; c.out = DEPOSITS[i]; }
      } else if (c.type === 'furnace') {
        if (c.held.length && (c.t += dt) >= need(s, c.type)) { c.out = SMELT[c.held[0]]; c.held = []; c.t = 0; }
      } else if (c.held.length === 2 && (c.t += dt) >= need(s, c.type)) {
        c.out = RECIPES.find(([a, b]) => c.held.includes(a) && c.held.includes(b))[2];
        c.held = [];
        c.t = 0;
      }
    }
    return events;
  }

  const api = { MAP, SIZES, EXPAND, TOOLS, ITEMS, UPGRADES, DEPOSITS, fresh, restore, size, next, place, connect, remove, price, upgradeCost, upgrade, expand, tick };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Factory = api;
})(this);
