// TK屋台経営のルール。画面は使わないので Node で確認できる
(function (root) {
  const DAY_TIME = 60; // 営業時間（秒）
  const START = 3000;
  const PACK = 5;      // 仕入れは5食分ずつ
  const BURN = 6;      // できてから、こげるまでの秒
  // cost は1食の仕入れ値、time は作る秒。burn が false の物は、こげない
  const MENU = {
    tako: { name: 'たこ焼き', icon: '🐙', cost: 80, price: 200, time: 4, burn: true, unlock: 0 },
    ice: { name: 'かき氷', icon: '🍧', cost: 50, price: 180, time: 1.5, burn: false, unlock: 2000 },
    soba: { name: '焼きそば', icon: '🍜', cost: 120, price: 320, time: 5, burn: true, unlock: 5000 },
    oden: { name: 'おでん', icon: '🍢', cost: 90, price: 260, time: 6, burn: false, unlock: 10000 },
  };
  // crowd は客の多さ、like はほしがる強さ
  const WEATHER = {
    sunny: { name: '晴れ', icon: '☀️', crowd: 1, like: { tako: 1, ice: 1.2, soba: 1.2, oden: 0.4 } },
    hot: { name: '猛暑', icon: '🥵', crowd: 1.1, like: { tako: 0.7, ice: 3, soba: 0.8, oden: 0.05 } },
    cloudy: { name: 'くもり', icon: '☁️', crowd: 0.9, like: { tako: 1.3, ice: 0.5, soba: 1.1, oden: 1 } },
    rain: { name: '雨', icon: '🌧️', crowd: 0.6, like: { tako: 1.1, ice: 0.2, soba: 0.8, oden: 1.5 } },
    cold: { name: '寒い', icon: '🥶', crowd: 0.85, like: { tako: 1.2, ice: 0.05, soba: 1, oden: 3 } },
  };
  // 季節は3日ごとに、春→夏→秋→冬。weather はその季節に出る天気（多く書いた天気ほど出やすい）
  const SEASONS = [
    { key: 'spring', name: '春', icon: '🌸', weather: ['sunny', 'sunny', 'cloudy', 'cloudy', 'rain'], crowd: 1.15, like: { tako: 1.3, ice: 0.7, soba: 1.2, oden: 0.6 } },
    { key: 'summer', name: '夏', icon: '🌻', weather: ['hot', 'hot', 'sunny', 'sunny', 'rain'], crowd: 1.1, like: { tako: 0.9, ice: 1.8, soba: 1.2, oden: 0.3 } },
    { key: 'autumn', name: '秋', icon: '🍁', weather: ['sunny', 'cloudy', 'cloudy', 'rain', 'cold'], crowd: 1, like: { tako: 1.2, ice: 0.5, soba: 1.4, oden: 1.2 } },
    { key: 'winter', name: '冬', icon: '⛄', weather: ['cold', 'cold', 'cold', 'cloudy', 'sunny'], crowd: 0.9, like: { tako: 1.2, ice: 0.2, soba: 1, oden: 2 } },
  ];
  // 値段: 安いと客がふえて、待ってくれる
  const PRICES = [
    { name: '安め', rate: 0.8, crowd: 1.3, wait: 1.15 },
    { name: 'ふつう', rate: 1, crowd: 1, wait: 1 },
    { name: '高め', rate: 1.3, crowd: 0.7, wait: 0.85 },
  ];
  const UPGRADES = {
    grill: { name: '🔥 コンロをふやす', costs: [1500, 4000, 9000] },
    speed: { name: '⚡ 早く作る', costs: [1200, 3000, 7000] },
    sign: { name: '🏮 看板（客がふえる）', costs: [1000, 2500, 6000] },
    seat: { name: '🪑 いす（長く待つ）', costs: [800, 2000, 5000] },
    staff: { name: '🧑‍🍳 店員（自動で出す）', costs: [8000] },
  };
  const RANKS = [[0, '道ばたの屋台'], [10000, '人気の屋台'], [40000, '行列の屋台'], [120000, '町一番の店'], [400000, '伝説の屋台']];

  const SEASON_DAYS = 3; // 季節が変わる日数
  const season = day => SEASONS[Math.floor((day - 1) / SEASON_DAYS) % SEASONS.length];
  const pickWeather = (day, rng) => season(day).weather[Math.floor(rng() * season(day).weather.length)];
  const fresh = (rng = Math.random) => ({
    day: 1, money: START, total: 0, best: 0, stock: { tako: 0, ice: 0, soba: 0, oden: 0 }, unlocked: ['tako'], price: 1,
    up: { grill: 0, speed: 0, sign: 0, seat: 0, staff: 0 }, forecast: 'sunny', weather: null, phase: 'buy',
    time: 0, customers: [], grills: [], nextIn: 0, ids: 0, result: null,
  });
  const restore = saved => {
    const s = fresh();
    return Object.assign(s, saved, { stock: { ...s.stock, ...saved.stock }, up: { ...s.up, ...saved.up } });
  };

  const rank = s => RANKS.filter(([n]) => s.total >= n).pop()[1];
  const sellPrice = (s, item) => Math.round(MENU[item].price * PRICES[s.price].rate / 10) * 10;
  const cookTime = (s, item) => MENU[item].time / (1 + 0.25 * s.up.speed);

  function buy(s, item) {
    const cost = MENU[item].cost * PACK;
    if (s.phase !== 'buy' || !s.unlocked.includes(item) || s.money < cost) return false;
    s.money -= cost;
    s.stock[item] += PACK;
    return true;
  }
  function unlock(s, item) {
    const cost = MENU[item].unlock;
    if (s.phase !== 'buy' || s.unlocked.includes(item) || s.money < cost) return false;
    s.money -= cost;
    s.unlocked.push(item);
    return true;
  }
  const upgradeCost = (s, key) => UPGRADES[key].costs[s.up[key]];
  function upgrade(s, key) {
    const cost = upgradeCost(s, key);
    if (s.phase !== 'buy' || cost === undefined || s.money < cost) return false;
    s.money -= cost;
    s.up[key]++;
    return true;
  }

  function open(s, rng = Math.random) {
    if (s.phase !== 'buy' || !s.unlocked.some(k => s.stock[k] > 0)) return false;
    // 天気予報は、4回に3回当たる
    s.weather = rng() < 0.75 ? s.forecast : pickWeather(s.day, rng);
    s.phase = 'open';
    s.time = 0;
    s.customers = [];
    s.grills = Array(2 + s.up.grill).fill(null);
    s.nextIn = 1;
    s.result = { sales: 0, served: 0, lost: 0, burnt: 0, tips: 0 };
    return true;
  }

  function cook(s, item) {
    const free = s.grills.indexOf(null);
    if (s.phase !== 'open' || free < 0 || !s.stock[item]) return false;
    s.stock[item]--;
    s.grills[free] = { item, t: 0 };
    return true;
  }

  // できているか: 'cooking' / 'ready' / 'burnt'
  function status(s, g) {
    const done = cookTime(s, g.item);
    return g.t < done ? 'cooking' : MENU[g.item].burn && g.t >= done + BURN ? 'burnt' : 'ready';
  }

  // コンロをおす。こげていれば捨てる。できていれば、待っている客に出す
  function serve(s, i) {
    const g = s.grills[i];
    if (s.phase !== 'open' || !g) return null;
    const now = status(s, g);
    if (now === 'cooking') return null;
    if (now === 'burnt') {
      s.grills[i] = null;
      s.result.burnt++;
      return 'burnt';
    }
    const c = s.customers.filter(x => x.item === g.item).sort((a, b) => a.left - b.left)[0];
    if (!c) return 'nobody';
    let pay = sellPrice(s, g.item);
    // 早く出すと、チップ
    if (c.left > c.max * 0.6) {
      const tip = Math.round(pay * 0.1);
      pay += tip;
      s.result.tips += tip;
    }
    s.money += pay;
    s.total += pay;
    s.result.sales += pay;
    s.result.served++;
    s.customers.splice(s.customers.indexOf(c), 1);
    s.grills[i] = null;
    return 'sold';
  }

  function arrive(s, rng) {
    // 天気と季節の両方で、ほしがる物が決まる
    const like = Object.fromEntries(s.unlocked.map(k => [k, WEATHER[s.weather].like[k] * season(s.day).like[k]]));
    const sum = s.unlocked.reduce((a, k) => a + like[k], 0);
    let r = rng() * sum;
    const item = s.unlocked.find(k => (r -= like[k]) <= 0) || s.unlocked[0];
    const max = 16 * PRICES[s.price].wait * (1 + 0.2 * s.up.seat);
    s.customers.push({ id: ++s.ids, item, left: max, max, face: Math.floor(rng() * 6) });
  }

  // すぐ終われるとき: 作る物も、出せる物もない
  const soldOut = s => s.grills.every(g => !g) && s.unlocked.every(k => !s.stock[k]);

  function close(s) {
    if (s.phase !== 'open') return false;
    s.result.lost += s.customers.length;
    s.customers = [];
    s.grills = [];
    s.phase = 'result';
    s.best = Math.max(s.best, s.result.sales);
    return true;
  }

  function tick(s, dt, rng = Math.random) {
    const events = [];
    if (s.phase !== 'open') return events;
    s.time += dt;
    for (const [i, g] of s.grills.entries()) {
      if (!g) continue;
      const before = status(s, g);
      g.t += dt;
      const after = status(s, g);
      if (before !== after) events.push(after);
      if (s.up.staff && after === 'ready' && serve(s, i) === 'sold') events.push('sold');
    }
    for (const c of s.customers) c.left -= dt;
    const stay = s.customers.filter(c => c.left > 0);
    if (stay.length < s.customers.length) {
      s.result.lost += s.customers.length - stay.length;
      events.push('lost');
    }
    s.customers = stay;
    s.nextIn -= dt;
    if (s.nextIn <= 0 && s.time < DAY_TIME - 5) {
      const crowd = WEATHER[s.weather].crowd * season(s.day).crowd * PRICES[s.price].crowd * (1 + 0.25 * s.up.sign) * (1 + Math.min(0.5, (s.day - 1) * 0.05));
      s.nextIn = (4 + rng() * 2) / crowd;
      if (s.customers.length < 6) {
        arrive(s, rng);
        events.push('customer');
      }
    }
    if (s.time >= DAY_TIME || (soldOut(s) && s.time > 3)) {
      close(s);
      events.push('close');
    }
    return events;
  }

  function nextDay(s, rng = Math.random) {
    if (s.phase !== 'result') return false;
    // 残った材料は、半分だけ次の日に使える
    let thrown = 0;
    for (const k of Object.keys(s.stock)) {
      const keep = Math.floor(s.stock[k] / 2);
      thrown += s.stock[k] - keep;
      s.stock[k] = keep;
    }
    s.day++;
    s.phase = 'buy';
    s.forecast = pickWeather(s.day, rng);
    // 材料もお金もなくなったら、少しだけ助けてもらえる
    const poor = s.money < MENU.tako.cost * PACK && s.unlocked.every(k => !s.stock[k]);
    if (poor) s.money = 1000;
    return { thrown, helped: poor };
  }

  const api = { SEASONS, season, DAY_TIME, PACK, BURN, MENU, WEATHER, PRICES, UPGRADES, fresh, restore, rank, sellPrice, cookTime, buy, unlock, upgradeCost, upgrade, open, cook, status, serve, close, tick, nextDay };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Yatai = api;
})(this);
