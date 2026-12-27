// じゃんけん: 1・3・5回勝負を選べる（先取: 1回=1勝、3回=2勝、5回=3勝。あいこは回数に数えない）。3手（グー・チョキ・パー）と5手（＋トカゲ・スポック）を切り替えられる。
// 勝ち負けの図（矢印は「勝つ」向き）を画面に表示する。

(() => {
  const DEFAULT_SERIES = 5; // 5回勝負 = 3勝先取（これまでと同じ）
  const HANDS = {
    rock:     { emoji: "✊",  name: "グー" },
    scissors: { emoji: "✌️", name: "チョキ" },
    paper:    { emoji: "🖐️", name: "パー" },
    lizard:   { emoji: "🦎",  name: "トカゲ" },
    spock:    { emoji: "🖖",  name: "スポック" },
  };

  // モードごとの手（図では上から時計回りに並べる）と、key が勝つ相手
  const MODES = {
    3: {
      hands: ["rock", "scissors", "paper"],
      beats: {
        rock: ["scissors"],
        scissors: ["paper"],
        paper: ["rock"],
      },
    },
    // 5手（グー・チョキ・パー・トカゲ・スポック）
    5: {
      hands: ["rock", "scissors", "paper", "lizard", "spock"],
      beats: {
        rock: ["scissors", "lizard"],
        scissors: ["paper", "lizard"],
        paper: ["rock", "spock"],
        lizard: ["paper", "spock"],
        spock: ["scissors", "rock"],
      },
    },
  };

  let mode = 3;
  let series = DEFAULT_SERIES; // 1 / 3 / 5 回勝負
  let score = { p: 0, c: 0 };
  let busy = false;
  let gameId = 0;

  const winScore = () => (series + 1) / 2; // 先に取る勝ち数
  const keys = () => MODES[mode].hands;
  const beatsOf = () => MODES[mode].beats;

  // ---- 勝ち負けの図 ----
  const SVG_NS = "http://www.w3.org/2000/svg";
  const CX = 150, CY = 150, R = 100, NODE_R = 28;

  function nodePos(i, n) {
    const ang = -Math.PI / 2 + (2 * Math.PI * i) / n;
    return { x: CX + R * Math.cos(ang), y: CY + R * Math.sin(ang) };
  }

  function svgEl(name, attrs) {
    const el = document.createElementNS(SVG_NS, name);
    Object.entries(attrs || {}).forEach(([k, v]) => el.setAttribute(k, v));
    return el;
  }

  function renderDiagram() {
    const hands = keys();
    const n = hands.length;
    const pos = {};
    hands.forEach((h, i) => (pos[h] = nodePos(i, n)));

    const svg = svgEl("svg", { viewBox: "-25 0 350 300", role: "img", "aria-label": "じゃんけんの勝ち負けの図" });
    const defs = svgEl("defs");
    [["j-arrow", "#b9a996"], ["j-arrow-hit", "#2e9d57"]].forEach(([id, color]) => {
      const m = svgEl("marker", { id, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" });
      m.appendChild(svgEl("path", { d: "M0,0 L10,5 L0,10 z", fill: color }));
      defs.appendChild(m);
    });
    svg.appendChild(defs);

    // 矢印（勝つ側 → 負ける側）
    hands.forEach((w) => {
      beatsOf()[w].forEach((l) => {
        const a = pos[w], b = pos[l];
        const dx = b.x - a.x, dy = b.y - a.y;
        const len = Math.hypot(dx, dy);
        const ux = dx / len, uy = dy / len;
        const gap = NODE_R + 3;
        const line = svgEl("line", {
          class: "edge",
          "data-edge": `${w}-${l}`,
          x1: a.x + ux * gap, y1: a.y + uy * gap,
          x2: b.x - ux * gap, y2: b.y - uy * gap,
          "marker-end": "url(#j-arrow)",
        });
        svg.appendChild(line);
      });
    });

    // 手のノード
    hands.forEach((h) => {
      const g = svgEl("g", { class: "node", "data-hand": h });
      g.appendChild(svgEl("circle", { cx: pos[h].x, cy: pos[h].y, r: NODE_R }));
      const em = svgEl("text", { class: "emoji", x: pos[h].x, y: pos[h].y });
      em.textContent = HANDS[h].emoji;
      // ラベルは図の中心から外向きに置く（矢印と重ならないように）
      const ox = (pos[h].x - CX) / R, oy = (pos[h].y - CY) / R;
      const lb = svgEl("text", { class: "label", x: pos[h].x + ox * (NODE_R + 14), y: pos[h].y + oy * (NODE_R + 14) + 4 });
      lb.textContent = HANDS[h].name;
      g.appendChild(em);
      g.appendChild(lb);
      svg.appendChild(g);
    });

    const box = $("j-diagram");
    box.innerHTML = "";
    box.appendChild(svg);

    // 文章でも一覧にする
    $("j-rule-list").innerHTML = hands
      .map((h) => {
        const names = beatsOf()[h].map((l) => `${HANDS[l].emoji}${HANDS[l].name}`).join("・");
        return `<li>${HANDS[h].emoji} <b>${HANDS[h].name}</b> は ${names} に勝つ</li>`;
      })
      .join("");
  }

  // 直前の勝負を図に反映（あなた=オレンジ枠、CPU=赤枠、勝った矢印=緑）。null で解除
  function highlight(p, c, winner, loser) {
    const svg = $("j-diagram").querySelector("svg");
    if (!svg) return;
    svg.querySelectorAll(".node").forEach((g) => g.classList.remove("me", "cpu"));
    svg.querySelectorAll(".edge").forEach((e) => {
      e.classList.remove("hit");
      e.setAttribute("marker-end", "url(#j-arrow)");
    });
    if (!p) return;
    const me = svg.querySelector(`.node[data-hand="${p}"]`);
    const cpu = svg.querySelector(`.node[data-hand="${c}"]`);
    if (me) me.classList.add("me");
    if (cpu) cpu.classList.add("cpu");
    if (winner) {
      const e = svg.querySelector(`.edge[data-edge="${winner}-${loser}"]`);
      if (e) {
        e.classList.add("hit");
        e.setAttribute("marker-end", "url(#j-arrow-hit)");
      }
    }
  }

  // ---- 手のボタン ----
  function renderChoices() {
    const box = $("j-choices");
    box.innerHTML = "";
    keys().forEach((h) => {
      const b = document.createElement("button");
      b.className = "btn choice";
      b.dataset.hand = h;
      b.innerHTML = `${HANDS[h].emoji}<small>${HANDS[h].name}</small>`;
      b.addEventListener("click", () => play(h));
      box.appendChild(b);
    });
  }

  function renderModeSwitch() {
    $("j-mode").querySelectorAll("[data-mode]").forEach((b) => {
      b.classList.toggle("ghost", Number(b.dataset.mode) !== mode);
    });
  }

  function renderSeriesSwitch() {
    $("j-series").querySelectorAll("[data-series]").forEach((b) => {
      b.classList.toggle("ghost", Number(b.dataset.series) !== series);
    });
    $("j-vs").textContent = series === 1 ? "1回勝負（先に1勝）" : `${series}回勝負（先に${winScore()}勝）`;
  }

  function setSeries(n) {
    if (n === series) return;
    series = n;
    reset();
  }

  function setMode(m) {
    if (m === mode) return;
    mode = m;
    reset();
  }

  function reset() {
    gameId++;
    score = { p: 0, c: 0 };
    busy = false;
    $("j-score-p").textContent = 0;
    $("j-score-c").textContent = 0;
    $("j-hand-p").textContent = "❔";
    $("j-hand-c").textContent = "❔";
    setMessage($("j-message"), "手を選んでね");
    $("j-choices").classList.remove("hidden");
    $("j-end").classList.add("hidden");
    renderModeSwitch();
    renderSeriesSwitch();
    renderChoices();
    renderDiagram();
  }

  // 1=プレイヤー勝ち, -1=CPU勝ち, 0=あいこ
  function judge(p, c) {
    if (p === c) return 0;
    return beatsOf()[p].includes(c) ? 1 : -1;
  }

  async function play(pHand) {
    if (busy) return;
    busy = true;
    const id = gameId;
    highlight(null);

    // 演出: CPUの手をシャッフル表示してから公開
    $("j-hand-p").textContent = HANDS[pHand].emoji;
    setMessage($("j-message"), "じゃんけん……");
    window.TKSound?.play('count');
    const hk = keys();
    for (let i = 0; i < 6; i++) {
      $("j-hand-c").textContent = HANDS[hk[i % hk.length]].emoji;
      await sleep(90);
    }
    if (id !== gameId) return; // 途中で切り替え・やり直しした場合は何もしない

    const cHand = hk[randInt(hk.length)];
    $("j-hand-c").textContent = HANDS[cHand].emoji;

    const result = judge(pHand, cHand);
    if (result === 0) {
      setMessage($("j-message"), "あいこ！もう一回");
      highlight(pHand, cHand);
    } else if (result === 1) {
      score.p++;
      setMessage($("j-message"), `あなたの勝ち！ ${HANDS[pHand].name}は${HANDS[cHand].name}に勝つ`, "win");
      highlight(pHand, cHand, pHand, cHand);
    } else {
      score.c++;
      setMessage($("j-message"), `CPUの勝ち… ${HANDS[cHand].name}は${HANDS[pHand].name}に勝つ`, "lose");
      highlight(pHand, cHand, cHand, pHand);
    }
    $("j-score-p").textContent = score.p;
    $("j-score-c").textContent = score.c;
    const over = score.p >= winScore() || score.c >= winScore();
    window.TKSound?.play(over ? (score.p >= winScore() ? "win" : "lose") : result === 0 ? "even" : result === 1 ? "ok" : "miss");

    if (score.p >= winScore() || score.c >= winScore()) {
      const won = score.p >= winScore();
      setMessage(
        $("j-message"),
        won ? "🎉 あなたの勝利！" : "😢 CPUの勝利…",
        won ? "win" : "lose"
      );
      $("j-choices").classList.add("hidden");
      $("j-end").classList.remove("hidden");
    }
    busy = false;
  }

  $("j-mode").querySelectorAll("[data-mode]").forEach((b) => {
    b.addEventListener("click", () => setMode(Number(b.dataset.mode)));
  });
  $("j-series").querySelectorAll("[data-series]").forEach((b) => {
    b.addEventListener("click", () => setSeries(Number(b.dataset.series)));
  });
  $("j-again").addEventListener("click", reset);
  screenHandlers.janken = reset;
})();
