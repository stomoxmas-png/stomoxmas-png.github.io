// 惑星ゲーム（スイカゲーム風）。同じ星を2つくっつけると、次の星に進化する。
// 月 → 水星 → 金星 → 火星 → 地球 → 海王星 → 天王星 → 土星 → 木星 → 太陽（10種）。11種は月の前に冥王星、12種はさらに最後にシリウス、13種はさらに最後にベテルギウス、14種はさらにブラックホール、15種はさらに銀河。いちばん大きい星を2つくっつけると、消えて大きな点数。
// 物理は自前の円どうしの衝突（外部のライブラリなし）。水中モードは、いちばん上が空気の層で、重い星ほど深く沈み、軽い星ほど上にとどまる（おされて深くにいる軽い星は、速く浮かぶ）。箱のかたちは6種類（直方体・U型・V型・半円・逆三角形・旗型）からえらべる。星の上の線をこえたまま止まると、ゲームオーバー。
(() => {
  let W = 400;   // 箱のかたちによって、よこはばがかわる（半円だけ、ひろい）
  let H = 640;   // 箱のかたちによって、たてもかわる（逆進化だけ、高い）
  const WL = 10, WR = 390, FLOOR = 630;   // 箱の左・右・ゆか
  const LINE_Y = 112;                      // ゲームオーバーの線
  const DROP_Y = 58;                       // 星を落とす高さ
  const GRAVITY = 1500, SUBSTEPS = 8, ITERATIONS = 6, MAX_SPEED = 1100;
  // 水中モード: いちばん上は「空気の層」（WATER_Y より上）。星は水に入ると、重さ（大きさ）ごとの深さをめざす。
  //   重い星ほど深く沈み（沈む速さも速い）、軽い星ほど上のほうにとどまる。まわりの星におされて深すぎるところにいる軽い星は、速く浮かびあがる。
  const WATER_Y = 128;                       // 水面（ゲームオーバーの線 LINE_Y のすこし下）
  const WATER_DRAG = 2.2, WATER_AIR_DRAG = 0.5, WATER_SWAY = 40, WATER_SHAKE = 1.6; // WATER_SHAKE: 水中で、見た目がふるえる大きさ（px）
  const WATER_PULL = 3;                      // めざす深さにむかう強さ（遠いほど速い。速さの上限は下の SINK / RISE）
  const WATER_TRACK = 6;                     // 水中で、たての速さを「めざす速さ」にあわせる強さ（1秒あたり）
  const SINK_MIN = 60, SINK_MAX = 200;       // 沈む速さの上限（px/秒）: いちばん軽い星 → いちばん重い星
  const RISE_MAX = 320, RISE_MIN = 70;       // 浮かぶ速さの上限（px/秒）: いちばん軽い星 → いちばん重い星（軽いほど速い）
  // 星の一覧。k は絵のばんごう（月=0 … 太陽=9。冥王星=-1、シリウス=10、ベテルギウス=11、ブラックホール=12、銀河=13）。
  // 10種=月〜太陽 / 11種=月の前に冥王星 / 12種=さらに最後にシリウス / 13種=さらに最後にベテルギウス / 14種=さらにブラックホール / 15種=さらに銀河
  const ALL_PLANETS = [
    { k: -1, name: "冥王星", r: 10 },
    { k: 0, name: "月", r: 13 }, { k: 1, name: "水星", r: 19 }, { k: 2, name: "金星", r: 25 }, { k: 3, name: "火星", r: 31 },
    { k: 4, name: "地球", r: 38 }, { k: 5, name: "海王星", r: 47 }, { k: 6, name: "天王星", r: 57 }, { k: 7, name: "土星", r: 68 },
    { k: 8, name: "木星", r: 81 }, { k: 9, name: "太陽", r: 96 }, { k: 10, name: "シリウス", r: 108 }, { k: 11, name: "ベテルギウス", r: 120 },
    { k: 12, name: "ブラックホール", r: 132 }, { k: 13, name: "銀河", r: 144 },
  ];
  const KINDS = [10, 11, 12, 13, 14, 15];
  // 星の大きさ: 小=いまの大きさ / 中=1.25倍 / 大=1.5倍（スイカゲームのように、箱に対して星が大きい）
  const SIZES = { s: { name: "小", scale: 1 }, m: { name: "中", scale: 1.25 }, l: { name: "大", scale: 1.5 } };
  let sizeKey = "s";
  const REV_STAR_K = 0.6; // 逆進化は、星を、ふつうの0.6倍の大きさにする（箱は、よこに REV_BOX_K 倍）
  // ブラックホールと銀河は、「大」でも箱（はば380）に入るよう、半径の上限をつける（184・188）
  // バラバラ進化: 小さい星から 1、2、3 … と番号をつけて（10種は月=1、11種からは冥王星=1・月=2）、この順番で進化する（星の大きさは、そのまま。大きさの順ではない）。順番は、星の種類の数ごとに決まっている
  const SHUFFLE_ORDERS = {
    10: [1, 2, 9, 5, 7, 3, 8, 4, 6, 10],
    11: [1, 2, 9, 5, 7, 11, 3, 8, 4, 6, 10],
    12: [1, 2, 9, 5, 7, 11, 3, 8, 12, 4, 6, 10],
    13: [1, 2, 13, 9, 5, 7, 11, 3, 8, 12, 4, 6, 10],
    14: [1, 2, 13, 9, 5, 7, 11, 3, 8, 12, 4, 6, 10, 14],
    15: [1, 2, 13, 9, 5, 7, 11, 3, 8, 12, 4, 6, 10, 15, 14],
  };
  let shuffleOn = false;
  const planetsFor = (n) => {
    const base = n === 10 ? ALL_PLANETS.slice(1, 11) : ALL_PLANETS.slice(0, n);
    const list = (shuffleOn ? SHUFFLE_ORDERS[n].map((x) => ({ ...base[x - 1], num: x })) : base.map((p) => ({ ...p })))
      .map((p) => { const r = Math.max(4, Math.round(p.r * SIZES[sizeKey].scale * (reverse ? REV_STAR_K : 1))); return { ...p, r: p.k >= 12 ? Math.min(r, 180 + (p.k - 11) * 4) : r }; });
    // w: 大きさの順位（0=いちばん小さい）。ふつうの進化では、進化の段階と同じ。水中の重さや、進化の輪の絵の大きさに使う
    list.forEach((p, i) => { p.w = list.filter((q, j) => q.r < p.r || (q.r === p.r && j < i)).length; });
    return list;
  };
  let kinds = 10;
  let waterOn = false;   // 水中モード
  // 小スコアモード: 1000 から始まって、点が入るぶん、へっていく（表示 = 1000 − 点数）。0 になったらクリア。時間切れ・ゲームオーバーのときは、のこりが成績（小さいほどよい）
  const SMALL_START = 1000;
  let smallMode = false;
  let doubleMode = false; // 2個落とし: 同時に2つ、よこにならべて落とす（落ちてくる4種類なら 4×4 = 16通り。左右でちがう星もある）
  let playT = 0;         // あそんだ時間（クリアタイム用）
  let timeLimit = 0;     // チャレンジモード: 0=なし / 60・100・120秒。時間がきたら、そこまでの点で終わり
  let timeLeft = 0;
  let reverse = false;   // 逆進化モード: 同じ星を2つくっつけると、ひとつ「小さい」星になる（いちばん小さい星どうしは、消えてボーナス）
  let earthOnly = false; // 地球モード: どの星も、見た目は地球。大きさだけで見分ける（名前も出さない）
  let swayT = 0;
  let PLANETS = planetsFor(kinds);
  const scoreFor = (lv) => ((lv + 1) * (lv + 2)) / 2; // その星ができたときの点数（1, 3, 6, 10, …）
  const FINAL_BONUS = 100;                             // いちばん大きい星どうしがくっついたとき
  const DROP_LEVELS = [0, 0, 0, 0, 1, 1, 1, 2, 2, 3]; // 落ちてくる星（いちばん小さい4つ）
  // 逆進化: 落ちてくるのは、太陽までの、いちばん大きい4つ（太陽・木星・土星・天王星。シリウスなどは出てこない）
  // バラバラ進化との組みあわせは、順番の最後の4つが落ちてくる（順番を、うしろから、ぜんぶたどる）
  const topLv = () => (shuffleOn ? PLANETS.length - 1 : PLANETS.findIndex((p) => p.k === 9));
  const dropLevels = () => { if (!reverse) return DROP_LEVELS; const t = topLv(); return [t, t, t, t, t - 1, t - 1, t - 1, t - 2, t - 2, t - 3]; };
  const dropY = (r) => Math.max(DROP_Y, r + 6); // 大きい星は、画面の上にはみ出さない高さから落とす
  const newReached = () => PLANETS.map((_, i) => (reverse ? i <= topLv() && i >= topLv() - 3 : i <= 3));
  const pointsFor = (lv) => scoreFor(reverse ? topLv() - lv : lv); // 逆進化は、小さくなるほど高い点

  const $ = (id) => document.getElementById(id);
  const canvas = $("game"), ctx = canvas.getContext("2d");
  const nextCtx = $("next").getContext("2d");

  // ---- 星の形（丸・三角・四角） ----
  // 大きさ r は丸の半径。三角と四角は、丸と見た目の大きさが近くなるようにして、箱のはばに入るように上限をつける
  let form = "circle";
  const FORMS = { circle: { name: "丸" }, tri: { name: "三角", n: 3, k: 1.35, a0: -Math.PI / 2 }, square: { name: "四角", n: 4, k: 1.2, a0: Math.PI / 4 } };
  // 中心から角までの長さ
  function reach(r) {
    if (form === "circle") return r;
    const width = (S ? S.xr - S.xl : WR - WL) - 4;
    return Math.min(r * FORMS[form].k, form === "tri" ? width / Math.sqrt(3) : width / Math.SQRT2);
  }
  // 置いたときの、左右のはばの半分
  const halfW = (r) => (form === "circle" ? r : reach(r) * (form === "tri" ? Math.sqrt(3) / 2 : Math.SQRT1_2));
  function corners(x, y, r, angle) {
    const { n, a0 } = FORMS[form], R = reach(r);
    return Array.from({ length: n }, (_, i) => { const a = a0 + angle + (i * 2 * Math.PI) / n; return [x + R * Math.cos(a), y + R * Math.sin(a)]; });
  }

  // ---- 星の絵（ゲーム画面・つぎ・進化の図で共通） ----
  function drawPlanet(c, lv, x, y, r, angle = 0) {
    if (form === "circle") { drawRound(c, lv, x, y, r); return; }
    // 三角・四角は、角まで届く大きさの丸い絵を、形に切りぬく
    const pts = corners(0, 0, r, angle);
    const path = () => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); };
    c.save();
    c.translate(x, y);
    c.save();
    path(); c.clip();
    c.rotate(angle);
    drawRound(c, lv, 0, 0, reach(r));
    c.restore();
    path();
    c.strokeStyle = "rgba(255, 255, 255, 0.55)"; c.lineWidth = Math.max(1, r * 0.04); c.lineJoin = "round"; c.stroke();
    if (!earthOnly && PLANETS[lv].k === 7) ring(c, 0, 0, r, Math.PI, Math.PI * 2); // 土星の輪は、形の外にも出す
    c.restore();
  }
  function drawRound(c, lv, x, y, r) {
    const k = earthOnly ? 4 : PLANETS[lv].k; // 絵のばんごう（地球モードは、ぜんぶ地球）
    c.save();
    if (k === 10) { // シリウス: 青白い、つよい光
      const g = c.createRadialGradient(x, y, r * 0.5, x, y, r * 1.5);
      g.addColorStop(0, "rgba(190, 220, 255, 0.65)");
      g.addColorStop(1, "rgba(120, 170, 255, 0)");
      c.fillStyle = g;
      c.beginPath(); c.arc(x, y, r * 1.5, 0, Math.PI * 2); c.fill();
    }
    if (k === 11) { // ベテルギウス: 赤くて、ぶあつい光
      const g = c.createRadialGradient(x, y, r * 0.5, x, y, r * 1.5);
      g.addColorStop(0, "rgba(255, 110, 60, 0.6)");
      g.addColorStop(1, "rgba(200, 40, 20, 0)");
      c.fillStyle = g;
      c.beginPath(); c.arc(x, y, r * 1.5, 0, Math.PI * 2); c.fill();
    }
    if (k === 12) { // ブラックホール: まわりに、赤くて明るい光。星のうしろ側の、ひかる円ばん
      const g = c.createRadialGradient(x, y, r * 0.9, x, y, r * 1.7);
      g.addColorStop(0, "rgba(255, 150, 50, 0.55)");
      g.addColorStop(1, "rgba(160, 60, 255, 0)");
      c.fillStyle = g;
      c.beginPath(); c.arc(x, y, r * 1.7, 0, Math.PI * 2); c.fill();
      ring(c, x, y, r, 0, Math.PI, "rgba(255, 170, 70, 0.95)", 0.2);
    }
    if (k === 13) { // 銀河: 紫の光
      const g = c.createRadialGradient(x, y, r * 0.6, x, y, r * 1.5);
      g.addColorStop(0, "rgba(170, 130, 255, 0.55)");
      g.addColorStop(1, "rgba(110, 80, 255, 0)");
      c.fillStyle = g;
      c.beginPath(); c.arc(x, y, r * 1.5, 0, Math.PI * 2); c.fill();
    }
    if (k === 9) { // 太陽: まわりに光
      const g = c.createRadialGradient(x, y, r * 0.6, x, y, r * 1.35);
      g.addColorStop(0, "rgba(255, 190, 60, 0.55)");
      g.addColorStop(1, "rgba(255, 140, 0, 0)");
      c.fillStyle = g;
      c.beginPath(); c.arc(x, y, r * 1.35, 0, Math.PI * 2); c.fill();
    }
    if (k === 7) ring(c, x, y, r, 0, Math.PI); // 土星の輪（うしろ半分）
    const COLORS = [
      ["#eadccb", "#8a6f5a"], // 冥王星
      ["#f1f1f5", "#8d8d99"], ["#c9bcae", "#6e6459"], ["#ffe49a", "#c58a2c"], ["#ff8a5c", "#a02c12"], ["#6fb6ff", "#1c4fa8"],
      ["#6f8cff", "#17249a"], ["#bff6f6", "#3aa7b4"], ["#f3dca8", "#a98748"], ["#e8bf92", "#935f33"], ["#fff3a0", "#ff8a00"],
      ["#ffffff", "#7fb2ff"], // シリウス
      ["#ffb98a", "#b02a12"], // ベテルギウス
      ["#262634", "#000000"], // ブラックホール
      ["#1a1048", "#0a0524"], // 銀河（中は、下でうずまきを描く）
    ][k + 1];
    const g = c.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
    g.addColorStop(0, COLORS[0]);
    g.addColorStop(1, COLORS[1]);
    c.fillStyle = g;
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
    c.save();
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.clip();
    const dot = (dx, dy, rr, col) => { c.fillStyle = col; c.beginPath(); c.arc(x + dx * r, y + dy * r, rr * r, 0, Math.PI * 2); c.fill(); };
    const band = (dy, h, col) => { c.fillStyle = col; c.fillRect(x - r, y + dy * r - (h * r) / 2, r * 2, h * r); };
    if (k === 0) { dot(-0.3, -0.2, 0.2, "rgba(0,0,0,0.15)"); dot(0.35, 0.15, 0.25, "rgba(0,0,0,0.15)"); dot(-0.05, 0.5, 0.14, "rgba(0,0,0,0.15)"); }
    if (k === 1) { dot(-0.4, 0.1, 0.12, "rgba(0,0,0,0.2)"); dot(0.2, -0.3, 0.16, "rgba(0,0,0,0.2)"); dot(0.3, 0.4, 0.1, "rgba(0,0,0,0.2)"); dot(-0.1, 0.55, 0.08, "rgba(0,0,0,0.2)"); }
    if (k === 2) { band(-0.35, 0.18, "rgba(255,255,255,0.25)"); band(0.05, 0.22, "rgba(180,100,20,0.25)"); band(0.45, 0.16, "rgba(255,255,255,0.2)"); }
    if (k === 3) { dot(0, -0.95, 0.4, "rgba(255,255,255,0.8)"); dot(-0.3, 0.1, 0.22, "rgba(90,20,0,0.35)"); dot(0.35, 0.35, 0.18, "rgba(90,20,0,0.35)"); }
    if (k === 4) { dot(-0.3, -0.15, 0.32, "#4cb85a"); dot(0.4, 0.3, 0.26, "#4cb85a"); dot(-0.05, 0.6, 0.15, "#4cb85a"); band(-0.45, 0.1, "rgba(255,255,255,0.55)"); band(0.2, 0.08, "rgba(255,255,255,0.45)"); }
    if (k === 5) { band(-0.4, 0.14, "rgba(10,20,90,0.35)"); band(0.2, 0.2, "rgba(10,20,90,0.3)"); dot(0.3, -0.05, 0.16, "rgba(10,20,90,0.45)"); }
    if (k === 6) { band(0, 0.5, "rgba(255,255,255,0.15)"); }
    if (k === 7) { band(-0.45, 0.14, "rgba(150,110,50,0.35)"); band(0, 0.2, "rgba(255,240,200,0.3)"); band(0.45, 0.14, "rgba(150,110,50,0.35)"); }
    if (k === 8) { band(-0.55, 0.14, "rgba(120,70,30,0.45)"); band(-0.2, 0.18, "rgba(255,245,230,0.45)"); band(0.2, 0.16, "rgba(120,70,30,0.45)"); band(0.55, 0.14, "rgba(255,245,230,0.4)"); dot(0.35, 0.28, 0.17, "rgba(190,60,30,0.7)"); }
    if (k === -1) { dot(-0.12, 0.05, 0.3, "rgba(255,245,230,0.7)"); dot(0.15, 0.05, 0.3, "rgba(255,245,230,0.7)"); dot(0, 0.3, 0.28, "rgba(255,245,230,0.7)"); dot(0.4, -0.4, 0.2, "rgba(90,60,40,0.35)"); } // 冥王星（ハート形の明るい地形）
    if (k === 11) { dot(-0.3, -0.25, 0.28, "rgba(255,230,160,0.45)"); dot(0.35, 0.2, 0.32, "rgba(120,10,0,0.3)"); dot(-0.05, 0.55, 0.2, "rgba(255,200,120,0.35)"); dot(0.45, -0.4, 0.15, "rgba(255,230,160,0.4)"); } // ベテルギウス（もこもこした表面）
    if (k === 10) { dot(-0.3, -0.3, 0.22, "rgba(255,255,255,0.7)"); dot(0.35, 0.3, 0.3, "rgba(150,190,255,0.35)"); }
    if (k === 9) { dot(-0.35, -0.2, 0.18, "rgba(255,255,200,0.35)"); dot(0.3, 0.3, 0.22, "rgba(255,120,0,0.3)"); }
    if (k === 13) { // 銀河: うずまきの腕と、明るい中心
      for (let arm = 0; arm < 2; arm++) {
        const a0 = arm * Math.PI;
        for (let pass = 0; pass < 2; pass++) { // ふとい、うすい線 → ほそい、明るい線
          c.strokeStyle = pass ? "rgba(235, 240, 255, 0.85)" : "rgba(150, 140, 255, 0.45)";
          c.lineWidth = r * (pass ? 0.05 : 0.17); c.lineCap = "round";
          c.beginPath();
          for (let i = 0; i <= 40; i++) {
            const t = i / 40, a = a0 + t * 3.4 + 0.4, rr = r * (0.12 + 0.95 * t);
            const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.92;
            i ? c.lineTo(px, py) : c.moveTo(px, py);
          }
          c.stroke();
        }
      }
      dot(-0.55, 0.3, 0.04, "rgba(255,255,255,0.9)"); dot(0.5, -0.45, 0.035, "rgba(255,255,255,0.9)"); dot(0.15, 0.7, 0.03, "rgba(255,255,255,0.8)"); dot(-0.3, -0.65, 0.03, "rgba(255,255,255,0.8)");
      const core = c.createRadialGradient(x, y, 0, x, y, r * 0.5);
      core.addColorStop(0, "rgba(255, 250, 220, 1)"); core.addColorStop(1, "rgba(255, 200, 120, 0)");
      c.fillStyle = core; c.beginPath(); c.arc(x, y, r * 0.5, 0, Math.PI * 2); c.fill();
    }
    c.restore();
    if (k === 12) { // ブラックホールのふち（光のまるい線）と、円ばんの手前がわ
      c.strokeStyle = "rgba(255, 210, 140, 0.75)"; c.lineWidth = Math.max(1.5, r * 0.05);
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
      ring(c, x, y, r, Math.PI, Math.PI * 2, "rgba(255, 190, 90, 0.95)", 0.2);
    }
    if (k === 7) ring(c, x, y, r, Math.PI, Math.PI * 2); // 土星の輪（手前半分）
    c.restore();
  }
  function ring(c, x, y, r, a0, a1, col, w) {
    c.save();
    c.strokeStyle = col || "rgba(240, 215, 160, 0.9)";
    c.lineWidth = Math.max(2, r * (w || 0.16));
    c.beginPath(); c.ellipse(x, y, r * 1.55, r * 0.42, -0.35, a0, a1); c.stroke();
    c.restore();
  }

  // ---- ゲームの状態 ----
  let state = "ready"; // ready（はじめの画面。箱は出さない） | play | over（けっか。箱の上にだす）
  // 画面のきりかえ: ready のときだけ、えらぶボタンを出して、箱をかくす
  function showView() {
    document.body.classList.toggle("setup", state === "ready");
    document.body.classList.toggle("playing", state === "play");
    $("start-btn").textContent = state === "over" ? "もう一度（Enter）" : "スタート（Enter）";
  }
  let reached = newReached(); // つくった星（月〜火星は、はじめから）
  let balls, score, best, curLv, nextLv, curLv2 = -1, nextLv2 = -1, aimX, cooldown, overT, rings, pops, keys = {};
  best = 0;
  const rndLevel = () => { const d = dropLevels(); return d[Math.floor(Math.random() * d.length)]; };

  // 2個落とし: ふたつめの星（-1 なら、ひとつだけ）。ならべたよこはばが、箱に入らない組みあわせは、ひきなおす（それでも入らなければ、その回は1個だけ）
  function rndPair() {
    const a = rndLevel();
    if (!doubleMode) return [a, -1];
    const room = (S.xr - S.xl) / 2 - 2;
    for (let i = 0; i < 30; i++) { const b = rndLevel(); if (halfW(PLANETS[a].r) + halfW(PLANETS[b].r) + 1 <= room) return [a, b]; }
    return [a, -1]; // ならべて入る相手がいなければ（逆進化の「大」など）、その回は1個だけ
  }
  function newGame() {
    balls = []; rings = []; pops = [];
    score = 0; overT = 0; cooldown = 0.3;
    timeLeft = timeLimit; showTime();
    [curLv, curLv2] = rndPair(); [nextLv, nextLv2] = rndPair();
    aimX = W / 2;
    reached = newReached();
    if (wheel) drawWheel();
    playT = 0;
    showScore();
    drawNext();
  }
  // のこり時間の表示（チャレンジモードのときだけ。のこり10秒からは赤）
  function showTime() {
    $("timebox").style.display = timeLimit ? "" : "none";
    if (!timeLimit) return;
    const t = Math.max(0, Math.ceil(timeLeft));
    $("timer").textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
    $("timer").style.color = t <= 10 ? "#ff6060" : "";
  }
  function drawNext() {
    nextCtx.clearRect(0, 0, 64, 64);
    const nr = (lv) => (shuffleOn ? Math.min(26, 4 + PLANETS[lv].r * 0.32) : 6 + (reverse ? lv - (topLv() - 3) : lv) * 5); // つぎの絵の大きさ（バラバラ進化は、ほんとうの大きさにあわせる）
    if (nextLv2 < 0) drawPlanet(nextCtx, nextLv, 32, 32, nr(nextLv));
    else { drawPlanet(nextCtx, nextLv, 17, 32, nr(nextLv) * 0.62); drawPlanet(nextCtx, nextLv2, 47, 32, nr(nextLv2) * 0.62); }
  }
  const shownScore = (pts) => (smallMode ? Math.max(0, SMALL_START - pts) : pts); // 画面に出す点（小スコアモードは、のこり）
  function showScore() { $("score").textContent = shownScore(score); }
  function showBest() { $("best").textContent = shownScore(best); } // ベストは「いちばん多くとった点」で持つ（小スコアモードは、のこりがいちばん小さい成績）
  const fmtTime = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
  function addScore(n) {
    score += n;
    showScore();
  }
  function start() {
    newGame();
    state = "play";
    $("opts").classList.add("locked");
    showView();
    window.TKSound?.play('call');
    $("overlay").classList.add("hidden");
    $("ov-btn").blur();
  }
  function gameOver(spilled, timeUp, cleared) {
    state = "over";
    $("opts").classList.remove("locked");
    showView();
    const newBest = score > best;
    if (newBest) { best = score; localStorage.setItem(bestKey(), String(best)); showBest(); }
    window.TKSound?.play(cleared || (timeUp && newBest) ? "win" : "lose");
    let clearMsg = "";
    if (cleared) { // 小スコアモードのクリア: タイムをきろく
      const tk = bestKey() + "-time", old = Number(localStorage.getItem(tk) || 0);
      const faster = !old || playT < old;
      if (faster) localStorage.setItem(tk, String(playT));
      clearMsg = `<br>クリアタイム <b>${fmtTime(playT)}</b>${faster ? "（ベスト更新！）" : `（ベスト ${fmtTime(old)}）`}`;
    }
    $("ov-title").textContent = cleared ? "クリア！" : "ゲームオーバー";
    $("ov-body").innerHTML = `${smallMode ? "のこり" : "スコア"} <b>${shownScore(score)}</b>${(newBest || score >= best) && score > 0 && !cleared ? "（ベスト更新！）" : ""}${clearMsg}${spilled ? "<br>星がこぼれた！" : ""}${timeUp ? "<br>タイムアップ！" : ""}<br>とどいた星: ${(() => { const lv = balls.length ? (reverse ? Math.min(...balls.map((b) => b.lv)) : Math.max(...balls.map((b) => b.lv))) : 0; return earthOnly ? `${lv + 1}番めの${shuffleOn ? "進化" : "大きさ"}` : PLANETS[lv].name; })()}`;
    $("ov-btn").textContent = "もう一度（Enter）";
    $("overlay").classList.remove("hidden");
  }

  // ---- 星を落とす ----
  function drop() {
    if (state !== "play" || cooldown > 0) return;
    piece().forEach((p) => balls.push({ x: p.x, y: dropY(reach(p.r)), vx: 0, vy: 0, a: 0, w: 0, r: p.r, lv: p.lv, age: 0, pop: 0, dead: false }));
    window.TKSound?.play('drop');
    curLv = nextLv; curLv2 = nextLv2; [nextLv, nextLv2] = rndPair();
    drawNext();
    cooldown = 0.55;
  }
  const clampX = (x, r) => Math.max(S.xl + r, Math.min(S.xr - r, x));
  // いま落とす星（2個落としは、ふたつ。すきまを2pxあけて、よこにならべる）の、場所と大きさ
  function piece() {
    const r1 = PLANETS[curLv].r;
    if (curLv2 < 0) return [{ lv: curLv, r: r1, x: clampX(aimX, halfW(r1)) }];
    const r2 = PLANETS[curLv2].r, c = clampX(aimX, halfW(r1) + halfW(r2) + 1);
    return [{ lv: curLv, r: r1, x: c - halfW(r2) - 1 }, { lv: curLv2, r: r2, x: c + halfW(r1) + 1 }];
  }
  const pieceHalfW = () => halfW(PLANETS[curLv].r) + (curLv2 < 0 ? 0 : halfW(PLANETS[curLv2].r) + 1);

  // ---- 箱のかたち ----
  // 壁は、点をつないだ線（上から入って、ぐるっと回って、反対がわの上まで）。この線のうち側が、星の入る中身。
  // 線分ごとに、中身がわの向き（法線）を持つ。
  const TOP = -200;
  function arcPts(cx, cy, rx, ry, n) { // 左から、下をまわって、右へ（両はしは入れない）。rx・ry がちがうと、よこ長のだ円
    const pts = [];
    for (let k = 1; k < n; k++) { const a = Math.PI - (k * Math.PI) / n; pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); }
    return pts;
  }
  // 箱のかたちの一覧。k は、よこのひろげかた、ky は、たてのひろげかた（1=ふつう。逆進化は REV_BOX_K・REV_BOX_KY 倍）
  const REV_BOX_K = 2, REV_BOX_KY = 1.5;
  function buildShapes(k, ky) {
    const X = (x) => WL + (x - WL) * k; // 左はし（WL）はそのまま、そこからの距離を k 倍
    const Y = (y) => y * ky;            // 上から数えた高さを ky 倍（星を落とす高さや、ゲームオーバーの線は、そのまま上にある）
    const XR = X(WR), MID = X(200), FL = Y(FLOOR);
    const defs = {
      rect: { name: "直方体", xl: WL, xr: XR, pts: [[WL, TOP], [WL, FL], [XR, FL], [XR, TOP]] },
      // U型: 下の半円を大きく（はば320・半径160。よこは k 倍・たては ky 倍のだ円）
      u: { name: "U型", xl: X(40), xr: X(360), pts: [[X(40), TOP], [X(40), Y(470)], ...arcPts(MID, Y(470), 160 * k, Y(160), 28), [X(360), Y(470)], [X(360), TOP]] },
      // V型: 下に辺はなく、底がとがっている
      v: { name: "V型", xl: WL, xr: XR, pts: [[WL, TOP], [WL, Y(330)], [MID, FL], [XR, Y(330)], [XR, TOP]] },
      // 半円: 縦の辺がなく、曲線だけの完全な半円。画面のよこはばを広げてある（ふちから星がこぼれたら、ゲームオーバー）。よこは、もともと広いので k では変えない（たては ky 倍）
      half: { name: "半円", w: 640, xl: WL, xr: 630, spill: true, top: true, pts: [[WL, Y(320)], ...arcPts(320, Y(320), 310, Y(310), 48), [630, Y(320)]] }, // 横に伸ばした（はば640・半径310）
      tri: { name: "逆三角形", xl: WL, xr: XR, pts: [[WL, TOP], [WL, Y(100)], [MID, FL], [XR, Y(100)], [XR, TOP]] },
      // 旗型: 直方体の下に、横はば全部の三角形の穴。下に辺はなく、星は、屋根のような斜めの面から、左右のすみにすべりおりる
      flag: { name: "旗型", xl: WL, xr: XR, pts: [[WL, TOP], [WL, FL], [MID, Y(380)], [XR, FL], [XR, TOP]] },
    };
    Object.values(defs).forEach((sh) => { sh.w = sh.w || Math.round(XR + WL); sh.h = Math.round(Y(640)); sh.floor = FL; }); // 画面の大きさ（k=1 なら 400×640）と、箱のゆか
    return defs;
  }
  function makeSeg(ax, ay, bx, by, flip) {
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy);
    const ux = dx / len, uy = dy / len;
    return { ax, ay, ux, uy, len, nx: uy * flip, ny: -ux * flip };
  }
  function withSegs(defs) {
    Object.values(defs).forEach((sh) => {
      sh.segs = [];
      for (let i = 0; i + 1 < sh.pts.length; i++) sh.segs.push(makeSeg(sh.pts[i][0], sh.pts[i][1], sh.pts[i + 1][0], sh.pts[i + 1][1], 1));
    });
    return defs;
  }
  let SHAPE_DEFS = withSegs(buildShapes(1, 1));
  let shapeKey = "rect", S = SHAPE_DEFS.rect;
  const bestKey = () => "tkwakusei-best-" + shapeKey + (kinds === 10 ? "" : "-" + kinds) + (waterOn ? "-water2" : "") + (earthOnly ? "-earth" : "") + (reverse ? "-rev" : "") + (timeLimit ? "-t" + timeLimit : "") + (smallMode ? "-small" : "") + (doubleMode ? "-dbl" : "") + (shuffleOn ? "-shuf" : "") + (sizeKey === "s" ? "" : "-" + sizeKey) + (form === "circle" ? "" : "-" + form);
  // 星が、まっすぐ落ちたときに止まる高さ（まっすぐ下の目安の線に使う。星どうしは考えない）
  function landingY(x, r) {
    for (let y = dropY(reach(r)); y < H + 60; y += 4) {
      if (form !== "circle") {
        if (corners(x, y, r, 0).some((p) => outside(p[0], p[1]))) return y;
        continue;
      }
      if (S.segs.some((sg) => {
        const t = Math.max(0, Math.min(sg.len, (x - sg.ax) * sg.ux + (y - sg.ay) * sg.uy));
        return Math.hypot(x - (sg.ax + sg.ux * t), y - (sg.ay + sg.uy * t)) < r;
      })) return y;
    }
    return H;
  }

  // ---- 物理 ----
  // 壁の外に出たぶんをもどす（星どうしの押し合いでつぶされないよう、押し合いのたびに呼ぶ）
  function walls(b, h) {
    const segs = S.segs;
    for (let i = 0; i < segs.length; i++) {
      const sg = segs[i];
      const vx = b.x - sg.ax, vy = b.y - sg.ay;
      const t = vx * sg.ux + vy * sg.uy;
      const sd = vx * sg.nx + vy * sg.ny; // 線から中身がわへの距離
      const tc = t < 0 ? 0 : t > sg.len ? sg.len : t;
      const dx = b.x - (sg.ax + sg.ux * tc), dy = b.y - (sg.ay + sg.uy * tc);
      const d2 = dx * dx + dy * dy;
      if (d2 >= b.r * b.r) continue;
      let nx, ny, pen;
      if (t >= 0 && t <= sg.len) { nx = sg.nx; ny = sg.ny; pen = b.r - sd; } // 面にふれた（線をこえていても、中身がわへもどす）
      else { const d = Math.sqrt(d2) || 0.0001; nx = dx / d; ny = dy / d; pen = b.r - d; } // 線のはしにふれた
      b.x += nx * pen; b.y += ny * pen;
      if (ny < -0.3) b.sup = true; // 下から、壁にささえられている
      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) { b.vx -= vn * nx; b.vy -= vn * ny; }
      const tx = -ny, ty = nx, vt = b.vx * tx + b.vy * ty, k = 6 * h; // 壁とのまさつ
      b.vx -= vt * k * tx; b.vy -= vt * k * ty;
    }
  }
  // 水中で、その星の中心がめざす高さ。軽い星は水面のすぐ下、重い星は底（f が大きいほど深い）
  const waterTarget = (b, f) => WATER_Y + b.r + 6 + f * (S.floor - WATER_Y - 2 * b.r);
  // 重力・水の力をくわえて、速さをかえる
  function accelerate(b, h) {
    let g = GRAVITY, dragC = WATER_AIR_DRAG, dragY = WATER_AIR_DRAG;
    if (waterOn) {
      const sub = Math.max(0, Math.min(1, (b.y - WATER_Y) / b.r)); // 水にもぐっている度合い（0=空気の中、1=ぜんぶ水の中）
      if (sub > 0) {
        const f = PLANETS[b.lv].w / (PLANETS.length - 1); // 重さ（大きさの順位）（0=いちばん軽い … 1=いちばん重い）
        const yT = waterTarget(b, f), dy = yT - b.y;
        const vmax = dy > 0 ? SINK_MIN + (SINK_MAX - SINK_MIN) * f : RISE_MAX + (RISE_MIN - RISE_MAX) * f;
        const vd = Math.max(-vmax, Math.min(vmax, dy * WATER_PULL)); // めざす速さ（めざす深さに近づくほど、ゆっくり）
        b.vy += (vd - b.vy) * Math.min(1, WATER_TRACK * h) * sub;
        if (Math.abs(dy) > 24) b.vx += Math.sin(swayT * 0.9 + b.y * 0.012) * WATER_SWAY * h * sub; // 動いているあいだだけ、水のながれでゆれる
      }
      g = GRAVITY * (1 - sub);                        // 空気の中では、ふつうに落ちる
      dragC = WATER_AIR_DRAG + (WATER_DRAG - WATER_AIR_DRAG) * sub;
      dragY = WATER_AIR_DRAG * (1 - sub);
    }
    b.vy += g * h;
    b.vx *= 1 - dragC * h; b.vy *= 1 - dragY * h;
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > MAX_SPEED) { b.vx *= MAX_SPEED / sp; b.vy *= MAX_SPEED / sp; }
  }
  function step(dt) {
    if (form !== "circle") { stepPoly(dt); return; }
    const h = dt / SUBSTEPS;
    for (let s = 0; s < SUBSTEPS; s++) {
      balls.forEach((b) => {
        accelerate(b, h);
        b.x += b.vx * h; b.y += b.vy * h;
        walls(b, h);
      });
      const merges = [];
      for (let it = 0; it < ITERATIONS; it++) {
        for (let i = 0; i < balls.length; i++) {
          for (let j = i + 1; j < balls.length; j++) {
            collide(balls[i], balls[j], merges, it === 0);
          }
        }
        balls.forEach((b) => walls(b, h));
      }
      merges.forEach(([a, b]) => merge(a, b));
      if (merges.length) balls = balls.filter((b) => !b.dead);
    }
  }
  // ---- 三角・四角の物理 ----
  // 位置と向きを直接おし戻し、動いたぶんから速さをもとめる（回転する）。重さは r に比例
  const POLY_ITER = 3, FRICTION = 0.4, MAX_PUSH = 1.2; // MAX_PUSH: 1回におし戻す上限（合体した直後に、はじけ飛ばないように）
  const inertia = (b) => 0.47 * b.r * b.r * b.r;
  // 箱の外にあるか
  function outside(x, y) {
    const pts = S.pts;
    if (S.spill && (y < pts[0][1] || x < S.xl || x > S.xr)) return false; // 半円は、ふちより上や外は、こぼれる場所
    let inside = false;
    const loop = S.spill ? pts : [...pts];
    for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
      const [ax, ay] = loop[i], [bx, by] = loop[j];
      if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
    }
    return !inside;
  }
  // 点が多角形の中にあるとき、いちばん近い辺まで出すための向きと深さ
  function insideOf(poly, x, y) {
    let best = null;
    for (let i = 0; i < poly.length; i++) {
      const [ax, ay] = poly[i], [bx, by] = poly[(i + 1) % poly.length];
      const len = Math.hypot(bx - ax, by - ay), nx = (by - ay) / len, ny = -(bx - ax) / len; // 外向き
      const d = (ax - x) * nx + (ay - y) * ny;
      if (d < 0) return null;
      if (!best || d < best.depth) best = { nx, ny, depth: d };
    }
    return best;
  }
  // 2つの多角形の重なり（分離軸）。n は a から b への向き
  function overlapOf(pa, pb, margin) {
    let best = null;
    for (const [poly, sign] of [[pa, 1], [pb, -1]]) {
      for (let i = 0; i < poly.length; i++) {
        const [ax, ay] = poly[i], [bx, by] = poly[(i + 1) % poly.length];
        const len = Math.hypot(bx - ax, by - ay), nx = (by - ay) / len, ny = -(bx - ax) / len;
        const other = sign === 1 ? pb : pa;
        const depth = (ax * nx + ay * ny) - Math.min(...other.map((p) => p[0] * nx + p[1] * ny));
        if (depth <= -margin) return null;
        if (!best || depth < best.depth) best = { nx: nx * sign, ny: ny * sign, depth };
      }
    }
    return best;
  }
  // おし戻し1回ぶん。n は a が押される向きの反対（a は -n、b は +n へ動く）。b が null なら壁
  function push(a, b, px, py, nx, ny, amount) {
    const rax = px - a.x, ray = py - a.y, ca = rax * ny - ray * nx;
    let w = 1 / a.r + (ca * ca) / inertia(a), cb = 0;
    if (b) { cb = (px - b.x) * ny - (py - b.y) * nx; w += 1 / b.r + (cb * cb) / inertia(b); }
    const l = amount / w;
    a.x -= (nx * l) / a.r; a.y -= (ny * l) / a.r; a.a -= (ca * l) / inertia(a);
    if (b) { b.x += (nx * l) / b.r; b.y += (ny * l) / b.r; b.a += (cb * l) / inertia(b); }
  }
  // 重なりをなくして、まさつをかける
  function contact(a, b, px, py, nx, ny, depth, share) {
    const d = Math.min(depth, MAX_PUSH) * share;
    push(a, b, px, py, nx, ny, d);
    const moved = (o) => [o.x - o.px - (o.a - o.pa) * (py - o.y), o.y - o.py + (o.a - o.pa) * (px - o.x)];
    const ma = moved(a), mb = b ? moved(b) : [0, 0];
    const tx = -ny, ty = nx;
    const slide = (mb[0] - ma[0]) * tx + (mb[1] - ma[1]) * ty;
    const max = FRICTION * d;
    push(a, b, px, py, tx, ty, -Math.max(-max, Math.min(max, slide * share)));
  }
  function wallsPoly(b) {
    const hits = [];
    corners(b.x, b.y, b.r, b.a).forEach(([x, y]) => {
      if (!outside(x, y)) return;
      let near = null;
      for (const sg of S.segs) {
        const t = Math.max(0, Math.min(sg.len, (x - sg.ax) * sg.ux + (y - sg.ay) * sg.uy));
        const cx = sg.ax + sg.ux * t, cy = sg.ay + sg.uy * t, d = Math.hypot(cx - x, cy - y);
        if (!near || d < near.d) near = { d, cx, cy };
      }
      if (near.d > 0.001 && near.d < reach(b.r)) hits.push({ x, y, nx: (near.cx - x) / near.d, ny: (near.cy - y) / near.d, depth: near.d });
    });
    // 箱の角（旗型の屋根の先など）が、星の中に入ったとき
    const poly = corners(b.x, b.y, b.r, b.a);
    S.pts.forEach(([x, y]) => {
      const hit = y > TOP && insideOf(poly, x, y);
      if (hit) hits.push({ x, y, nx: -hit.nx, ny: -hit.ny, depth: hit.depth });
    });
    hits.forEach((c) => {
      // contact は a を -n へ動かすので、向きを反対にしてわたす
      contact(b, null, c.x, c.y, -c.nx, -c.ny, c.depth, 1 / hits.length);
      if (c.ny < -0.3) b.sup = true;
    });
  }
  function collidePoly(a, b, merges, first) {
    if (a.dead || b.dead) return;
    const far = reach(a.r) + reach(b.r) + 1;
    if ((b.x - a.x) ** 2 + (b.y - a.y) ** 2 >= far * far) return;
    const pa = corners(a.x, a.y, a.r, a.a), pb = corners(b.x, b.y, b.r, b.a);
    const same = a.lv === b.lv && first;
    const o = overlapOf(pa, pb, same ? 0.8 : 0); // 同じ星は、ほぼ触れたら合体
    if (!o) return;
    if (same) { merges.push([a, b]); return; }
    if (o.depth <= 0) return;
    const { nx, ny, depth } = o;
    if (ny > 0.3) a.sup = true; else if (ny < -0.3) b.sup = true;
    let pts = [...pa.filter((p) => insideOf(pb, p[0], p[1])), ...pb.filter((p) => insideOf(pa, p[0], p[1]))];
    if (!pts.length) { // 辺どうしが交差しているだけのとき
      const tip = (poly, sx, sy) => poly.reduce((m, p) => (p[0] * sx + p[1] * sy > m[0] * sx + m[1] * sy ? p : m));
      const p = tip(pa, nx, ny), q = tip(pb, -nx, -ny);
      pts = [[(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]];
    }
    pts.forEach(([x, y]) => contact(a, b, x, y, nx, ny, depth, 1 / pts.length));
  }
  function stepPoly(dt) {
    const h = dt / SUBSTEPS;
    for (let s = 0; s < SUBSTEPS; s++) {
      balls.forEach((b) => {
        accelerate(b, h);
        b.px = b.x; b.py = b.y; b.pa = b.a;
        b.x += b.vx * h; b.y += b.vy * h; b.a += b.w * h;
      });
      const merges = [];
      for (let it = 0; it < POLY_ITER; it++) {
        for (let i = 0; i < balls.length; i++) {
          for (let j = i + 1; j < balls.length; j++) collidePoly(balls[i], balls[j], merges, it === 0);
        }
        balls.forEach(wallsPoly);
      }
      balls.forEach((b) => {
        b.vx = (b.x - b.px) / h; b.vy = (b.y - b.py) / h;
        b.w = ((b.a - b.pa) / h) * (1 - (waterOn ? 3 : 1) * h); // 回転は、すこしずつ止まる
        const sp = Math.hypot(b.vx, b.vy);
        if (sp > MAX_SPEED) { b.vx *= MAX_SPEED / sp; b.vy *= MAX_SPEED / sp; }
        b.w = Math.max(-15, Math.min(15, b.w));
      });
      merges.forEach(([a, b]) => merge(a, b));
      if (merges.length) balls = balls.filter((b) => !b.dead);
    }
  }
  function collide(a, b, merges, first) {
    if (a.dead || b.dead) return;
    const dx = b.x - a.x, dy = b.y - a.y;
    const min = a.r + b.r;
    if (dx * dx + dy * dy >= min * min) return;
    if (a.lv === b.lv && first) { merges.push([a, b]); return; }
    const d = Math.hypot(dx, dy) || 0.001;
    const nx = dx / d, ny = dy / d, overlap = min - d;
    if (ny > 0.3) a.sup = true; else if (ny < -0.3) b.sup = true; // 下の星にささえられている
    const ma = a.r, mb = b.r, tot = ma + mb; // 重さは半径に比例（小さい星でも、大きい星を押せる）
    a.x -= nx * overlap * (mb / tot); a.y -= ny * overlap * (mb / tot);
    b.x += nx * overlap * (ma / tot); b.y += ny * overlap * (ma / tot);
    const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    const inv = 1 / ma + 1 / mb;
    if (Math.abs(rv) < 120) { // ゆっくり触れているだけなら、相対速度をすこしへらして落ちつかせる
      const k = 0.004 * Math.min(ma, mb) / tot;
      a.vx += (b.vx - a.vx) * k; a.vy += (b.vy - a.vy) * k;
      b.vx += (a.vx - b.vx) * k; b.vy += (a.vy - b.vy) * k;
    }
    let j = 0;
    if (rv < 0) { j = (-(1 + (rv < -60 ? 0.28 : 0)) * rv) / inv; applyImpulse(a, b, nx, ny, j, ma, mb); } // ぶつかった勢いで、はずむ
    const tx = -ny, ty = nx;
    const rt = (b.vx - a.vx) * tx + (b.vy - a.vy) * ty;
    const jt = Math.max(-0.05 * j, Math.min(0.05 * j, (-rt / inv) * 0.5)); // まさつ（おす力の0.5割まで。よくすべる）
    applyImpulse(a, b, tx, ty, jt, ma, mb);
  }
  function applyImpulse(a, b, nx, ny, j, ma, mb) {
    a.vx -= (j * nx) / ma; a.vy -= (j * ny) / ma;
    b.vx += (j * nx) / mb; b.vy += (j * ny) / mb;
  }
  function merge(a, b) {
    if (a.dead || b.dead) return;
    a.dead = b.dead = true;
    const ma = a.r * a.r, mb = b.r * b.r, tot = ma + mb;
    const x = (a.x * ma + b.x * mb) / tot, y = (a.y * ma + b.y * mb) / tot;
    if (a.lv === (reverse ? 0 : PLANETS.length - 1)) { // いちばん大きい星どうし（逆進化は、いちばん小さい星どうし）: 消えて、ボーナス
      addScore(FINAL_BONUS);
      window.TKSound?.play('fever');
      rings.push({ x, y, r: a.r, t: 0.6, big: true });
      pops.push({ x, y, t: 1.2, text: `${smallMode ? "−" : "+"}${FINAL_BONUS}` });
      return;
    }
    const lv = a.lv + (reverse ? -1 : 1);
    const nb = { x, y, vx: (a.vx * ma + b.vx * mb) / tot, vy: (a.vy * ma + b.vy * mb) / tot, a: 0, w: 0, r: PLANETS[lv].r, lv, age: 0, pop: 0.25, dead: false };
    balls.push(nb);
    addScore(pointsFor(lv));
    window.TKSound?.play("merge", 0.6 + lv * 0.1); // 星が大きいほど高い音
    if (!reached[lv]) { reached[lv] = true; drawWheel(); }
    rings.push({ x, y, r: nb.r, t: 0.4, big: false });
    pops.push({ x, y: y - nb.r * 0.5, t: 0.8, text: `${smallMode ? "−" : "+"}${pointsFor(lv)}` });
  }

  // ---- 1フレーム ----
  function update(dt) {
    if (state !== "play") return;
    if (keys.l) aimX -= 260 * dt;
    if (keys.r) aimX += 260 * dt;
    aimX = clampX(aimX, pieceHalfW());
    if (cooldown > 0) cooldown -= dt;
    playT += dt;
    if (timeLimit) { timeLeft -= dt; showTime(); }
    swayT += dt;
    balls.forEach((b) => { b.sup = false; });
    step(dt);
    let over = false;
    balls.forEach((b) => {
      b.age += dt;
      if (b.pop > 0) b.pop -= dt;
      if (!S.spill && (b.sup || waterOn) && b.age > 1.2 && (form === "circle" ? b.y - b.r : Math.min(...corners(b.x, b.y, b.r, b.a).map((p) => p[1]))) < LINE_Y && Math.hypot(b.vx, b.vy) < (waterOn ? 45 : 150)) over = true; // ささえられて、線の上に出ている星（空中を落ちているだけの星は、数えない）
    });
    if (over && overT === 0) window.TKSound?.play("alert"); // 線をこえはじめたときに1回
    overT = over ? overT + dt : Math.max(0, overT - dt * 0.5); // 水中で星がゆれても、すぐには、もどらない
    if (smallMode && score >= SMALL_START) gameOver(false, false, true); // のこりが 0: クリア
    else if (timeLimit && timeLeft <= 0) gameOver(false, true); // 時間切れ
    else if (overT > 1.6) gameOver();
    else if (S.spill && balls.some((b) => b.y > H + 40 || b.x < -40 || b.x > W + 40)) gameOver(true); // ふちから、星がこぼれた
    rings.forEach((r) => { r.t -= dt; });
    pops.forEach((p) => { p.t -= dt; p.y -= 30 * dt; });
    rings = rings.filter((r) => r.t > 0);
    pops = pops.filter((p) => p.t > 0);
  }

  // ---- 星空 ----
  function rng(seed) { let s = seed; return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }
  const TINTS = ["255,255,255", "190,220,255", "255,235,200", "255,200,230"];
  function makeStars(n, seed) {
    const r = rng(seed);
    return Array.from({ length: n }, () => ({ x: r(), y: r(), s: 0.4 + r() * r() * 2.2, ph: r() * 6.28, sp: 0.6 + r() * 1.8, tint: TINTS[Math.floor(r() * TINTS.length)] }));
  }
  function paintStars(c, stars, w, h, t) {
    stars.forEach((st) => {
      const x = st.x * w, y = st.y * h;
      const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * st.sp + st.ph));
      c.fillStyle = `rgba(${st.tint}, ${a})`;
      c.beginPath(); c.arc(x, y, st.s, 0, Math.PI * 2); c.fill();
      if (st.s > 1.8) { // 大きい星は、十字にきらっと光る
        c.strokeStyle = `rgba(${st.tint}, ${a * 0.6})`; c.lineWidth = 1;
        c.beginPath(); c.moveTo(x - st.s * 3.2, y); c.lineTo(x + st.s * 3.2, y); c.moveTo(x, y - st.s * 3.2); c.lineTo(x, y + st.s * 3.2); c.stroke();
      }
    });
  }
  function nebula(c, x, y, r, col) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${col}, 0.22)`); g.addColorStop(1, `rgba(${col}, 0)`);
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const STARS = makeStars(130, 7);
  const skyEl = $("sky"), skyCtx = skyEl.getContext("2d");
  const SKY_STARS = makeStars(220, 42);
  let shoot = null, nextShoot = 3;
  function drawSky(t, dt) {
    const dpr = window.devicePixelRatio || 1;
    const w = window.innerWidth, h = window.innerHeight;
    if (skyEl.width !== Math.round(w * dpr) || skyEl.height !== Math.round(h * dpr)) { skyEl.width = Math.round(w * dpr); skyEl.height = Math.round(h * dpr); }
    skyCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = skyCtx.createLinearGradient(0, 0, 0, h);
    if (waterOn) { bg.addColorStop(0, "#04203a"); bg.addColorStop(0.6, "#06406b"); bg.addColorStop(1, "#0a2f5c"); }
    else { bg.addColorStop(0, "#050816"); bg.addColorStop(0.6, "#0e0b2e"); bg.addColorStop(1, "#1b1250"); }
    skyCtx.fillStyle = bg; skyCtx.fillRect(0, 0, w, h);
    nebula(skyCtx, w * 0.2, h * 0.25, Math.max(w, h) * 0.35, waterOn ? "40,190,230" : "120,70,220");
    nebula(skyCtx, w * 0.85, h * 0.7, Math.max(w, h) * 0.4, waterOn ? "30,120,220" : "40,160,220");
    nebula(skyCtx, w * 0.6, h * 0.1, Math.max(w, h) * 0.25, waterOn ? "90,230,210" : "230,80,190");
    paintStars(skyCtx, SKY_STARS, w, h, t);
    // ときどき、流れ星
    nextShoot -= dt;
    if (!shoot && nextShoot <= 0) { shoot = { x: Math.random() * w * 0.8 + w * 0.1, y: Math.random() * h * 0.4, t: 0 }; nextShoot = 5 + Math.random() * 8; }
    if (shoot) {
      shoot.t += dt;
      const k = shoot.t / 0.9, x = shoot.x + k * 260, y = shoot.y + k * 120;
      const g = skyCtx.createLinearGradient(x, y, x - 90, y - 42);
      g.addColorStop(0, `rgba(255,255,255,${1 - k})`); g.addColorStop(1, "rgba(255,255,255,0)");
      skyCtx.strokeStyle = g; skyCtx.lineWidth = 2;
      skyCtx.beginPath(); skyCtx.moveTo(x, y); skyCtx.lineTo(x - 90, y - 42); skyCtx.stroke();
      if (k >= 1) shoot = null;
    }
  }

  // ---- 水中の絵（光のすじ・あわ・水面） ----
  const BUBBLES = Array.from({ length: 34 }, (_, i) => { const r = rng(900 + i); return { x: r() * W, y: r() * H, r: 1.5 + r() * 5, sp: 14 + r() * 36, ph: r() * 6.28 }; });
  let lastT = 0;
  function drawWaterBack(T) {
    ctx.save();
    ctx.beginPath(); ctx.rect(0, WATER_Y, W, H - WATER_Y); ctx.clip(); // 水の中だけ
    for (let i = 0; i < 5; i++) { // 上からさす、ゆれる光
      const x = (40 + i * 85) * (W / 400) + Math.sin(T * 0.4 + i * 1.7) * 26, w = 36 + (i % 2) * 22;
      const g = ctx.createLinearGradient(x, WATER_Y, x - 60, H * 0.8);
      g.addColorStop(0, "rgba(160, 230, 255, 0.2)"); g.addColorStop(1, "rgba(160, 230, 255, 0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x, WATER_Y); ctx.lineTo(x + w, WATER_Y); ctx.lineTo(x + w - 90, H * 0.8); ctx.lineTo(x - 70, H * 0.8); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  function drawWaterFront(T) {
    const dt = Math.min(0.05, Math.max(0, T - lastT)); lastT = T;
    ctx.save();
    // 水面
    ctx.strokeStyle = "rgba(190, 240, 255, 0.55)"; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 8) { const y = WATER_Y + Math.sin(x * 0.045 + T * 1.8) * 3; x ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.stroke();
    // あわ
    BUBBLES.forEach((b) => {
      b.y -= b.sp * dt; b.x += Math.sin(T * 1.3 + b.ph) * 12 * dt;
      if (b.y < WATER_Y) { b.y = H + 10; b.x = Math.random() * W; } // 水面に着いたら消えて、底からまた出る
      ctx.strokeStyle = "rgba(220, 245, 255, 0.55)"; ctx.fillStyle = "rgba(220, 245, 255, 0.12)"; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });
    // 水の中を、すこし青く
    ctx.fillStyle = "rgba(20, 120, 220, 0.12)"; ctx.fillRect(0, WATER_Y, W, H - WATER_Y); // 水の中だけ、すこし青く
    ctx.restore();
  }

  // ---- 描画 ----
  function draw() {
    const T = performance.now() / 1000;
    ctx.clearRect(0, 0, W, H);
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    if (waterOn) { bg.addColorStop(0, "#1d5f93"); bg.addColorStop(1, "#2f86b8"); } // 空気の層
    else { bg.addColorStop(0, "#070b22"); bg.addColorStop(1, "#150f40"); }
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    if (waterOn) {
      const wg = ctx.createLinearGradient(0, WATER_Y, 0, H); // 水の中
      wg.addColorStop(0, "#0a4a82"); wg.addColorStop(1, "#04214a");
      ctx.fillStyle = wg; ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
      drawWaterBack(T);
    }
    else {
      nebula(ctx, W * 0.25, H * 0.3, 260, "120,70,220");
      nebula(ctx, W * 0.8, H * 0.75, 280, "40,160,220");
      paintStars(ctx, STARS, W, H, T);
    }
    // 箱
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, H); // 箱の外がわを、すこし暗くする
    S.pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
    if (S.top) { ctx.lineTo(S.xr, TOP); ctx.lineTo(S.xl, TOP); } // 上があいている形は、上のほうも「中」にする
    ctx.closePath();
    ctx.fillStyle = "rgba(4, 6, 20, 0.8)"; ctx.fill("evenodd");
    ctx.strokeStyle = "rgba(56, 232, 255, 0.6)"; ctx.lineWidth = 3; ctx.lineJoin = "round";
    ctx.beginPath(); S.pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
    ctx.restore();
    // ゲームオーバーの線（半円にはない）
    if (!S.spill) {
    ctx.save();
    const warn = overT > 0;
    ctx.setLineDash([10, 8]); ctx.lineWidth = 2;
    ctx.strokeStyle = warn && Math.floor(performance.now() / 150) % 2 ? "#ff4040" : "rgba(255, 120, 120, 0.55)";
    ctx.beginPath(); ctx.moveTo(S.xl, LINE_Y); ctx.lineTo(S.xr, LINE_Y); ctx.stroke();
    ctx.restore();
    }
    // 落とす星と、まっすぐ下の目安
    if (state === "play") {
      const pc = piece();
      ctx.save();
      ctx.setLineDash([4, 8]); ctx.strokeStyle = "rgba(255,255,255,0.25)"; ctx.lineWidth = 2;
      pc.forEach(({ r, x }) => { ctx.beginPath(); ctx.moveTo(x, dropY(reach(r)) + halfW(r)); ctx.lineTo(x, landingY(x, r)); ctx.stroke(); });
      ctx.restore();
      ctx.globalAlpha = cooldown > 0 ? 0.35 : 1;
      pc.forEach(({ lv, r, x }) => drawPlanet(ctx, lv, x, dropY(reach(r)), r));
      ctx.globalAlpha = 1;
    }
    // 星
    (balls || []).forEach((b) => {
      const s = b.pop > 0 ? 1 + 0.18 * Math.sin((b.pop / 0.25) * Math.PI) : 1;
      let ox = 0, oy = 0;
      if (waterOn) { // 水中: 見た目だけ、小刻みにふるえる（あたり判定は動かさない）
        if (b.wp === undefined) b.wp = Math.random() * 6.28;
        ox = (Math.sin(T * 8.5 + b.wp) + 0.4 * Math.sin(T * 15 + b.wp * 1.7)) * WATER_SHAKE;
        oy = (Math.cos(T * 9.5 + b.wp * 1.3) + 0.4 * Math.cos(T * 14 + b.wp * 0.6)) * WATER_SHAKE * 0.8;
      }
      drawPlanet(ctx, b.lv, b.x + ox, b.y + oy, b.r * s, b.a);
    });
    if (waterOn) drawWaterFront(T);
    // 合体のエフェクト
    (rings || []).forEach((r) => {
      const k = 1 - r.t / (r.big ? 0.6 : 0.4);
      ctx.strokeStyle = `rgba(255, 255, 255, ${1 - k})`; ctx.lineWidth = 4 * (1 - k) + 1;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r * (1 + k * (r.big ? 1.2 : 0.6)), 0, Math.PI * 2); ctx.stroke();
    });
    (pops || []).forEach((p) => {
      ctx.globalAlpha = Math.min(1, p.t * 2);
      ctx.font = "bold 22px sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.lineWidth = 4; ctx.strokeStyle = "rgba(0,0,0,0.6)"; ctx.strokeText(p.text, p.x, p.y);
      ctx.fillStyle = "#ffd84a"; ctx.fillText(p.text, p.x, p.y);
      ctx.globalAlpha = 1;
    });
  }

  // ---- 入力 ----
  function pointerX(e) {
    const rect = canvas.getBoundingClientRect();
    return ((e.clientX - rect.left) * W) / rect.width;
  }
  canvas.addEventListener("pointerdown", (e) => { if (state === "play") aimX = pointerX(e); });
  canvas.addEventListener("pointermove", (e) => { if (state === "play") aimX = pointerX(e); });
  canvas.addEventListener("pointerup", (e) => { if (state === "play") { aimX = pointerX(e); drop(); } });
  window.addEventListener("keydown", (e) => {
    if (state !== "play") { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); start(); } return; }
    if (e.key === "ArrowLeft" || e.key === "a") keys.l = true;
    else if (e.key === "ArrowRight" || e.key === "d") keys.r = true;
    else if (e.key === " " || e.key === "ArrowDown" || e.key === "Enter") { e.preventDefault(); if (!e.repeat) drop(); }
    if (e.key.startsWith("Arrow")) e.preventDefault();
  });
  window.addEventListener("keyup", (e) => {
    if (e.key === "ArrowLeft" || e.key === "a") keys.l = false;
    if (e.key === "ArrowRight" || e.key === "d") keys.r = false;
  });
  window.addEventListener("blur", () => { keys = {}; });
  // 箱のかたちをえらぶ（えらんだかたちは、ブラウザに覚える。ベストも、かたちごとに別）
  const shapeBtns = {};
  Object.entries(SHAPE_DEFS).forEach(([key, sh]) => {
    const b = document.createElement("button");
    b.className = "shapebtn";
    b.textContent = sh.name;
    b.addEventListener("click", () => setShape(key));
    $("shapes").appendChild(b);
    shapeBtns[key] = b;
  });
  // 星の種類（10種=ふつう / 11種=月の前に冥王星 / 12種=さらに最後にシリウス）
  const kindBtns = {};
  KINDS.forEach((n) => {
    const b = document.createElement("button");
    b.className = "shapebtn";
    b.textContent = n === 10 ? "10種（ふつう）" : n === 11 ? "11種（冥王星）" : n === 12 ? "12種（＋シリウス）" : n === 13 ? "13種（＋ベテルギウス）" : n === 14 ? "14種（＋ブラックホール）" : "15種（＋銀河）";
    b.addEventListener("click", () => setKinds(n));
    $("kinds").appendChild(b);
    kindBtns[n] = b;
  });
  function setKinds(n, quiet) {
    kinds = n; PLANETS = planetsFor(n);
    localStorage.setItem("tkwakusei-kinds", String(n));
    KINDS.forEach((k) => kindBtns[k].classList.toggle("on", k === n));
    best = Number(localStorage.getItem(bestKey()) || (n === 10 && shapeKey === "rect" ? localStorage.getItem("tkwakusei-best") : 0) || 0);
    showBest();
    if (!quiet && state !== "play") newGame();
  }
  // 星の大きさ（小 / 中 / 大）
  const sizeBtns = {};
  Object.entries(SIZES).forEach(([key, sz]) => {
    const b = document.createElement("button");
    b.className = "shapebtn";
    b.textContent = sz.name;
    b.addEventListener("click", () => setSize(key));
    $("sizes").appendChild(b);
    sizeBtns[key] = b;
  });
  function setSize(key, quiet) {
    sizeKey = key; PLANETS = planetsFor(kinds);
    localStorage.setItem("tkwakusei-size", key);
    Object.entries(sizeBtns).forEach(([k, b]) => b.classList.toggle("on", k === key));
    best = Number(localStorage.getItem(bestKey()) || 0);
    showBest();
    if (!quiet && state !== "play") newGame();
  }
  // 星の形（丸 / 三角 / 四角）
  const formBtns = {};
  Object.entries(FORMS).forEach(([key, f]) => {
    const b = document.createElement("button");
    b.className = "shapebtn";
    b.textContent = f.name;
    b.addEventListener("click", () => setForm(key));
    $("forms").appendChild(b);
    formBtns[key] = b;
  });
  function setForm(key, quiet) {
    form = key;
    localStorage.setItem("tkwakusei-form", key);
    Object.entries(formBtns).forEach(([k, b]) => b.classList.toggle("on", k === key));
    best = Number(localStorage.getItem(bestKey()) || 0);
    showBest();
    if (wheel) drawWheel();
    if (!quiet && state !== "play") newGame();
  }
  // 場所（宇宙 / 水中）
  const envBtns = {};
  [["space", "宇宙（ふつう）"], ["water", "水中"]].forEach(([key, label]) => {
    const b = document.createElement("button");
    b.className = "shapebtn";
    b.textContent = label;
    b.addEventListener("click", () => setEnv(key === "water"));
    $("envs").appendChild(b);
    envBtns[key] = b;
  });
  function setEnv(on, quiet) {
    waterOn = on;
    localStorage.setItem("tkwakusei-water", on ? "1" : "0");
    envBtns.space.classList.toggle("on", !on);
    envBtns.water.classList.toggle("on", on);
    best = Number(localStorage.getItem(bestKey()) || 0);
    showBest();
    if (!quiet && state !== "play") newGame();
  }
  // 星の見た目（ふつう / 地球のみ。どちらも、宇宙・水中のどちらでも使える）
  const lookBtns = {};
  [["normal", "ふつう"], ["earth", "地球モード（大きさだけで見分ける）"]].forEach(([key, label]) => {
    const b = document.createElement("button");
    b.className = "shapebtn";
    b.textContent = label;
    b.addEventListener("click", () => setLook(key === "earth"));
    $("looks").appendChild(b);
    lookBtns[key] = b;
  });
  function setLook(on, quiet) {
    earthOnly = on;
    localStorage.setItem("tkwakusei-earth", on ? "1" : "0");
    lookBtns.normal.classList.toggle("on", !on);
    lookBtns.earth.classList.toggle("on", on);
    best = Number(localStorage.getItem(bestKey()) || 0);
    showBest();
    if (wheel) drawWheel();
    if (!quiet && state !== "play") newGame();
  }
  // 進化のむき（ふつう / 逆進化: くっつけると、だんだん小さくなる）
  const dirBtns = {};
  [["normal", "ふつう（大きくなる）"], ["reverse", "逆進化（だんだん小さくなる）"]].forEach(([key, label]) => {
    const b = document.createElement("button");
    b.className = "shapebtn";
    b.textContent = label;
    b.addEventListener("click", () => setReverse(key === "reverse"));
    $("dirs").appendChild(b);
    dirBtns[key] = b;
  });
  function setReverse(on, quiet) {
    reverse = on;
    PLANETS = planetsFor(kinds); // 逆進化は、星を小さくする
    SHAPE_DEFS = withSegs(buildShapes(on ? REV_BOX_K : 1, on ? REV_BOX_KY : 1)); // 逆進化は、箱を、広くする
    setShape(shapeKey, true);
    localStorage.setItem("tkwakusei-reverse", on ? "1" : "0");
    dirBtns.normal.classList.toggle("on", !on);
    dirBtns.reverse.classList.toggle("on", on);
    best = Number(localStorage.getItem(bestKey()) || 0);
    showBest();
    $("intro").innerHTML = (on ? "同じ星を2つくっつけると、ひとつ小さい星になる。いちばん小さい星どうしは、消えてボーナス！" : "同じ星を2つくっつけると、次の星に進化する。いちばん大きい星を目指そう！") + "<br>遊びかたを選んで、右の「スタート」をおそう。";
    if (wheel) drawWheel();
    if (!quiet && state !== "play") newGame();
  }
  // チャレンジモード（時間なし / 1分 / 100秒 / 2分）
  const timeBtns = {};
  [[0, "なし"], [60, "1分"], [100, "100秒"], [120, "2分"]].forEach(([sec, label]) => {
    const b = document.createElement("button");
    b.className = "shapebtn";
    b.textContent = label;
    b.addEventListener("click", () => setTime(sec));
    $("times").appendChild(b);
    timeBtns[sec] = b;
  });
  function setTime(sec, quiet) {
    timeLimit = sec;
    localStorage.setItem("tkwakusei-time", String(sec));
    Object.entries(timeBtns).forEach(([k, b]) => b.classList.toggle("on", Number(k) === sec));
    best = Number(localStorage.getItem(bestKey()) || 0);
    showBest();
    if (!quiet && state !== "play") newGame();
  }
  // 点数の出しかた（ふつう / 小スコア: 1000 − 点数）
  const scoreBtns = {};
  [["normal", "ふつう"], ["small", "小スコア（1000 − 点数）"]].forEach(([key, label]) => {
    const b = document.createElement("button");
    b.className = "shapebtn";
    b.textContent = label;
    b.addEventListener("click", () => setSmall(key === "small"));
    $("scoremodes").appendChild(b);
    scoreBtns[key] = b;
  });
  function setSmall(on, quiet) {
    smallMode = on;
    localStorage.setItem("tkwakusei-small", on ? "1" : "0");
    scoreBtns.normal.classList.toggle("on", !on);
    scoreBtns.small.classList.toggle("on", on);
    best = Number(localStorage.getItem(bestKey()) || 0);
    $("score-cap").textContent = on ? "のこり" : "スコア";
    $("best-cap").textContent = on ? "ベスト（のこり）" : "ベスト";
    showBest(); showScore();
    if (!quiet && state !== "play") newGame();
  }
  // 落とす数（1個 / 2個同時）
  const dblBtns = {};
  [["one", "ふつう（1個）"], ["two", "2個落とし（同時に2つ）"]].forEach(([key, label]) => {
    const b = document.createElement("button");
    b.className = "shapebtn";
    b.textContent = label;
    b.addEventListener("click", () => setDouble(key === "two"));
    $("dbls").appendChild(b);
    dblBtns[key] = b;
  });
  function setDouble(on, quiet) {
    doubleMode = on;
    localStorage.setItem("tkwakusei-double", on ? "1" : "0");
    dblBtns.one.classList.toggle("on", !on);
    dblBtns.two.classList.toggle("on", on);
    best = Number(localStorage.getItem(bestKey()) || 0);
    showBest();
    if (!quiet && state !== "play") newGame();
  }
  // 進化の順番（ふつう / バラバラ: SHUFFLE_ORDERS の順番。星に、小さい順の番号をつける）
  const orderBtns = {};
  [["normal", "ふつう（小さい順）"], ["shuffle", "バラバラ"]].forEach(([key, label]) => {
    const b = document.createElement("button");
    b.className = "shapebtn";
    b.textContent = label;
    b.addEventListener("click", () => setShuffle(key === "shuffle"));
    $("orders").appendChild(b);
    orderBtns[key] = b;
  });
  function setShuffle(on, quiet) {
    shuffleOn = on;
    PLANETS = planetsFor(kinds);
    localStorage.setItem("tkwakusei-shuffle", on ? "1" : "0");
    orderBtns.normal.classList.toggle("on", !on);
    orderBtns.shuffle.classList.toggle("on", on);
    best = Number(localStorage.getItem(bestKey()) || 0);
    showBest();
    if (typeof wheel !== "undefined" && wheel) drawWheel();
    if (!quiet && state !== "play") newGame();
  }
  function setShape(key, quiet) {
    shapeKey = key; S = SHAPE_DEFS[key];
    W = S.w; H = S.h; canvas.width = W; canvas.height = H; // 箱のよこはばに、画面を合わせる
    BUBBLES.forEach((b) => { b.x = Math.random() * W; });
    localStorage.setItem("tkwakusei-shape", key);
    Object.entries(shapeBtns).forEach(([k, b]) => b.classList.toggle("on", k === key));
    best = Number(localStorage.getItem(bestKey()) || (key === "rect" ? localStorage.getItem("tkwakusei-best") : 0) || 0);
    showBest();
    if (!quiet && state !== "play") newGame();
  }
  $("ov-btn").addEventListener("click", start);
  $("start-btn").addEventListener("click", start);
  $("ov-back").addEventListener("click", () => { // けっかの画面から、えらぶ画面へもどる
    state = "ready";
    $("overlay").classList.add("hidden");
    newGame();
    showView();
    window.scrollTo(0, 0);
  });
  $("ov-btn").addEventListener("keydown", (e) => { if (e.key === " ") e.preventDefault(); });

  // ---- 進化の輪（星を円にならべて、矢印で進化の順番を見せる。つくった星は明るく、まだの星はうすく） ----
  const wheel = $("wheel"), wctx = wheel.getContext("2d");
  function drawWheel() {
    const S = 340, C = S / 2, R = 104;
    wctx.clearRect(0, 0, S, S);
    const n = reverse ? topLv() + 1 : PLANETS.length;        // 輪にならべる星の数（逆進化は、太陽まで）
    const lvAt = (d) => (reverse ? n - 1 - d : d);            // 輪の d 番めにある星（逆進化は、大きい星が真上で、時計まわりに小さくなる）
    const ang = (d) => -Math.PI / 2 + (d * 2 * Math.PI) / n; // ふつうは月、逆進化は太陽が真上、時計まわり
    const vr = (lv) => 6 + (PLANETS[lv].w * 16.5) / (n - 1); // 輪の中の絵の大きさは、星のほんとうの大きさの順
    // 輪っか（うすい線）
    wctx.strokeStyle = "rgba(56, 232, 255, 0.12)"; wctx.lineWidth = 1;
    wctx.beginPath(); wctx.arc(C, C, R, 0, Math.PI * 2); wctx.stroke();
    // 矢印（星と星のあいだ）
    for (let d = 0; d < n - 1; d++) {
      const a0 = ang(d) + (vr(lvAt(d)) + 7) / R, a1 = ang(d + 1) - (vr(lvAt(d + 1)) + 9) / R;
      const lit = reached[lvAt(d + 1)];
      wctx.strokeStyle = lit ? "rgba(56, 232, 255, 0.95)" : "rgba(56, 232, 255, 0.3)";
      wctx.fillStyle = wctx.strokeStyle; wctx.lineWidth = 2.5;
      wctx.beginPath(); wctx.arc(C, C, R, a0, a1); wctx.stroke();
      const hx = C + R * Math.cos(a1), hy = C + R * Math.sin(a1), tang = a1 + Math.PI / 2; // 矢じり
      wctx.beginPath();
      wctx.moveTo(hx + 7 * Math.cos(tang), hy + 7 * Math.sin(tang));
      wctx.lineTo(hx + 4 * Math.cos(a1), hy + 4 * Math.sin(a1));
      wctx.lineTo(hx + 4 * Math.cos(a1 + Math.PI), hy + 4 * Math.sin(a1 + Math.PI));
      wctx.closePath(); wctx.fill();
    }
    // 星と名前
    for (let d = 0; d < n; d++) {
      const lv = lvAt(d), x = C + R * Math.cos(ang(d)), y = C + R * Math.sin(ang(d));
      wctx.globalAlpha = reached[lv] ? 1 : 0.35;
      drawPlanet(wctx, lv, x, y, vr(lv));
      wctx.globalAlpha = 1;
      const lr = R + vr(lv) + 14;
      wctx.font = "bold 13px sans-serif"; wctx.textAlign = "center"; wctx.textBaseline = "middle";
      wctx.fillStyle = reached[lv] ? "#fff" : "rgba(185, 194, 232, 0.55)";
      wctx.fillText(earthOnly ? String(lv + 1) : PLANETS[lv].name + (PLANETS[lv].num ? `(${PLANETS[lv].num})` : ""), C + lr * Math.cos(ang(d)), C + lr * Math.sin(ang(d))); // 地球モードは、名前のかわりに、小さい順のばんごう
    }
    // まんなか
    wctx.fillStyle = "#d4dbff"; wctx.font = "13px sans-serif"; wctx.textAlign = "center";
    wctx.fillText("同じ星を2つ", C, C - 22);
    wctx.fillText(reverse ? "くっつけると小さくなる" : "くっつけると進化", C, C - 4);
    wctx.fillStyle = "#ffd84a";
    const endLv = reverse ? 0 : n - 1;
    wctx.fillText(`${earthOnly ? `${reverse ? "いちばん小さい星" : "いちばん大きい星"}（${endLv + 1}）` : PLANETS[endLv].name} × 2 → 消えて`, C, C + 22);
    wctx.fillText(`ボーナス +${FINAL_BONUS}`, C, C + 40);
  }

  // ---- ループ ----
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(1 / 30, (now - last) / 1000);
    last = now;
    drawSky(now / 1000, dt);
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }
  const savedShape = localStorage.getItem("tkwakusei-shape");
  setShape(SHAPE_DEFS[savedShape] ? savedShape : "rect", true);
  const savedKinds = Number(localStorage.getItem("tkwakusei-kinds"));
  setKinds(KINDS.includes(savedKinds) ? savedKinds : 10, true);
  setEnv(localStorage.getItem("tkwakusei-water") === "1", true);
  setLook(localStorage.getItem("tkwakusei-earth") === "1", true);
  setReverse(localStorage.getItem("tkwakusei-reverse") === "1", true);
  const savedTime = Number(localStorage.getItem("tkwakusei-time"));
  setTime([0, 60, 100, 120].includes(savedTime) ? savedTime : 0, true);
  setSmall(localStorage.getItem("tkwakusei-small") === "1", true);
  setDouble(localStorage.getItem("tkwakusei-double") === "1", true);
  setShuffle(localStorage.getItem("tkwakusei-shuffle") === "1", true);
  const savedSize = localStorage.getItem("tkwakusei-size");
  setSize(SIZES[savedSize] ? savedSize : "s", true);
  const savedForm = localStorage.getItem("tkwakusei-form");
  setForm(FORMS[savedForm] ? savedForm : "circle", true);
  newGame();
  showView();
  requestAnimationFrame(frame);
})();
