// 指スマ（CPU対戦）。普通（お互い2本・合計最大4）と最大6（お互い3本・合計最大6）を切り替えられる。
//
// 流れ（1ラウンド）
//   1. プレイヤーが立てる親指の本数を選ぶ（CPUも非公開で決める）
//   2. 宣言側が合計本数を宣言する（宣言側は毎ラウンド交代、最初はプレイヤー）
//   3. 公開。当たったら宣言者が片手を下ろす。先に両手を下ろした方の勝ち

(() => {
  const NEXT_ROUND_DELAY = 2200; // 結果表示から次ラウンドまでの待ち(ms)
  let currentGame = 0; // reset のたびに増やし、古いタイマーを無効にする

  let startHands = 2; // 最初に持つ手（親指）の数。2=普通（最大4）、3=最大6
  let left = { p: startHands, c: startHands }; // 残りの手の数
  let declarer = "p"; // 今ラウンドの宣言側
  let round = 1;
  let ended = false;

  const NAME = { p: "あなた", c: "CPU" };

  function reset() {
    currentGame++;
    left = { p: startHands, c: startHands };
    declarer = "p";
    round = 1;
    ended = false;
    $("y-log").innerHTML = "";
    $("y-end").classList.add("hidden");
    $("y-controls").classList.remove("hidden");
    renderModeSwitch();
    renderHands();
    startRound();
  }

  function renderModeSwitch() {
    $("y-mode").querySelectorAll("[data-hands]").forEach((b) => {
      b.classList.toggle("ghost", Number(b.dataset.hands) !== startHands);
    });
  }

  function setMode(n) {
    if (n === startHands) return;
    startHands = n;
    reset();
  }

  function renderHands() {
    $("y-hands-p").textContent = left.p > 0 ? "👍".repeat(left.p) : "🙌";
    $("y-hands-c").textContent = left.c > 0 ? "👍".repeat(left.c) : "🙌";
    $("y-left-p").textContent = left.p;
    $("y-left-c").textContent = left.c;
  }

  function showBadges(p, c) {
    $("y-thumbs-p").textContent = p === null ? "" : `立てた親指: ${p}本`;
    $("y-thumbs-c").textContent = c === null ? "" : `立てた親指: ${c}本`;
  }

  // 0..max の数字ボタンを並べて、押された値で callback を呼ぶ
  // max が5以上のときは、1〜max を2段に並べ（6なら3×2）、0 は下の段に置く
  function renderNumberButtons(max, callback) {
    const box = $("y-controls");
    box.innerHTML = "";
    const grid = max > 4;
    box.classList.toggle("num-grid", grid);
    box.style.gridTemplateColumns = grid ? `repeat(${Math.ceil(max / 2)}, 1fr)` : "";
    const order = [];
    for (let n = grid ? 1 : 0; n <= max; n++) order.push(n);
    if (grid) order.push(0);
    order.forEach((n) => {
      const b = document.createElement("button");
      b.className = "btn num-btn" + (grid && n === 0 ? " num-zero" : "");
      b.textContent = n;
      b.addEventListener("click", () => callback(n));
      box.appendChild(b);
    });
  }

  function startRound() {
    showBadges(null, null);
    $("y-turn").textContent = `ラウンド ${round}　宣言するのは${NAME[declarer]}`;
    setMessage($("y-message"), "親指を何本立てる？");
    renderNumberButtons(left.p, onPlayerThumbs);
  }

  // CPUが立てる本数（ランダム）
  function cpuThumbs() {
    return randInt(left.c + 1);
  }

  // CPUの宣言: 自分の本数 + 相手の本数の予想（ランダム）
  function cpuDeclare(cThumbs) {
    return cThumbs + randInt(left.p + 1);
  }

  function onPlayerThumbs(pThumbs) {
    const cThumbs = cpuThumbs();
    const maxTotal = left.p + left.c;

    if (declarer === "p") {
      setMessage($("y-message"), "合計は何本？ 宣言しよう");
      renderNumberButtons(maxTotal, (guess) => reveal(pThumbs, cThumbs, guess));
    } else {
      const guess = cpuDeclare(cThumbs);
      $("y-controls").innerHTML = "";
      setMessage($("y-message"), `CPUの宣言: 「合計${guess}本！」`);
      window.TKSound?.play('call');
      setTimeout(() => reveal(pThumbs, cThumbs, guess), 900);
    }
  }

  function reveal(pThumbs, cThumbs, guess) {
    $("y-controls").innerHTML = "";
    showBadges(pThumbs, cThumbs);

    const total = pThumbs + cThumbs;
    const hit = guess === total;
    const who = declarer;

    let text = `${NAME[who]}の宣言は${guess}本、合計は${total}本。`;
    let type = "";
    if (hit) {
      left[who]--;
      text += `当たり！${NAME[who]}の片手が下りる`;
      type = who === "p" ? "win" : "lose";
    } else {
      text += "外れ！";
    }
    setMessage($("y-message"), text, type);
    appendLog(`R${round}: ${NAME[who]}が${guess}本と宣言 → 合計${total}本 ${hit ? "当たり" : "外れ"}`);
    renderHands();
    window.TKSound?.play(left[who] === 0 ? (who === "p" ? "win" : "lose") : !hit ? "even" : who === "p" ? "ok" : "miss");

    if (left[who] === 0) {
      endGame(who);
      return;
    }

    // 結果を読む時間をおいて、自動で次のラウンドへ（宣言側を交代）
    const gameId = currentGame;
    setTimeout(() => {
      if (gameId !== currentGame) return; // メニューに戻った/やり直した場合は進めない
      round++;
      declarer = declarer === "p" ? "c" : "p";
      startRound();
    }, NEXT_ROUND_DELAY);
  }

  function endGame(winner) {
    ended = true;
    const won = winner === "p";
    setMessage(
      $("y-message"),
      won ? "🎉 先に両手を下ろした！あなたの勝利！" : "😢 CPUが先に両手を下ろした…あなたの負け",
      won ? "win" : "lose"
    );
    $("y-turn").textContent = "ゲーム終了";
    $("y-controls").classList.add("hidden");
    $("y-end").classList.remove("hidden");
  }

  function appendLog(text) {
    const li = document.createElement("li");
    li.textContent = text;
    $("y-log").appendChild(li);
  }

  $("y-mode").querySelectorAll("[data-hands]").forEach((b) => {
    b.addEventListener("click", () => setMode(Number(b.dataset.hands)));
  });
  $("y-again").addEventListener("click", reset);
  screenHandlers.yubisuma = reset;
})();
