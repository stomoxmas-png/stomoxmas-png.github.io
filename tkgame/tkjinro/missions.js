// 村のマップと、毎日5つのミッション（合計 GOAL 個で村人側の勝ち。判定は main.js から onClear で呼ぶ）
(() => {
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  };
  const button = (label, fn, cls = "chip") => {
    const b = el("button", cls, label);
    b.addEventListener("click", fn);
    return b;
  };
  const rand = (n) => Math.floor(Math.random() * n);

  const CLICKS = 300, QUIZ = 15, SECONDS = 60, GOAL = 30, WEEK = 7;
  // 村の広さ（px。style.css の .world とそろえる）、歩く速さ（px/秒）、建物に着いたとみなす距離
  const W = 2400, H = 1600, SPEED = 220, REACH = 70;
  // x, y は村の中の位置（%）
  const SPOTS = [
    { key: "bell", place: "鐘つき堂", icon: "🔔", title: "300回クリック", x: 12, y: 16, run: clicks },
    { key: "well", place: "井戸", icon: "🎲", title: "4面サイコロ", x: 87, y: 14, run: dice },
    { key: "bar", place: "酒場", icon: "✊", title: "CPUとじゃんけん", x: 13, y: 82, run: janken },
    { key: "school", place: "学校", icon: "➕", title: "1分で足し算15問", x: 88, y: 80, run: (body) => quiz(body, "school", "+") },
    { key: "market", place: "市場", icon: "➖", title: "1分で引き算15問", x: 50, y: 90, run: (body) => quiz(body, "market", "−") },
  ];

  let done = new Set(), count = 0, current = null, timer = 0;
  // total = 数えたクリア数、active = ミッションができる時間か、counts = 合計に数えるか
  let total = 0, day = 1, active = false, counts = true, onClear = () => {};
  const stop = () => clearInterval(timer);

  function close() {
    stop();
    current = null;
    $("mission").classList.add("hidden");
  }

  function clear(key, body) {
    stop();
    done.add(key);
    window.TKSound?.play(done.size === SPOTS.length ? 'levelup' : 'coin');
    if (counts && day <= WEEK) total++;
    draw();
    body.textContent = "";
    body.appendChild(el("p", "big", "ミッション成功！"));
    if (done.size === SPOTS.length) body.appendChild(el("p", "big", "🎉 今日の5つを全部クリア！"));
    body.appendChild(button("マップにもどる", close, "btn"));
    onClear(total >= GOAL, done.size === SPOTS.length);
  }

  function open(spot) {
    stop();
    halt();
    current = spot.key;
    window.TKSound?.play('spawn');
    $("mission").classList.remove("hidden");
    $("mission-title").textContent = `${spot.place}：${spot.title}`;
    const body = $("mission-body");
    body.textContent = "";
    if (!active) body.appendChild(el("p", "big", "ミッションは昼の間だけです"));
    else if (done.has(spot.key)) body.appendChild(el("p", "big", "クリア済みです ✅"));
    else spot.run(body);
  }

  function clicks(body) {
    const num = el("p", "big", `${count} / ${CLICKS}`);
    const b = button("鐘を鳴らす", () => {}, "btn tap");
    b.addEventListener("click", (e) => {
      if (e.detail === 0 || done.has("bell")) return; // キーの押しっぱなしは数えない
      count++;
      num.textContent = `${count} / ${CLICKS}`;
      if (count >= CLICKS) clear("bell", body);
    });
    body.appendChild(num);
    body.appendChild(b);
  }

  function dice(body) {
    const msg = el("p", "big", "出る目（1〜4）を当てよう");
    const row = el("div", "choices");
    [1, 2, 3, 4].forEach((n) => row.appendChild(button(`🎲 ${n}`, () => {
      const result = rand(4) + 1;
      if (result === n) return clear("well", body);
      window.TKSound?.play('miss');
      msg.textContent = `出た目は「${result}」…はずれ。もう一度！`;
    })));
    body.appendChild(msg);
    body.appendChild(row);
  }

  function janken(body) {
    const HANDS = ["✊ グー", "✌️ チョキ", "✋ パー"];
    const msg = el("p", "big", "CPUに1回勝てば成功");
    const row = el("div", "choices");
    HANDS.forEach((label, mine) => row.appendChild(button(label, () => {
      const cpu = rand(3);
      const r = (cpu - mine + 3) % 3; // 0=あいこ 1=勝ち 2=負け
      if (r === 1) return clear("bar", body);
      window.TKSound?.play(r === 0 ? 'even' : 'miss');
      msg.textContent = `CPUは${HANDS[cpu]}。${r === 0 ? "あいこ！" : "負け…"}もう一度！`;
    })));
    body.appendChild(msg);
    body.appendChild(row);
  }

  function quiz(body, key, op) {
    body.textContent = "";
    body.appendChild(el("p", "", `${SECONDS}秒で${QUIZ}問正解すれば成功。まちがえたら、同じ問題をやり直し。`));
    body.appendChild(button("はじめる", () => {
      let right = 0, answer = 0;
      const end = Date.now() + SECONDS * 1000;
      const info = el("p", ""), q = el("p", "big"), input = el("input", "answer"), msg = el("p", "");
      input.type = "text";
      input.inputMode = "numeric";
      input.autocomplete = "off";
      const left = () => Math.max(0, Math.ceil((end - Date.now()) / 1000));
      const show = () => { info.textContent = `${right} / ${QUIZ}問　のこり${left()}秒`; };
      const next = () => {
        let a = rand(20) + 1, b = rand(20) + 1;
        if (op === "−" && a < b) [a, b] = [b, a];
        answer = op === "+" ? a + b : a - b;
        q.textContent = `${a} ${op} ${b} = ?`;
        input.value = "";
        show();
      };
      const submit = () => {
        const text = input.value.trim().replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
        if (!text || !left()) return;
        if (Number(text) !== answer) { window.TKSound?.play('miss'); msg.textContent = "ちがうよ"; input.value = ""; return; }
        window.TKSound?.play('ok');
        msg.textContent = "";
        if (++right >= QUIZ) return clear(key, body);
        next();
      };
      // 日本語入力中の Enter は「確定」に使われるので、確定し終わったところで送信する（1回押すだけでよい）
      let enter = false;
      input.addEventListener("keydown", (e) => {
        if (e.key !== "Enter") return;
        if (e.isComposing) { enter = true; return; }
        e.preventDefault();
        submit();
      });
      input.addEventListener("compositionend", () => { if (enter) { enter = false; submit(); } });
      body.textContent = "";
      [info, q, input, button("答える", () => { submit(); input.focus(); }, "btn"), msg].forEach((x) => body.appendChild(x));
      next();
      input.focus();
      timer = setInterval(() => {
        show();
        if (left()) return;
        stop();
        window.TKSound?.play('lose');
        body.textContent = "";
        body.appendChild(el("p", "big", `時間切れ…（${right} / ${QUIZ}問）`));
        body.appendChild(button("もう一度", () => quiz(body, key, op), "btn"));
      }, 200);
    }, "btn"));
  }

  function draw() {
    $("hud-today").textContent = `今日のミッション ${done.size} / ${SPOTS.length}`;
    $("hud-week").textContent = !counts ? "人狼側は合計に数えません" : day > WEEK ? `1週間が終わりました（${total} / ${GOAL}）` : `1週間の合計 ${total} / ${GOAL}`;
    SPOTS.forEach((s) => {
      s.b.classList.toggle("done", done.has(s.key));
      s.mark.textContent = done.has(s.key) ? "✅" : s.icon;
      s.dot.textContent = s.mark.textContent;
    });
  }

  // ---- 村を歩き回る ----
  const DIRS = {
    ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
    KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0],
  };
  const keys = new Set();
  const pos = { x: W / 2, y: H / 2 };
  let goal = null, near = null, frame = 0, last = 0;

  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const spotAt = () => SPOTS.find((s) => Math.hypot(pos.x - (W * s.x) / 100, pos.y - (H * s.y) / 100) < REACH) || null;

  // 自分を置いて、カメラ（村のずれ）と地図の点を合わせる
  function place() {
    $("walker").style.left = `${pos.x}px`;
    $("walker").style.top = `${pos.y}px`;
    const view = $("map");
    const camera = (at, size, full) => (size >= full ? (size - full) / 2 : clamp(size / 2 - at, size - full, 0));
    $("world").style.transform = `translate(${camera(pos.x, view.clientWidth, W)}px, ${camera(pos.y, view.clientHeight, H)}px)`;
    $("mini-me").style.left = `${(pos.x / W) * 100}%`;
    $("mini-me").style.top = `${(pos.y / H) * 100}%`;
  }

  function halt() {
    keys.clear();
    goal = null;
    cancelAnimationFrame(frame);
    frame = 0;
  }

  function step(now) {
    frame = 0;
    const far = SPEED * Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    let dx = 0, dy = 0, arrived = false;
    if (keys.size) {
      goal = null;
      keys.forEach((k) => { dx += DIRS[k][0]; dy += DIRS[k][1]; });
      const len = Math.hypot(dx, dy) || 1;
      dx = (dx / len) * far;
      dy = (dy / len) * far;
    } else if (goal) {
      const rest = Math.hypot(goal.x - pos.x, goal.y - pos.y);
      arrived = rest <= far;
      const rate = arrived ? 1 : far / rest;
      dx = (goal.x - pos.x) * rate;
      dy = (goal.y - pos.y) * rate;
    } else return;
    pos.x = clamp(pos.x + dx, 20, W - 20);
    pos.y = clamp(pos.y + dy, 20, H - 20);
    if (dx) $("walker").classList.toggle("right", dx > 0);
    place();

    const here = spotAt();
    // キーで歩いて建物に入ったとき、またはおした先に着いたときに開く
    const enter = keys.size ? here !== near && here : arrived && (goal.spot || here);
    near = here;
    if (arrived) goal = null;
    if (enter) return open(enter);
    if (keys.size || goal) frame = requestAnimationFrame(step);
  }

  function start() {
    if (frame) return;
    last = performance.now();
    frame = requestAnimationFrame(step);
  }

  function walkTo(x, y, spot = null) {
    keys.clear();
    goal = { x: clamp(x, 20, W - 20), y: clamp(y, 20, H - 20), spot };
    start();
  }

  // 矢印キーは、マップが画面に見えているときだけ使う（ほかはページのスクロール）
  function canWalk() {
    if (current || $("table").classList.contains("hidden")) return false;
    const r = $("map").getBoundingClientRect();
    return Math.min(r.bottom, window.innerHeight) - Math.max(r.top, 0) > r.height * 0.4;
  }
  window.addEventListener("keydown", (e) => {
    if (!DIRS[e.code] || e.metaKey || e.ctrlKey || e.altKey || !canWalk()) return;
    e.preventDefault();
    keys.add(e.code);
    start();
  });
  window.addEventListener("keyup", (e) => keys.delete(e.code));
  window.addEventListener("blur", () => keys.clear());
  window.addEventListener("resize", place);

  // 村の飾りと道
  function decorate() {
    const world = $("world");
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "paths");
    svg.setAttribute("width", W);
    svg.setAttribute("height", H);
    SPOTS.forEach((s) => {
      const line = document.createElementNS(NS, "line");
      Object.entries({ x1: W / 2, y1: H / 2, x2: (W * s.x) / 100, y2: (H * s.y) / 100, stroke: "#6b5a3e", "stroke-width": 46, "stroke-linecap": "round" })
        .forEach(([k, v]) => line.setAttribute(k, v));
      svg.appendChild(line);
    });
    world.insertBefore(svg, world.firstChild);
    const SCENERY = {
      "🌲": [[4, 40], [6, 47], [3, 55], [26, 6], [31, 9], [68, 7], [96, 38], [94, 47], [97, 55], [30, 93], [72, 94], [40, 24]],
      "🌳": [[9, 62], [22, 36], [78, 34], [92, 66], [35, 74], [65, 72], [60, 22], [4, 8]],
      "🏠": [[34, 36], [66, 38], [30, 58], [70, 57], [50, 14]],
      "🌼": [[18, 52], [44, 66], [57, 64], [82, 52], [42, 8], [62, 86], [8, 92], [95, 92]],
      "🪨": [[24, 70], [76, 20], [56, 76]],
    };
    Object.entries(SCENERY).forEach(([icon, list]) => list.forEach(([x, y]) => {
      const d = el("span", "scenery", icon);
      d.style.left = `${x}%`;
      d.style.top = `${y}%`;
      world.insertBefore(d, $("walker"));
    }));
  }
  decorate();

  SPOTS.forEach((s) => {
    s.b = button("", (e) => {
      e.stopPropagation();
      walkTo((W * s.x) / 100, (H * s.y) / 100, s);
    }, "spot");
    s.mark = el("span", "mark", s.icon);
    [s.mark, el("b", "", s.place), el("small", "", s.title)].forEach((x) => s.b.appendChild(x));
    s.b.style.left = `${s.x}%`;
    s.b.style.top = `${s.y}%`;
    $("world").insertBefore(s.b, $("walker"));
    s.dot = el("span", "", s.icon);
    s.dot.style.left = `${s.x}%`;
    s.dot.style.top = `${s.y}%`;
    $("minimap").appendChild(s.dot);
  });
  // 地面をおすと、そこへ歩く
  $("world").addEventListener("click", (e) => {
    const r = $("world").getBoundingClientRect();
    walkTo(e.clientX - r.left, e.clientY - r.top);
  });
  $("minimap").addEventListener("click", (e) => {
    e.stopPropagation();
    const r = $("minimap").getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H;
    const spot = SPOTS.find((s) => Math.hypot(x - (W * s.x) / 100, y - (H * s.y) / 100) < 180);
    if (spot) walkTo((W * spot.x) / 100, (H * spot.y) / 100, spot);
    else walkTo(x, y);
  });
  // 画面外のボタンにフォーカスが移ると、ブラウザが勝手にスクロールするので戻す
  $("map").addEventListener("scroll", () => { $("map").scrollLeft = 0; $("map").scrollTop = 0; });
  $("mission-close").addEventListener("click", close);

  window.Missions = {
    GOAL,
    // 新しいゲーム。counting = クリアを合計に数えるか
    reset(counting, cleared) {
      close();
      halt();
      counts = counting;
      onClear = cleared;
      total = 0;
      pos.x = W / 2;
      pos.y = H / 2;
      near = null;
      place();
    },
    // 朝: 今日のミッションを新しくする
    newDay(n) {
      close();
      day = n;
      active = true;
      done = new Set();
      count = 0;
      draw();
    },
    // 昼のおわり: ミッションをしめきる
    endDay() {
      close();
      active = false;
    },
    showTime(text) {
      $("hud-time").textContent = text;
      $("mission-time").textContent = text;
    },
  };
})();
