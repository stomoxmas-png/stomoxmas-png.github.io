// TKほりほり洞窟の地形と計算。画面に触らないので Node でも動く
(function (root) {
  const W = 56;
  const D = 56;
  const H = 28; // 地面の上は、木が入る高さ
  const GROUND = 20; // この高さより下が地中
  // 階段・お店・出発点は、まん中の 32×32 の中に置く。そのずれ
  const OX = (W - 32) / 2;
  const OZ = (D - 32) / 2;

  // power はツルハシの強さ、level は必要なツルハシ、time は硬さ
  const BLOCKS = [
    null,
    { key: 'grass', name: '草の土', price: 0, level: 0, time: 0.5 },
    { key: 'stone', name: '石', price: 1, level: 0, time: 1 },
    { key: 'coal', name: '石炭', price: 5, level: 0, time: 1.2 },
    { key: 'quartz', name: '水晶', price: 12, level: 0, time: 1.5 },
    { key: 'amethyst', name: 'アメジスト', price: 30, level: 1, time: 2 },
    { key: 'opal', name: 'オパール', price: 40, level: 1, time: 2.1 },
    { key: 'iron', name: '鉄', price: 50, level: 1, time: 2.3 },
    { key: 'sapphire', name: 'サファイヤ', price: 80, level: 2, time: 2.6 },
    { key: 'copper', name: '銅', price: 110, level: 2, time: 2.8 },
    { key: 'silver', name: '銀', price: 140, level: 2, time: 3 },
    { key: 'emerald', name: 'エメラルド', price: 180, level: 3, time: 3.2 },
    { key: 'jade', name: 'ヒスイ', price: 250, level: 3, time: 3.5 },
    { key: 'ruby', name: 'ルビー', price: 400, level: 3, time: 3.8 },
    { key: 'gold', name: '金', price: 600, level: 4, time: 4.2 },
    { key: 'platinum', name: 'プラチナ', price: 800, level: 4, time: 4.6 },
    { key: 'diamond', name: 'ダイヤ', price: 1000, level: 4, time: 5 },
    { key: 'rainbow', name: 'レインボー鉱石', price: 5000, level: 5, time: 8 },
    { key: 'bedrock', name: 'かたい岩', price: 0, level: 99, time: 1 },
    { key: 'wood', name: 'お店', price: 0, level: 99, time: 1 },
    // 木は斧で切る。level は必要な斧
    { key: 'log1', name: '柔らかい木', price: 3, level: 0, time: 1, tool: 'axe' },
    { key: 'log2', name: '少し柔らかい木', price: 8, level: 0, time: 1.3, tool: 'axe' },
    { key: 'log3', name: '少し硬い木', price: 20, level: 1, time: 1.8, tool: 'axe' },
    { key: 'log4', name: '硬い木', price: 35, level: 1, time: 2.3, tool: 'axe' },
    { key: 'log5', name: '銅の木', price: 70, level: 2, time: 2.8, tool: 'axe' },
    { key: 'log6', name: '銀の木', price: 120, level: 2, time: 3.2, tool: 'axe' },
    { key: 'log7', name: '金の木', price: 400, level: 3, time: 4, tool: 'axe' },
    { key: 'log8', name: 'プラチナの木', price: 600, level: 4, time: 4.5, tool: 'axe' },
    { key: 'log9', name: 'ダイヤの木', price: 900, level: 4, time: 5, tool: 'axe' },
    { key: 'log10', name: '虹色の木', price: 4000, level: 5, time: 8, tool: 'axe' },
    { key: 'leaves', name: '葉っぱ', price: 0, level: 0, time: 1.5 },
    // 牧場の生きもの。level は必要な牧場検定（0＝10級）
    { key: 'meat1', name: '鳥', price: 10, level: 0, time: 1, tool: 'ranch', animal: 'bird', count: 8 },
    { key: 'meat2', name: '豚', price: 30, level: 1, time: 1.2, tool: 'ranch', animal: 'pig', count: 6 },
    { key: 'meat3', name: '羊', price: 60, level: 2, time: 1.4, tool: 'ranch', animal: 'sheep', count: 5 },
    { key: 'meat4', name: '鹿', price: 100, level: 3, time: 1.6, tool: 'ranch', animal: 'deer', count: 4 },
    { key: 'meat5', name: '牛', price: 180, level: 4, time: 1.8, tool: 'ranch', animal: 'cow', count: 3 },
    { key: 'meat6', name: '熟成豚', price: 300, level: 5, time: 2, tool: 'ranch', animal: 'pig', count: 3 },
    { key: 'meat7', name: '熟成羊', price: 500, level: 6, time: 2.4, tool: 'ranch', animal: 'sheep', count: 2 },
    { key: 'meat8', name: '熟成鹿', price: 800, level: 7, time: 2.8, tool: 'ranch', animal: 'deer', count: 2 },
    { key: 'meat9', name: '熟成牛', price: 1200, level: 8, time: 3.2, tool: 'ranch', animal: 'cow', count: 2 },
    { key: 'meat10', name: '黒毛和牛', price: 5000, level: 9, time: 4, tool: 'ranch', animal: 'cow', count: 1 },
    { key: 'fence', name: '柵', price: 0, level: 99, time: 1 },
    // 牧場の床。見た目は草の土と同じで、掘りにくい
    { key: 'ranchsoil', name: '牧場の土', price: 0, level: 0, time: 3 },
    // 畑の野菜。level は必要な農業検定（0＝10級）
    { key: 'veg1', name: 'ミニトマト', price: 10, level: 0, time: 1, tool: 'farm', crop: 'minitomato', count: 8 },
    { key: 'veg2', name: 'トマト', price: 30, level: 1, time: 1.2, tool: 'farm', crop: 'tomato', count: 6 },
    { key: 'veg3', name: 'ピーマン', price: 60, level: 2, time: 1.4, tool: 'farm', crop: 'greenpepper', count: 5 },
    { key: 'veg4', name: 'パプリカ', price: 100, level: 3, time: 1.6, tool: 'farm', crop: 'paprika', count: 4 },
    { key: 'veg5', name: 'ナス', price: 180, level: 4, time: 1.8, tool: 'farm', crop: 'eggplant', count: 3 },
    { key: 'veg6', name: '人参', price: 300, level: 5, time: 2, tool: 'farm', crop: 'carrot', count: 3 },
    { key: 'veg7', name: '大根', price: 500, level: 6, time: 2.4, tool: 'farm', crop: 'daikon', count: 2 },
    { key: 'veg8', name: 'レタス', price: 800, level: 7, time: 2.8, tool: 'farm', crop: 'lettuce', count: 2 },
    { key: 'veg9', name: 'キャベツ', price: 1200, level: 8, time: 3.2, tool: 'farm', crop: 'cabbage', count: 2 },
    { key: 'veg10', name: '白菜', price: 5000, level: 9, time: 4, tool: 'farm', crop: 'hakusai', count: 1 },
    { key: 'farmsoil', name: '畑の土', price: 0, level: 0, time: 3 },
    // 池の魚と貝。level は必要な槍
    { key: 'fish1', name: 'しじみ', price: 5, level: 0, time: 1, tool: 'spear', fish: 'shijimi', count: 6 },
    { key: 'fish2', name: 'ししゃも', price: 15, level: 0, time: 1.2, tool: 'spear', fish: 'shishamo', count: 5 },
    { key: 'fish3', name: '鮭', price: 40, level: 1, time: 1.8, tool: 'spear', fish: 'salmon', count: 5 },
    { key: 'fish4', name: 'アジ', price: 90, level: 1, time: 2.2, tool: 'spear', fish: 'aji', count: 4 },
    { key: 'fish5', name: 'あさり', price: 200, level: 2, time: 2.8, tool: 'spear', fish: 'asari', count: 4 },
    { key: 'fish9', name: 'ホタテ', price: 350, level: 2, time: 3.2, tool: 'spear', fish: 'hotate', count: 3 },
    { key: 'fish6', name: 'ウニ', price: 500, level: 3, time: 3.5, tool: 'spear', fish: 'uni', count: 3 },
    { key: 'fish10', name: 'タイ', price: 900, level: 3, time: 4.2, tool: 'spear', fish: 'tai', count: 3 },
    { key: 'fish7', name: 'マグロ', price: 1500, level: 4, time: 5, tool: 'spear', fish: 'tuna', count: 2 },
    { key: 'fish8', name: 'カジキマグロ', price: 5000, level: 5, time: 8, tool: 'spear', fish: 'marlin', count: 1 },
    { key: 'water', name: '池の水', price: 0, level: 99, time: 1 },
    // 果物。level は必要な果実検定（0＝10級）
    { key: 'fruit1', name: 'さくらんぼ', price: 8, level: 0, time: 1, tool: 'fruit', fruit: 'cherry', count: 4 },
    { key: 'fruit2', name: 'いちご', price: 20, level: 0, time: 1.1, tool: 'fruit', fruit: 'strawberry', field: true, count: 6 },
    { key: 'fruit3', name: 'ぶどう', price: 50, level: 1, time: 1.3, tool: 'fruit', fruit: 'grape', count: 4 },
    { key: 'fruit4', name: 'デコポン', price: 90, level: 2, time: 1.5, tool: 'fruit', fruit: 'dekopon', count: 3 },
    { key: 'fruit5', name: '柿', price: 150, level: 3, time: 1.7, tool: 'fruit', fruit: 'kaki', count: 3 },
    { key: 'fruit6', name: 'りんご', price: 250, level: 4, time: 2, tool: 'fruit', fruit: 'apple', count: 3 },
    { key: 'fruit7', name: '梨', price: 400, level: 5, time: 2.3, tool: 'fruit', fruit: 'pear', count: 2 },
    { key: 'fruit8', name: '桃', price: 700, level: 6, time: 2.6, tool: 'fruit', fruit: 'peach', count: 2 },
    { key: 'fruit9', name: 'パイナップル', price: 1000, level: 7, time: 3, tool: 'fruit', fruit: 'pineapple', count: 2 },
    { key: 'fruit10', name: 'メロン', price: 2500, level: 8, time: 3.5, tool: 'fruit', fruit: 'melon', field: true, count: 2 },
    { key: 'fruit11', name: 'スイカ', price: 6000, level: 9, time: 4, tool: 'fruit', fruit: 'watermelon', field: true, count: 1 },
    { key: 'orchard', name: '果樹', price: 0, level: 99, time: 1 },
    { key: 'orchardleaf', name: '果樹の葉', price: 0, level: 99, time: 1 },
    // キノコ。地上の木のまわりに生える。level は必要なキノコ検定（0＝10級）
    { key: 'mush1', name: 'エノキ', price: 6, level: 0, time: 1, tool: 'mush', mush: 'enoki' },
    { key: 'mush2', name: 'マイタケ', price: 15, level: 1, time: 1.1, tool: 'mush', mush: 'maitake' },
    { key: 'mush3', name: 'なめこ', price: 30, level: 2, time: 1.3, tool: 'mush', mush: 'nameko' },
    { key: 'mush4', name: 'しめじ', price: 55, level: 3, time: 1.5, tool: 'mush', mush: 'shimeji' },
    { key: 'mush5', name: '平茸', price: 100, level: 4, time: 1.7, tool: 'mush', mush: 'hiratake' },
    { key: 'mush6', name: 'しいたけ', price: 200, level: 5, time: 2, tool: 'mush', mush: 'shiitake' },
    { key: 'mush7', name: 'マシュルーム', price: 350, level: 6, time: 2.3, tool: 'mush', mush: 'mushroom' },
    { key: 'mush8', name: 'ベニテングタケ（毒）', price: 600, level: 7, time: 2.6, tool: 'mush', mush: 'beniten' },
    { key: 'mush9', name: 'カエンタケ（毒）', price: 900, level: 8, time: 3, tool: 'mush', mush: 'kaen' },
    { key: 'mush10', name: '松茸', price: 5000, level: 9, time: 4, tool: 'mush', mush: 'matsutake' },
  ];
  const ID = Object.fromEntries(BLOCKS.map((b, i) => [b && b.key, i]));
  // [種類, 出はじめる深さ, 割合]。めずらしいものから順に抽選する
  const ORES = [['rainbow', 18, 0.0015], ['diamond', 16, 0.004], ['platinum', 15, 0.004], ['gold', 14, 0.004],
    ['ruby', 12, 0.004], ['jade', 10, 0.005], ['emerald', 11, 0.005], ['silver', 9, 0.006], ['copper', 8, 0.007], ['sapphire', 7, 0.008],
    ['iron', 5, 0.01], ['opal', 4, 0.012], ['amethyst', 4, 0.012], ['quartz', 2, 0.018], ['coal', 1, 0.028]];

  // 時間のモード。main の鉱石は浅いところから出て、ほかの鉱石は昼の割合の side 倍だけ出る。昼は ORES のまま
  const timeOres = (main, side) => ORES.map(([key, depth, rate]) => (key in main ? [key, 1, main[key]] : [key, depth, rate * side]));
  const TIMES = {
    morning: { name: '朝', icon: '🌅', text: '多くて安い（宝石は石炭〜鉄、木は柔らかい木〜硬い木、動物は鳥〜鹿、野菜はミニトマト〜パプリカ、池はしじみ〜アジ、果物はさくらんぼ〜柿、キノコはエノキ〜しめじ）',
      ores: timeOres({ coal: 0.08, quartz: 0.065, amethyst: 0.035, opal: 0.03, iron: 0.03 }, 0.15) },
    noon: { name: '昼', icon: '☀️', text: 'いつもの洞窟・森・牧場・畑・池・果樹園', ores: ORES },
    evening: { name: '夕方', icon: '🌇', text: 'ふつう（宝石はサファイヤ〜ヒスイ、木は硬い木〜金の木、動物は鹿〜熟成羊、野菜はパプリカ〜大根、池は鮭〜タイ、果物はデコポン〜桃、キノコはしめじ〜マシュルーム）',
      ores: timeOres({ sapphire: 0.032, copper: 0.028, silver: 0.025, emerald: 0.022, jade: 0.018 }, 0.1) },
    night: { name: '夜', icon: '🌙', text: '少なくて高い（宝石はルビー〜レインボー、木は金の木〜虹色の木、動物・野菜・池・果物は少しずつ、キノコはマシュルーム〜松茸）',
      ores: timeOres({ ruby: 0.011, gold: 0.007, platinum: 0.006, diamond: 0.005, rainbow: 0.0012 }, 0.06) },
  };

  // 木の種類の出やすさ（log1 から順。合計 1）
  const TREE_RATES = [0.3, 0.22, 0.15, 0.11, 0.08, 0.06, 0.04, 0.02, 0.015, 0.005];

  // 木と生きものの時間のモード。昼はもとのまま
  // trees は幹の本数の上限、rates は log1 から順の出やすさ、herd は meat1 から順の数
  const NATURE = {
    morning: { trees: 100, rates: [0.35, 0.3, 0.2, 0.15, 0, 0, 0, 0, 0, 0], herd: [12, 10, 8, 6, 1, 1, 1, 1, 1, 1], fruit: [4, 10, 4, 4, 4, 1, 1, 1, 1, 1, 1], mush: [0.35, 0.3, 0.2, 0.15, 0, 0, 0, 0, 0, 0], fish: [9, 8, 7, 4, 1, 1, 1, 1, 1, 1] },
    noon: { trees: 42, rates: TREE_RATES, herd: null, fruit: null, mush: null, fish: null },
    evening: { trees: 42, rates: [0, 0, 0, 0.25, 0.3, 0.25, 0.2, 0, 0, 0], herd: [1, 1, 1, 5, 5, 5, 5, 1, 1, 1], fruit: [1, 1, 1, 4, 4, 4, 4, 4, 1, 1, 1], mush: [0, 0, 0, 0.25, 0.3, 0.25, 0.2, 0, 0, 0], fish: [1, 1, 4, 4, 4, 4, 1, 1, 4, 4] },
    night: { trees: 18, rates: [0, 0, 0, 0, 0, 0, 0.4, 0.3, 0.2, 0.1], herd: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1], fruit: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], mush: [0, 0, 0, 0, 0, 0, 0.35, 0.25, 0.25, 0.15], fish: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
  };

  const PICKS = [
    { name: '木のツルハシ', power: 1, cost: 0 },
    { name: '石のツルハシ', power: 1.8, cost: 100 },
    { name: '鉄のツルハシ', power: 3, cost: 500 },
    { name: '金のツルハシ', power: 5, cost: 2000 },
    { name: 'ダイヤのツルハシ', power: 8, cost: 8000 },
    { name: 'ウルトラツルハシ', power: 16, cost: 30000 },
  ];

  // 斧はツルハシとは別に強くする
  const AXES = [
    { name: '木の斧', power: 1, cost: 0 },
    { name: '石の斧', power: 1.8, cost: 100 },
    { name: '鉄の斧', power: 3, cost: 500 },
    { name: '金の斧', power: 5, cost: 2000 },
    { name: 'ダイヤの斧', power: 8, cost: 8000 },
    { name: 'ウルトラ斧', power: 16, cost: 30000 },
  ];
  // 牧場検定。問題はなく、受検料を払うと合格。級が上がるたびに、つかまえられる生きものが1つ増える
  const RANKS = [
    { name: '牧場検定10級', power: 1, cost: 0 },
    { name: '牧場検定9級', power: 1, cost: 50 },
    { name: '牧場検定8級', power: 1, cost: 150 },
    { name: '牧場検定7級', power: 1, cost: 300 },
    { name: '牧場検定6級', power: 1, cost: 600 },
    { name: '牧場検定5級', power: 1, cost: 1500 },
    { name: '牧場検定4級', power: 1, cost: 3000 },
    { name: '牧場検定3級', power: 1, cost: 6000 },
    { name: '牧場検定2級', power: 1, cost: 12000 },
    { name: '牧場検定1級', power: 1, cost: 30000 },
  ];
  // 槍は、池の魚や貝を捕る道具。強くするしくみはツルハシ・斧と同じ
  const SPEARS = AXES.map(a => ({ ...a, name: a.name.replace('斧', '槍') }));
  // 池の場所（地上の北がわ）と、手前の岸。歩いて入れる浅い池
  const POND = { x1: 18, x2: 38, z1: 2, z2: 15, gate: { x: 28.5, y: GROUND, z: 17.5 } };
  // 農業検定。牧場検定と同じで、受検料を払うと合格。級が上がるたびに、とれる野菜が1つ増える
  const FARM_RANKS = RANKS.map(r => ({ ...r, name: r.name.replace('牧場', '農業') }));
  // 果実検定。受検料を払うと合格。10級はさくらんぼといちご、あとは級ごとに1つ増える
  const FRUIT_RANKS = RANKS.map(r => ({ ...r, name: r.name.replace('牧場', '果実') }));
  // キノコ検定。受検料を払うと合格。級が上がるたびに、とれるキノコが1つ増える
  const MUSH_RANKS = RANKS.map(r => ({ ...r, name: r.name.replace('牧場', 'キノコ') }));
  // キノコの出やすさ（mush1 から順。合計 1）
  const MUSH_RATES = [0.22, 0.18, 0.15, 0.12, 0.1, 0.08, 0.06, 0.04, 0.035, 0.015];
  // 果樹園（地上の南がわ）。切れない木を、果物の順に東から西へならべる（南を向くと左から右）
  const ORCHARD = { x1: 8, x2: 49, z1: 46, z2: 54, row: 50, gate: { x: 46.5, y: GROUND, z: 45.5 } };
  // 畑の場所（地上の西がわ）と、入口の前
  const FARM = { x1: 2, x2: 16, z1: 16, z2: 40, gate: { x: 17.5, y: GROUND, z: 28.5 } };
  // 牧場の場所（地上の東がわ）と、入口の前
  const RANCH = { x1: 40, x2: 54, z1: 16, z2: 40, gate: { x: 38.5, y: GROUND, z: 28.5 } };
  // バックパック。石もふくめて、size 個まで入る
  const BAGS = [
    { name: '小さなバックパック', size: 10, cost: 0 },
    { name: '布のバックパック', size: 20, cost: 50 },
    { name: '革のバックパック', size: 35, cost: 300 },
    { name: '冒険のバックパック', size: 60, cost: 1500 },
    { name: '巨大バックパック', size: 100, cost: 6000 },
    { name: 'ウルトラバックパック', size: 200, cost: 25000 },
  ];

  const index = (x, y, z) => x + W * (z + D * y);
  const inside = (x, y, z) => x >= 0 && x < W && y >= 0 && y < H && z >= 0 && z < D;
  // 外がわはかたい岩の壁
  const get = (world, x, y, z) => (y >= H ? 0 : inside(x, y, z) ? world[index(x, y, z)] : ID.bedrock);
  const set = (world, x, y, z, v) => { if (inside(x, y, z)) world[index(x, y, z)] = v; };

  const SPAWN = { x: 16.5 + OX, y: GROUND, z: 27.5 + OZ };

  function generate(rng = Math.random, time = 'noon') {
    const ores = TIMES[time].ores;
    const world = new Uint8Array(W * H * D);
    for (let x = 0; x < W; x++) {
      for (let z = 0; z < D; z++) {
        for (let y = 0; y < GROUND; y++) {
          let v = ID.stone;
          if (y === 0) v = ID.bedrock;
          else if (y === GROUND - 1) v = ID.grass;
          else {
            const found = ores.find(([, depth, rate]) => GROUND - y >= depth && rng() < rate);
            if (found) v = ID[found[0]];
          }
          set(world, x, y, z, v);
        }
      }
    }
    // 丸く掘りながら歩く、ほら穴
    const hollow = (cx, cy, cz, r) => {
      for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        for (let y = Math.floor(cy - r); y <= cy + r; y++) {
          for (let z = Math.floor(cz - r); z <= cz + r; z++) {
            if (y > 0 && y < GROUND - 2 && (x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2 <= r * r) set(world, x, y, z, 0);
          }
        }
      }
    };
    for (let i = 0; i < 27; i++) {
      let x = 4 + rng() * (W - 8);
      let y = 2 + rng() * (GROUND - 8);
      let z = 4 + rng() * (D - 8);
      let angle = rng() * Math.PI * 2;
      for (let step = 0; step < 18; step++) {
        hollow(x, y, z, 1.2 + rng() * 1.3);
        angle += rng() - 0.5;
        x = Math.min(W - 3, Math.max(2, x + Math.cos(angle) * 1.4));
        z = Math.min(D - 3, Math.max(2, z + Math.sin(angle) * 1.4));
        y = Math.min(GROUND - 5, Math.max(2, y + (rng() - 0.55) * 0.9));
      }
    }
    // 階段の先の広間。階段をけずらないように、先に掘る
    hollow(16 + OX, GROUND - 11, 10 + OZ, 3.5);
    // 地上から洞窟へおりる階段（幅2）
    for (let i = 0; i < 12; i++) {
      const z = 23 + OZ - i;
      for (const x of [15 + OX, 16 + OX]) {
        for (let k = 0; k < 4; k++) set(world, x, GROUND - 1 - i + k, z, 0);
        if (!get(world, x, GROUND - 2 - i, z)) set(world, x, GROUND - 2 - i, z, ID.stone);
      }
    }
    // お店
    for (let x = 14 + OX; x <= 18 + OX; x++) for (let y = GROUND; y < GROUND + 2; y++) set(world, x, y, 30 + OZ, ID.wood);
    plantTrees(world, rng, NATURE[time]);
    buildRanch(world, rng, NATURE[time]);
    buildFarm(world, NATURE[time]);
    buildPond(world, rng, NATURE[time]);
    buildOrchard(world, NATURE[time]);
    return world;
  }

  // 柵で囲んで（西がわの真ん中が入口）、生きものをばらばらの場所に置く
  function buildRanch(world, rng, { herd }) {
    const { x1, x2, z1, z2 } = RANCH;
    for (let x = x1; x <= x2; x++) for (let z = z1; z <= z2; z++) set(world, x, GROUND - 1, z, ID.ranchsoil);
    for (let x = x1; x <= x2; x++) for (const z of [z1, z2]) set(world, x, GROUND, z, ID.fence);
    for (let z = z1; z <= z2; z++) for (const x of [x1, x2]) if (!(x === x1 && (z === 27 || z === 28 || z === 29))) set(world, x, GROUND, z, ID.fence);
    const spots = [];
    for (let x = x1 + 2; x <= x2 - 2; x += 2) for (let z = z1 + 3; z <= z2 - 3; z += 3) spots.push([x, z]);
    BLOCKS.forEach((b, id) => {
      const count = b && b.animal ? (herd ? herd[Number(b.key.slice(4)) - 1] : b.count) : 0;
      for (let i = 0; i < count; i++) {
        const [[x, z]] = spots.splice(Math.floor(rng() * spots.length), 1);
        set(world, x, GROUND, z, id);
      }
    });
  }

  // 柵で囲んで（東がわの真ん中が入口）、野菜を種類ごとに並べて植える。数の決め方は牧場と同じ
  function buildFarm(world, { herd, fruit }) {
    const { x1, x2, z1, z2 } = FARM;
    for (let x = x1; x <= x2; x++) for (let z = z1; z <= z2; z++) set(world, x, GROUND - 1, z, ID.farmsoil);
    for (let x = x1; x <= x2; x++) for (const z of [z1, z2]) set(world, x, GROUND, z, ID.fence);
    for (let z = z1; z <= z2; z++) for (const x of [x1, x2]) if (!(x === x2 && (z === 27 || z === 28 || z === 29))) set(world, x, GROUND, z, ID.fence);
    const spots = [];
    for (let z = z1 + 3; z <= z2 - 3; z += 2) for (let x = x1 + 2; x <= x2 - 2; x += 2) spots.push([x, z]);
    BLOCKS.forEach((b, id) => {
      const count = b && b.crop ? (herd ? herd[Number(b.key.slice(3)) - 1] : b.count) : 0;
      for (let i = 0; i < count; i++) {
        const [x, z] = spots.shift();
        set(world, x, GROUND, z, id);
      }
    });
    // 畑の果物は、野菜のあとにつづけて植える
    BLOCKS.forEach((b, id) => {
      const count = b && b.field ? fruitCount(b, fruit) : 0;
      for (let i = 0; i < count; i++) {
        const [x, z] = spots.shift();
        set(world, x, GROUND, z, id);
      }
    });
  }

  const fruitCount = (b, fruit) => (fruit ? fruit[Number(b.key.slice(5)) - 1] : b.count);

  // 果樹1本に1種類。実は幹の4つの面の、頭の高さになる（1本に4つまで）
  function buildOrchard(world, { fruit }) {
    BLOCKS.map((b, id) => [b, id]).filter(([b]) => b && b.fruit && !b.field).forEach(([b, id], n) => {
      const x = 46 - n * 5;
      const z = ORCHARD.row;
      for (let dx = -2; dx <= 2; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
          if (Math.abs(dx) === 2 && Math.abs(dz) === 2) continue;
          set(world, x + dx, GROUND + 3, z + dz, ID.orchardleaf);
          if (Math.abs(dx) <= 1 && Math.abs(dz) <= 1) set(world, x + dx, GROUND + 4, z + dz, ID.orchardleaf);
        }
      }
      for (let y = GROUND; y < GROUND + 3; y++) set(world, x, y, z, ID.orchard);
      [[0, -1], [1, 0], [-1, 0], [0, 1]].slice(0, fruitCount(b, fruit)).forEach(([dx, dz]) => set(world, x + dx, GROUND + 1, z + dz, id));
    });
  }

  // 地面を水にして、魚と貝をばらばらの場所に置く。数の決め方は牧場と同じ
  function buildPond(world, rng, { fish }) {
    const { x1, x2, z1, z2 } = POND;
    for (let x = x1; x <= x2; x++) for (let z = z1; z <= z2; z++) set(world, x, GROUND - 1, z, ID.water);
    const spots = [];
    for (let x = x1 + 2; x <= x2 - 2; x += 2) for (let z = z1 + 2; z <= z2 - 2; z += 3) spots.push([x, z]);
    BLOCKS.forEach((b, id) => {
      const count = b && b.fish ? (fish ? fish[Number(b.key.slice(4)) - 1] : b.count) : 0;
      for (let i = 0; i < count; i++) {
        const [[x, z]] = spots.splice(Math.floor(rng() * spots.length), 1);
        set(world, x, GROUND, z, id);
      }
    });
  }

  // 地上の土に木を生やす。まん中（階段・お店・出発点）はあける
  function plantTrees(world, rng, { trees: max, rates, mush, gap = 3 }) {
    const trees = [];
    for (let i = 0; i < 3000 && trees.length < max; i++) {
      const x = 2 + Math.floor(rng() * (W - 4));
      const z = 2 + Math.floor(rng() * (D - 4));
      if (x >= RANCH.x1 - 3 && z >= RANCH.z1 - 2 && z <= RANCH.z2 + 2) continue; // 牧場には生やさない
      if (x <= FARM.x2 + 3 && z >= FARM.z1 - 2 && z <= FARM.z2 + 2) continue; // 畑にも生やさない
      if (x >= POND.x1 - 3 && x <= POND.x2 + 3 && z <= POND.z2 + 3) continue; // 池にも生やさない
      if (z >= ORCHARD.z1 - 3 && x >= ORCHARD.x1 - 2 && x <= ORCHARD.x2 + 2) continue; // 果樹園にも生やさない
      if ((x >= 11 + OX && x <= 21 + OX && z >= 9 + OZ && z <= 32 + OZ) || trees.some(t => Math.abs(t.x - x) < gap && Math.abs(t.z - z) < gap)) continue;
      trees.push({ x, z });
      const top = GROUND + 3; // 幹のいちばん上（幹は4個＝木材4つ）
      let roll = rng();
      const kind = rates.findIndex(rate => (roll -= rate) < 0);
      const log = ID[`log${kind < 0 ? 1 : kind + 1}`];
      for (let dx = -2; dx <= 2; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
          for (let dy = 0; dy < 3; dy++) {
            // 下の2段は広く（角は丸める）、てっぺんは小さく
            const r = dy < 2 ? 2 : 1;
            if (Math.abs(dx) <= r && Math.abs(dz) <= r && !(Math.abs(dx) === r && Math.abs(dz) === r)) set(world, x + dx, top + dy, z + dz, ID.leaves);
          }
        }
      }
      for (let y = GROUND; y <= top; y++) set(world, x, y, z, log);
      // 幹の4つの面のうち、3つにキノコを置く
      const sides = [[0, -1], [1, 0], [0, 1], [-1, 0]];
      sides.splice(Math.floor(rng() * 4), 1);
      for (const [dx, dz] of sides) {
        let r = rng();
        const n = (mush || MUSH_RATES).findIndex(rate => (r -= rate) < 0);
        set(world, x + dx, GROUND, z + dz, ID[`mush${n < 0 ? 1 : n + 1}`]);
      }
    }
  }

  // 目の位置 o から向き d へ、最初に当たるブロック（reach まで）
  function raycast(world, o, d, reach = 5) {
    const pos = [Math.floor(o.x), Math.floor(o.y), Math.floor(o.z)];
    const dir = [d.x, d.y, d.z];
    const from = [o.x, o.y, o.z];
    const step = dir.map(Math.sign);
    const delta = dir.map(v => (v ? Math.abs(1 / v) : Infinity));
    const nextT = dir.map((v, i) => (v ? (v > 0 ? pos[i] + 1 - from[i] : from[i] - pos[i]) * delta[i] : Infinity));
    let t = 0;
    while (t <= reach) {
      const v = get(world, ...pos);
      if (v) return { x: pos[0], y: pos[1], z: pos[2], id: v };
      const axis = nextT.indexOf(Math.min(...nextT));
      t = nextT[axis];
      pos[axis] += step[axis];
      nextT[axis] += delta[axis];
    }
    return null;
  }

  // ---- 体の動き。pos は足もと ----

  const HALF = 0.3;
  const TALL = 1.6;

  function blocked(world, p) {
    for (let x = Math.floor(p.x - HALF); x <= Math.floor(p.x + HALF); x++) {
      for (let y = Math.floor(p.y); y <= Math.floor(p.y + TALL); y++) {
        for (let z = Math.floor(p.z - HALF); z <= Math.floor(p.z + HALF); z++) {
          if (get(world, x, y, z)) return true;
        }
      }
    }
    return false;
  }

  // body = { x, y, z, vy, ground }。vx・vz は1秒あたりの移動
  function move(world, body, vx, vz, jump, dt) {
    if (jump && body.ground) body.vy = 7.5;
    body.vy = Math.max(-20, body.vy - 20 * dt);
    body.ground = false;
    for (const [axis, amount] of [['x', vx * dt], ['z', vz * dt], ['y', body.vy * dt]]) {
      const before = body[axis];
      body[axis] += amount;
      if (!blocked(world, body)) continue;
      body[axis] = before;
      if (axis === 'y') {
        if (amount < 0) { body.ground = true; body.y = Math.floor(before + 0.001); if (blocked(world, body)) body.y = before; }
        body.vy = 0;
      }
    }
  }

  // ---- お金とツルハシ ----

  const fresh = () => ({ money: 0, pick: 0, axe: 0, spear: 0, rank: 0, farm: 0, fruit: 0, mush: 0, pack: 0, bag: {} });
  // そのブロックに使う道具（木は斧、ほかはツルハシ）
  const TOOLS = { axe: [AXES, 'axe'], ranch: [RANKS, 'rank'], farm: [FARM_RANKS, 'farm'], spear: [SPEARS, 'spear'], fruit: [FRUIT_RANKS, 'fruit'], mush: [MUSH_RANKS, 'mush'], pick: [PICKS, 'pick'] };
  const toolsFor = id => TOOLS[BLOCKS[id].tool || 'pick'][0];
  const toolLevel = (s, id) => s[TOOLS[BLOCKS[id].tool || 'pick'][1]];
  const canDig = (s, id) => !!BLOCKS[id] && toolLevel(s, id) >= BLOCKS[id].level;
  const digTime = (s, id) => BLOCKS[id].time / toolsFor(id)[toolLevel(s, id)].power;

  const bagCount = s => Object.values(s.bag).reduce((a, n) => a + n, 0);
  // 売れるブロックは、バックパックがいっぱいだと掘れない
  const hasRoom = (s, id) => !BLOCKS[id].price || bagCount(s) < BAGS[s.pack].size;

  // 掘ったブロックをかばんに入れる
  function collect(s, id) {
    const b = BLOCKS[id];
    if (b.price && hasRoom(s, id)) s.bag[b.key] = (s.bag[b.key] || 0) + 1;
  }

  function upgradeBag(s) {
    const next = BAGS[s.pack + 1];
    if (!next || s.money < next.cost) return false;
    s.money -= next.cost;
    s.pack++;
    return true;
  }

  const bagValue = s => Object.entries(s.bag).reduce((a, [key, n]) => a + BLOCKS[ID[key]].price * n, 0);

  function sell(s) {
    const got = bagValue(s);
    s.money += got;
    s.bag = {};
    return got;
  }

  function upgrade(s) {
    const next = PICKS[s.pick + 1];
    if (!next || s.money < next.cost) return false;
    s.money -= next.cost;
    s.pick++;
    return true;
  }

  function upgradeAxe(s) {
    const next = AXES[s.axe + 1];
    if (!next || s.money < next.cost) return false;
    s.money -= next.cost;
    s.axe++;
    return true;
  }

  function takeExam(s) {
    const next = RANKS[s.rank + 1];
    if (!next || s.money < next.cost) return false;
    s.money -= next.cost;
    s.rank++;
    return true;
  }

  function takeFarmExam(s) {
    const next = FARM_RANKS[s.farm + 1];
    if (!next || s.money < next.cost) return false;
    s.money -= next.cost;
    s.farm++;
    return true;
  }

  function upgradeSpear(s) {
    const next = SPEARS[s.spear + 1];
    if (!next || s.money < next.cost) return false;
    s.money -= next.cost;
    s.spear++;
    return true;
  }

  function takeFruitExam(s) {
    const next = FRUIT_RANKS[s.fruit + 1];
    if (!next || s.money < next.cost) return false;
    s.money -= next.cost;
    s.fruit++;
    return true;
  }

  function takeMushExam(s) {
    const next = MUSH_RANKS[s.mush + 1];
    if (!next || s.money < next.cost) return false;
    s.money -= next.cost;
    s.mush++;
    return true;
  }

  const api = { MUSH_RANKS, takeMushExam, ORCHARD, FRUIT_RANKS, takeFruitExam, POND, SPEARS, upgradeSpear, FARM, FARM_RANKS, takeFarmExam, RANKS, RANCH, takeExam, AXES, toolsFor, upgradeAxe, TIMES, BAGS, bagCount, hasRoom, upgradeBag, W, D, H, GROUND, BLOCKS, ID, PICKS, SPAWN, TALL, generate, get, set, raycast, move, blocked, fresh, canDig, digTime, collect, bagValue, sell, upgrade };
  if (typeof module !== 'undefined') module.exports = api;
  else root.Mine = api;
})(this);
