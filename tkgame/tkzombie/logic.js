// ゾンビの町のルール。画面は使わないので Node で確認できる（座標はマス。0〜6 の 7×7）
(function (root) {
  const SIDE = 7, DAY = 40, SAFE = 90, SPEED = 3; // SAFE 秒までは、おなかも水もへらず、ゾンビも来ない
  const HOME = { x: 3, y: 3 };
  const MAX_MATES = 2; // 仲間は2人まで。速さも食べる量も、自分の半分
  const REACH = 2;     // 素手とバットがとどくマス数
  const ITEM = { wood: '木材', iron: '鉄くず', can: '缶詰', water: '水', med: '薬' };
  const COSTS = {
    fence: { wood: 6 },
    bat: { wood: 8, iron: 4 },
    gun: { wood: 5, iron: 15 },
    ammo: { iron: 3 },
    bed: { wood: 12 },
    mate: { can: 2 },
    wall: { wood: 20, iron: 10 },
  };
  const WORK = { crate: 2, car: 3, shop: 1.5, tap: 1.5, box: 1 }; // とるのにかかる秒
  const GET = { crate: ['wood', 3], car: ['iron', 2], shop: ['can', 1], tap: ['water', 1], box: ['med', 1] };

  const fresh = () => ({
    time: 0, hp: 100, food: 80, water: 80, infect: 0, over: null, kills: 0,
    bag: { wood: 0, iron: 0, can: 0, water: 0, med: 0 },
    fence: 0, level: 0, bat: false, gun: false, ammo: 0, bed: false,
    me: { x: 3, y: 3 }, goal: null, work: 0,
    things: [], mates: [], zombies: [], spawnIn: 0, zombieIn: 0,
  });
  const restore = saved => {
    const s = fresh();
    return Object.assign(s, saved, { bag: { ...s.bag, ...saved.bag } });
  };

  const day = s => Math.floor(s.time / DAY) + 1;
  const isNight = s => (s.time % DAY) / DAY > 0.6;
  const isHorde = s => s.time > SAFE && day(s) % 5 === 0; // 5日ごとに大群
  const dist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  const fenceMax = s => 100 + s.level * 100;
  // さくの内がわ（家のまわり 3×3）
  const inside = p => dist({ x: Math.round(p.x), y: Math.round(p.y) }, HOME) <= 1;
  const canPay = (s, c) => Object.entries(c).every(([k, n]) => s.bag[k] >= n);

  function cost(s, what) {
    if (what === 'mate') return s.mates.length < MAX_MATES ? COSTS.mate : null;
    if (what === 'ammo') return s.gun ? COSTS.ammo : null;
    if (what === 'fence') return s.fence < fenceMax(s) ? COSTS.fence : null;
    if (what === 'wall') return { wood: COSTS.wall.wood * (s.level + 1), iron: COSTS.wall.iron * (s.level + 1) };
    return s[what] ? null : COSTS[what];
  }

  function build(s, what) {
    const c = cost(s, what);
    if (s.over || !c || !canPay(s, c)) return false;
    for (const [k, n] of Object.entries(c)) s.bag[k] -= n;
    if (what === 'fence') s.fence = Math.min(fenceMax(s), s.fence + 50);
    else if (what === 'wall') { s.level++; s.fence = fenceMax(s); }
    else if (what === 'ammo') s.ammo += 5;
    else if (what === 'mate') s.mates.push({ x: HOME.x, y: HOME.y, goal: null, work: 0, food: 40, stop: false, hit: 0 });
    else s[what] = true;
    return true;
  }

  // 缶詰を食べる・水を飲む・薬を使う
  function use(s, what) {
    const key = { eat: 'can', drink: 'water', heal: 'med' }[what];
    if (s.over || !s.bag[key]) return false;
    s.bag[key]--;
    if (what === 'eat') s.food = Math.min(100, s.food + 40);
    else if (what === 'drink') s.water = Math.min(100, s.water + 40);
    else { s.infect = Math.max(0, s.infect - 50); s.hp = Math.min(100, s.hp + 20); }
    return true;
  }

  function hurtZombie(s, z, power, rng) {
    z.hp -= power;
    if (z.hp > 0) return false;
    s.zombies.splice(s.zombies.indexOf(z), 1);
    s.kills++;
    if (rng() < 0.25) s.bag.iron++;
    return true;
  }

  // (x, y) のマスをおす。ゾンビがいれば攻撃。いなければ、そこへ歩いて、物があればとる
  function tap(s, x, y, rng = Math.random) {
    if (s.over || x < 0 || y < 0 || x >= SIDE || y >= SIDE) return null;
    const z = s.zombies.filter(o => Math.round(o.x) === x && Math.round(o.y) === y).sort((a, b) => a.hp - b.hp)[0];
    if (z) {
      // 銃は、弾があれば、どこでも当たる
      if (s.gun && s.ammo > 0) {
        s.ammo--;
        return hurtZombie(s, z, 6, rng) ? 'kill' : 'shot';
      }
      if (dist(s.me, z) > REACH) return 'far';
      return hurtZombie(s, z, s.bat ? 2 : 1, rng) ? 'kill' : 'hit';
    }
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

  const thingAt = (s, p) => p && s.things.find(o => o.x === p.x && o.y === p.y);

  // メーター用。物のマスで取っている途中なら { done: 0〜1, left: あと何秒 }、そうでなければ null
  function progress(s, who) {
    const me = who === s;
    const pos = me ? s.me : who;
    if (!who.goal || who.stop || pos.x !== who.goal.x || pos.y !== who.goal.y) return null;
    const t = thingAt(s, who.goal);
    if (!t) return null;
    const total = WORK[t.kind];
    return { done: Math.min(1, who.work / total), left: Math.max(0, (total - who.work) / (me ? 1 : 0.5)) };
  }

  // 物をとる時間をすすめる。とれたら、その名前を返す
  function harvest(s, who, t, dt, speed) {
    who.work += dt * speed;
    if (who.work < WORK[t.kind]) return null;
    const [got, n] = GET[t.kind];
    s.bag[got] += n;
    s.things.splice(s.things.indexOf(t), 1);
    who.work = 0;
    return got;
  }

  // 仲間は、近い物から自分でとりに行く。そばのゾンビはなぐる。缶詰がないと手を止める
  function work(s, m, dt, rng, events) {
    if (s.time > SAFE) m.food = Math.max(0, m.food - 0.3 * dt);
    if (m.food <= 0 && s.bag.can) { s.bag.can--; m.food = 40; }
    if (m.food <= 0) {
      if (!m.stop) events.push('mateHungry');
      m.stop = true;
      return;
    }
    m.stop = false;
    const z = s.zombies.find(o => dist(m, o) <= 1.2);
    if (z) {
      if ((m.hit += dt) >= 2) { m.hit = 0; if (hurtZombie(s, z, 1, rng)) events.push('mateKill'); }
      return;
    }
    let t = thingAt(s, m.goal);
    if (!t) {
      const taken = o => [s.goal, ...s.mates.map(n => n.goal)].some(g => g && g.x === o.x && g.y === o.y);
      t = s.things.filter(o => !taken(o)).sort((a, b) => dist(a, m) - dist(b, m))[0];
      m.goal = t ? { x: t.x, y: t.y } : null;
      m.work = 0;
      if (!t) return;
    }
    if (!walk(m, m.goal, SPEED / 2 * dt)) return;
    const got = harvest(s, m, t, dt, 0.5);
    if (got) { m.goal = null; events.push(`mate:${got}`); }
  }

  function spawnZombie(s, rng) {
    const edge = Math.floor(rng() * SIDE), side = Math.floor(rng() * 4);
    const [x, y] = [[edge, 0], [edge, SIDE - 1], [0, edge], [SIDE - 1, edge]][side];
    // 4日目からは、たまに大きいゾンビ
    const big = day(s) >= 4 && rng() < 0.2;
    s.zombies.push({ x, y, hp: big ? 8 : 3, big });
  }

  function moveZombie(s, z, dt, events) {
    const target = dist(z, s.me) <= 0.6;
    if (target) {
      s.hp = Math.max(0, s.hp - (z.big ? 9 : 5) * dt);
      s.infect = Math.min(100, s.infect + (z.big ? 4 : 2.5) * dt);
      return true;
    }
    const step = (isNight(s) ? 0.6 : 0.4) * (z.big ? 0.7 : 1) * dt;
    const next = { x: z.x, y: z.y };
    walk(next, s.me, step);
    // さくがあるうちは、内がわに入れず、さくをこわす
    if (s.fence > 0 && !inside(z) && inside(next)) {
      s.fence = Math.max(0, s.fence - (z.big ? 4 : 1.5) * dt);
      if (!s.fence) events.push('fenceDown');
      return false;
    }
    z.x = next.x;
    z.y = next.y;
    return false;
  }

  function tick(s, dt, rng) {
    const events = [];
    if (s.over) return events;
    const before = day(s);
    s.time += dt;
    if (day(s) > before) events.push(isHorde(s) ? 'horde' : 'day');

    s.spawnIn -= dt;
    if (s.spawnIn <= 0 && s.things.length < 12) {
      s.spawnIn = 2;
      const x = Math.floor(rng() * SIDE), y = Math.floor(rng() * SIDE), r = rng();
      if (!(x === HOME.x && y === HOME.y) && !thingAt(s, { x, y })) {
        s.things.push({ x, y, kind: r < 0.35 ? 'crate' : r < 0.55 ? 'car' : r < 0.75 ? 'shop' : r < 0.96 ? 'tap' : 'box' });
      }
    }

    if (s.goal && walk(s.me, s.goal, SPEED * dt)) {
      const t = thingAt(s, s.goal);
      const got = t && harvest(s, s, t, dt, 1); // 自分の手間は s.work
      if (got) events.push(`got:${got}`);
      if (!t || got) s.goal = null;
    }
    for (const m of s.mates) work(s, m, dt, rng, events);

    if (s.time > SAFE) {
      s.food = Math.max(0, s.food - 0.5 * dt);
      s.water = Math.max(0, s.water - 0.7 * dt);
      s.zombieIn -= dt;
      const max = Math.min(12, 2 + Math.floor(day(s) / 2)) * (isHorde(s) ? 2 : 1);
      if (s.zombieIn <= 0 && s.zombies.length < max) {
        s.zombieIn = (isNight(s) ? 5 : 14) / (isHorde(s) ? 2 : 1);
        spawnZombie(s, rng);
        events.push('zombie');
      }
    }
    let bitten = false;
    for (const z of s.zombies) bitten = moveZombie(s, z, dt, events) || bitten;
    if (bitten && !s.bitten) events.push('bitten');
    s.bitten = bitten;

    const home = s.me.x === HOME.x && s.me.y === HOME.y;
    const starve = (s.food <= 0 ? 3 : 0) + (s.water <= 0 ? 4 : 0);
    const rest = !bitten && s.food > 40 && s.water > 40 ? (home && s.bed ? 4 : 1) : 0;
    s.hp = Math.max(0, Math.min(100, s.hp + (starve ? -starve : rest) * dt));

    if (s.infect >= 100 || s.hp <= 0) {
      s.over = s.infect >= 100 ? 'infect' : bitten ? 'zombie' : s.water <= 0 ? 'thirst' : 'hunger';
      events.push('lose');
    }
    return events;
  }

  const api = { SIDE, DAY, SAFE, HOME, MAX_MATES, REACH, ITEM, fresh, restore, day, isNight, isHorde, dist, inside, fenceMax, cost, canPay, build, use, tap, progress, tick };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Zombie = api;
})(this);
