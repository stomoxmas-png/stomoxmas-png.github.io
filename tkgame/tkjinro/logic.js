// 人狼ゲームのルールと、CPUの考えかた（画面には触らない。Node でも読める）
(() => {
  const ROLES = {
    villager: { name: "村人", wolfSide: false, text: "特別な力はありません。話し合いと投票で、人狼を見つけよう。" },
    wolf: { name: "人狼", wolfSide: true, text: "夜に仲間と相談して、ひとりをおそいます。正体をかくして生き残ろう。" },
    seer: { name: "占い師", wolfSide: false, text: "毎晩ひとりを占って、人狼かどうかを知ることができます。" },
    medium: { name: "霊能者", wolfSide: false, text: "昼に追放された人が、人狼だったかどうかを夜に知ることができます。" },
    hunter: { name: "狩人", wolfSide: false, text: "毎晩ひとりを人狼から守ります。自分は守れません。同じ人を2晩つづけて守ることもできません。" },
    madman: { name: "狂人", wolfSide: true, text: "特別な力はありません。人間ですが人狼の味方です。人狼が勝てばあなたの勝ち。誰が人狼かは知りません。" },
  };
  const DECK = ["villager", "villager", "villager", "villager", "villager", "wolf", "wolf", "wolf", "seer", "medium", "hunter", "madman"];
  const NAMES = ["アオイ", "ハル", "ソラ", "リン", "ユウ", "カイ", "ミオ", "レン", "ヒナタ", "ツバサ", "ナギ"];

  // あなたの意見。push = まわりの疑いの変化、back = 言われた人からあなたへの疑いの変化
  const OPINIONS = {
    doubt: { say: (n) => `${n}があやしいと思う。`, push: 1.1, back: 1.5, replies: ["え、私？ちがうよ！", "私は人間だよ。あなたのほうこそあやしい。", "その理由を聞かせてほしいな。"] },
    trust: { say: (n) => `${n}は信じられると思う。`, push: -1.1, back: -1, replies: ["信じてくれてありがとう。"] },
    unknown: { say: (n) => `${n}はまだわからない。`, push: 0, back: 0, replies: ["これからの話を聞いて決めてね。", "わからないなら、よく見ていて。"] },
    wolf: { say: (n) => `${n}は人狼だと思う！`, push: 2, back: 2.5, replies: ["ひどい！ぜったいにちがう！", "決めつけるなんて、あなたが人狼じゃないの？"] },
    seer: { say: (n) => `${n}は占い師だと思う。`, push: -0.8, back: -0.5, replies: ["さあ、どうかな。", "そう思うんだね。"] },
  };

  function createGame(wantRole, rng = Math.random) {
    const pick = (a) => a[Math.floor(rng() * a.length)];
    const shuffle = (a) => {
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      return a;
    };
    const deck = DECK.slice();
    const mine = wantRole && ROLES[wantRole] ? deck.splice(deck.indexOf(wantRole), 1)[0] : null;
    shuffle(deck);
    if (mine) deck.unshift(mine); else shuffle(deck);
    const names = ["あなた", ...shuffle(NAMES.slice())];
    const players = deck.map((role, id) => ({ id, name: names[id], role, alive: true, gone: "" }));

    const s = {
      day: 1,
      players,
      claims: {},      // id -> "seer" | "medium"（名乗った役職）
      reports: [],     // みんなに発表された結果 { by, kind, target, wolf }
      divined: {},     // 本物の占い師が知っていること: id -> 人狼か
      mediumKnown: {}, // 本物の霊能者が知っていること: id -> 人狼か
      executed: [],    // 追放された順の id
      attacked: [],    // おそわれて亡くなった id
      guardLast: -1,
      doubt: players.map(() => players.map(() => rng() * 1.2)), // doubt[見る人][相手]
      fakeMedium: -1,
    };

    const alive = () => s.players.filter((p) => p.alive);
    const others = (id) => alive().filter((p) => p.id !== id);
    const roleOf = (r) => s.players.find((p) => p.role === r);
    const isWolf = (id) => s.players[id].role === "wolf";
    const me = s.players[0];

    // 最初の夜: 占い師は、人狼ではない人をひとり知る
    const seer = roleOf("seer");
    const first = pick(s.players.filter((p) => p.id !== seer.id && p.role !== "wolf"));
    s.divined[first.id] = false;
    s.firstDivined = first.id;
    // 人狼のひとりが、霊能者のふりをすることがある
    if (rng() < 0.3) {
      const w = s.players.filter((p) => p.role === "wolf" && p.id !== 0);
      if (w.length) s.fakeMedium = pick(w).id;
    }

    const winner = () => {
      const wolves = alive().filter((p) => p.role === "wolf").length;
      if (wolves === 0) return "village";
      if (wolves >= alive().length - wolves) return "wolf";
      return "";
    };

    // 観る人 v から見た、名乗り c の信用度（0 = うそだとわかる）
    function trust(v, c) {
      const role = s.players[v].role;
      if (v === c) return 1;
      if (role === s.claims[c]) return 0; // 自分が本物なので、相手はにせもの
      let t = 1;
      for (const r of s.reports.filter((x) => x.by === c)) {
        if (role === "wolf" && r.wolf !== isWolf(r.target)) return 0;
        if (r.target === v && r.wolf !== (role === "wolf")) return 0;
        if (r.wolf && s.attacked.includes(r.target)) return 0; // 人狼はおそわれない
        const clash = s.reports.some((x) => x.by !== c && x.target === r.target && x.wolf !== r.wolf);
        if (clash) t *= 0.75;
      }
      const rivals = Object.keys(s.claims).filter((id) => +id !== c && s.claims[id] === s.claims[c]).length;
      if (s.attacked.includes(c)) return t;
      return t / (1 + rivals * 0.6);
    }

    // 観る人 v が、相手 t をどれだけあやしんでいるか
    function suspicion(v, t) {
      const viewer = s.players[v];
      if (viewer.role === "seer" && t in s.divined) return s.divined[t] ? 100 : -100;
      if (viewer.role === "medium" && t in s.mediumKnown) return s.mediumKnown[t] ? 100 : -100;
      let x = s.doubt[v][t];
      for (const r of s.reports) if (r.target === t) x += (r.wolf ? 5 : -3) * trust(v, r.by);
      if (s.claims[t]) x += trust(v, t) === 0 ? 6 : -1.5 * trust(v, t);
      return x;
    }

    // 人狼が見て、村人側が誰をあやしんでいるか（多数の目）
    const publicHeat = (t) => others(t).filter((p) => p.role !== "wolf").reduce((a, p) => a + suspicion(p.id, t), 0);

    const best = (list, score) => {
      let top = null, ts = -Infinity;
      for (const x of list) { const v = score(x) + rng() * 0.01; if (v > ts) { ts = v; top = x; } }
      return top;
    };

    const report = (by, kind, target, wolf) => {
      s.claims[by] = kind;
      s.reports.push({ by, kind, target, wolf });
      return { by, text: `${s.claims[by] === "seer" ? "占い結果" : "霊能結果"}：${s.players[target].name}は【${wolf ? "人狼" : "人狼ではない"}】でした。` };
    };
    const reported = (by, target) => s.reports.some((r) => r.by === by && r.target === target);

    // 昼のはじめ: CPUの結果発表と、ひとこと
    function talk() {
      const lines = [];
      for (const p of others(0)) {
        if (p.role === "seer") {
          for (const id of Object.keys(s.divined).map(Number)) if (!reported(p.id, id)) lines.push(report(p.id, "seer", id, s.divined[id]));
        } else if (p.role === "medium") {
          const ids = Object.keys(s.mediumKnown).map(Number).filter((id) => !reported(p.id, id));
          if (ids.length) ids.forEach((id) => lines.push(report(p.id, "medium", id, s.mediumKnown[id])));
          else if (!s.claims[p.id] && Object.values(s.claims).includes("medium")) { s.claims[p.id] = "medium"; lines.push({ by: p.id, text: "待って。本物の霊能者は私です。" }); }
        } else if (p.role === "madman") {
          // にせ占い師。誰が人狼かは知らないので、あてずっぽう
          const pool = others(p.id).filter((q) => !reported(p.id, q.id));
          if (pool.length) {
            const t = pick(pool);
            lines.push(report(p.id, "seer", t.id, s.day > 1 && rng() < 0.45));
          }
        } else if (p.id === s.fakeMedium) {
          const id = s.executed[s.executed.length - 1];
          if (id !== undefined && !reported(p.id, id)) lines.push(report(p.id, "medium", id, !isWolf(id) && rng() < 0.6));
        }
      }
      const speakers = shuffle(others(0).slice()).slice(0, 5);
      const toMe = me.alive ? speakers[speakers.length - 1] : null; // 毎日ひとりは、かならずあなたに話しかける
      for (const p of speakers) {
        const pool = others(p.id).filter((q) => p.role !== "wolf" || q.role !== "wolf");
        const t = p.role === "wolf" ? best(pool, (q) => publicHeat(q.id)) : best(pool, (q) => suspicion(p.id, q.id));
        const trusted = best(pool.filter((q) => q.id !== t.id), (q) => -suspicion(p.id, q.id));
        if (p === toMe || t.id === 0) { lines.push(tellMe(p, pool, t.id === 0)); continue; }
        const black = s.reports.find((r) => r.target === t.id && r.wolf);
        let text;
        if (black) text = pick([`${s.players[black.by].name}の結果で黒が出た${t.name}に投票したい。`, `${t.name}は黒判定が出てる。あやしいと思う。`]);
        else if (rng() < 0.25 && trusted) text = `${trusted.name}は信じてもいいと思う。`;
        else text = pick([`${t.name}がなんだかあやしい…。`, `${t.name}の話し方、ひっかかるな。`, `私は${t.name}を疑ってる。`, `${t.name}、何か隠してない？`]);
        if (text.includes("信じて")) others(p.id).forEach((q) => { s.doubt[q.id][trusted.id] -= 0.3; });
        else others(p.id).forEach((q) => { if (q.id !== t.id) s.doubt[q.id][t.id] += 0.35; });
        lines.push({ by: p.id, text });
      }
      return lines;
    }

    // CPU p が、あなたに向けて言うひとこと。pool = p が疑える相手
    function tellMe(p, pool, meant) {
      const mate = p.role === "wolf" && me.role === "wolf";
      const heat = p.role === "wolf" ? publicHeat : (id) => suspicion(p.id, id);
      const average = pool.reduce((a, q) => a + heat(q.id), 0) / (pool.length || 1);
      let stance;
      if (mate) stance = "trust";
      else if (s.reports.some((r) => r.target === 0 && r.wolf && trust(p.id, r.by) > 0)) stance = "black";
      else if (heat(0) > average) stance = rng() < 0.25 ? "wolf" : "doubt";
      else stance = rng() < 0.5 ? "trust" : "unknown";
      const text = pick({
        black: ["あなたは黒判定が出てるよね。あやしいと思う。", "黒が出たあなたに投票したい。"],
        wolf: ["あなた、人狼でしょ！", "私は、あなたが人狼だと思う。"],
        doubt: ["あなたがあやしい…。", "あなたの話し方、ひっかかるな。", "あなた、何か隠してない？"],
        trust: ["あなたは信じてもいいと思う。", "あなたは人間な気がする。"],
        unknown: ["あなたのことは、まだわからないな。", "あなたはどう思ってるの？"],
      }[stance]);
      // meant = もともとあなたのことを考えていた。話しかけただけのときは、まわりの疑いを動かさない
      const push = !meant ? 0 : { black: 0.35, wolf: 0.5, doubt: 0.35, trust: -0.3, unknown: 0 }[stance];
      others(p.id).forEach((q) => { if (q.id !== 0) s.doubt[q.id][0] += push; });
      return { by: p.id, text, toMe: true };
    }

    // あなたの発言。action = { type: OPINIONS のキー|"fake"|"truth", target, kind, wolf }
    function speak(a) {
      const lines = [];
      if (OPINIONS[a.type]) {
        const t = s.players[a.target];
        const o = OPINIONS[a.type];
        lines.push({ by: 0, text: o.say(t.name) });
        if (o.push) others(0).forEach((q) => { if (q.id !== t.id) s.doubt[q.id][t.id] += o.push * (0.5 + rng()); });
        // 占い師だと思う人がいれば、ほかの占い師を名乗る人はあやしくなる
        if (a.type === "seer") {
          others(0).filter((c) => c.id !== t.id && s.claims[c.id] === "seer").forEach((c) => {
            others(0).forEach((q) => { if (q.id !== c.id) s.doubt[q.id][c.id] += 0.5; });
          });
        }
        s.doubt[t.id][0] += o.back; // 言われた人が、あなたをどう見るか
        lines.push({ by: t.id, text: pick(o.replies) });
            } else if (a.type === "truth") {
        const known = me.role === "seer" ? s.divined : s.mediumKnown;
        for (const id of Object.keys(known).map(Number)) if (!reported(0, id)) lines.push(report(0, me.role, id, known[id]));
      } else if (a.type === "fake") {
        lines.push(report(0, a.kind, a.target, a.wolf));
      }
      return lines;
    }

    // 投票。myVote は自分が生きているときだけ使う
    function vote(myVote) {
      const choose = (p, pool) => {
        if (p.id === 0) return pool.find((q) => q.id === myVote) || pick(pool);
        if (p.role === "wolf") {
          const safe = pool.filter((q) => q.role !== "wolf");
          return best(safe.length ? safe : pool, (q) => publicHeat(q.id));
        }
        return best(pool, (q) => suspicion(p.id, q.id));
      };
      const count = (cands) => {
        const votes = alive().map((p) => ({ from: p.id, to: choose(p, cands.filter((q) => q.id !== p.id)).id }));
        const n = {};
        votes.forEach((v) => { n[v.to] = (n[v.to] || 0) + 1; });
        const max = Math.max(...Object.values(n));
        return { votes, tied: Object.keys(n).map(Number).filter((id) => n[id] === max) };
      };
      let r = count(alive());
      const votes = r.votes;
      const out = pick(r.tied); // 同数のときは、くじ引き
      s.players[out].alive = false;
      s.players[out].gone = `${s.day}日目 追放`;
      s.executed.push(out);
      return { votes, out, tie: r.tied.length > 1, winner: winner() };
    }

    // 夜。a = 自分の行動の相手（占う・守る・おそう）。結果を返す
    function night(a) {
      const last = s.executed[s.executed.length - 1];
      const res = { divine: null, medium: null, victim: -1 };
      const seerP = roleOf("seer"), medium = roleOf("medium"), hunter = roleOf("hunter");
      if (medium.alive && last !== undefined) {
        s.mediumKnown[last] = isWolf(last);
        if (medium.id === 0) res.medium = { target: last, wolf: isWolf(last) };
      }
      if (seerP.alive) {
        const pool = others(seerP.id).filter((q) => !(q.id in s.divined));
        const t = seerP.id === 0 ? pool.find((q) => q.id === a) : best(pool, (q) => suspicion(seerP.id, q.id));
        if (t) {
          s.divined[t.id] = isWolf(t.id);
          if (seerP.id === 0) res.divine = { target: t.id, wolf: isWolf(t.id) };
        }
      }
      let guard = -1;
      if (hunter.alive) {
        const pool = others(hunter.id).filter((q) => q.id !== s.guardLast);
        const t = hunter.id === 0 ? pool.find((q) => q.id === a) : best(pool, (q) => (s.claims[q.id] ? 3 * trust(hunter.id, q.id) : 0) + rng() * 2);
        if (t) guard = t.id;
        s.guardLast = guard;
      }
      const prey = alive().filter((p) => p.role !== "wolf");
      // 人狼がねらうのは、名乗り出た人を優先
      let victim = me.alive && me.role === "wolf" ? prey.find((q) => q.id === a) : null;
      if (!victim) victim = best(prey, (q) => (s.claims[q.id] ? 2 : 0) - publicHeat(q.id) * 0.03 + rng() * 2.5);
      if (victim && victim.id !== guard) {
        victim.alive = false;
        victim.gone = `${s.day}日目の夜 襲撃`;
        s.attacked.push(victim.id);
        res.victim = victim.id;
      }
      s.day++;
      res.winner = winner();
      return res;
    }

    return Object.assign(s, { talk, speak, vote, night, winner, reported });
  }

  const api = { ROLES, createGame };
  if (typeof module !== "undefined") module.exports = api; else window.Jinro = api;
})();
