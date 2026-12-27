// 鬼ごっこ（あなた と CPU が 2〜5人。はじめの鬼は1体か2体をえらべる）
// ルールは8種類:
//   ふつう（交代鬼）: タッチされた人が次の鬼になる（鬼は常に1人）
//   増え鬼: タッチされた人も鬼になって、鬼がどんどん増える
//   氷鬼: タッチされた人はこおって動けない。こおっていない仲間にタッチしてもらうと動ける
//   バナナ鬼: タッチされた人はバナナになって動けない。仲間が1回タッチすると皮がむけて、2回目のタッチで復活する
//   ケイドロ: 鬼（警察）にタッチされた人は、真ん中の檻に入れられる。逃げている仲間が檻にタッチすると、中の人は全員出られる
//   超ケイドロ: 一般人＜殺人鬼＜警察（4人: 一般人1・殺人鬼2・警察1）。警察は殺人鬼を檻に入れ、殺人鬼は一般人をつかまえる。一般人は警察の仲間
//   裏切り鬼: 4〜6人で鬼は1人。逃げる側のなかに、ランダムで裏切り者が1人。裏切り者はEnterで鬼に変身して、鬼は合計2人になる（つかまった人は動けないが、裏切り者だけはつかまっていても変身できる）
//   火草水鬼: 3人（各属性1人）か6人（各属性2人）。火は草に、草は水に、水は火に強い。強い属性にタッチされた人はやられる（脱落）
// 時間切れのとき、鬼だった人の負け（逃げ切った人の勝ち）。鬼が全員をつかまえたら鬼の勝ち。
// 制限時間は 1分 / 1分30秒 / 2分、人数は 2人 / 3人 / 4人 / 5人 / 6人 から選ぶ（超ケイドロは4人、火草水鬼は3人か6人だけ）。
// 安全地帯は、ルールとは別に なし / あり から選ぶ（あり: マップの左右の円の中にいると、5秒までタッチされない。鬼は入れない）。
// 薬は、ルールとは別に、2種類それぞれ なし / あり から選ぶ（あり: 30秒に1回、ランダムな場所に落ちる）。
//   足が速くなる薬: 拾うと10秒だけ足が1.5倍速くなる。ライフ回復薬: タッチ2回のときだけ落ちる。1回タッチされた人だけが拾えて、ライフが1回復する。
// タッチ回数は、ルールとは別に 1回 / 2回 から選ぶ（2回: 1回目のタッチは「あと1回」になるだけで、2回タッチされて初めて捕まる）。
// 操作は矢印キー（WASDも可。v=左 b=上 n=右 スペース=下 でも動かせる）。スマホは、画面の左下（設定で右下にもできる）のスティック。タッチできる画面で、プレイ中だけ出る。
(() => {
  // スマホ（タッチできて、画面が小さい端末）では、横長のマップ（155:70に近い）にする。?wide=1 で、PCでも試せる（?wide=0 で、いつもの大きさ）
  const wideParam = new URLSearchParams(location.search).get("wide");
  const isPhone = Math.min(screen.width, screen.height) <= 600 && ("ontouchstart" in window || navigator.maxTouchPoints > 0);
  const WIDE = wideParam === "1" || (wideParam !== "0" && isPhone);
  const W = WIDE ? 1280 : 960, H = 560, CELL = 40;
  const OX = (W - 960) / 2; // 真ん中にあるもの（檻・真ん中の障害物）を右へずらす量
  const COLS = W / CELL, ROWS = H / CELL;

  // ---- 調整できる数字 ----
  const CFG = {
    modes: [60, 90, 120], // えらべる制限時間（秒）
    counts: [2, 3, 4, 5, 6], // えらべる人数（あなた＋CPU）
    onis: [1, 2],         // えらべる鬼の数（はじめの鬼）
    radius: 16,         // キャラの大きさ（半径）
    runnerSpeed: 240,   // 逃げる側の速さ（px/秒）
    oniSpeed: 240,      // 鬼の速さ（逃げる側と同じ）
    freezeSec: 1.5,     // 新しい鬼が止まる時間（交代した直後。ふつうは前の鬼が、そのあいだ捕まらない）
    growWaitSec: 3,     // 増え鬼: はじめの鬼が最初に待つ時間（逃げる側が散らばる時間）
    growSlow: 0.1,      // 増え鬼: 鬼が1人増えるごとに、鬼の速さが遅くなる割合（0.1 = 1人ごとに10%ずつ）
    growMinSpeed: 0.5,  // 増え鬼: 鬼の速さの下限（もとの速さに対する割合）
    growFreezeSec: 2,   // 増え鬼: 鬼がだれかをつかまえたとき、鬼全員が止まる時間
    thawSafeSec: 1.0,   // 氷鬼で助けてもらった直後に、捕まらない時間
    superKillerWaitSec: 3, // 超ケイドロ: 殺人鬼が最初に待つ時間（一般人が逃げる時間）
    jailSafeSec: 1.5,   // ケイドロで檻から出た直後に、捕まらない時間
    jailTouch: 14,      // ケイドロ: 檻にタッチしたことになる距離（キャラの半径にたす。壁ぎわまで近づけばOK）
    betrayFreezeSec: 1.0, // 裏切り鬼: 変身した直後に止まる時間
    zoneSec: 5,          // 安全地帯: 中にいて守られる時間（秒）。外にいる間に、1秒で1秒ずつ回復する
    potionEverySec: 30,  // 薬モード: 薬が落ちる間隔（秒）
    potionBoostSec: 10,  // 薬モード: 薬を拾って足が速くなる時間（秒）
    potionMul: 1.5,      // 薬モード: 足が速くなる倍率
    potionPick: 14,      // 薬モード: 薬を拾える距離（キャラの半径にたす）
    touchFreezeSec: 0.8, // タッチ2回: 1回目のタッチのあと、タッチした人が止まる時間（逃げる側が離れる時間）
    touchSafeSec: 1.5,   // タッチ2回: 1回目のタッチのあと、タッチされた人が捕まらない時間
    elemCounts: [3, 6], // 火草水鬼: えらべる人数
    countdown: 3,
  };

  // 障害物（40pxのマス単位 [列, 行, 幅, 高さ]）。画面の中心（480, 280）に対して、左右も上下も対称にしてある
  const OBSTACLES = (WIDE ? [
    // 横長（32列）: 左右の4すみの障害物を外へ、真ん中の障害物をマップの真ん中へ。間かくを広げてある
    [5, 3, 3, 1], [5, 3, 1, 3],
    [24, 3, 3, 1], [26, 3, 1, 3],
    [5, 8, 1, 3], [5, 10, 3, 1],
    [26, 8, 1, 3], [24, 10, 3, 1],
    [14, 5, 4, 1], [14, 8, 4, 1],
    [15, 6, 2, 2],
  ] : [
    [4, 3, 3, 1], [4, 3, 1, 3],
    [17, 3, 3, 1], [19, 3, 1, 3],
    [4, 8, 1, 3], [4, 10, 3, 1],
    [19, 8, 1, 3], [17, 10, 3, 1],
    [10, 5, 4, 1], [10, 8, 4, 1],
    [11, 6, 2, 2],
  ]).map(([c, r, w, h]) => ({ x: c * CELL, y: r * CELL, w: w * CELL, h: h * CELL }));

  const $ = (id) => document.getElementById(id);
  const canvas = $("game");
  canvas.width = W;
  canvas.height = H;
  document.body.classList.toggle("wide", WIDE);
  const ctx = canvas.getContext("2d");

  // ---- 当たり判定 ----
  function hitsRect(x, y, r, o) {
    const nx = Math.max(o.x, Math.min(x, o.x + o.w));
    const ny = Math.max(o.y, Math.min(y, o.y + o.h));
    const dx = x - nx, dy = y - ny;
    return dx * dx + dy * dy < r * r;
  }
  function blocked(x, y, r) {
    if (x < r || y < r || x > W - r || y > H - r) return true;
    return OBSTACLES.some((o) => hitsRect(x, y, r, o));
  }
  // 壁・障害物にそってすべるように動かす
  function moveBy(p, dx, dy) {
    if (p.boost > 0) { dx *= CFG.potionMul; dy *= CFG.potionMul; } // 薬で足が速くなっている
    if (!blocked(p.x + dx, p.y, CFG.radius) && !zoneBlocked(p, p.x + dx, p.y)) p.x += dx;
    if (!blocked(p.x, p.y + dy, CFG.radius) && !zoneBlocked(p, p.x, p.y + dy)) p.y += dy;
  }

  // ---- マス目の経路（CPUの動きに使う） ----
  const walk = [];
  for (let r = 0; r < ROWS; r++) {
    walk[r] = [];
    for (let c = 0; c < COLS; c++) {
      walk[r][c] = !blocked(c * CELL + CELL / 2, r * CELL + CELL / 2, CFG.radius);
    }
  }
  function cellCol(x) { return Math.max(0, Math.min(COLS - 1, Math.floor(x / CELL))); }
  function cellRow(y) { return Math.max(0, Math.min(ROWS - 1, Math.floor(y / CELL))); }
  const DIRS8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  function canStep(c, r, dc, dr) {
    const nc = c + dc, nr = r + dr;
    if (nc < 0 || nr < 0 || nc >= COLS || nr >= ROWS || !walk[nr][nc]) return false;
    if (dc && dr && (!walk[r][c + dc] || !walk[r + dr][c])) return false; // 角を斜めに抜けない
    return true;
  }
  // 指定した場所（複数でもよい。[[x, y], ...]）から各マスまでの歩数
  function distField(pts) {
    const d = Array.from({ length: ROWS }, () => new Array(COLS).fill(Infinity));
    const q = [];
    pts.forEach(([x, y]) => {
      const c = cellCol(x), r = cellRow(y);
      if (d[r][c] !== 0) { d[r][c] = 0; q.push([c, r]); }
    });
    for (let i = 0; i < q.length; i++) {
      const [c, r] = q[i];
      for (const [dc, dr] of DIRS8) {
        if (!canStep(c, r, dc, dr) || d[r + dr][c + dc] !== Infinity) continue;
        d[r + dr][c + dc] = d[r][c] + (dc && dr ? 1.4 : 1);
        q.push([c + dc, r + dr]);
      }
    }
    return d;
  }

  // ---- ケイドロの檻（画面の真ん中。障害物の中央の2×2マスと同じ場所） ----
  // ---- 安全地帯（「あり」のとき、画面の左右に1つずつ。中にいると zoneSec 秒までタッチされない） ----
  const ZX = WIDE ? 440 : 310; // 左の障害物と、真ん中の障害物の、まんなか
  const ZONES = [{ x: ZX, y: 280, r: 46 }, { x: W - ZX, y: 280, r: 46 }];
  const inZone = (p) => ZONES.some((z) => Math.hypot(p.x - z.x, p.y - z.y) < z.r);
  // 安全地帯に守られている（タッチされない）か
  function shielded(p) { return zoneOn && p.zoneT > 0 && inZone(p); }
  // 安全地帯に入れない人（追う側）。ふつう系・ケイドロは鬼（警察）、超ケイドロは一般人いがい（警察・殺人鬼）。火草水鬼は、みんな追う側にも追われる側にもなるので、だれも制限しない
  function zoneBanned(p) {
    if (rule === "elem") return false;
    return rule === "super" ? p.role !== "civ" : !!p.isOni;
  }
  // 追う側が、安全地帯の中に入る動きか（もう中にいる人は、出る動きならOK）
  function zoneBlocked(p, x, y) {
    if (!zoneOn || !zoneBanned(p)) return false;
    return ZONES.some((z) => {
      const nd = Math.hypot(x - z.x, y - z.y);
      return nd < z.r + CFG.radius && nd < Math.hypot(p.x - z.x, p.y - z.y);
    });
  }
  // 安全地帯の中にいる間は守りの時間がへり、外にいる間は回復する
  function updateZones(dt) {
    players.forEach((p) => {
      if (inZone(p)) p.zoneT = Math.max(0, p.zoneT - dt);
      else p.zoneT = Math.min(CFG.zoneSec, p.zoneT + dt);
    });
  }

  const CAGE = { x: 11 * CELL + OX, y: 6 * CELL, w: 2 * CELL, h: 2 * CELL };
  // 檻の中に入れられた人の場所（入れた順）
  const JAIL_SLOTS = [[462, 262], [498, 262], [462, 298], [498, 298], [480, 280]].map(([x, y]) => [x + OX, y]); // 5人目は真ん中（6人のとき、泥棒は最大5人）
  // 檻から出た人が立つ場所（檻の左右の入口の少し外）
  const JAIL_EXITS = [[396, 262], [564, 262], [396, 298], [564, 298], [364, 280]].map(([x, y]) => [x + OX, y]);
  // 逃げている人が檻にタッチしにいくときの目印（左右の入口。CPUの経路に使う）
  const JAIL_DOORS = [[424, 280], [536, 280]].map(([x, y]) => [x + OX, y]);

  // ---- ゲームの状態 ----
  // 人数ぶんのキャラ。1人目があなた、あとはCPU。スタート位置は障害物のないところ。
  const SPAWNS = [[120, 280], [W - 120, 280], [W / 2, 100], [W / 2, 460], [80, 80], [W - 80, 480]];
  const COLORS = ["#38e8ff", "#ff4fd8", "#ffd84a", "#ff9a3c", "#b388ff", "#8ef06a"];
  const RULES = {
    swap: { label: "ふつう", text: "鬼にタッチされた人が、次の鬼！\n時間切れのとき、鬼だった人の負け。" },
    grow: { label: "増え鬼", text: "タッチされた人も鬼になって、鬼が増えていく！（はじめの鬼は最初に3秒待つ。鬼が増えるほど鬼は遅くなり、つかまえたら鬼は全員2秒止まる）\n全員が鬼になったら鬼の勝ち。時間切れまで逃げ切れば逃げた人の勝ち。" },
    ice:  { label: "氷鬼", text: "タッチされた人はこおって動けない。こおっていない仲間にタッチされると動ける！\n全員こおったら鬼の勝ち。時間切れまで逃げ切れば逃げた人の勝ち。" },
    banana: { label: "バナナ鬼", text: "タッチされた人はバナナになって動けない。仲間が1回タッチすると皮がむけて、2回目のタッチで復活する！（2回目は、いったんはなれてからタッチしなおす）\n全員バナナになったら鬼の勝ち。時間切れまで逃げ切れば逃げた人の勝ち。" },
    super: { label: "超ケイドロ", text: "一般人＜殺人鬼＜警察。4人で、一般人1・殺人鬼2・警察1。\n警察は殺人鬼にタッチして真ん中の檻に入れる（一般人は警察の仲間）。殺人鬼は一般人にタッチしたら勝ち。檻の中の殺人鬼は、仲間の殺人鬼が檻にタッチすると出られる。\n殺人鬼を2人とも檻に入れるか、時間切れまで一般人が逃げ切れば、警察と一般人の勝ち。" },
    kei:  { label: "ケイドロ", text: "警察（鬼）にタッチされた泥棒は、真ん中の檻に入れられる。逃げている泥棒が檻にタッチすると、中の仲間はみんな出られる！\n全員が檻に入ったら警察の勝ち。時間切れまで逃げ切れば泥棒の勝ち。" },
    betray: { label: "裏切り鬼", text: "4〜6人で、鬼は1人。逃げる側に、ランダムで裏切り者が1人まじっている！\n裏切り者はEnterキーで鬼に変身して、鬼は合計2人に。つかまった人は動けないが、裏切り者はつかまっていても変身できる。\n全員つかまれば鬼チームの勝ち。時間切れまで逃げ切れば逃げる側の勝ち。" },
    wolf: { label: "人狼鬼", text: "4〜6人で、最初の鬼はいない！ 全員が逃げる側で、ランダムに人狼が1人まじっている。\n人狼はEnterキーで鬼に変身して、鬼は合計1人に。つかまった人は動けないが、人狼はつかまっていても変身できる。\n全員つかまれば鬼（人狼）の勝ち。時間切れまで逃げ切れば逃げる側の勝ち。" },
    sunice: { label: "太陽氷鬼", text: "4人で、太陽1人・火2人・鬼1人。鬼にタッチされた人はこおって動けない！\nこおった人は、☀️太陽にタッチされると1回で、🔥火にタッチされると2回で溶ける（火は、いったんはなれてから2回目をタッチ）。\n全員こおったら鬼の勝ち。時間切れまで逃げ切れば太陽と火の勝ち。" },
    elem: { label: "火草水鬼", text: "3人（各属性1人）か6人（各属性2人）。🔥火は🌿草に、🌿草は💧水に、💧水は🔥火に強い！\n強い属性にタッチされた人はやられる（💀）。生き残りが1つの属性だけになるか、時間切れになったら終わり。生き残りが多い属性が上位（全滅した属性は、遅くまで残った方が上）。火・草・水の1〜3位を発表。" },
  };
  const RULE_KEYS = Object.keys(RULES);
  let state = "title"; // title | count | play | result
  let players = [], timeLeft, countLeft;
  let rule = "swap";            // いま選んでいるルール
  let modeSec = CFG.modes[0];   // いま選んでいる制限時間
  let modeCount = CFG.counts[0]; // いま選んでいる人数
  let mySun = "fire";            // 太陽氷鬼で、あなたがなる役（sun=太陽 / fire=火 / oni=鬼）
  let myRole = "police";         // 超ケイドロで、あなたがなる役（civ=一般人 / killer=殺人鬼 / police=警察）
  let banner = { text: "", t: 0 };  // 画面の上に出す知らせ（裏切り者が変身した、など）
  let zoneOn = false;            // 安全地帯（なし / あり。ルールとは別にえらぶ）
  let speedPotionOn = false;     // 足が速くなる薬（なし / あり。ルールとは別にえらぶ）
  let healPotionOn = false;      // ライフ回復薬（なし / あり。タッチ2回のときだけ落ちる）
  let potionOn = false;          // どちらかの薬があるか
  let potions = [];              // いま落ちている薬 [{x, y, kind}]（kind: speed=足が速くなる / heal=ライフ1回復）
  let potionNext = 0;            // つぎに薬が落ちる時間（ゲーム開始からの秒）
  let touchNeed = 1;             // 捕まるまでのタッチ回数（1回 / 2回。ルールとは別にえらぶ）
  let myElem = 0;                // 火草水鬼で、あなたがなる属性（0=火 / 1=草 / 2=水）
  let oniCount = 1;              // はじめの鬼の数
  let startOnis = 1;             // いまのゲームのはじめの鬼の数（増え鬼の速さの計算に使う）
  let firstOni = 1;              // 最初の鬼（0=あなた, 1=CPU。人数が3人以上のときのCPUは、CPUの中からランダム）
  const keys = {};

  const you = () => players[0];
  const isBetray = () => rule === "betray" || rule === "wolf"; // 裏切り鬼と人狼鬼は、ほぼ同じ進行（人狼鬼は最初の鬼がいない）
  const traitorWord = () => rule === "wolf" ? "人狼" : "裏切り者";
  const onis = () => players.filter((p) => p.isOni);
  const runners = () => players.filter((p) => !p.isOni);          // 鬼でない人（こおった人もふくむ）
  const freeRunners = () => players.filter((p) => !p.isOni && !p.iced); // 動ける逃げる側
  // iced は「動けない」の印（氷鬼=こおった / バナナ鬼=バナナになった / ケイドロ=檻の中）
  const ICED_ICON = { ice: "🧊", banana: "🍌", kei: "🔒", betray: "🔒", wolf: "🔒" };
  const ROLE_ICON = { civ: "🧑", killer: "🔪", police: "👮" };   // 超ケイドロの役
  const SUN_ICON = { sun: "☀️", fire: "🔥", oni: "👹" };   // 太陽氷鬼の役
  const SUN_LABEL = { sun: "太陽", fire: "火", oni: "鬼" };
  const ROLE_LABEL = { civ: "一般人", killer: "殺人鬼", police: "警察" };
  const SUPER_FILL = { civ: "rgba(125, 255, 168, 0.18)", killer: "rgba(255, 90, 90, 0.35)", police: "rgba(90, 150, 255, 0.4)" };
  // 火草水鬼: 属性 0=火 1=草 2=水。BEATS[e] は、e が強い（タッチして変えられる）相手の属性。火→草→水→火
  const ELEM_ICON = ["🔥", "🌿", "💧"];
  const ELEM_LABEL = ["火", "草", "水"];
  const ELEM_FILL = ["rgba(255, 110, 60, 0.38)", "rgba(110, 230, 110, 0.32)", "rgba(80, 170, 255, 0.38)"];
  const BEATS = [1, 2, 0];
  const predatorOf = (e) => (e + 2) % 3; // e に強い（e をつかまえる）属性
  const icon = (p) => rule === "elem" ? (p.out ? "💀" : ELEM_ICON[p.elem] || "🏃") : rule === "super" ? ROLE_ICON[p.role] : rule === "sunice" ? (p.isOni ? "👹" : p.iced ? "🧊" : SUN_ICON[p.role]) : (p.isOni ? (rule === "kei" ? "👮" : "👹") : p.iced ? (ICED_ICON[rule] || "🧊") : "🏃");

  // いまの鬼の速さ（増え鬼は、鬼が増えるほど遅くなる）
  function oniSpeedNow() {
    if (rule !== "grow") return CFG.oniSpeed;
    return CFG.oniSpeed * Math.max(CFG.growMinSpeed, 1 - CFG.growSlow * (onis().length - startOnis));
  }

  function newGame() {
    players = [];
    for (let i = 0; i < modeCount; i++) {
      players.push({
        x: SPAWNS[i][0], y: SPAWNS[i][1], color: COLORS[i], isYou: i === 0,
        name: nameOf(i), idx: i,
        isOni: false, traitor: false, betrayAt: 0, hits: 0, zoneT: CFG.zoneSec, role: null, elem: 0, out: false, orig: false, iced: false, peeled: false, touching: false, freeze: 0, safe: 0, boost: 0, ai: { t: 0, dir: [0, 0], backT: 0 },
      });
    }
    if (rule === "super") {
      // 超ケイドロ: あなたは選んだ役、のこりの役はCPUにランダムでくばる（一般人1・殺人鬼2・警察1）
      const rest = ["civ", "killer", "killer", "police"];
      rest.splice(rest.indexOf(myRole), 1);
      rest.sort(() => Math.random() - 0.5);
      players.forEach((p, i) => { p.role = i === 0 ? myRole : rest[i - 1]; });
      players.forEach((p) => {
        p.freeze = p.role === "killer" ? CFG.superKillerWaitSec : p.role === "police" ? CFG.freezeSec : 0;
      });
    } else if (rule === "elem") {
      // 火草水鬼: あなたは選んだ属性、のこりはCPUにランダム（3人=各1人、6人=各2人）
      const rest = modeCount === 6 ? [0, 0, 1, 1, 2, 2] : [0, 1, 2];
      rest.splice(rest.indexOf(myElem), 1);
      rest.sort(() => Math.random() - 0.5);
      players.forEach((p, i) => {
        p.elem = i === 0 ? myElem : rest[i - 1];
        p.out = false;
        p.outAt = 0;
        p.freeze = CFG.freezeSec; // 全員、最初は止まる
      });
    } else if (rule === "sunice") {
      // 太陽氷鬼: あなたは選んだ役、のこりの役はCPUにランダム（太陽1・火2・鬼1）
      const rest = ["sun", "fire", "fire", "oni"];
      rest.splice(rest.indexOf(mySun), 1);
      rest.sort(() => Math.random() - 0.5);
      players.forEach((p, i) => {
        p.role = i === 0 ? mySun : rest[i - 1];
        p.melt = 0;
        if (p.role === "oni") { p.isOni = true; p.orig = true; p.freeze = CFG.freezeSec; startOnis = 1; }
        else p.safe = CFG.freezeSec;
      });
    } else if (rule === "wolf") {
      // 人狼鬼: 最初の鬼はいない（全員が逃げる側。人狼が変身して、鬼は合計1人になる）
      startOnis = 0;
    } else {
    // はじめの鬼: 「あなた」をえらんだら あなた（＋足りないぶんはCPUからランダム）、「CPU」ならCPUからランダム
    const cpuIdx = players.map((p) => p.idx).filter((i) => i > 0).sort(() => Math.random() - 0.5);
    const picks = firstOni === 0 ? [0, ...cpuIdx.slice(0, oniCount - 1)] : cpuIdx.slice(0, oniCount);
    startOnis = picks.length;
    const wait = rule === "grow" ? CFG.growWaitSec : CFG.freezeSec; // 増え鬼は、最初に長く待つ
    picks.forEach((i) => {
      players[i].isOni = true;
      players[i].orig = true; // はじめの鬼（増え鬼で全員が鬼になったとき、勝つのはこの人たち）
      players[i].freeze = wait;
    });
    players.forEach((p) => { if (!p.isOni) p.safe = wait; });
    }
    if (isBetray()) {
      // 裏切り者: 鬼でない人のなかからランダムに1人（あなたが選ばれることもある）。CPUの裏切り者は、ランダムな時間に変身する
      const cand = players.filter((p) => !p.isOni);
      const t = cand[Math.floor(Math.random() * cand.length)];
      t.traitor = true;
      t.betrayAt = 8 + Math.random() * (modeSec * 0.5);
    }
    banner.t = 0;
    potions = [];
    potionNext = CFG.potionEverySec;
    timeLeft = modeSec;
    updateHud();
  }

  // ---- 入力 ----
  const KEYMAP = {
    ArrowLeft: "l", ArrowRight: "r", ArrowUp: "u", ArrowDown: "d",
    a: "l", d: "r", w: "u", s: "d", A: "l", D: "r", W: "u", S: "d",
    v: "l", b: "u", n: "r", " ": "d", V: "l", B: "u", N: "r", // v=左 b=上 n=右 スペース=下
  };
  // えらべる人数（氷鬼・ケイドロは2人だと1回で終わってしまうので、3人から）
  const needsMates = () => rule === "ice" || rule === "banana" || rule === "kei"; // 助けあう仲間（逃げる側）が2人以上いるルール
  const availCounts = () => rule === "super" || rule === "sunice" ? [4] : rule === "elem" ? CFG.elemCounts : isBetray() ? [4, 5, 6] : CFG.counts.filter((n) => !(needsMates() && n === 2)); // 超ケイドロは4人だけ、火草水鬼は3人か6人
  // えらべる鬼の数（逃げる側が、ふつうは1人以上、助けあうルールは2人以上のこるように）
  const availOnis = () => rule === "super" || rule === "elem" || rule === "sunice" || isBetray() ? [] : CFG.onis.filter((n) => modeCount - n >= (needsMates() ? 2 : 1));
  const cycle = (list, cur, step) => list[(list.indexOf(cur) + step + list.length) % list.length];
  window.addEventListener("keydown", (e) => {
    if (state === "play" && isBetray() && e.key === "Enter") { e.preventDefault(); transform(you()); return; } // 裏切り者が鬼に変身
    if (state === "title" || state === "result") {
      // 開始前・結果の画面: 矢印キーで設定を変える（← →: 時間 / ↑ ↓: 人数）
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); startCountdown(); return; }
      if (e.key === "ArrowLeft") setMode(cycle(CFG.modes, modeSec, -1));
      else if (e.key === "ArrowRight") setMode(cycle(CFG.modes, modeSec, 1));
      else if (e.key === "ArrowUp") setCount(cycle(availCounts(), modeCount, -1));
      else if (e.key === "ArrowDown") setCount(cycle(availCounts(), modeCount, 1));
      else if (rule === "super" && e.key >= "1" && e.key <= "3") setFirst(["civ", "killer", "police"][Number(e.key) - 1]);
      else if (rule === "sunice" && e.key >= "1" && e.key <= "3") setFirst(["sun", "fire", "oni"][Number(e.key) - 1]); // 1=太陽 2=火 3=鬼
      else if (rule === "elem" && e.key >= "1" && e.key <= "3") setFirst(Number(e.key) - 1); // 1=火 2=草 3=水
      else if (rule !== "super" && rule !== "elem" && rule !== "sunice" && e.key === "1") setFirst(0);
      else if (rule !== "super" && rule !== "elem" && rule !== "sunice" && e.key === "2") setFirst(1);
      else if (e.key === "h") setRule("elem");
      else if (e.key === "t" && rule !== "sunice") setTouch(touchNeed === 1 ? 2 : 1);
      else if (e.key === "g") setZone(!zoneOn);
      else if (e.key === "p") setPotion("speed", !speedPotionOn);
      else if (e.key === "e") setPotion("heal", !healPotionOn);
      else if (e.key === "r") setRule("betray");
      else if (e.key === "j") setRule("wolf");
      else if (e.key === "i") setRule("sunice");
      else if (e.key === "z") setRule("swap");
      else if (e.key === "x") setRule("grow");
      else if (e.key === "c") setRule("ice");
      else if (e.key === "o" && availOnis().length) setOnis(cycle(availOnis(), oniCount, 1));
      else if (e.key === "u") setRule("super");
      else if (e.key === "l") setRule("banana");
      else if (e.key === "k") setRule("kei");
    }
    if (KEYMAP[e.key]) { keys[KEYMAP[e.key]] = true; e.preventDefault(); }
  });
  window.addEventListener("keyup", (e) => { if (KEYMAP[e.key]) keys[KEYMAP[e.key]] = false; });
  window.addEventListener("blur", () => { for (const k in keys) keys[k] = false; endStick(); });

  // ---- スマホ用スティック（x, y は -1〜1。向きだけ使って、速さはいつもの速さ） ----
  const stick = { x: 0, y: 0 };
  const stickEl = $("stick"), knobEl = $("knob");
  let stickId = null;
  if ("ontouchstart" in window || navigator.maxTouchPoints > 0) document.body.classList.add("touch");
  function moveStick(e) {
    const r = stickEl.getBoundingClientRect();
    const R = r.width / 2, lim = R - knobEl.offsetWidth / 2; // つまみが動ける範囲
    const vx = e.clientX - (r.left + R), vy = e.clientY - (r.top + R);
    const len = Math.hypot(vx, vy);
    const k = len > lim ? lim / len : 1;
    knobEl.style.transform = `translate(${vx * k}px, ${vy * k}px)`;
    if (len < lim * 0.25) { stick.x = 0; stick.y = 0; } // まん中のあたりは、止まる
    else { stick.x = vx / len; stick.y = vy / len; }
  }
  function endStick() {
    stickId = null;
    stick.x = 0; stick.y = 0;
    knobEl.style.transform = "";
  }
  stickEl.addEventListener("pointerdown", (e) => { stickId = e.pointerId; stickEl.setPointerCapture(e.pointerId); moveStick(e); e.preventDefault(); });
  stickEl.addEventListener("pointermove", (e) => { if (e.pointerId === stickId) moveStick(e); });
  stickEl.addEventListener("pointerup", (e) => { if (e.pointerId === stickId) endStick(); });
  stickEl.addEventListener("pointercancel", (e) => { if (e.pointerId === stickId) endStick(); });
  // 裏切り者・人狼の「変身」ボタン（キーボードのEnterと同じ）
  $("transform-btn").addEventListener("click", () => { if (state === "play" && isBetray()) transform(you()); });
  $("ov-btn").addEventListener("click", startCountdown);
  $("ov-btn").addEventListener("keydown", (e) => { if (e.key === " ") e.preventDefault(); });

  // ---- ルール・制限時間・人数・最初の鬼の選択 ----
  const all = (sel) => Array.from(document.querySelectorAll(sel));
  const modeBtns = all(".mode");
  const countBtns = all(".pcount");
  const ruleBtns = all(".rule");
  const oniBtns = all(".onicount");
  const touchBtns = all(".touchn");
  // 鬼の数のボタン（えらべないものは消す。えらべなくなっていたら1体にもどす）
  function syncOnis() {
    if (!availOnis().includes(oniCount)) oniCount = 1;
    $("oni-row").classList.toggle("hidden", !availOnis().length); // 超ケイドロでは、鬼の数はえらべない
    oniBtns.forEach((b) => {
      b.classList.toggle("hidden", !availOnis().includes(Number(b.dataset.n)));
      b.classList.toggle("on", Number(b.dataset.n) === oniCount);
    });
  }
  function setOnis(n) {
    oniCount = n;
    syncOnis();
    if (state === "title") newGame();
  }
  oniBtns.forEach((b) => b.addEventListener("click", () => setOnis(Number(b.dataset.n))));
  function setRule(r) {
    rule = r;
    countBtns.forEach((b) => b.classList.toggle("hidden", !availCounts().includes(Number(b.dataset.n))));
    if (!availCounts().includes(modeCount)) setCount(availCounts()[0]); // 氷鬼・ケイドロで2人だったら3人にする
    renderFirsts();
    syncOnis();
    ruleBtns.forEach((b) => b.classList.toggle("on", b.dataset.rule === r));
    $("touch-label").classList.toggle("hidden", r === "sunice"); // 太陽氷鬼は、タッチ回数の選択を出さない
    touchBtns.forEach((b) => b.classList.toggle("hidden", r === "sunice"));
    $("ov-body").textContent = RULES[r].text + "\n矢印キーで動かそう。";
    if (state === "title") newGame();
  }
  ruleBtns.forEach((b) => b.addEventListener("click", () => setRule(b.dataset.rule)));
  // タッチ回数（ルールとは別。1回=ふつう / 2回=2回タッチされて初めて捕まる）
  function setTouch(n) {
    touchNeed = n;
    touchBtns.forEach((b) => b.classList.toggle("on", Number(b.dataset.n) === n));
  }
  touchBtns.forEach((b) => b.addEventListener("click", () => setTouch(Number(b.dataset.n))));
  // 安全地帯（ルールとは別。なし / あり）
  const zoneBtns = all(".zonen");
  function setZone(on) {
    zoneOn = on;
    zoneBtns.forEach((b) => b.classList.toggle("on", (b.dataset.z === "1") === on));
  }
  zoneBtns.forEach((b) => b.addEventListener("click", () => setZone(b.dataset.z === "1")));
  // 薬モード（ルールとは別。なし / あり）
  const potionBtns = all(".potionn");
  function setPotion(kind, on) {
    if (kind === "speed") speedPotionOn = on; else healPotionOn = on;
    potionOn = speedPotionOn || healPotionOn;
    potionBtns.forEach((b) => {
      if (b.dataset.k === kind) b.classList.toggle("on", (b.dataset.v === "1") === on);
    });
  }
  potionBtns.forEach((b) => b.addEventListener("click", () => setPotion(b.dataset.k, b.dataset.v === "1")));
  // スマホのスティックの場所（左下 / 右下。えらんだ側をブラウザに覚えておく）
  let stickSide = "left";
  try { if (localStorage.getItem("onigokko-stick-side") === "right") stickSide = "right"; } catch (e) { /* 覚えられなくても動く */ }
  const sideBtns = all(".sidebtn");
  function setStickSide(s) {
    stickSide = s;
    try { localStorage.setItem("onigokko-stick-side", s); } catch (e) { /* 覚えられなくても動く */ }
    $("pad").classList.toggle("right", s === "right");
    sideBtns.forEach((b) => b.classList.toggle("on", b.dataset.side === s));
  }
  sideBtns.forEach((b) => b.addEventListener("click", () => setStickSide(b.dataset.side)));
  function setMode(sec) {
    modeSec = sec;
    modeBtns.forEach((b) => b.classList.toggle("on", Number(b.dataset.sec) === sec));
    if (state === "title") { timeLeft = sec; updateHud(); }
  }
  function setCount(n) {
    modeCount = n;
    countBtns.forEach((b) => b.classList.toggle("on", Number(b.dataset.n) === n));
    renderFirsts();
    syncOnis();
    if (state === "title") { newGame(); }
  }
  // 最初の鬼の選択（人数に合わせてボタンを作り直す）
  function nameOf(i) { return i === 0 ? "あなた" : modeCount === 2 ? "CPU" : `CPU${i}`; }
  function renderFirsts() {
    const box = $("firsts");
    box.classList.toggle("hidden", rule === "wolf"); // 人狼鬼は、最初の鬼がいない
    box.innerHTML = `<span class="mode-label">${rule === "super" || rule === "sunice" ? "あなたの役" : rule === "elem" ? "あなたの属性" : rule === "kei" ? "警察" : "最初の鬼"}</span>`;
    // 3人以上でも、えらぶのは「あなた」か「CPU」だけ（超ケイドロは、あなたの役をえらぶ。火草水鬼は、あなたの属性をえらぶ）
    const items = rule === "super" ? [["civ", "一般人"], ["killer", "殺人鬼"], ["police", "警察"]]
      : rule === "sunice" ? [["sun", "☀️ 太陽"], ["fire", "🔥 火"], ["oni", "👹 鬼"]]
      : rule === "elem" ? [[0, "🔥 火"], [1, "🌿 草"], [2, "💧 水"]]
      : [[0, "あなた"], [1, "CPU"]];
    const cur = rule === "super" ? myRole : rule === "sunice" ? mySun : rule === "elem" ? myElem : firstOni;
    items.forEach(([v, label]) => {
      const b = document.createElement("button");
      b.className = "first" + (v === cur ? " on" : "");
      b.textContent = label;
      b.addEventListener("click", () => setFirst(v));
      box.appendChild(b);
    });
  }
  function setFirst(v) {
    if (rule === "super") myRole = v; else if (rule === "sunice") mySun = v; else if (rule === "elem") myElem = v; else firstOni = v;
    renderFirsts();
    if (state === "title") newGame();
  }
  modeBtns.forEach((b) => b.addEventListener("click", () => setMode(Number(b.dataset.sec))));
  countBtns.forEach((b) => b.addEventListener("click", () => setCount(Number(b.dataset.n))));

  // ---- 進行 ----
  function startCountdown() {
    newGame();
    state = "count";
    countLeft = CFG.countdown;
    $("overlay").classList.add("hidden");
    $("count").classList.remove("hidden");
    $("ov-btn").blur();
  }

  // kind: "oni" = 鬼が全員をつかまえた（鬼の勝ち） / "time" = 時間切れ（鬼だった人の負け）
  function endGame(kind) {
    state = "result";
    const me = you();
    let win, body;
    if (kind === "oni") {
      win = me.orig;
      body = win
        ? (rule === "ice" || rule === "sunice" ? "全員をこおらせた！" : rule === "banana" ? "全員をバナナにした！" : rule === "kei" ? "全員を檻に入れた！" : "全員をつかまえた！")
        : (rule === "ice" || rule === "sunice" ? "全員こおってしまった…" : rule === "banana" ? "全員バナナになってしまった…" : rule === "kei" ? "全員檻に入れられてしまった…" : "全員が鬼になってしまった…");
    } else {
      win = !me.isOni;
      if (rule === "swap") {
        body = win ? `時間切れのとき、${onis().map((o) => o.name).join("・")}が鬼だった！` : "時間切れのとき、あなたが鬼だった…";
      } else {
        body = win ? "時間切れまで逃げ切った！" : `時間切れのとき、あなたは${rule === "kei" ? "警察" : "鬼"}だった…`;
      }
    }
    window.TKSound?.play(win ? "win" : "lose");
    $("ov-title").textContent = win ? "🎉 あなたの勝ち！" : "😢 あなたの負け…";
    $("ov-body").textContent = body;
    $("ov-btn").textContent = "もう一度（Enter）";
    $("overlay").classList.remove("hidden");
  }

  // 裏切り鬼: 裏切り者が鬼に変身する（鬼は合計2人になる）
  function transform(p) {
    if (!p.traitor || p.isOni || state !== "play") return;
    p.isOni = true;
    p.iced = false;   // つかまっていても、変身すれば動ける鬼になる
    p.hits = 0;
    p.freeze = CFG.betrayFreezeSec;
    window.TKSound?.play('alert');
    banner = { text: `⚠ ${traitorWord()}は ${p.name}！ 鬼に変身した！`, t: 3 };
    updateHud();
  }

  // 裏切り鬼の勝ち負け。kind: "oni"=鬼チーム（最初の鬼＋裏切り者）が全員をつかまえた / "time"=時間切れ（逃げる側の勝ち）
  function endBetray(kind) {
    state = "result";
    const me = you();
    const onisWin = kind === "oni";
    const win = (me.orig || me.traitor) === onisWin; // あなたが鬼チームか、逃げる側か
    const t = players.find((p) => p.traitor);
    window.TKSound?.play(win ? "win" : "lose");
    $("ov-title").textContent = win ? "🎉 あなたの勝ち！" : "😢 あなたの負け…";
    $("ov-body").textContent = `${onisWin ? "鬼チームが全員をつかまえた！" : "時間切れ！ 逃げ切った！"}\n🎭 ${traitorWord()}は${t.name}だった！`;
    $("ov-btn").textContent = "もう一度（Enter）";
    $("overlay").classList.remove("hidden");
  }

  // タッチ2回モード: 1回目のタッチは「あと1回」にするだけで、捕まえない（true を返す）。タッチした人は少し止まり、された人はしばらく捕まらない。2回目で false（捕まえる）
  function absorbTouch(o, q) {
    if (touchNeed < 2 || rule === "sunice") return false; // 太陽氷鬼は、タッチ2回の設定を使わない
    q.hits = (q.hits || 0) + 1;
    if (q.hits < 2) {
      window.TKSound?.play('miss');
      q.safe = CFG.touchSafeSec;
      o.freeze = Math.max(o.freeze, CFG.touchFreezeSec);
      return true;
    }
    q.hits = 0;
    return false;
  }

  // 鬼 o が逃げる側 q にタッチしたときの処理
  function tagged(o, q) {
    if (absorbTouch(o, q)) return;  // タッチ2回のとき、1回目はここまで
    window.TKSound?.play('hit');
    if (rule === "swap") {          // 鬼が交代する
      o.isOni = false;
      o.safe = CFG.freezeSec;       // 前の鬼は、しばらく捕まらない
      q.isOni = true;
      q.freeze = CFG.freezeSec;     // 新しい鬼は、しばらく止まる
    } else if (rule === "grow") {   // 仲間（鬼）が増える。つかまえたら、鬼は全員しばらく止まる
      q.isOni = true;
      onis().forEach((x) => { x.freeze = CFG.growFreezeSec; });
    } else if (rule === "kei") {    // ケイドロ: 檻に入れられる（鬼は止まらない）
      jail(q);
    } else if (rule === "banana") { // バナナ鬼: バナナになる（仲間に2回タッチしてもらうまで動けない）
      q.iced = true;
      q.peeled = false;   // まだ皮がむけていない（1回タッチで皮がむけて、2回目のタッチで復活）
      q.touching = true;  // いまそばにいる仲間は、いったんはなれてから、タッチしなおす
    } else {                        // 氷鬼・太陽氷鬼: こおる
      q.iced = true;
      q.melt = 0;
      q.touching = true;  // いまそばにいる仲間は、いったんはなれてから、タッチしなおす（太陽氷鬼の火）
    }
  }

  // 檻に入れる（入れた順に、檻の中の場所にならべる）
  function jail(q) {
    const used = players.filter((x) => x.iced).length;
    const slot = JAIL_SLOTS[used % JAIL_SLOTS.length];
    q.x = slot[0]; q.y = slot[1];
    q.iced = true;
    window.TKSound?.play('hit');
  }

  // ケイドロ: 檻の中の人を全員出す（左右の入口の外に立たせて、しばらく捕まらない）
  function releaseJail() {
    window.TKSound?.play('levelup');
    runners().filter((q) => q.iced).forEach((q, i) => {
      const s = JAIL_EXITS[i % JAIL_EXITS.length];
      q.x = s[0]; q.y = s[1];
      q.iced = false;
      q.safe = CFG.jailSafeSec;
    });
  }

  // 超ケイドロの勝ち負け。kind: "killer"=殺人鬼が一般人をつかまえた / "jail"=殺人鬼が全員檻に入った / "time"=時間切れ
  function endSuper(kind) {
    state = "result";
    const win = (you().role === "killer") === (kind === "killer");
    window.TKSound?.play(win ? "win" : "lose");
    $("ov-title").textContent = win ? "🎉 あなたの勝ち！" : "😢 あなたの負け…";
    $("ov-body").textContent = kind === "killer" ? "殺人鬼が一般人をつかまえた！"
      : kind === "jail" ? "警察が殺人鬼を全員檻に入れた！" : "時間切れまで一般人が逃げ切った！";
    $("ov-btn").textContent = "もう一度（Enter）";
    $("overlay").classList.remove("hidden");
  }

  function updateSuper(dt) {
    const police = players.find((p) => p.role === "police");
    const civ = players.find((p) => p.role === "civ");
    const killers = players.filter((p) => p.role === "killer");
    players.forEach((p) => {
      if (p.iced || p.freeze > 0) return;
      if (p.isYou) stepYou(dt);
      else if (cpuPotion(p, dt)) return;
      else if (p.role === "police") cpuChase(p, dt, killers.filter((k) => !k.iced));
      else if (p.role === "killer") cpuKiller(p, dt, police, civ);
      else cpuFlee(p, dt, killers.filter((k) => !k.iced), [], false);
    });
    // 檻の外の殺人鬼が檻にタッチしたら、中の殺人鬼を全員出す
    if (killers.some((k) => k.iced) &&
        killers.some((k) => !k.iced && hitsRect(k.x, k.y, CFG.radius + CFG.jailTouch, CAGE))) {
      releaseJail();
    }
    // 警察が、いちばん近い（つかまえられる）殺人鬼にタッチしたら、檻に入れる
    if (police.freeze <= 0) {
      let hit = null, hitD = CFG.radius * 2;
      killers.forEach((k) => {
        if (k.iced || k.safe > 0 || shielded(k)) return;
        const d = Math.hypot(police.x - k.x, police.y - k.y);
        if (d < hitD) { hitD = d; hit = k; }
      });
      if (hit && !absorbTouch(police, hit)) jail(hit);
    }
    // 殺人鬼が一般人にタッチしたら、殺人鬼の勝ち
    const catcher = civ.safe <= 0 && !shielded(civ) ? killers.find((k) => !k.iced && k.freeze <= 0 && Math.hypot(k.x - civ.x, k.y - civ.y) < CFG.radius * 2) : null;
    if (catcher && !absorbTouch(catcher, civ)) {
      updateHud(); endSuper("killer"); return;
    }
    if (killers.every((k) => k.iced)) { updateHud(); endSuper("jail"); return; }
    if (timeLeft <= 0) { timeLeft = 0; updateHud(); endSuper("time"); return; }
    updateHud();
  }

  // 火草水鬼の勝ち負けと順位（属性ごと。6人なら、火が何位・水が何位・草が何位）。kind: "all"=生き残りが1つの属性だけになった / "time"=時間切れ
  // 順位: 生き残りが多い属性が上。全滅した属性は、最後の1人が遅くまで残った属性が上。同じ条件なら同順位（1位が2つなら次は3位）
  function endElem(kind) {
    state = "result";
    const cnt = [0, 0, 0], last = [0, 0, 0]; // cnt=生き残りの人数 / last=その属性の人が最後にやられた時間
    players.forEach((p) => { if (!p.out) cnt[p.elem]++; else last[p.elem] = Math.max(last[p.elem], p.outAt); });
    const key = (e) => (cnt[e] > 0 ? 1000 + cnt[e] : last[e]);
    const rankOf = (e) => 1 + [0, 1, 2].filter((x) => key(x) > key(e)).length;
    const order = [0, 1, 2].sort((a, b) => rankOf(a) - rankOf(b) || a - b);
    const MEDAL = { 1: "🥇", 2: "🥈", 3: "🥉" };
    const podium = order.map((e) => `${MEDAL[rankOf(e)]}${ELEM_ICON[e]}${ELEM_LABEL[e]}（残り${cnt[e]}人）`).join("　");
    const mine = you().elem, my = rankOf(mine); // やられても、あなたの属性の順位で勝ち負けが決まる
    const tops = order.filter((e) => rankOf(e) === 1);
    let title;
    if (my === 1) title = tops.length > 1 ? `🤝 ${ELEM_ICON[mine]}${ELEM_LABEL[mine]}は1位（引き分け）` : `🎉 ${ELEM_ICON[mine]}${ELEM_LABEL[mine]}が1位！ あなたの勝ち！`;
    else title = `😢 ${ELEM_ICON[mine]}${ELEM_LABEL[mine]}は${my}位… あなたの負け`;
    const first = kind === "all" ? `${ELEM_ICON[tops[0]]}${ELEM_LABEL[tops[0]]}だけが生き残った！` : "時間切れ！";
    window.TKSound?.play(my !== 1 ? "lose" : tops.length > 1 ? "even" : "win");
    $("ov-title").textContent = title;
    $("ov-body").textContent = `${first}\n${podium}`;
    $("ov-btn").textContent = "もう一度（Enter）";
    $("overlay").classList.remove("hidden");
  }

  // 火草水鬼の進行。強い属性にタッチされた人はやられる（その場で動けなくなる）
  function updateElem(dt) {
    players.forEach((p) => {
      if (p.out || p.freeze > 0) return;
      if (p.isYou) stepYou(dt);
      else if (!cpuPotion(p, dt)) cpuElem(p, dt);
    });
    players.forEach((a) => {
      if (a.out || a.freeze > 0) return;
      let hit = null, hitD = CFG.radius * 2;
      players.forEach((b) => {
        if (b.out || b.safe > 0 || shielded(b) || b.elem !== BEATS[a.elem]) return;
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < hitD) { hitD = d; hit = b; }
      });
      if (hit && !absorbTouch(a, hit)) { hit.out = true; hit.outAt = modeSec - timeLeft; window.TKSound?.play('hit'); } // やられた時間（順位に使う）
    });
    updateHud();
    const alive = players.filter((p) => !p.out);
    if (alive.every((p) => p.elem === alive[0].elem)) { endElem("all"); return; }
    if (timeLeft <= 0) { timeLeft = 0; updateHud(); endElem("time"); }
  }

  // 火草水鬼のCPU: 自分に強い属性が近くにいたら逃げる / そうでなければ、自分が強い属性を追う（同じ属性の仲間とは離れる）
  function cpuElem(p, dt) {
    const prey = players.filter((q) => !q.out && q.elem === BEATS[p.elem]);
    const preds = players.filter((q) => !q.out && q.elem === predatorOf(p.elem));
    const mates = players.filter((q) => !q.out && q !== p && q.elem === p.elem);
    const nearPred = preds.length ? Math.min(...preds.map((o) => Math.hypot(o.x - p.x, o.y - p.y))) : Infinity;
    // 逃げる/追うの切りかえがふらつかないよう、逃げ始めたら少し長めに逃げる
    p.ai.fleeing = preds.length > 0 && (nearPred < (p.ai.fleeing ? 260 : 190) || !prey.length);
    if (p.ai.fleeing) cpuFlee(p, dt, preds, mates, false);
    else cpuChase(p, dt, prey);
  }

  // 薬モード: 落ちている薬を、CPUがとりにいく。それぞれの薬に、いちばん近い（拾える）CPU1人だけが向かう（みんなで群がらない）。
  // 追ってくる相手がすぐ近くにいる人は、とりにいかず、ふだんの動き（逃げる）をする。動いたら true を返す
  function cpuPotion(p, dt) {
    if (!potionOn || !potions.length || p.isYou) return false;
    const rivals = players.filter((q) => !q.isYou && !q.iced && !q.out && q.freeze <= 0);
    let target = null, mine = Infinity;
    potions.forEach((pt) => {
      if (!canTake(p, pt)) return;
      if (!pt.field) pt.field = distField([[pt.x, pt.y]]);
      const steps = (q) => pt.field[cellRow(q.y)][cellCol(q.x)];
      const s = steps(p);
      if (!isFinite(s) || s >= mine) return;
      if (rivals.some((q) => q !== p && canTake(q, pt) && steps(q) < s)) return;
      target = pt; mine = s;
    });
    if (!target) return false;
    const f = target.field;
    const chasers = rule === "elem" ? players.filter((q) => !q.out && q.elem === predatorOf(p.elem))
      : rule === "super" ? (p.role === "civ" ? players.filter((q) => q.role === "killer" && !q.iced) : p.role === "killer" ? players.filter((q) => q.role === "police") : [])
      : p.isOni ? [] : onis().filter((o) => o.freeze <= 0);
    if (chasers.some((o) => Math.hypot(o.x - p.x, o.y - p.y) < 140)) return false;
    let tx = target.x, ty = target.y;
    if (mine > 1.5) { // 遠いうちは、マス目の経路にそって近づく
      const c = cellCol(p.x), r = cellRow(p.y);
      let best = mine, bc = c, br = r;
      for (const [dc, dr] of DIRS8) {
        if (!canStep(c, r, dc, dr)) continue;
        const v = f[r + dr][c + dc];
        if (v < best) { best = v; bc = c + dc; br = r + dr; }
      }
      tx = bc * CELL + CELL / 2; ty = br * CELL + CELL / 2;
    }
    const vx = tx - p.x, vy = ty - p.y, len = Math.hypot(vx, vy) || 1;
    const sp = p.isOni ? oniSpeedNow() : CFG.runnerSpeed;
    moveBy(p, (vx / len) * sp * dt, (vy / len) * sp * dt);
    return true;
  }

  // 人間の動き
  function stepYou(dt) {
    const p = you();
    if (p.iced) return;
    let dx = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
    let dy = (keys.d ? 1 : 0) - (keys.u ? 1 : 0);
    if (stick.x || stick.y) { dx = stick.x; dy = stick.y; } // スティックは、どの向きにも動かせる
    if (p.isOni && p.freeze > 0) return;
    const len = Math.hypot(dx, dy) || 1;
    const sp = p.isOni ? oniSpeedNow() : CFG.runnerSpeed;
    moveBy(p, (dx / len) * sp * dt, (dy / len) * sp * dt);
  }

  // CPU（鬼のとき）: 経路でいちばん近い（動ける）逃げる側を、最短経路で追いかける
  function cpuChase(p, dt, cands = freeRunners()) {
    if (p.freeze > 0) return;
    const fromMe = distField([[p.x, p.y]]);
    let target = null, bestD = Infinity;
    // 鬼が2体以上のときは、ほかの鬼が追っている相手をさけて、手分けする（増え鬼はそのまま）
    const taken = rule === "grow" ? [] : onis().filter((o) => o !== p).map((o) => o.target);
    cands.forEach((q) => {
      const d = fromMe[cellRow(q.y)][cellCol(q.x)] + (q.safe > 0 ? 6 : 0) + (shielded(q) ? 8 : 0) + (taken.includes(q) ? 5 : 0) - (q.hits ? 3 : 0); // タッチ2回: 1回タッチ済みの相手をねらう
      if (d < bestD) { bestD = d; target = q; }
    });
    p.target = target;
    if (!target) return;
    const dx = target.x - p.x, dy = target.y - p.y;
    let vx = dx, vy = dy;
    if (Math.hypot(dx, dy) > 70) {
      const field = distField([[target.x, target.y]]);
      const c = cellCol(p.x), r = cellRow(p.y);
      let best = field[r][c], bc = c, br = r;
      for (const [dc, dr] of DIRS8) {
        if (!canStep(c, r, dc, dr)) continue;
        const v = field[r + dr][c + dc];
        if (v < best) { best = v; bc = c + dc; br = r + dr; }
      }
      if (bc !== c || br !== r) {
        vx = bc * CELL + CELL / 2 - p.x;
        vy = br * CELL + CELL / 2 - p.y;
      }
    }
    const len = Math.hypot(vx, vy) || 1;
    const sp = oniSpeedNow();
    moveBy(p, (vx / len) * sp * dt, (vy / len) * sp * dt);
  }

  // 決めた場所までの歩数の地図（field）にそって、1歩ずつ進む（鬼の速さで）。行きどまりなら檻の中心へ
  function stepAlong(p, field, dt) {
    const c = cellCol(p.x), r = cellRow(p.y);
    let best = field[r][c], bc = c, br = r;
    for (const [dc, dr] of DIRS8) {
      if (!canStep(c, r, dc, dr)) continue;
      const v = field[r + dr][c + dc];
      if (v < best) { best = v; bc = c + dc; br = r + dr; }
    }
    const vx = (bc !== c || br !== r) ? bc * CELL + CELL / 2 - p.x : CAGE.x + CAGE.w / 2 - p.x;
    const vy = (bc !== c || br !== r) ? br * CELL + CELL / 2 - p.y : CAGE.y + CAGE.h / 2 - p.y;
    const len = Math.hypot(vx, vy) || 1;
    moveBy(p, (vx / len) * CFG.oniSpeed * dt, (vy / len) * CFG.oniSpeed * dt);
  }

  // 超ケイドロの殺人鬼（CPU）: 警察が近ければ逃げる / 仲間が檻にいれば檻へ助けにいく / それ以外は一般人を追う
  function cpuKiller(p, dt, police, civ) {
    const dPol = Math.hypot(police.x - p.x, police.y - p.y);
    if (dPol < 150 && police.freeze <= 0) cpuFlee(p, dt, [police], [], false);
    else if (players.some((q) => q.role === "killer" && q.iced)) stepAlong(p, distField(JAIL_DOORS), dt);
    else {
      // 2人目の殺人鬼は、一般人の少し先まわりをねらう（2人で同じところを追いかけないように）
      const second = players.filter((q) => q.role === "killer")[1] === p;
      let tx = civ.x + civ.ai.dir[0] * 110, ty = civ.y + civ.ai.dir[1] * 110;
      if (!second || blocked(tx, ty, CFG.radius)) { tx = civ.x; ty = civ.y; }
      cpuChase(p, dt, [{ x: tx, y: ty, safe: civ.safe }]);
    }
  }

  // CPUごとの性格（逃げ方がバラバラになるように）
  //  sep: ほかの逃げる側から離れたがる強さ / noise: 気まぐれ / keep: 今の向きを続ける強さ
  //  home: 自分のスタート位置にもどりたがる強さ / think: 考え直す間隔（秒）
  //  rescue: 氷鬼で、こおった仲間を助けにいきたがる強さ
  const PERSONAS = [
    { sep: 0, noise: 0, keep: 0, home: 0, think: 0.12, rescue: 0 }, // （あなた用。使わない）
    { sep: 0.8, noise: 15, keep: 25, home: 0.0, think: 0.10, rescue: 0.5 }, // CPU1: まじめに鬼から遠くへ
    { sep: 0.5, noise: 70, keep: 50, home: 0.25, think: 0.22, rescue: 0.25 }, // CPU2: 気まぐれ・自分の場所のまわりをうろうろ
    { sep: 1.6, noise: 25, keep: 10, home: 0.5, think: 0.15, rescue: 0.8 }, // CPU3: みんなから離れて、自分の場所を守る
    { sep: 1.0, noise: 40, keep: 30, home: 0.15, think: 0.18, rescue: 0.4 }, // CPU4: ふつうに離れて、わりと自由に動く
    { sep: 0.7, noise: 35, keep: 30, home: 0.2, think: 0.16, rescue: 0 }, // CPU5: （火草水鬼の6人用）ふつうに離れて、少し気まぐれ
  ];

  // CPU（逃げる側のとき）: 鬼から遠くへ。すこし先まで試して、いちばん遠くなる向きを選ぶ。
  // 性格（PERSONAS）と、ほかの逃げる側との距離も考えて、みんなが固まらないようにする
  // chasers: 逃げる相手 / matesIn: はなれたい仲間（なければふつうの逃げる側） / canRescue: こおった仲間を助けにいくか
  function cpuFlee(p, dt, chasers = onis(), matesIn = null, canRescue = true) {
    const ai = p.ai;
    const per = PERSONAS[Math.min(p.idx, PERSONAS.length - 1)];
    if (!chasers.length) { // 人狼鬼: 鬼がまだいない間は、ぶらぶら歩く
      ai.t -= dt;
      if (ai.t <= 0) { ai.t = 1 + Math.random() * 1.5; const a = Math.random() * Math.PI * 2; ai.dir = [Math.cos(a), Math.sin(a)]; }
      moveBy(p, ai.dir[0] * CFG.runnerSpeed * 0.6 * dt, ai.dir[1] * CFG.runnerSpeed * 0.6 * dt);
      return;
    }
    const mates = matesIn || freeRunners().filter((q) => q !== p);
    const frozen = canRescue && !isBetray() ? runners().filter((q) => q.iced) : [];
    const home = SPAWNS[p.idx];
    ai.t -= dt;
    if (ai.t <= 0) {
      ai.t = per.think;
      const field = distField(chasers.map((o) => [o.x, o.y]));
      const nearOni = Math.min(...chasers.map((o) => Math.hypot(o.x - p.x, o.y - p.y)));
      // 鬼が近くにいないときだけ、こおった仲間を助けにいく（いちばん近い仲間）
      // ケイドロは、檻の入口までの経路で近づく（まっすぐだと障害物にひっかかるため）
      let rescue = null, doorField = null;
      if (frozen.length && nearOni > 140) {
        if (rule === "kei") doorField = distField(JAIL_DOORS);
        else rescue = frozen.reduce((a, b) =>
          Math.hypot(a.x - p.x, a.y - p.y) < Math.hypot(b.x - p.x, b.y - p.y) ? a : b);
      }
      ai.rescue = rescue; // バナナ鬼: タッチしにいく相手（1回タッチしたら、いったんはなれて、またタッチする）
      let best = -Infinity, bestDir = [0, 0];
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2;
        const dir = [Math.cos(ang), Math.sin(ang)];
        const q = { x: p.x, y: p.y, isOni: p.isOni, role: p.role }; // （安全地帯に入れないかの判定にも使う）
        for (let s = 0; s < 6; s++) moveBy(q, dir[0] * 24, dir[1] * 24);
        const moved = Math.hypot(q.x - p.x, q.y - p.y);
        const dOni = Math.min(...chasers.map((o) => Math.hypot(q.x - o.x, q.y - o.y)));
        let score = field[cellRow(q.y)][cellCol(q.x)] * CELL + dOni * 0.3;
        score += moved * 0.5;
        // 壁ぎわ・すみっこは不利
        const edge = Math.min(q.x, W - q.x, q.y, H - q.y);
        if (edge < 70) score -= (70 - edge) * 3;
        // 今の向きをなるべく続ける（ふらつき防止）
        score += (dir[0] * ai.dir[0] + dir[1] * ai.dir[1]) * per.keep;
        // ほかの逃げる側とくっつかない
        mates.forEach((m) => { score += Math.min(220, Math.hypot(q.x - m.x, q.y - m.y)) * per.sep; });
        // 自分の場所からはなれすぎない
        score -= Math.hypot(q.x - home[0], q.y - home[1]) * per.home * 0.3;
        // こおった仲間に近づく
        if (rescue) score -= Math.hypot(q.x - rescue.x, q.y - rescue.y) * per.rescue * 1.5;
        if (doorField) score -= doorField[cellRow(q.y)][cellCol(q.x)] * CELL * per.rescue * 1.2;
        // 気まぐれ
        score += (Math.random() - 0.5) * 2 * per.noise;
        if (score > best) { best = score; bestDir = dir; }
      }
      // バナナ鬼: 近づいたら、まっすぐバナナのところへ行く
      if (rule === "banana" && rescue) {
        const d = Math.hypot(rescue.x - p.x, rescue.y - p.y);
        if (d < 130) bestDir = [(rescue.x - p.x) / (d || 1), (rescue.y - p.y) / (d || 1)];
      }
      ai.dir = bestDir;
    }
    // 安全地帯: 鬼が近くて、守りの時間がのこっていたら、近くの安全地帯に入って（中では動かず）待つ
    if (zoneOn && !zoneBanned(p) && p.zoneT > (inZone(p) ? 0.5 : 2.5)) { // 出たあと、ある程度回復するまでは、また入りにいかない
      const nearO = Math.min(...chasers.map((o) => Math.hypot(o.x - p.x, o.y - p.y)));
      const z = ZONES.reduce((a, b) => Math.hypot(a.x - p.x, a.y - p.y) < Math.hypot(b.x - p.x, b.y - p.y) ? a : b);
      const dz = Math.hypot(z.x - p.x, z.y - p.y);
      if (nearO < 230 && dz < 280) {
        if (dz < z.r - 10) return;
        moveBy(p, ((z.x - p.x) / dz) * CFG.runnerSpeed * dt, ((z.y - p.y) / dz) * CFG.runnerSpeed * dt);
        return;
      }
    }
    // バナナ鬼: 皮がむけたバナナにふれたら、いったん少しはなれてから、もう1回タッチしにいく
    if ((rule === "banana" || (rule === "sunice" && p.role === "fire")) && ai.rescue && ai.rescue.iced) {
      const d = Math.hypot(ai.rescue.x - p.x, ai.rescue.y - p.y);
      if (ai.backT > 0 || ((ai.rescue.peeled || ai.rescue.melt > 0) && d < CFG.radius * 2 + 2)) {
        ai.backT = ai.backT > 0 ? ai.backT - dt : 0.3;
        moveBy(p, ((p.x - ai.rescue.x) / (d || 1)) * CFG.runnerSpeed * dt, ((p.y - ai.rescue.y) / (d || 1)) * CFG.runnerSpeed * dt);
        return;
      }
    }
    moveBy(p, ai.dir[0] * CFG.runnerSpeed * dt, ai.dir[1] * CFG.runnerSpeed * dt);
  }

  function update(dt) {
    if (state === "count") {
      countLeft -= dt;
      const n = Math.ceil(countLeft);
      const text = countLeft > 0 ? String(n) : "スタート！";
      if ($("count").textContent !== text) window.TKSound?.play(countLeft > 0 ? "count" : "call"); // 数字が変わったときだけ
      $("count").textContent = text;
      if (countLeft <= -0.6) {
        $("count").classList.add("hidden");
        state = "play";
      }
      return;
    }
    if (state !== "play") return;

    timeLeft -= dt;
    players.forEach((p) => {
      if (p.freeze > 0) p.freeze = Math.max(0, p.freeze - dt);
      if (p.safe > 0) p.safe = Math.max(0, p.safe - dt);
      if (p.boost > 0) p.boost = Math.max(0, p.boost - dt);
    });

    if (banner.t > 0) banner.t -= dt;
    if (potionOn) updatePotion();
    if (zoneOn) updateZones(dt);
    if (rule === "super") { updateSuper(dt); return; }
    if (rule === "elem") { updateElem(dt); return; }
    // 裏切り鬼: CPUの裏切り者は、決まった時間になったら鬼に変身する
    if (isBetray()) players.forEach((p) => { if (p.traitor && !p.isYou && modeSec - timeLeft >= p.betrayAt) transform(p); });

    players.forEach((p) => {
      if (p.iced) return;
      if (p.isYou) stepYou(dt);
      else if (cpuPotion(p, dt)) return;
      else if (p.isOni) cpuChase(p, dt);
      else cpuFlee(p, dt);
    });

    // 太陽氷鬼: こおった人は、太陽にタッチされると1回で、火にタッチされると2回で溶ける（火は、いったんはなれてからタッチしなおす。ふれた瞬間だけ数える）
    if (rule === "sunice") {
      const free = freeRunners();
      const nearBy = (q, role) => free.some((f) => f.role === role && Math.hypot(f.x - q.x, f.y - q.y) < CFG.radius * 2);
      runners().filter((q) => q.iced).forEach((q) => {
        const sunNear = nearBy(q, "sun"), fireNear = nearBy(q, "fire");
        const near = sunNear || fireNear;
        let thaw = sunNear;
        if (!thaw && fireNear && !q.touching) { q.melt = (q.melt || 0) + 1; thaw = q.melt >= 2; }
        q.touching = near;
        if (thaw) window.TKSound?.play('ok');
        else if (fireNear && q.melt === 1 && !q.meltHeard) { window.TKSound?.play('spawn'); }
        q.meltHeard = !thaw && q.melt === 1;
        if (thaw) { q.iced = false; q.melt = 0; q.touching = false; q.safe = CFG.thawSafeSec; }
      });
    }

    // 氷鬼: 動ける逃げる側が、こおった仲間にタッチしたら助ける
    if (rule === "ice") {
      const free = freeRunners();
      runners().filter((q) => q.iced).forEach((q) => {
        if (free.some((f) => Math.hypot(f.x - q.x, f.y - q.y) < CFG.radius * 2)) {
          q.iced = false;
          q.safe = CFG.thawSafeSec;
          window.TKSound?.play('ok');
        }
      });
    }

    // バナナ鬼: 動ける逃げる側がバナナにタッチ（ふれた瞬間）。1回目で皮がむけて、2回目で復活する
    if (rule === "banana") {
      const free = freeRunners();
      runners().filter((q) => q.iced).forEach((q) => {
        const near = free.some((f) => Math.hypot(f.x - q.x, f.y - q.y) < CFG.radius * 2);
        if (near && !q.touching) {
          window.TKSound?.play(q.peeled ? "ok" : "spawn");
          if (q.peeled) { q.iced = false; q.peeled = false; q.safe = CFG.thawSafeSec; }
          else q.peeled = true;
        }
        q.touching = near;
      });
    }

    // ケイドロ: 動ける逃げる側が檻にタッチしたら、中の仲間を全員出す
    if (rule === "kei" && runners().some((q) => q.iced) &&
        freeRunners().some((f) => hitsRect(f.x, f.y, CFG.radius + CFG.jailTouch, CAGE))) {
      releaseJail();
    }

    // タッチ判定（それぞれの鬼が、いちばん近い、捕まえられる逃げる側にふれたとき）
    onis().forEach((o) => {
      if (o.freeze > 0 || !o.isOni) return;
      let hit = null, hitD = CFG.radius * 2;
      freeRunners().forEach((q) => {
        if (q.safe > 0 || shielded(q)) return;
        const d = Math.hypot(o.x - q.x, o.y - q.y);
        if (d < hitD) { hitD = d; hit = q; }
      });
      if (hit) tagged(o, hit);
    });

    // おわり: 鬼が全員をつかまえた / 時間切れ
    const left = isBetray() ? freeRunners().filter((q) => !q.traitor).length // 裏切り者は鬼チームなので、数えない
      : rule === "ice" || rule === "sunice" || rule === "banana" || rule === "kei" ? freeRunners().length : runners().length;
    const finish = isBetray() ? endBetray : endGame;
    if (left === 0) { updateHud(); finish("oni"); return; }
    if (timeLeft <= 0) {
      timeLeft = 0;
      updateHud();
      finish("time");
      return;
    }
    updateHud();
  }

  // 薬を拾えるか（足が速くなる薬は誰でも / ライフ回復薬は、1回タッチされている人だけ）
  const canTake = (p, pt) => !p.iced && !p.out && (pt.kind === "speed" || p.hits > 0);
  function dropPotion(kind) {
    let x, y;
    do { x = 30 + Math.random() * (W - 60); y = 30 + Math.random() * (H - 60); } while (blocked(x, y, 16));
    potions.push({ x, y, kind });
  }
  // 薬モード: 30秒に1回、ランダムな場所に薬が落ちる。拾った人は、しばらく足が速くなる。
  // タッチ2回のときは、ライフを1回復する薬も落ちる（1回タッチされている人だけ拾える）
  function updatePotion() {
    const elapsed = modeSec - timeLeft;
    if (elapsed >= potionNext) {
      potionNext += CFG.potionEverySec;
      if (timeLeft > 0) {
        const speed = speedPotionOn;
        const heal = healPotionOn && touchNeed >= 2 && rule !== "sunice";
        if (speed || heal) {
          potions = [];
          if (speed) dropPotion("speed");
          if (heal) dropPotion("heal");
          window.TKSound?.play('call');
          banner = { text: speed && heal ? "💊 足が速くなる薬と、❤️ ライフ回復薬が落ちた！" : speed ? "💊 足が速くなる薬が落ちた！" : "❤️ ライフ回復薬が落ちた！", t: 3 };
        }
      }
    }
    potions.slice().forEach((pt) => {
      const p = players.find((q) => canTake(q, pt) && Math.hypot(q.x - pt.x, q.y - pt.y) < CFG.radius + CFG.potionPick);
      if (!p) return;
      potions.splice(potions.indexOf(pt), 1);
      window.TKSound?.play('coin');
      if (pt.kind === "heal") {
        p.hits = 0;
        banner = { text: `❤️ ${p.name}がライフを1回復した！`, t: 2.5 };
      } else {
        p.boost = CFG.potionBoostSec;
        banner = { text: `💊 ${p.name}が薬を拾った！ ${CFG.potionBoostSec}秒だけ足が速い`, t: 2.5 };
      }
    });
  }

  function updateHud() {
    // スマホの「変身」ボタン: 変身前の裏切り者・人狼だけに出す
    const me0 = players[0];
    $("transform-btn").classList.toggle("hidden", !(state === "play" && isBetray() && me0 && me0.traitor && !me0.isOni));
    const t = Math.ceil(timeLeft);
    $("timer").textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
    // 全員の今の役（👹鬼／🏃逃げる側／🧊こおった／ケイドロは👮警察・🔒檻の中）
    $("roster").innerHTML = players
      .map((p) => `<span class="chip${p.isOni ? " is-oni" : ""}" style="border-color:${p.color};color:${p.color}">${p.name} ${icon(p)}${rule === "super" ? ROLE_LABEL[p.role] + (p.iced ? "🔒" : "") : rule === "elem" ? (ELEM_LABEL[p.elem] || "") : ""}${rule === "sunice" ? SUN_LABEL[p.role] + (p.iced && p.melt > 0 ? "💧" : "") : ""}${rule === "banana" && p.iced && p.peeled ? "✨" : ""}${p.hits > 0 ? "💥" : ""}${isBetray() && p.isYou && p.traitor && !p.isOni ? "🎭" : ""}</span>`)
      .join("");
    const role = $("role");
    if (state === "title" || !players.length) { role.textContent = ""; role.className = "role"; return; }
    const me = you();
    if (me.hits > 0 && !me.out && !me.iced && !me.isOni) { // タッチ2回: 1回タッチされた
      role.textContent = "💥 1回タッチされた！ あと1回で捕まる。逃げよう"; role.className = "role oni"; return;
    }
    if (rule === "super") {
      const t = {
        police: "👮 あなたは警察！ 殺人鬼にタッチして、檻に入れよう。一般人は仲間だ",
        killer: me.iced ? "🔒 檻に入れられた！ 仲間の殺人鬼が檻にタッチすると出られる"
          : "🔪 あなたは殺人鬼！ 一般人にタッチしたら勝ち。警察からは逃げよう。仲間が檻にいたら、檻にタッチして助けよう",
        civ: "🧑 あなたは一般人！ 殺人鬼から逃げよう。警察は仲間。時間切れまで逃げ切れば勝ち",
      }[me.role];
      role.textContent = t;
      role.className = me.role === "civ" ? "role runner" : "role oni";
      return;
    }
    if (rule === "sunice") {
      const t = {
        oni: "👹 あなたが鬼！ 太陽と火にタッチして、全員をこおらせよう",
        sun: me.iced ? "🧊 こおった！ 仲間にタッチしてもらおう（太陽は1回、火は2回で溶ける）" : "☀️ あなたは太陽！ 鬼から逃げよう。こおった仲間にタッチすると、1回で溶かせる",
        fire: me.iced ? "🧊 こおった！ 仲間にタッチしてもらおう（太陽は1回、火は2回で溶ける）" : "🔥 あなたは火！ 鬼から逃げよう。こおった仲間は、2回タッチで溶かせる（いったんはなれて、もう1回）",
      }[me.role];
      role.textContent = t;
      role.className = me.role === "oni" || me.iced ? "role oni" : "role runner";
      return;
    }
    if (rule === "elem") {
      const e = me.elem;
      if (me.out) { role.textContent = `💀 やられた… 最後に、火・草・水の順位を発表`; role.className = "role oni"; return; }
      role.textContent = `${ELEM_ICON[e]} あなたは${ELEM_LABEL[e]}！ ${ELEM_ICON[BEATS[e]]}${ELEM_LABEL[BEATS[e]]}にタッチしてやっつけよう。${ELEM_ICON[predatorOf(e)]}${ELEM_LABEL[predatorOf(e)]}からは逃げよう`;
      role.className = "role runner";
      return;
    }
    if (isBetray()) {
      if (me.traitor && !me.isOni) { role.textContent = me.iced ? "🎭 つかまっていても、Enterキーで鬼に変身できる！ 変身して逃げる側をつかまえよう" : `🎭 あなたは${traitorWord()}！ Enterキーで鬼に変身して、逃げる側をつかまえよう`; role.className = "role oni"; }
      else if (me.iced) { role.textContent = "🔒 つかまった…（時間切れまで逃げ切れば、逃げる側の勝ち）"; role.className = "role oni"; }
      else if (me.traitor) { role.textContent = "👹 鬼に変身した！ 鬼の仲間といっしょに全員をつかまえよう"; role.className = "role oni"; }
      else if (me.isOni) { role.textContent = "👹 あなたが鬼！ 全員をつかまえよう（逃げる側に、裏切り者が1人まじっている）"; role.className = "role oni"; }
      else { role.textContent = rule === "wolf" ? "🏃 逃げよう！ みんなのなかに、鬼に変身する人狼が1人いる…" : "🏃 逃げよう！ 逃げる側のなかに、鬼に変身する裏切り者が1人いる…"; role.className = "role runner"; }
      return;
    }
    if (rule === "kei") {
      if (me.isOni) { role.textContent = "👮 あなたは警察！ 逃げる泥棒にタッチして、檻に入れよう"; role.className = "role oni"; }
      else if (me.iced) { role.textContent = "🔒 檻に入れられた！ 仲間が檻にタッチすると出られる"; role.className = "role oni"; }
      else { role.textContent = "🏃 あなたは泥棒！ 警察から逃げよう。檻にタッチすると、中の仲間を助けられる"; role.className = "role runner"; }
      return;
    }
    if (rule === "banana") {
      if (me.isOni) { role.textContent = "👹 あなたが鬼！ 全員をバナナにしよう"; role.className = "role oni"; }
      else if (me.iced) { role.textContent = me.peeled ? "🍌 皮がむけた！ もう1回タッチしてもらうと復活" : "🍌 バナナになった！ 仲間に2回タッチしてもらおう"; role.className = "role oni"; }
      else { role.textContent = "🏃 逃げよう！ バナナの仲間に1回タッチで皮がむけて、2回目で復活させられる"; role.className = "role runner"; }
      return;
    }
    if (me.isOni) {
      role.textContent = rule === "ice" ? "👹 あなたが鬼！ 全員をこおらせよう"
        : rule === "grow" ? "👹 あなたは鬼！ 逃げる人にタッチして、鬼を増やそう"
        : "👹 あなたが鬼！ だれかにタッチしよう";
      role.className = "role oni";
    } else if (me.iced) {
      role.textContent = "🧊 こおった！ 仲間にタッチしてもらおう";
      role.className = "role oni";
    } else {
      role.textContent = rule === "ice" ? "🏃 逃げよう！ こおった仲間にタッチすると助けられる"
        : "🏃 あなたは逃げる側！ 鬼から逃げよう";
      role.className = "role runner";
    }
  }

  // ---- 描画 ----
  function draw() {
    ctx.clearRect(0, 0, W, H);
    // 床（マス目）
    ctx.fillStyle = "#10183a";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(56, 232, 255, 0.07)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= W; x += CELL) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (let y = 0; y <= H; y += CELL) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();
    // 安全地帯
    if (zoneOn) {
      ZONES.forEach((z) => {
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(125, 255, 168, 0.14)";
        ctx.fill();
        ctx.save();
        ctx.setLineDash([8, 6]);
        ctx.lineWidth = 3;
        ctx.strokeStyle = "rgba(125, 255, 168, 0.8)";
        ctx.stroke();
        ctx.restore();
        ctx.font = "bold 14px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "rgba(125, 255, 168, 0.9)";
        ctx.fillText(rule === "elem" ? "安全地帯" : "安全地帯（鬼は入れない）", z.x, z.y - z.r - 10);
      });
    }
    // 障害物
    OBSTACLES.forEach((o) => {
      ctx.fillStyle = "#2a2f6b";
      ctx.fillRect(o.x, o.y, o.w, o.h);
      ctx.strokeStyle = "rgba(56, 232, 255, 0.6)";
      ctx.lineWidth = 2;
      ctx.strokeRect(o.x + 1, o.y + 1, o.w - 2, o.h - 2);
    });
    // ケイドロの檻の中（床）
    if (rule === "kei" || rule === "super") {
      ctx.fillStyle = "#3a2f0a";
      ctx.fillRect(CAGE.x + 2, CAGE.y + 2, CAGE.w - 4, CAGE.h - 4);
    }
    // 落ちている薬（ふわふわ光る。黄色=足が速くなる薬 / ピンク=ライフ回復薬）
    if (state === "play") {
      potions.forEach((pt) => {
        const heal = pt.kind === "heal";
        const bob = Math.sin(performance.now() / 200);
        ctx.save();
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 20 + bob * 3, 0, Math.PI * 2);
        ctx.fillStyle = heal ? "rgba(255, 100, 150, 0.3)" : "rgba(255, 216, 74, 0.28)";
        ctx.fill();
        ctx.strokeStyle = heal ? "#ff6496" : "#ffd84a";
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.font = "26px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(heal ? "❤️" : "💊", pt.x, pt.y + bob * 2);
        ctx.restore();
      });
    }
    // あなたを最後（いちばん手前）に描く
    players.slice().reverse().forEach(drawChar);
    // ケイドロの檻の鉄格子（入れられた人の手前）
    if (rule === "kei" || rule === "super") {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 216, 74, 0.85)";
      ctx.lineWidth = 3;
      ctx.strokeRect(CAGE.x + 2, CAGE.y + 2, CAGE.w - 4, CAGE.h - 4);
      ctx.beginPath();
      for (let x = CAGE.x + 16; x < CAGE.x + CAGE.w - 4; x += 16) { ctx.moveTo(x, CAGE.y + 2); ctx.lineTo(x, CAGE.y + CAGE.h - 2); }
      ctx.stroke();
      ctx.restore();
    }
    // 画面の上の知らせ（裏切り者が変身した、など）
    if (banner.t > 0 && state === "play") {
      ctx.save();
      ctx.font = "bold 26px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const w = ctx.measureText(banner.text).width + 40;
      ctx.fillStyle = "rgba(11, 16, 38, 0.8)";
      ctx.fillRect(W / 2 - w / 2, 14, w, 46);
      ctx.fillStyle = "#ff7a7a";
      ctx.fillText(banner.text, W / 2, 38);
      ctx.restore();
    }
  }

  // 皮がむけたバナナ（絵文字がないので、自分で描く。皮のない、白っぽいバナナ）
  function drawPeeledBanana(x, y) {
    ctx.save();
    ctx.translate(x, y - 2);
    ctx.rotate(-0.35);
    ctx.scale(1.6, 1.6); // 大きさ（1.0だと絵文字と同じくらい）
    ctx.beginPath();
    ctx.moveTo(-15, -5);
    ctx.quadraticCurveTo(0, 18, 15, -9);   // 外がわのカーブ
    ctx.quadraticCurveTo(0, 3, -15, -5);   // 内がわのカーブ
    ctx.closePath();
    ctx.fillStyle = "#fff6c8";
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "#e3c96a";
    ctx.stroke();
    // 両はしの茶色いところ
    ctx.fillStyle = "#8a6a2a";
    ctx.beginPath(); ctx.arc(-15, -5, 2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(15, -9, 2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // 太陽氷鬼: 氷が半分とけた見た目（上半分は中の人が見えて、下半分だけ氷がのこる。とけた水のしずくつき）
  function drawHalfIce(p) {
    const R = CFG.radius + 4;
    ctx.fillText(SUN_ICON[p.role], p.x, p.y - 2);
    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, p.y, R, 0, Math.PI * 2);
    ctx.clip();
    ctx.beginPath();                       // とけたふち（ぎざぎざ）から下が氷
    ctx.moveTo(p.x - R, p.y + 4);
    for (let i = 0; i < 6; i++) ctx.lineTo(p.x - R + (i + 0.5) * (R / 3), p.y + (i % 2 ? 4 : 9));
    ctx.lineTo(p.x + R, p.y + 4);
    ctx.lineTo(p.x + R, p.y + R);
    ctx.lineTo(p.x - R, p.y + R);
    ctx.closePath();
    ctx.fillStyle = "rgba(170, 230, 255, 0.8)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";   // 氷のきらめき
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x - 11, p.y + 17); ctx.lineTo(p.x - 5, p.y + 11);
    ctx.moveTo(p.x + 4, p.y + 19); ctx.lineTo(p.x + 9, p.y + 14);
    ctx.stroke();
    ctx.restore();
    ctx.font = "13px sans-serif";          // とけた水
    ctx.fillText("💧", p.x + R - 4, p.y + 4);
    ctx.font = "26px sans-serif";
  }

  function drawChar(p) {
    const r = CFG.radius;
    ctx.save();
    // 点滅（捕まらない時間）
    if (p.safe > 0 && Math.floor(performance.now() / 120) % 2 === 0) ctx.globalAlpha = 0.45;
    if (rule === "elem" && p.out) ctx.globalAlpha = 0.55; // やられた人はうすく
    // 影と輪っか（キャラごとに色が違う）
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 4, 0, Math.PI * 2);
    ctx.fillStyle = rule === "super" ? SUPER_FILL[p.role]
      : rule === "elem" ? (p.out ? "rgba(120, 120, 140, 0.35)" : ELEM_FILL[p.elem] || "rgba(125, 255, 168, 0.18)")
      : p.isOni ? "rgba(255, 90, 90, 0.35)"
      : p.iced ? (isBetray() ? "rgba(150, 150, 170, 0.45)" : rule === "kei" ? "rgba(255, 216, 74, 0.3)" : rule === "banana" ? "rgba(255, 230, 80, 0.5)" : rule === "sunice" && p.melt > 0 ? "rgba(160, 230, 255, 0.3)" : "rgba(160, 230, 255, 0.55)")
      : "rgba(125, 255, 168, 0.18)";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = p.iced && (rule === "ice" || rule === "sunice") ? "#bff3ff" : p.color;
    ctx.stroke();
    ctx.font = "26px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff";
    if (rule === "banana" && p.iced && p.peeled) drawPeeledBanana(p.x, p.y);
    else if (rule === "sunice" && p.iced && p.melt > 0) drawHalfIce(p); // 火に1回タッチされて、氷が半分とけた
    else ctx.fillText(icon(p), p.x, p.y + 1);
    ctx.restore();
    // 名前（檻の中は、せまくて重なるので出さない）
    ctx.font = "bold 13px sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = p.color;
    if (!((rule === "kei" || rule === "super") && p.iced)) ctx.fillText(p.name + (isBetray() && p.isYou && p.traitor && !p.isOni ? "🎭" : ""), p.x, p.y - r - 12);
    // タッチ2回: 1回タッチされた人は、あと1回
    if (p.hits > 0 && !p.isOni && !p.out) {
      ctx.fillStyle = "#ff9a3c";
      ctx.fillText("あと1回！", p.x, p.y + r + 16);
    }
    // バナナ鬼: いまの状態（皮がむけたら、あと1回タッチで復活）
    if (rule === "banana" && p.iced) {
      ctx.fillStyle = "#ffe650";
      ctx.fillText(p.peeled ? "皮がむけた！あと1回" : "バナナ！あと2回", p.x, p.y + r + 16);
    }
    // 太陽氷鬼: こおった人を溶かすのに、あと何回タッチが必要か
    if (rule === "sunice" && p.iced) {
      ctx.fillStyle = "#bff3ff";
      ctx.fillText(p.melt > 0 ? "🔥あと1回 / ☀1回" : "☀1回 / 🔥2回", p.x, p.y + r + 16);
    }
    // 安全地帯の中: 守りののこり時間
    if (zoneOn && inZone(p) && !p.out) {
      ctx.fillStyle = p.zoneT > 0 ? "#7dffa8" : "#ff7a7a";
      ctx.fillText(p.zoneT > 0 ? `🛡 ${p.zoneT.toFixed(1)}` : "🛡 切れた！", p.x, p.y - r - 28);
    }
    // 薬で足が速くなっている人
    if (p.boost > 0) {
      ctx.fillStyle = "#ffd84a";
      ctx.fillText(`⚡ ${p.boost.toFixed(1)}`, p.x, p.y - r - (zoneOn && inZone(p) ? 44 : 28));
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 8, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255, 216, 74, 0.8)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    // 止まっている鬼
    if ((p.isOni || rule === "super" || rule === "elem") && p.freeze > 0) {
      ctx.fillStyle = "#fff";
      ctx.fillText(`⏳ ${p.freeze.toFixed(1)}`, p.x, p.y + r + 16);
    }
  }

  // ---- ループ ----
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    document.body.classList.toggle("playing", state === "play" || state === "count"); // スティックは、プレイ中だけ出す
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  // 最初の表示
  $("ov-title").textContent = "👹 鬼ごっこ";
  setCount(modeCount);
  setMode(modeSec);
  setTouch(touchNeed);
  setStickSide(stickSide);
  setZone(zoneOn);
  setPotion("speed", speedPotionOn);
  setPotion("heal", healPotionOn);
  setRule(rule);
  state = "title";
  updateHud();
  requestAnimationFrame(frame);
})();
