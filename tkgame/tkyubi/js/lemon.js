// ccレモン（1対1のCPU対戦）
//
// 「シー、シー、レモン！」の「レモン」で同時に技を出す。全員、レモン0個からスタートし、最初の3ターンはレモンをためる（ためターン）。
// 基本の技は レモン / バリア / ビーム。ゲーム開始前に、ミラー・大バリア＆大ビーム・大ミラー・
// 斬撃・大斬撃・メロン を追加するか決める。
//
// 各技の beats に書いた技を相手が出していたら、その瞬間に勝ち。
// どれにも当てはまらない組み合わせ（あいこ含む）は「のこり」＝勝負つかずで続行。
// 手書きの表からの読み取り。大ビームがミラーに勝つのはユーザー確認済み。
// メロンの「ミラーの後なら1回だけ」は「ミラーを使うたびに1回ぶん出せる権利がたまる（ゲーム中は何回でも）」。
// 権利は自分がミラーを使ったぶんだけたまり、メロンを出すと1つ減る。
// ミラーの「3ターンに1回」は「使ったあと、次に出せるのは3ターン後」（クールダウン）と解釈している。

(() => {
  const START_ENERGY = 0;
  const OPENING_TURNS = 3; // 最初の3ターンはレモンしか出せない（3個ためるまで）

  // delta: 出したときのレモン増減 / cooldown: 次に出せるまでのターン数 / beats: 勝つ相手
  const ACTIONS = {
    charge:     { emoji: "🍋", name: "レモン",     delta: +1, beats: [] },
    barrier:    { emoji: "🛡️", name: "バリア",     delta: -1, beats: [] },
    beam:       { emoji: "🔦", name: "ビーム",     delta: -1, beats: ["charge", "melon"] },
    mirror:     { emoji: "🪞", name: "ミラー",     delta: -1, cooldown: 3, beats: ["beam"] },
    bigBarrier: { emoji: "🏰", name: "大バリア",   delta: -3, beats: [] },
    bigBeam:    { emoji: "💥", name: "大ビーム",   delta: -3, beats: ["charge", "melon", "barrier", "mirror", "beam"] },
    bigMirror:  { emoji: "🔮", name: "大ミラー",   delta: -3, cooldown: 4, beats: ["beam", "bigBeam"] },
    slash:      { emoji: "⚔️", name: "斬撃",   delta: -2, beats: ["charge", "melon"] },
    bigSlash:   { emoji: "🗡️", name: "大斬撃", delta: -4, beats: ["charge", "melon"] },
    melon:      { emoji: "🍈", name: "メロン",     delta: +3, beats: [], needsMirror: true },
  };
  const ORDER = ["charge", "barrier", "beam", "mirror", "bigBarrier", "bigBeam", "bigMirror", "slash", "bigSlash", "melon"];
  const BASE = ["charge", "barrier", "beam"];

  // ゲーム開始前に追加するか決める技（グループ単位）
  // requires: 選ぶのに先に選んでおく必要があるグループ
  //   大ミラー・斬撃・メロン → ミラー / 大斬撃 → 大ミラー（＝ミラーも必要）
  const MODULES = [
    { id: "mirror",    label: "ミラー",             actions: ["mirror"] },
    { id: "big",       label: "大バリア・大ビーム", actions: ["bigBarrier", "bigBeam"] },
    { id: "bigMirror", label: "大ミラー",           actions: ["bigMirror"],  requires: ["mirror"] },
    { id: "slash",     label: "斬撃",               actions: ["slash"],      requires: ["mirror"] },
    { id: "bigSlash",  label: "大斬撃",             actions: ["bigSlash"],   requires: ["bigMirror"] },
    { id: "melon",     label: "メロン",             actions: ["melon"],      requires: ["mirror"] },
  ];
  const MODULE = Object.fromEntries(MODULES.map((m) => [m.id, m]));

  // 前提を含めて選ぶ / 外したら、それを前提にしているものも外す
  function selectModule(id) {
    if (selected.has(id)) return;
    selected.add(id);
    (MODULE[id].requires || []).forEach(selectModule);
  }
  function deselectModule(id) {
    selected.delete(id);
    MODULES.forEach((m) => {
      if ((m.requires || []).includes(id) && selected.has(m.id)) deselectModule(m.id);
    });
  }

  const REVEAL_DELAY = 900;
  const SOUND = { charge: "coin", barrier: "spawn", beam: "shoot", mirror: "merge", bigBarrier: "spawn", bigBeam: "boom", bigMirror: "merge", slash: "hit", bigSlash: "hit", melon: "levelup" };

  let selected = new Set(); // 選ばれた追加グループ
  let enabled = BASE.slice(); // 今回使う技
  let state = null;
  let round = 1;
  let busy = false;
  let ended = false;
  let gameId = 0;

  function newSide() {
    // クールダウンのある技は、ゲーム開始（ターン1）から数え始める。
    // ＝ 大ミラー（4ターンに1回）は、ためターン後の4ターン目でもまだ出せず、5ターン目から。
    const last = {};
    Object.keys(ACTIONS).forEach((a) => {
      if (ACTIONS[a].cooldown) last[a] = 1;
    });
    return { energy: START_ENERGY, last, melonRights: 0 };
  }

  function beats(a, b) {
    return ACTIONS[a].beats.includes(b);
  }

  // 1=pの勝ち, -1=cの勝ち, 0=続行
  function judge(p, c) {
    if (beats(p, c)) return 1;
    if (beats(c, p)) return -1;
    return 0;
  }

  // その技が今出せない理由（出せるなら ""）
  function blockReason(side, a) {
    const s = state[side];
    const info = ACTIONS[a];
    if (round <= OPENING_TURNS && a !== "charge") return "ためターン";
    if (info.needsMirror && s.melonRights <= 0) return "ミラーの後に";
    if (info.cooldown && s.last[a] !== undefined) {
      const wait = s.last[a] + info.cooldown - round;
      if (wait > 0) return `あと${wait}ターン`;
    }
    if (s.energy + info.delta < 0) return "レモン不足";
    return "";
  }

  function usable(side) {
    return enabled.filter((a) => !blockReason(side, a));
  }

  // CPUの技選び: 相手が今出せる技を想定し、負けない技を優先する重み付きランダム
  function cpuChoose() {
    const mine = usable("c");
    const opp = usable("p");
    const weights = mine.map((a) => {
      const lose = opp.filter((o) => beats(o, a)).length / opp.length;
      const win = opp.filter((o) => beats(a, o)).length / opp.length;
      if (lose > 0) return Math.max(0.1, 0.3 * (1 - lose));
      let w = 2 + 6 * win;
      if (a === "charge" && state.c.energy < 5) w += 2;
      if (a === "melon") w += 4;
      return w;
    });
    let r = Math.random() * weights.reduce((s, x) => s + x, 0);
    for (let i = 0; i < mine.length; i++) {
      if (r < weights[i]) return mine[i];
      r -= weights[i];
    }
    return "charge";
  }

  function noteOf(a) {
    const info = ACTIONS[a];
    const d = info.delta > 0 ? `+${info.delta}` : `${info.delta}`;
    return `レモン${d}`;
  }

  function renderEnergy() {
    $("l-energy-p").textContent = `レモン ${state.p.energy}個`;
    $("l-energy-c").textContent = `レモン ${state.c.energy}個`;
    $("l-turn").textContent = `ターン ${round}`;
  }

  function renderControls() {
    const box = $("l-controls");
    box.innerHTML = "";
    enabled.forEach((a) => {
      const info = ACTIONS[a];
      const reason = blockReason("p", a);
      const b = document.createElement("button");
      b.className = "btn action-btn";
      b.innerHTML =
        `<span class="emoji">${info.emoji}</span>${info.name}` +
        `<small>${reason || noteOf(a)}</small>`;
      b.disabled = !!reason;
      b.addEventListener("click", () => play(a));
      box.appendChild(b);
    });
  }

  // ---- 設定画面 ----
  function renderOptions() {
    const box = $("l-options");
    box.innerHTML = "";
    MODULES.forEach((m) => {
      const label = document.createElement("label");
      label.className = "opt";
      const cb = document.createElement("input");
      cb.type = "checkbox";
      cb.checked = selected.has(m.id);
      cb.addEventListener("change", () => {
        if (cb.checked) selectModule(m.id);
        else deselectModule(m.id);
        renderOptions();
      });
      const text = document.createElement("span");
      const need = (m.requires || []).map((id) => MODULE[id].label).join("・");
      text.innerHTML =
        m.actions.map((a) => ACTIONS[a].emoji).join("") + " " + m.label +
        (need ? `<small class="opt-note">（${need}が必要）</small>` : "");
      label.appendChild(cb);
      label.appendChild(text);
      box.appendChild(label);
    });
  }

  function renderRuleTable() {
    const name = (a) => ACTIONS[a].name;
    const rows = ORDER.map((a) => {
      const info = ACTIONS[a];
      const extra = [];
      if (info.cooldown) extra.push(`${info.cooldown}ターンに1回`);
      if (info.needsMirror) extra.push("ミラーを使うごとに1回ぶん");
      const wins = info.beats.length ? info.beats.map(name).join("・") : "—";
      const base = BASE.includes(a) ? "" : "（追加）";
      return `<tr><td>${info.emoji} ${info.name}${base}</td><td>${noteOf(a)}${
        extra.length ? "<br><small>" + extra.join("・") + "</small>" : ""
      }</td><td>${wins}</td></tr>`;
    }).join("");
    $("l-rule-table").innerHTML =
      `<table class="rule-table"><thead><tr><th>技</th><th>レモン</th><th>勝つ相手</th></tr></thead><tbody>${rows}</tbody></table>`;
  }

  function showSetup() {
    gameId++; // 進行中の演出があれば無効にする
    busy = false;
    $("l-setup").classList.remove("hidden");
    $("l-game").classList.add("hidden");
    renderOptions();
  }

  function startGame() {
    enabled = ORDER.filter(
      (a) => BASE.includes(a) || MODULES.some((m) => selected.has(m.id) && m.actions.includes(a))
    );
    $("l-setup").classList.add("hidden");
    $("l-game").classList.remove("hidden");
    reset();
  }

  function reset() {
    gameId++;
    state = { p: newSide(), c: newSide() };
    round = 1;
    busy = false;
    ended = false;
    $("l-log").innerHTML = "";
    $("l-hand-p").textContent = "❔";
    $("l-hand-c").textContent = "❔";
    $("l-end").classList.add("hidden");
    $("l-controls").classList.remove("hidden");
    renderEnergy();
    renderControls();
    setMessage($("l-message"), "まずはレモンを3個ためよう（最初の3ターンはレモンだけ）");
  }

  async function play(pAction) {
    if (busy || ended) return;
    if (blockReason("p", pAction)) return;
    busy = true;
    const id = gameId;
    const cAction = cpuChoose();

    $("l-controls").querySelectorAll("button").forEach((b) => (b.disabled = true));
    $("l-hand-p").textContent = "🤝";
    $("l-hand-c").textContent = "🤝";
    setMessage($("l-message"), "シー、シー、レモン！");
    window.TKSound?.play('count');
    await sleep(REVEAL_DELAY);
    if (id !== gameId) return; // 途中でやり直した場合は何もしない

    $("l-hand-p").textContent = ACTIONS[pAction].emoji;
    $("l-hand-c").textContent = ACTIONS[cAction].emoji;

    // レモンの増減・使用記録（技を出した時点で反映）
    [["p", pAction], ["c", cAction]].forEach(([side, a]) => {
      const s = state[side];
      s.energy += ACTIONS[a].delta;
      s.last[a] = round;
      if (a === "mirror") s.melonRights++;
      if (a === "melon") s.melonRights--;
    });

    window.TKSound?.play(SOUND[pAction]);
    window.TKSound?.play(SOUND[cAction]);
    const result = judge(pAction, cAction);
    appendLog(
      `T${round}: あなた=${ACTIONS[pAction].name} / CPU=${ACTIONS[cAction].name}` +
        (result === 1 ? " → あなたの勝ち" : result === -1 ? " → CPUの勝ち" : "")
    );

    if (result !== 0) {
      renderEnergy();
      endGame(result === 1);
      return;
    }

    round++;
    renderEnergy();
    setMessage($("l-message"), "");
    renderControls();
    busy = false;
  }

  function endGame(won) {
    ended = true;
    busy = false;
    window.TKSound?.play(won ? "win" : "lose");
    setMessage(
      $("l-message"),
      won ? "🎉 あなたの勝利！ccレモンで乾杯！" : "😢 CPUの勝利…",
      won ? "win" : "lose"
    );
    $("l-controls").classList.add("hidden");
    $("l-end").classList.remove("hidden");
  }

  function appendLog(text) {
    const li = document.createElement("li");
    li.textContent = text;
    $("l-log").appendChild(li);
  }

  $("l-select-all").addEventListener("click", () => {
    MODULES.forEach((m) => selectModule(m.id));
    renderOptions();
  });
  $("l-select-reset").addEventListener("click", () => {
    selected.clear();
    renderOptions();
  });
  $("l-start").addEventListener("click", startGame);
  $("l-again").addEventListener("click", reset);
  $("l-back").addEventListener("click", showSetup);
  renderRuleTable();
  screenHandlers.lemon = showSetup;
})();
