// ウルトラクリッカーの計算。画面に触らないので Node でも動く
(function (root) {
  // 1分ごとに10%でフィーバー。30秒間、もらえる円が3倍
  const FEVER = { every: 60, chance: 0.1, seconds: 30, power: 3 };

  // カーソル以外の施設。[id, 名前, 最初の値段, 1秒あたりの円, 第二形態の名前]
  const FACILITIES = [
    ['part', 'アルバイト', 500, 5, '闇バイト'],
    ['mine', '鉱山', 5000, 30, '大鉱脈'],
    ['plant', '植物園', 40000, 150, '世界の大植物園'],
    ['aqua', '水族館', 300000, 700, '海中水族館'],
    ['zoo', '動物園', 2000000, 3200, '世界の大動物園'],
    ['park', '遊園地', 12000000, 7000, 'テーマパーク'],
    ['game', 'ゲーム会社', 70000000, 15000, 'パソコンゲーム会社'],
    ['alchemy', '錬金術', 400000000, 70000, '超錬金術部屋'],
    ['space', '宇宙の鉱山', 2500000000, 350000, '宇宙の大鉱脈'],
    ['tree', '金のなる木', 15000000000, 1800000, '金のなる植物園'],
  ].map(([id, name, cost, rate, second]) => ({ id, name, cost, rate, second }));

  // Lv30 で第二形態になり、かせぐ円が2倍
  const SECOND = { level: 30, power: 2, cursor: '2本指カーソル' };

  // wait は次の抽選までに進んだ秒、fever はフィーバーの残り秒
  const fresh = () => ({ yen: 0, level: 0, cursors: 0, owned: {}, levels: {}, wait: 0, fever: 0 });
  const boost = s => (s.fever > 0 ? FEVER.power : 1);

  // ボタンを1回押すともらえる円（level がそのまま Lv）。Lv10 までは表のとおりで、その先は Lv×100円
  const PRESS_YEN = [1, 5, 10, 30, 50, 100, 300, 500, 650, 800, 1000];
  const perPress = s => (PRESS_YEN[s.level] ?? s.level * 100) * boost(s);
  // カーソル1つは、1秒に1回ボタンを押す
  const owned = (s, id) => s.owned[id] || 0;
  // 施設のLvは1から。1個あたりの円が Lv 倍になる（カーソルは id が 'cursor'）
  const levelOf = (s, id) => s.levels[id] || 1;
  const evolved = (s, id) => levelOf(s, id) >= SECOND.level;
  const power = (s, id) => levelOf(s, id) * (evolved(s, id) ? SECOND.power : 1);
  const cursorName = s => (evolved(s, 'cursor') ? SECOND.cursor : 'カーソル');
  const facilityName = (s, f) => (evolved(s, f.id) ? f.second : f.name);
  // その施設の1個ぶんの毎秒の円
  const cursorRate = s => perPress(s) * power(s, 'cursor');
  const facilityRate = (s, f) => f.rate * power(s, f.id);
  const perSecond = s => s.cursors * cursorRate(s)
    + FACILITIES.reduce((a, f) => a + facilityRate(s, f) * owned(s, f.id), 0) * boost(s);

  const press = s => { s.yen += perPress(s); };

  // フィーバーの残りと抽選の時刻で区切りながら、時間を進める
  function tick(s, seconds, rng = Math.random) {
    while (seconds > 0) {
      const step = Math.min(seconds, FEVER.every - s.wait, s.fever > 0 ? s.fever : Infinity);
      s.yen += perSecond(s) * step;
      seconds -= step;
      s.wait += step;
      s.fever = Math.max(0, s.fever - step);
      if (s.wait >= FEVER.every) {
        s.wait = 0;
        if (rng() < FEVER.chance) s.fever = FEVER.seconds;
      }
    }
  }

  const upgradeCost = s => Math.ceil(100 * 2.5 ** s.level);
  const cursorCost = s => Math.ceil(50 * 1.3 ** s.cursors);

  function upgrade(s) {
    const cost = upgradeCost(s);
    if (s.yen < cost) return false;
    s.yen -= cost;
    s.level++;
    return true;
  }

  function addCursor(s) {
    const cost = cursorCost(s);
    if (s.yen < cost) return false;
    s.yen -= cost;
    s.cursors++;
    return true;
  }

  const facilityCost = (s, id) => Math.ceil(FACILITIES.find(f => f.id === id).cost * 1.2 ** owned(s, id));

  function buy(s, id) {
    const cost = facilityCost(s, id);
    if (s.yen < cost) return false;
    s.yen -= cost;
    s.owned[id] = owned(s, id) + 1;
    return true;
  }

  // Lv を上げる値段は、最初の値段の5倍から、1.2倍ずつ。1個以上あるときだけ上げられる
  const countOf = (s, id) => (id === 'cursor' ? s.cursors : owned(s, id));
  const levelCost = (s, id) => Math.ceil((id === 'cursor' ? 50 : FACILITIES.find(f => f.id === id).cost) * 10 * 1.25 ** (levelOf(s, id) - 1));

  function levelUp(s, id) {
    const cost = levelCost(s, id);
    if (!countOf(s, id) || s.yen < cost) return false;
    s.yen -= cost;
    s.levels[id] = levelOf(s, id) + 1;
    return true;
  }

  // 1億からは「億・兆・京…」で短く書く
  function format(n) {
    if (n < 1e8) return `${Math.floor(n).toLocaleString('ja-JP')}円`;
    const units = ['億', '兆', '京', '垓', '秭', '穣', '溝', '澗'];
    let i = -1;
    let x = n / 1e4;
    while (x >= 1e4 && i < units.length - 1) { x /= 1e4; i++; }
    return `${x >= 100 ? Math.floor(x) : Math.floor(x * 100) / 100}${units[i]}円`;
  }

  const api = { levelOf, countOf, levelCost, levelUp, cursorRate, SECOND, cursorName, facilityName, facilityRate, FACILITIES, owned, facilityCost, buy, FEVER, fresh, perPress, perSecond, press, tick, upgradeCost, cursorCost, upgrade, addCursor, format };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Clicker = api;
})(this);
