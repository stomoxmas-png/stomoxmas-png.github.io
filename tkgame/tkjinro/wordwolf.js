// ワードウルフのお題・ルール・CPUの考えかた（画面には触らない。Node でも読める）
(() => {
  // [言葉A, 言葉B, どちらにも言えること, Aだけに言えること, Bだけに言えること]
  const TOPICS = [
    ["うどん", "そば", ["すすって食べる", "温かいのも冷たいのもある", "お店でよく食べる", "つゆが大事", "ねぎをのせる"], ["白くて太い", "もちもちしている", "香川が有名", "かぜのときに食べたくなる"], ["色がついている", "年越しに食べる", "長野が有名", "アレルギーに気をつける"]],
    ["犬", "ねこ", ["家で飼う", "毛がふわふわ", "名前を呼びたくなる", "写真をたくさん撮る", "しっぽがある"], ["散歩に行く", "お手ができる", "番をしてくれる", "帰ると走ってくる"], ["気まぐれ", "せまい所が好き", "高い所にのぼる", "のどを鳴らす"]],
    ["海", "プール", ["泳ぐ", "夏に行きたい", "水着を着る", "おぼれないように気をつける", "日焼けする"], ["しょっぱい", "波がある", "砂で遊ぶ", "貝をひろう"], ["学校にもある", "消毒のにおいがする", "すべり台があったりする", "帽子をかぶる決まりがある"]],
    ["カレー", "シチュー", ["じゃがいもを入れる", "にんじんを入れる", "大きななべで作る", "次の日もおいしい", "ルーを使う"], ["辛さを選べる", "ふくじん漬けがほしい", "スパイスの香り", "キャンプの定番"], ["白いイメージ", "冬に食べたくなる", "牛乳を入れる", "パンが合う"]],
    ["電車", "バス", ["運賃がかかる", "時間どおりに来てほしい", "座れるとうれしい", "通勤で使う", "つり革がある"], ["レールを走る", "駅で乗る", "何両もつながっている", "踏切がある"], ["道路を走る", "降りるときにボタンを押す", "じゅうたいにあう", "運転手さんの近くで払う"]],
    ["サッカー", "野球", ["チームでやる", "ボールを使う", "プロの選手がいる", "観戦が楽しい", "汗をかく"], ["手を使わない", "ゴールをねらう", "11人でやる", "ワールドカップが盛り上がる"], ["道具がたくさんいる", "回で進む", "9人でやる", "甲子園が有名"]],
    ["りんご", "なし", ["秋の果物", "皮をむいて食べる", "丸い", "シャリシャリする", "冷やすとおいしい"], ["赤い", "青森が有名", "ジュースでよく見る", "パイにする"], ["みずみずしい", "皮がざらざら", "千葉や鳥取が有名", "あまり料理に使わない"]],
    ["映画館", "図書館", ["静かにする", "建物の中にある", "物語にふれる", "雨の日に行く", "席がある"], ["ポップコーン", "暗くなる", "チケットを買う", "音が大きい"], ["無料で使える", "借りて帰れる", "勉強する人がいる", "棚がならんでいる"]],
    ["コーヒー", "紅茶", ["温かい飲み物", "カップで飲む", "さとうを入れる人もいる", "ほっとする", "カフェで頼む"], ["豆から作る", "苦い", "朝の眠気ざまし", "黒い"], ["葉から作る", "レモンを浮かべる", "イギリスのイメージ", "お菓子と午後に"]],
    ["夏祭り", "花火大会", ["夜がにぎやか", "浴衣を着る", "屋台が出る", "人が多い", "夏の思い出"], ["みこしをかつぐ", "盆おどりをする", "神社でやる", "太鼓をたたく"], ["空を見上げる", "大きな音がする", "場所取りをする", "川の近くでやる"]],
    ["スマホ", "パソコン", ["画面がある", "インターネットにつながる", "充電する", "毎日使う", "アプリを入れる"], ["ポケットに入る", "電話ができる", "歩きながら使うと危ない", "指でさわる"], ["キーボードで打つ", "机に置く", "仕事で使う", "マウスを使う"]],
    ["雪だるま", "かまくら", ["雪で作る", "冬の遊び", "手が冷たくなる", "子どもが喜ぶ", "春にはとける"], ["顔をつける", "玉を2つ重ねる", "バケツをかぶせる", "小さくても作れる"], ["中に入れる", "秋田が有名", "中でおもちを焼く", "作るのがかなり大変"]],
    ["おにぎり", "サンドイッチ", ["手で食べる", "コンビニで買う", "お弁当に持っていく", "中に具が入る", "朝ごはんにもいい"], ["ごはんで作る", "のりを巻く", "梅干しを入れる", "にぎって作る"], ["パンで作る", "三角に切る", "卵とハムが定番", "紅茶が合う"]],
    ["サンタクロース", "鬼", ["年に一度よく見る", "赤いイメージ", "子どもに話して聞かせる", "大きな袋や道具を持つ", "衣装でなりきる"], ["プレゼントをくれる", "白いひげ", "そりに乗る", "夜こっそり来る"], ["豆を投げられる", "角がある", "こわがられる", "金棒を持つ"]],
    ["温泉", "おふろ", ["お湯につかる", "体があたたまる", "裸で入る", "疲れがとれる", "長く入るとのぼせる"], ["旅行で行く", "においがすることもある", "効き目が書いてある", "知らない人と入る"], ["毎日入る", "家にある", "そうじが必要", "入浴剤を入れる"]],
    ["ピアノ", "ギター", ["楽器", "音楽をひく", "練習が必要", "指を使う", "歌の伴奏になる"], ["鍵盤がある", "とても重い", "白と黒", "足のペダルを使う"], ["弦をはじく", "持ち運べる", "ピックを使う", "バンドで目立つ"]],
  ];
  const NAMES = ["アオイ", "ハル", "ソラ", "リン", "ユウ", "カイ", "ミオ", "レン", "ヒナタ", "ツバサ", "ナギ"];
  const ROUNDS = 3;

  function createGame(count, rng = Math.random) {
    const shuffle = (a) => {
      for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
      return a;
    };
    const pick = (a) => a[Math.floor(rng() * a.length)];
    const topic = pick(TOPICS);
    const side = rng() < 0.5 ? 0 : 1; // 多いほうの言葉
    // 7人からは、ウルフが2人
    const wolves = shuffle([...Array(count).keys()]).slice(0, count >= 7 ? 2 : 1);
    const names = ["あなた", ...shuffle(NAMES.slice())];
    const players = Array.from({ length: count }, (_, id) => {
      const wolf = wolves.includes(id);
      return { id, name: names[id], wolf, side: wolf ? 1 - side : side };
    });
    const s = { topic, side, players, said: [], start: Math.floor(rng() * count), over: false };

    const word = (id) => topic[s.players[id].side];
    const only = (n) => topic[3 + n];
    const used = (text) => s.said.some((x) => x.text === text);
    // 自分の言葉に言えることのうち、まだ出ていないもの
    const open = (list) => {
      const rest = list.filter((t) => !used(t));
      return rest.length ? rest : list;
    };

    // id から見て、p の発言がどれだけ合わないか
    const odd = (id, p) => s.said.filter((x) => x.by === p).reduce((sum, x) => {
      const n = s.players[id].side;
      return sum + (only(1 - n).includes(x.text) ? 2 : only(n).includes(x.text) ? -1 : 0.2);
    }, 0);
    // まわりの話が自分の言葉と合わなければ、自分がウルフだと気づく
    const suspectsSelf = (id) => {
      const n = s.players[id].side;
      const heard = s.said.filter((x) => x.by !== id);
      const fit = heard.filter((x) => only(n).includes(x.text)).length;
      return heard.filter((x) => only(1 - n).includes(x.text)).length > fit + 1;
    };

    s.word = word;
    // あなたの発言の候補
    s.choices = () => {
      const mine = shuffle(open(only(s.players[0].side)).slice()).slice(0, 3);
      return shuffle([...mine, ...shuffle(open(topic[2]).slice()).slice(0, 2)]);
    };
    s.speak = (id, text) => s.said.push({ by: id, text });
    s.cpuSay = (id) => {
      // はじめは、ぼんやりしたことを言いがち。気づいたウルフは、なおさら
      const careful = suspectsSelf(id) ? 0.9 : s.said.length < count ? 0.6 : 0.3;
      const list = open(rng() < careful ? topic[2] : only(s.players[id].side));
      const text = pick(list);
      s.speak(id, text);
      return text;
    };

    const cpuVote = (id) => {
      const hidden = suspectsSelf(id);
      const scored = s.players.filter((p) => p.id !== id).map((p) => ({
        id: p.id,
        // 気づいたウルフは、自分の言葉に合う人（多数派ではない側）に入れないようにする
        v: (hidden ? -odd(id, p.id) : odd(id, p.id)) + rng() * 2.5,
      }));
      return scored.sort((a, b) => b.v - a.v)[0].id;
    };

    s.vote = (target) => {
      const votes = s.players.map((p) => ({ by: p.id, to: p.id === 0 ? target : cpuVote(p.id) }));
      const tally = s.players.map((p) => votes.filter((v) => v.to === p.id).length);
      const top = Math.max(...tally);
      const tied = s.players.filter((p) => tally[p.id] === top).map((p) => p.id);
      const out = pick(tied);
      return { votes, tally, out, tie: tied.length > 1 };
    };

    // 追放されたウルフの逆転チャンス: 多いほうの言葉を当てる
    s.guessList = () => shuffle([topic[side], topic[1 - side],
      ...shuffle(TOPICS.filter((t) => t !== topic).map((t) => t[Math.floor(rng() * 2)])).slice(0, 2)])
      .filter((w) => w !== topic[1 - side]);
    s.cpuGuess = (id) => {
      const heard = s.said.filter((x) => x.by !== id && !s.players[x.by].wolf);
      // 話の中に、多いほうだけの特徴があれば当たる
      const clue = heard.filter((x) => only(side).includes(x.text)).length;
      return rng() < Math.min(0.85, 0.25 + clue * 0.15) ? topic[side] : pick(s.guessList().filter((w) => w !== topic[side]));
    };
    return s;
  }

  const api = { TOPICS, ROUNDS, createGame };
  if (typeof module !== "undefined") module.exports = api;
  else window.WordWolf = api;
})();
