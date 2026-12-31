// ワードウルフの画面
(() => {
  const { ROUNDS, createGame } = window.WordWolf;
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  };
  const WAIT = 700;
  let G = null, count = 5, round = 1, queue = [], timer = 0;

  const countBtns = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => {
    const b = el("button", "chip", `${n}人`);
    b.addEventListener("click", () => { count = n; countBtns.forEach((x) => x.b.classList.toggle("on", x.n === n)); });
    $("counts").appendChild(b);
    return { n, b };
  });
  countBtns.find((x) => x.n === count).b.classList.add("on");

  const name = (id) => G.players[id].name;

  function log(text, cls) {
    $("log").appendChild(el("p", cls, text));
    $("log").scrollTop = $("log").scrollHeight;
  }

  function panel(title, buttons) {
    const box = $("actions");
    box.textContent = "";
    box.appendChild(el("h2", "", title));
    const wrap = el("div", "choices");
    buttons.forEach(([label, fn, cls]) => {
      const b = el("button", cls || "chip", label);
      b.addEventListener("click", fn);
      wrap.appendChild(b);
    });
    box.appendChild(wrap);
  }

  function render(reveal) {
    const ul = $("players");
    ul.textContent = "";
    G.players.forEach((p) => {
      const li = el("li", "player");
      li.appendChild(el("b", "", p.name));
      if (reveal) li.appendChild(el("span", p.wolf ? "tag bad" : "tag", `${p.wolf ? "ウルフ " : ""}${G.word(p.id)}`));
      ul.appendChild(li);
    });
  }

  function start() {
    clearTimeout(timer);
    G = createGame(count);
    round = 1;
    $("setup").classList.add("hidden");
    $("table").classList.remove("hidden");
    $("log").textContent = "";
    $("me").textContent = `あなたの言葉は【${G.word(0)}】です。ウルフは${G.players.filter((p) => p.wolf).length}人。あなたがウルフかもしれません。`;
    render();
    newRound();
  }

  function newRound() {
    $("phase").textContent = `話し合い ${round}/${ROUNDS}`;
    log(`― ${round}周目 ―`, "day");
    window.TKSound?.play('call');
    queue = G.players.map((_, i) => (G.start + i) % G.players.length);
    next();
  }

  // 順番に1人ずつ話す
  function next() {
    if (!queue.length) {
      if (round++ < ROUNDS) return newRound();
      return voting();
    }
    const id = queue.shift();
    if (id === 0) {
      return panel("あなたの番：言葉の特徴を1つ言ってね", G.choices().map((text) => [text, () => {
        G.speak(0, text);
        log(`あなた「${text}」`, "mine");
        next();
      }]));
    }
    panel(`${name(id)}が考え中…`, []);
    timer = setTimeout(() => {
      log(`${name(id)}「${G.cpuSay(id)}」`);
      next();
    }, WAIT);
  }

  function voting() {
    $("phase").textContent = "投票";
    window.TKSound?.play('alert');
    panel("ウルフだと思う人は？（投票）", G.players.slice(1).map((p) => [p.name, () => result(p.id)]));
  }

  function result(target) {
    const r = G.vote(target);
    log(r.votes.map((v) => `${name(v.by)}→${name(v.to)}`).join("　"), "votes");
    const out = G.players[r.out];
    log(`${r.tie ? "同数のため、くじ引きで " : ""}${out.name}が${r.tally[r.out]}票で追放されました。${out.wolf ? "ウルフでした！" : "ウルフではありませんでした。"}`, "system");
    if (!out.wolf) return finish(false);
    const answer = (word) => {
      log(`${out.name}の逆転の答え：「${word}」`, "system");
      finish(word !== G.topic[G.side]);
    };
    if (out.id === 0) return panel("逆転チャンス！ みんなの言葉はどれ？", G.guessList().map((w) => [w, () => answer(w)]));
    answer(G.cpuGuess(out.id));
  }

  function finish(villageWon) {
    const wolf = G.players[0].wolf;
    const won = villageWon !== wolf;
    render(true);
    $("phase").textContent = "結果";
    log(`みんなの言葉は【${G.topic[G.side]}】、ウルフの言葉は【${G.topic[1 - G.side]}】でした。`, "system");
    log(`${villageWon ? "村人側" : "ウルフ側"}の勝ち！ あなたの${won ? "勝ち" : "負け"}です。`, "result");
    window.TKSound?.play(won ? 'win' : 'lose');
    panel(won ? "🎉 あなたの勝ち！" : "あなたの負け…", [["もう一度", start, "btn"], ["人数を変える", () => {
      $("table").classList.add("hidden");
      $("setup").classList.remove("hidden");
      $("phase").textContent = "";
    }]]);
  }

  $("start").addEventListener("click", start);
})();
