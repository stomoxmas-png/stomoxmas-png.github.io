// 人狼ゲームの画面
(() => {
  const { ROLES, createGame } = window.Jinro;
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    return e;
  };
  const DAY_SECONDS = 5 * 60;
  let G = null, wantRole = "", votesShown = "", clock = 0, talked = false;

  // ---- はじめの画面 ----
  const roleBtns = [["", "おまかせ"], ...Object.entries(ROLES).map(([k, r]) => [k, r.name])].map(([key, label]) => {
    const b = el("button", "chip", label);
    b.addEventListener("click", () => { wantRole = key; roleBtns.forEach((x) => x.b.classList.toggle("on", x.key === key)); });
    $("roles").appendChild(b);
    return { key, b };
  });
  roleBtns[0].b.classList.add("on");
  $("start").addEventListener("click", start);

  const name = (id) => G.players[id].name;
  const me = () => G.players[0];

  function log(text, cls) {
    $("log").appendChild(el("p", cls, text));
    $("log").scrollTop = $("log").scrollHeight;
  }
  const say = (lines) => lines.forEach((l) => log(`${name(l.by)}「${l.text}」`, l.by === 0 ? "mine" : l.toMe ? "tome" : ""));

  function render(showAll) {
    const role = ROLES[me().role];
    $("me").textContent = `あなたは【${role.name}】${me().alive ? "" : "（脱落・観戦中）"}　${role.text}`;
    const ul = $("players");
    ul.textContent = "";
    G.players.forEach((p) => {
      const li = el("li", p.alive ? "player" : "player dead");
      li.appendChild(el("b", "", p.name));
      if (G.claims[p.id]) li.appendChild(el("span", "tag co", `${ROLES[G.claims[p.id]].name}CO`));
      if (showAll) li.appendChild(el("span", ROLES[p.role].wolfSide ? "tag bad" : "tag", ROLES[p.role].name));
      else {
        if (p.id !== 0 && me().role === "wolf" && p.role === "wolf") li.appendChild(el("span", "tag bad", "仲間の人狼"));
        const known = me().role === "seer" ? G.divined : me().role === "medium" ? G.mediumKnown : {};
        if (p.id in known) li.appendChild(el("span", known[p.id] ? "tag bad" : "tag good", known[p.id] ? "人狼" : "人狼ではない"));
      }
      if (!p.alive) li.appendChild(el("small", "", p.gone));
      ul.appendChild(li);
    });
  }

  // ---- 右側の操作 ----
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
  const targets = (filter, fn) => G.players.filter((p) => p.alive && p.id !== 0 && filter(p)).map((p) => [p.name, () => fn(p.id)]);
  const all = () => true;

  function start() {
    G = createGame(wantRole);
    $("setup").classList.add("hidden");
    $("table").classList.remove("hidden");
    $("log").textContent = "";
    window.Missions.reset(!ROLES[me().role].wolfSide, (reached, allDone) => {
      if (!reached) {
        if (allDone) closeDay("今日のミッションが全部終わりました。投票にうつります。");
        return;
      }
      endDay();
      log(`ミッションを${window.Missions.GOAL}個クリアしました！`, "system");
      finish("village");
    });
    log(`あなたの役職は【${ROLES[me().role].name}】です。`, "system");
    if (me().role === "wolf") log(`仲間の人狼：${G.players.filter((p) => p.role === "wolf" && p.id !== 0).map((p) => p.name).join("、")}`, "system");
    if (me().role === "seer") log(`最初の占い：${name(G.firstDivined)}は人狼ではありません。`, "system");
    morning();
  }

  function morning() {
    $("phase").textContent = `${G.day}日目・昼`;
    log(`― ${G.day}日目の昼 ―`, "day");
    talked = false;
    window.TKSound?.bgm('village');
    window.TKSound?.play('call');
    render();
    startDay();
    if (me().alive) return discuss(2, true); // あなたが最初に話せる
    cpuTalk();
    spectate("あなたは脱落しました");
  }

  // CPUの発言（1日に1回だけ）
  function cpuTalk() {
    if (talked) return;
    talked = true;
    say(G.talk());
    render();
  }

  const spectate = (title) => panel(title, [["投票を見る", () => doVote(-1), "btn"]]);

  // ---- 1日の時間 ----
  function startDay() {
    const end = Date.now() + DAY_SECONDS * 1000;
    const tick = () => {
      const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      window.Missions.showTime(`⏱ のこり ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`);
      if (!left) closeDay("時間切れです。投票にうつります。");
    };
    clearInterval(clock);
    window.Missions.newDay(G.day);
    clock = setInterval(tick, 250);
    tick();
  }

  // 時間切れ・ミッション全部クリアで、昼を終わらせる
  function closeDay(message) {
    endDay();
    cpuTalk();
    log(message, "system");
    if (me().alive) voting();
    else { window.TKSound?.play('alert'); spectate("昼はおわり"); }
  }

  function endDay() {
    clearInterval(clock);
    window.Missions.endDay();
    window.Missions.showTime("");
  }

  // opening = みんなが話す前の、最初の発言（回数には入れない）
  function discuss(left, opening = false) {
    if (left <= 0) return panel("話し合いはおわり。時間まで村を歩けます", [["投票へ進む", voting, "btn"]]);
    const after = (action) => {
      say(G.speak(action));
      render();
      if (opening) cpuTalk();
      discuss(opening ? left : left - 1);
    };
    const back = () => discuss(left, opening);
    const buttons = [
      ["〇〇があやしい", "だれがあやしい？", "doubt"],
      ["〇〇は信じられる", "だれを信じる？", "trust"],
      ["〇〇はわからない", "だれがわからない？", "unknown"],
      ["〇〇は人狼だと思う", "だれが人狼だと思う？", "wolf"],
      ["〇〇は占い師だと思う", "だれが占い師だと思う？", "seer"],
    ].map(([label, title, type]) => [label, () => pickTarget(title, (t) => after({ type, target: t }), back)]);
    const role = me().role;
    const known = role === "seer" ? G.divined : role === "medium" ? G.mediumKnown : null;
    if (known && Object.keys(known).some((id) => !G.reported(0, +id))) {
      buttons.push([`${ROLES[role].name}だと名乗って結果を言う`, () => after({ type: "truth" })]);
    }
    if (role === "wolf" || role === "madman") {
      ["seer", "medium"].forEach((kind) => {
        if (G.claims[0] && G.claims[0] !== kind) return;
        buttons.push([`${ROLES[kind].name}のふりをする`, () => fake(kind, after, back)]);
      });
    }
    if (opening) buttons.push(["先にみんなの話を聞く", () => { cpuTalk(); discuss(left); }, "btn"]);
    else buttons.push(["投票へ進む", voting, "btn"]);
    panel(opening ? "最初の発言（みんなより先に言えます）" : `話し合い（あと${left}回発言できます）`, buttons);
  }

  function pickTarget(title, fn, back, filter = all) {
    panel(title, [...targets(filter, fn), ["やめる", back, "chip back-chip"]]);
  }

  function fake(kind, after, back) {
    // 霊能のふりは、追放された人の結果を言う
    const pool = kind === "seer" ? G.players.filter((p) => p.alive && p.id !== 0) : G.executed.map((id) => G.players[id]).filter((p) => p.id !== 0);
    const rest = pool.filter((p) => !G.reported(0, p.id));
    if (!rest.length) return panel("言える結果がありません", [["もどる", back]]);
    panel("だれの結果を言う？", [
      ...rest.map((p) => [p.name, () => panel(`${p.name}は？`, [
        ["人狼だった", () => after({ type: "fake", kind, target: p.id, wolf: true })],
        ["人狼ではなかった", () => after({ type: "fake", kind, target: p.id, wolf: false })],
        ["やめる", back, "chip back-chip"],
      ])]),
      ["やめる", back, "chip back-chip"],
    ]);
  }

  function voting() {
    window.TKSound?.play('alert');
    panel("だれを追放する？（投票）", targets(all, doVote));
  }

  function doVote(target) {
    endDay();
    const r = G.vote(target);
    window.TKSound?.play('boom');
    votesShown = r.votes.map((v) => `${name(v.from)}→${name(v.to)}`).join("　");
    log(`投票：${votesShown}`, "votes");
    log(`${r.tie ? "同数のため、くじ引きの結果、" : ""}${name(r.out)}が追放されました。`, "system");
    render();
    if (r.winner) return finish(r.winner);
    nightTime();
  }

  function nightTime() {
    window.TKSound?.bgm('night');
    $("phase").textContent = `${G.day}日目・夜`;
    log(`― ${G.day}日目の夜 ―`, "day");
    const role = me().role;
    const go = (title, filter) => panel(title, targets(filter, sleep));
    if (me().alive && role === "seer" && G.players.some((p) => p.alive && p.id !== 0 && !(p.id in G.divined))) go("だれを占う？", (p) => !(p.id in G.divined));
    else if (me().alive && role === "hunter") go("だれを守る？", (p) => p.id !== G.guardLast);
    else if (me().alive && role === "wolf") go("だれをおそう？", (p) => p.role !== "wolf");
    else panel("夜になりました", [["朝をむかえる", () => sleep(-1), "btn"]]);
  }

  function sleep(target) {
    const r = G.night(target);
    window.TKSound?.play(r.victim < 0 ? 'ok' : 'boom');
    if (r.medium) log(`霊能結果：${name(r.medium.target)}は${r.medium.wolf ? "人狼でした。" : "人狼ではありませんでした。"}`, "system");
    if (r.divine) log(`占い結果：${name(r.divine.target)}は${r.divine.wolf ? "人狼です！" : "人狼ではありません。"}`, "system");
    log(r.victim < 0 ? "朝になりました。昨夜の犠牲者はいませんでした。" : `朝になりました。${name(r.victim)}が、無残な姿で発見されました。`, "system");
    if (r.winner) { render(); return finish(r.winner); }
    morning();
  }

  function finish(winner) {
    const win = (winner === "wolf") === ROLES[me().role].wolfSide;
    window.TKSound?.bgm('village');
    window.TKSound?.play(win ? 'win' : 'lose');
    $("phase").textContent = "ゲーム終了";
    log(`${winner === "wolf" ? "人狼側" : "村人側"}の勝ちです！`, "result");
    render(true);
    panel(win ? "🎉 あなたの勝ち！" : "😢 あなたの負け…", [
      ["もう一度", start, "btn"],
      ["役職を選びなおす", () => {
        $("table").classList.add("hidden");
        $("setup").classList.remove("hidden");
        $("phase").textContent = "";
      }],
    ]);
  }
})();
