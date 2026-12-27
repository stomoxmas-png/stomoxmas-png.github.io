// 割り箸（1対1のCPU対戦）
//
// 両手の指を1本ずつ立ててスタート。自分の番に次のどちらかを行う。
//   攻撃    : 自分の生きている手で相手の生きている手をタッチ。相手の手に、自分の手の指の本数が足される。
//   分け合い: 自分の両手の指の合計を左右で分け直す（左右の入れ替えだけ・そのままは反則）。設定でなしにもできる。
// 指が5本以上（設定により「ちょうど5本」）になった手は脱落。両手とも脱落した方の負け。
//   over="out" : 5本以上でアウト
//   over="roll": ちょうど5本でアウト。超えたら5を引いた本数で生き残る（3+4=7 → 2本）
//
// CPUは数手先まで読む探索。ときどきわざと普通の手を選ぶので、人間でも勝てる。

(() => {
  const CPU_DEPTH = 6;
  const CPU_MISTAKE_RATE = 0.2;
  const CPU_DELAY = 800;

  let opts = { limit: 5, over: "out", split: true, first: "p" };
  let hands = null; // { p:[a,b], c:[a,b] }
  let turn = "p";
  let selected = null; // 攻撃に使う自分の手の添字
  let busy = false;
  let ended = false;
  let gameId = 0;
  let turnNo = 1;

  const other = (s) => (s === "p" ? "c" : "p");
  const alive = (h, s) => h[s][0] > 0 || h[s][1] > 0;
  const liveCount = (h, s) => (h[s][0] > 0 ? 1 : 0) + (h[s][1] > 0 ? 1 : 0);

  // 指の本数をルールに沿って整える
  function normalize(v) {
    const L = opts.limit;
    if (opts.over === "roll") {
      if (v === L) return 0;
      return v > L ? v - L : v;
    }
    return v >= L ? 0 : v;
  }

  // 分け合いで作れる組み合わせ（左右は区別しないので小さい順で返す）
  function splitOptions(h, s) {
    const [a, b] = h[s];
    const total = a + b;
    const res = [];
    for (let x = 0; x <= total / 2; x++) {
      const y = total - x;
      if (y >= opts.limit) continue; // 上限に届く手は作れない
      if (x === Math.min(a, b) && y === Math.max(a, b)) continue; // そのまま／入れ替えは反則
      res.push([x, y]);
    }
    return res;
  }

  function legalMoves(h, s) {
    const t = other(s);
    const list = [];
    for (let i = 0; i < 2; i++) {
      if (h[s][i] === 0) continue;
      for (let j = 0; j < 2; j++) {
        if (h[t][j] === 0) continue;
        list.push({ type: "attack", from: i, to: j });
      }
    }
    if (opts.split) splitOptions(h, s).forEach((to) => list.push({ type: "split", to }));
    return list;
  }

  function applyMove(h, s, m) {
    const nh = { p: h.p.slice(), c: h.c.slice() };
    if (m.type === "attack") {
      const t = other(s);
      nh[t][m.to] = normalize(nh[t][m.to] + nh[s][m.from]);
    } else {
      nh[s] = m.to.slice();
    }
    return nh;
  }

  // ---- CPU（negamax + αβ）----
  function evaluate(h, s) {
    const t = other(s);
    return 10 * (liveCount(h, s) - liveCount(h, t));
  }

  function negamax(h, s, depth, alpha, beta) {
    if (!alive(h, s)) return -1000 - depth;
    if (!alive(h, other(s))) return 1000 + depth;
    if (depth === 0) return evaluate(h, s);
    let best = -Infinity;
    for (const m of legalMoves(h, s)) {
      const v = -negamax(applyMove(h, s, m), other(s), depth - 1, -beta, -alpha);
      if (v > best) best = v;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
    }
    return best;
  }

  function cpuChoose() {
    const moves = legalMoves(hands, "c");
    // 一手で勝てるなら必ず勝つ
    const win = moves.filter((m) => !alive(applyMove(hands, "c", m), "p"));
    if (win.length) return win[randInt(win.length)];
    if (Math.random() < CPU_MISTAKE_RATE) return moves[randInt(moves.length)];
    let bestScore = -Infinity;
    let bests = [];
    for (const m of moves) {
      const v = -negamax(applyMove(hands, "c", m), "p", CPU_DEPTH - 1, -Infinity, Infinity);
      if (v > bestScore) {
        bestScore = v;
        bests = [m];
      } else if (v === bestScore) {
        bests.push(m);
      }
    }
    return bests[randInt(bests.length)];
  }

  // ---- 表示 ----
  function dots(n) {
    return "●".repeat(n) + "○".repeat(Math.max(0, opts.limit - n));
  }

  function handButton(side, i) {
    const n = hands[side][i];
    const b = document.createElement("button");
    b.className = "w-hand";
    b.disabled = true;
    if (n === 0) {
      b.classList.add("dead");
      b.innerHTML = `<b>✖</b><small>アウト</small>`;
      return b;
    }
    b.innerHTML = `<b>${n}</b><small>${dots(n)}</small>`;
    const myTurn = turn === "p" && !busy && !ended;
    if (side === "p" && myTurn) {
      b.disabled = false;
      b.classList.add("clickable");
      if (selected === i) b.classList.add("selected");
      b.addEventListener("click", () => {
        selected = selected === i ? null : i;
        hideSplit();
        render();
      });
    }
    if (side === "c" && myTurn && selected !== null) {
      b.disabled = false;
      b.classList.add("clickable");
      b.addEventListener("click", () => playerAttack(selected, i));
    }
    return b;
  }

  function render() {
    ["c", "p"].forEach((side) => {
      const box = $(`w-hands-${side}`);
      box.innerHTML = "";
      box.appendChild(handButton(side, 0));
      box.appendChild(handButton(side, 1));
    });
    const canSplit = opts.split && turn === "p" && !busy && !ended && splitOptions(hands, "p").length > 0;
    $("w-actions").classList.toggle("hidden", !opts.split || ended);
    $("w-split-btn").disabled = !canSplit;
  }

  function hideSplit() {
    $("w-split-options").classList.add("hidden");
    $("w-split-options").innerHTML = "";
  }

  function showSplit() {
    selected = null;
    const box = $("w-split-options");
    box.innerHTML = "";
    const cur = hands.p;
    splitOptions(hands, "p").forEach((to) => {
      const b = document.createElement("button");
      b.className = "btn";
      b.textContent = `${to[0]} と ${to[1]} に分ける`;
      b.addEventListener("click", () => playerSplit(to));
      box.appendChild(b);
    });
    const cancel = document.createElement("button");
    cancel.className = "btn ghost";
    cancel.textContent = "やめる";
    cancel.addEventListener("click", () => {
      hideSplit();
      render();
    });
    box.appendChild(cancel);
    box.classList.remove("hidden");
    setMessage($("w-message"), `今の手は ${cur[0]} と ${cur[1]}。どう分ける？`);
    render();
  }

  function appendLog(text) {
    const li = document.createElement("li");
    li.textContent = text;
    $("w-log").appendChild(li);
  }

  const who = (s) => (s === "p" ? "あなた" : "CPU");

  function describe(s, before, m, after) {
    if (m.type === "split") {
      return `${turnNo}: ${who(s)}が分け合い ${before[s].join("・")} → ${after[s].join("・")}`;
    }
    const t = other(s);
    const out = after[t][m.to] === 0 ? "（アウト！）" : "";
    return `${turnNo}: ${who(s)}の${before[s][m.from]}が${who(t)}の${before[t][m.to]}をタッチ → ${after[t][m.to]}本${out}`;
  }

  // ---- 進行 ----
  function doMove(s, m) {
    const before = { p: hands.p.slice(), c: hands.c.slice() };
    hands = applyMove(hands, s, m);
    const t = other(s);
    window.TKSound?.play(m.type === "split" ? "card" : hands[t][m.to] === 0 ? "boom" : "hit");
    appendLog(describe(s, before, m, hands));
    turnNo++;
    selected = null;
    hideSplit();
    if (!alive(hands, other(s))) {
      endGame(s === "p");
      return;
    }
    turn = other(s);
    if (turn === "c") {
      cpuTurn();
    } else {
      setMessage($("w-message"), "あなたの番。自分の手→相手の手の順にタップ");
      render();
    }
  }

  function playerAttack(from, to) {
    if (busy || ended || turn !== "p") return;
    doMove("p", { type: "attack", from, to });
  }

  function playerSplit(to) {
    if (busy || ended || turn !== "p") return;
    doMove("p", { type: "split", to });
  }

  async function cpuTurn() {
    busy = true;
    const id = gameId;
    setMessage($("w-message"), "CPUが考え中…");
    render();
    await sleep(CPU_DELAY);
    if (id !== gameId) return;
    busy = false;
    doMove("c", cpuChoose());
  }

  function endGame(won) {
    ended = true;
    busy = false;
    window.TKSound?.play(won ? "win" : "lose");
    setMessage($("w-message"), won ? "🎉 あなたの勝利！" : "😢 CPUの勝利…", won ? "win" : "lose");
    $("w-end").classList.remove("hidden");
    render();
  }

  function readOptions() {
    opts = {
      limit: Number($("w-opt-limit").value),
      over: $("w-opt-over").value,
      split: $("w-opt-split").value === "on",
      first: $("w-opt-first").value,
    };
  }

  function showSetup() {
    gameId++;
    busy = false;
    $("w-setup").classList.remove("hidden");
    $("w-game").classList.add("hidden");
  }

  function startGame() {
    readOptions();
    $("w-setup").classList.add("hidden");
    $("w-game").classList.remove("hidden");
    reset();
  }

  function reset() {
    gameId++;
    hands = { p: [1, 1], c: [1, 1] };
    turn = opts.first;
    selected = null;
    busy = false;
    ended = false;
    turnNo = 1;
    $("w-log").innerHTML = "";
    $("w-end").classList.add("hidden");
    hideSplit();
    if (turn === "c") {
      cpuTurn();
    } else {
      setMessage($("w-message"), "あなたの番。自分の手→相手の手の順にタップ");
      render();
    }
  }

  // 「超えたとき」の選択肢の文言を、選んだ本数に合わせる
  function updateOverLabels() {
    const L = $("w-opt-limit").value;
    $("w-opt-over").options[0].textContent = `${L}本以上でアウト`;
    $("w-opt-over").options[1].textContent = `ちょうど${L}本でアウト（超えたら${L}を引く）`;
  }
  $("w-opt-limit").addEventListener("change", updateOverLabels);
  updateOverLabels();

  $("w-start").addEventListener("click", startGame);
  $("w-again").addEventListener("click", reset);
  $("w-back").addEventListener("click", showSetup);
  $("w-split-btn").addEventListener("click", showSplit);
  screenHandlers.waribashi = showSetup;
})();
