(function () {
  const M = window.Mine;
  const $ = id => document.getElementById(id);
  const STORE = 'tkmine-save';
  const EYE = 1.5;

  if (!window.THREE) {
    $('start').hidden = true;
    $('notice').textContent = '3Dの部品を読みこめませんでした。インターネットにつないで、開き直してください。';
    $('notice').hidden = false;
    return;
  }
  const T = window.THREE;

  const state = M.fresh();
  try { Object.assign(state, JSON.parse(localStorage.getItem(STORE))); } catch (e) { /* 保存がなくても遊べる */ }
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* 保存できなくても遊べる */ } };

  let time = 'noon';
  let world = M.generate(Math.random, time);
  const body = { ...M.SPAWN, vy: 0, ground: false };
  let yaw = 0;
  let pitch = 0;
  const keys = {};
  let digging = false;
  let progress = 0;
  let target = null;
  let shopOpen = true; // はじめは、時間をえらぶ画面で止めておく

  const renderer = new T.WebGLRenderer({ canvas: $('view') });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(75, 1, 0.1, 80);
  camera.rotation.order = 'YXZ';
  const SKY = { morning: 0xffd9c2, noon: 0x8fd0ff, evening: 0xff9a5c, night: 0x1b2450 };
  const sky = new T.Color(SKY.noon);
  const dark = new T.Color(0x07060d);
  scene.background = sky.clone();
  scene.fog = new T.Fog(0x8fd0ff, 14, 40);
  const ambient = new T.AmbientLight(0xffffff, 0.8);
  const sun = new T.DirectionalLight(0xffffff, 0.5);
  sun.position.set(1, 2, 0.5);
  // 頭のライト
  const lamp = new T.PointLight(0xffdfae, 0.9, 16, 1.5);
  scene.add(ambient, sun, lamp);

  // ブロックの絵は、その場で描く（ドット絵）
  const COLORS = {
    grass: ['#5da844', '#7a5230'], stone: ['#8b8b92'], coal: ['#8b8b92', '#1d1d22'], quartz: ['#8b8b92', '#fffbd1'],
    amethyst: ['#8b8b92', '#b45cf0'], sapphire: ['#8b8b92', '#2f7bff'], emerald: ['#8b8b92', '#23d468'],
    ruby: ['#8b8b92', '#ff3355'], diamond: ['#8b8b92', '#7ff4ff'],
    opal: ['#8b8b92', '#ffffff'], jade: ['#8b8b92', '#3f7d5c'],
    iron: ['#8b8b92', '#eab08a'], copper: ['#8b8b92', '#d9732e'], silver: ['#8b8b92', '#d6d6da'],
    gold: ['#8b8b92', '#ffd21f'], platinum: ['#8b8b92', '#b9f0e0'], rainbow: ['#8b8b92', '#ffffff'], bedrock: ['#3b3b44'], wood: ['#a8743c', '#d9a864'],
    leaves: ['#3f8f3a', '#2c6b2a'],
    fence: ['#c9a06a', '#8a6236'], ranchsoil: ['#5da844', '#7a5230'], farmsoil: ['#6b4a2b'], water: ['#2f86d6'], orchard: ['#7a5230'], orchardleaf: ['#2f7d46'],
    mush1: ['#f5efdc', '#fbf6e6'], mush2: ['#d9ccb4', '#8a7358'], mush3: ['#e8c27a', '#d9861f'], mush4: ['#efe8da', '#a9896a'], mush5: ['#e6e0d4', '#8f8f96'], mush6: ['#e9dcc0', '#6b3f22'], mush7: ['#f3ece0', '#e8dcc6'], mush8: ['#f7f2e6', '#e3261f'], mush9: ['#e8531f', '#ff2a12'], mush10: ['#e8d6b0', '#8a5a30'],
    fruit1: ['#3f8f3a', '#d81e3a'], fruit2: ['#3f8f3a', '#ff3b4e'], fruit3: ['#3f8f3a', '#7a3fb0'], fruit4: ['#3f8f3a', '#ff9a1f'], fruit5: ['#3f8f3a', '#e8641a'], fruit6: ['#3f8f3a', '#d92b2b'], fruit7: ['#3f8f3a', '#d9c56a'], fruit8: ['#3f8f3a', '#ffa3b8'], fruit9: ['#3f8f3a', '#e8b020'], fruit10: ['#3f8f3a', '#b6dc8a'], fruit11: ['#3f8f3a', '#1f8a3a'],
    fish1: ['#2b2118', '#6b5640'], fish2: ['#8f9a86', '#e8e4cc'], fish3: ['#c8604a', '#f6a58a'], fish4: ['#3f6f9a', '#dfe8ee'], fish5: ['#b9a178', '#6e5a48'], fish6: ['#2a1830', '#f0a040'], fish7: ['#14275a', '#c9d2dc'], fish8: ['#23408f', '#dfe4ee'], fish9: ['#d98a6a', '#f6e2c8'], fish10: ['#e0524a', '#f7c3b8'],
    veg1: ['#3f9b3a', '#ff4433'], veg2: ['#3f9b3a', '#e02a1f'], veg3: ['#3f9b3a', '#2f8f2f'], veg4: ['#3f9b3a', '#ffb300'], veg5: ['#3f9b3a', '#5b2a86'], veg6: ['#3f9b3a', '#ff7a1a'], veg7: ['#3f9b3a', '#f4f4ee'], veg8: ['#6fbf45', '#a8e063'], veg9: ['#5e9c6a', '#b8d99a'], veg10: ['#8cc34a', '#f1f3c4'],
    meat1: ['#fff4d6', '#fff4d6'], meat2: ['#f5a3b5', '#f5a3b5'], meat3: ['#4a4440', '#f4f1ea'], meat4: ['#b9773f', '#b9773f'], meat5: ['#f7f7f7', '#f7f7f7'], meat6: ['#c4667c', '#c4667c'], meat7: ['#33261f', '#cbbd9e'], meat8: ['#7d4522', '#7d4522'], meat9: ['#c99b6d', '#c99b6d'], meat10: ['#1c1a1c', '#1c1a1c'],
    log1: ['#d8b98a', '#b89666'], log2: ['#bb935f', '#97723f'], log3: ['#8f6638', '#6b4825'], log4: ['#54371f', '#352111'],
    log5: ['#b4612a', '#f0a05a'], log6: ['#a9adb8', '#eef0f6'], log7: ['#d9a400', '#ffe866'], log8: ['#8fd1c2', '#e4fff8'],
    log9: ['#39c6e0', '#d5fbff'], log10: ['#f4f4f4', '#ffffff'],
  };
  function texture(key) {
    const c = document.createElement('canvas');
    c.width = c.height = 16;
    const g = c.getContext('2d');
    const [base, extra] = COLORS[key];
    const soil = key === 'grass' || key === 'ranchsoil';
    for (let x = 0; x < 16; x++) {
      for (let y = 0; y < 16; y++) {
        g.fillStyle = soil && y > 3 ? extra : base;
        g.fillRect(x, y, 1, 1);
        g.fillStyle = `rgba(0,0,0,${Math.random() * 0.22})`;
        g.fillRect(x, y, 1, 1);
      }
    }
    if (extra && !soil) {
      g.fillStyle = extra;
      // 木の皮のすじ。虹色の木は、すじごとに色を変える
      if (key.startsWith('log')) for (let i = 0; i < 5; i++) {
        if (key === 'log10') g.fillStyle = ['#ff4455', '#ffa31a', '#ffe833', '#33e06a', '#4d8dff'][i];
        g.fillRect(1 + i * 3, 0, key === 'log10' ? 3 : 1, 16);
      }
      else if (key === 'wood') for (let y = 3; y < 16; y += 5) g.fillRect(0, y, 16, 1);
      else [[2, 3], [9, 2], [5, 9], [12, 8], [8, 12]].forEach(([x, y], i) => {
        // レインボー鉱石は、粒ごとに色を変える
        if (key === 'rainbow') g.fillStyle = ['#ff4455', '#ffa31a', '#ffe833', '#33e06a', '#4d8dff'][i];
        g.fillRect(x, y, 3, 2);
        g.fillRect(x + 1, y - 1, 1, 4);
      });
    }
    const t = new T.CanvasTexture(c);
    t.magFilter = T.NearestFilter;
    return t;
  }

  const box = new T.BoxGeometry(1, 1, 1);
  // 四角いブロックではなく、形を組み立てて描くもの
  const isShape = b => !!(b.animal || b.crop || b.fish || b.fruit || b.mush);
  const meshes = M.BLOCKS.map(b => {
    if (!b || isShape(b)) return null; // 生きもの・野菜・魚は、四角ではなく形を組み立てる
    const map = texture(b.key);
    // 宝石は、暗いところでも少し光る
    const glow = b.price > 5 && !b.tool;
    const material = new T.MeshLambertMaterial({ map, emissive: glow ? 0xffffff : 0x000000, emissiveMap: glow ? map : null, emissiveIntensity: glow ? 0.25 : 0 });
    const mesh = new T.InstancedMesh(box, material, 12000);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  });

  // 生きもの。箱を組み合わせて作る（絵はオリジナル）
  const herd = new T.Group();
  scene.add(herd);
  const paints = {};
  const paint = color => paints[color] || (paints[color] = new T.MeshLambertMaterial({ color }));
  function animal(block) {
    const [head, body] = COLORS[block.key];
    const g = new T.Group();
    const part = (color, w, h, d, x, y, z) => {
      const p = new T.Mesh(box, paint(color));
      p.scale.set(w, h, d);
      p.position.set(x, y, z);
      g.add(p);
    };
    const kind = block.animal;
    const eyes = (y, z, gap) => { for (const x of [-gap, gap]) part(body === '#1c1a1c' ? '#ffffff' : '#111111', 0.05, 0.05, 0.02, x, y, z); };
    if (kind === 'bird') {
      part(body, 0.34, 0.3, 0.42, 0, 0.34, 0);
      part(head, 0.24, 0.24, 0.22, 0, 0.58, 0.2);
      part('#ff9d1c', 0.1, 0.07, 0.12, 0, 0.55, 0.36);
      part('#e8333f', 0.06, 0.1, 0.14, 0, 0.74, 0.2);
      for (const x of [-0.09, 0.09]) part('#ff9d1c', 0.05, 0.2, 0.05, x, 0.1, 0);
      eyes(0.62, 0.32, 0.07);
    } else {
      const big = kind === 'cow' ? 1.12 : 1;
      part(body, 0.5 * big, (kind === 'sheep' ? 0.48 : 0.38) * big, 0.72, 0, 0.5, -0.08);
      part(head, 0.32, 0.3, 0.26, 0, 0.72, 0.36);
      for (const x of [-0.16, 0.16]) for (const z of [-0.34, 0.18]) part(head, 0.1, 0.34, 0.1, x, 0.17, z);
      eyes(0.77, 0.495, 0.09);
      if (kind === 'pig') part('#ff7f9d', 0.18, 0.12, 0.08, 0, 0.67, 0.52);
      if (kind === 'sheep') part(body, 0.36, 0.12, 0.24, 0, 0.9, 0.34);
      if (kind === 'deer') for (const x of [-0.11, 0.11]) {
        part('#f1dcb4', 0.04, 0.26, 0.04, x, 0.98, 0.32);
        part('#f1dcb4', 0.16, 0.04, 0.04, x * 1.6, 1.04, 0.32);
      }
      if (kind === 'cow') {
        part('#e9a9a0', 0.26, 0.12, 0.08, 0, 0.64, 0.52);
        for (const x of [-0.19, 0.19]) part('#f3e6c4', 0.1, 0.1, 0.06, x, 0.91, 0.36);
        // 牛（いちばん安い牛）は、白黒のぶち
        if (body === '#f7f7f7') for (const x of [-0.285, 0.285]) part('#222222', 0.02, 0.2, 0.26, x, 0.53, -0.14);
      }
    }
    return g;
  }

  // 野菜。これも箱を組み合わせて作る
  function crop(block) {
    const [leaf, color] = COLORS[block.key];
    const g = new T.Group();
    const part = (c, w, h, d, x, y, z, tilt = 0) => {
      const p = new T.Mesh(box, paint(c));
      p.scale.set(w, h, d);
      p.position.set(x, y, z);
      p.rotation.z = tilt;
      g.add(p);
    };
    const kind = block.crop;
    if (kind === 'carrot' || kind === 'daikon') {
      // 土から頭を出した根と、その上の葉
      const w = kind === 'daikon' ? 0.3 : 0.2;
      part(color, w, 0.34, w, 0, 0.17, 0);
      for (const x of [-1, 0, 1]) part(leaf, 0.07, 0.38, 0.07, x * 0.1, 0.5, 0, -x * 0.5);
    } else if (kind === 'lettuce' || kind === 'cabbage') {
      for (const x of [-0.24, 0.24]) part(leaf, 0.1, 0.3, 0.46, x, 0.16, 0, x > 0 ? -0.5 : 0.5);
      for (const z of [-0.24, 0.24]) part(leaf, 0.46, 0.24, 0.1, 0, 0.13, z);
      part(color, 0.4, 0.36, 0.4, 0, 0.22, 0);
      if (kind === 'lettuce') for (const [x, z] of [[-0.12, 0.1], [0.12, -0.08], [0.02, 0.02]]) part(leaf, 0.18, 0.1, 0.18, x, 0.43, z);
    } else if (kind === 'hakusai') {
      part(color, 0.36, 0.66, 0.36, 0, 0.33, 0);
      part(leaf, 0.3, 0.14, 0.3, 0, 0.72, 0);
      for (const x of [-0.21, 0.21]) part(leaf, 0.08, 0.5, 0.34, x, 0.28, 0, x > 0 ? -0.2 : 0.2);
    } else {
      // くきに実がなる
      part('#4d7a2a', 0.06, 0.72, 0.06, 0, 0.36, 0);
      part(leaf, 0.42, 0.06, 0.16, 0, 0.66, 0);
      part(leaf, 0.16, 0.06, 0.42, 0, 0.46, 0);
      const [w, h] = { minitomato: [0.11, 0.11], tomato: [0.22, 0.2], greenpepper: [0.18, 0.22], paprika: [0.22, 0.28], eggplant: [0.15, 0.34] }[kind];
      const spots = [[0.16, 0.5, 0.1], [-0.16, 0.34, -0.08], [-0.06, 0.56, 0.16]];
      if (kind === 'minitomato') spots.push([0.1, 0.28, -0.16], [0.18, 0.36, 0.1], [-0.18, 0.56, 0.02]);
      for (const [x, y, z] of spots) part(color, w, h, w, x, y, z);
    }
    return g;
  }

  // 池の魚と貝。水面に半分つかっている
  function seafood(block) {
    const [back, belly] = COLORS[block.key];
    const g = new T.Group();
    const part = (c, w, h, d, x, y, z, ry = 0, rx = 0) => {
      const p = new T.Mesh(box, paint(c));
      p.scale.set(w, h, d);
      p.position.set(x, y, z);
      p.rotation.set(rx, ry, 0);
      g.add(p);
    };
    const kind = block.fish;
    if (kind === 'shijimi' || kind === 'asari') {
      const s = kind === 'asari' ? 1.4 : 1;
      for (const [x, z] of [[-0.18, -0.1], [0.16, 0.14]]) {
        part(back, 0.26 * s, 0.1, 0.2 * s, x, 0.06, z, x * 3);
        part(belly, 0.16 * s, 0.08, 0.12 * s, x, 0.13, z, x * 3);
        if (kind === 'asari') part('#f2ead8', 0.04, 0.02, 0.27, x, 0.18, z, x * 3);
      }
    } else if (kind === 'hotate') {
      // 扇の形の貝
      for (let i = -3; i <= 3; i++) {
        const a = i * 0.28;
        part(i % 2 ? back : belly, 0.09, 0.09, 0.4, Math.sin(a) * 0.18, 0.08, Math.cos(a) * 0.18 - 0.14, a);
      }
      part(back, 0.22, 0.07, 0.08, 0, 0.08, -0.16);
    } else if (kind === 'uni') {
      part(back, 0.32, 0.26, 0.32, 0, 0.16, 0);
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        part(back, 0.04, 0.04, 0.24, Math.sin(a) * 0.24, 0.18, Math.cos(a) * 0.24, a);
        part(back, 0.04, 0.24, 0.04, Math.sin(a) * 0.11, 0.38, Math.cos(a) * 0.11);
      }
      part(belly, 0.12, 0.04, 0.12, 0, 0.31, 0);
    } else {
      const s = { shishamo: 0.6, aji: 0.8, salmon: 1, tai: 1.1, tuna: 1.35, marlin: 1.35 }[kind];
      // タイは、背の高いひれをつける
      if (kind === 'tai') part(back, 0.05, 0.16, 0.4, 0, 0.14 + 0.2 * s, -0.02);
      part(back, 0.2 * s, 0.14 * s, 0.6 * s, 0, 0.14 + 0.07 * s, 0);
      part(belly, 0.19 * s, 0.14 * s, 0.56 * s, 0, 0.14 - 0.07 * s, 0);
      part(back, 0.05 * s, 0.34 * s, 0.14 * s, 0, 0.14, -0.37 * s);
      part(back, 0.04 * s, (kind === 'marlin' ? 0.3 : 0.12) * s, 0.22 * s, 0, 0.14 + 0.18 * s, 0);
      for (const x of [-0.102, 0.102]) part('#111111', 0.01, 0.05 * s, 0.05 * s, x * s, 0.17, 0.21 * s);
      if (kind === 'marlin') part(back, 0.035, 0.035, 0.46, 0, 0.16, 0.6);
    }
    return g;
  }

  // 果物。畑のものは土の上、木のものはくきでぶら下がる
  function fruitShape(block) {
    const [leaf, color] = COLORS[block.key];
    const g = new T.Group();
    const part = (c, w, h, d, x, y, z, ry = 0) => {
      const p = new T.Mesh(box, paint(c));
      p.scale.set(w, h, d);
      p.position.set(x, y, z);
      p.rotation.y = ry;
      g.add(p);
    };
    // 角をけずったように見せる丸
    const ball = (c, r, x, y, z) => {
      part(c, r * 2, r * 1.4, r * 1.4, x, y, z);
      part(c, r * 1.4, r * 2, r * 1.4, x, y, z);
      part(c, r * 1.4, r * 1.4, r * 2, x, y, z);
    };
    const stem = (y, h) => part('#5a3a1c', 0.03, h, 0.03, 0, y, 0);
    const kind = block.fruit;
    if (kind === 'strawberry') {
      for (const [x, z] of [[-0.18, 0.1], [0.16, 0.14], [0.02, -0.18]]) {
        part(color, 0.18, 0.14, 0.18, x, 0.17, z);
        part(color, 0.1, 0.1, 0.1, x, 0.06, z);
        part(leaf, 0.2, 0.04, 0.2, x, 0.26, z, 0.7);
      }
    } else if (kind === 'melon') {
      ball(color, 0.27, 0, 0.28, 0);
      for (const x of [-0.11, 0.11]) part('#eef6d8', 0.025, 0.55, 0.4, x, 0.28, 0);
      stem(0.62, 0.14);
      part('#5a3a1c', 0.18, 0.03, 0.03, 0, 0.69, 0);
    } else if (kind === 'watermelon') {
      ball(color, 0.38, 0, 0.39, 0);
      for (const x of [-0.19, 0, 0.19]) part('#0d3d18', 0.06, 0.78, 0.55, x, 0.39, 0);
      stem(0.84, 0.1);
    } else if (kind === 'cherry') {
      for (const x of [-0.13, 0.13]) {
        ball(color, 0.1, x, 0.4, 0);
        part('#4d7a2a', 0.025, 0.36, 0.025, x / 2, 0.66, 0);
      }
      part(leaf, 0.22, 0.04, 0.14, 0, 0.86, 0);
    } else if (kind === 'grape') {
      for (const [x, y] of [[-0.13, 0.62], [0, 0.62], [0.13, 0.62], [-0.07, 0.49], [0.07, 0.49], [0, 0.36]]) ball(color, 0.085, x, y, 0);
      stem(0.82, 0.22);
    } else if (kind === 'pineapple') {
      part(color, 0.34, 0.46, 0.34, 0, 0.38, 0);
      part('#a86a14', 0.36, 0.04, 0.36, 0, 0.28, 0);
      part('#a86a14', 0.36, 0.04, 0.36, 0, 0.48, 0);
      for (const ry of [0, Math.PI / 2]) part(leaf, 0.3, 0.2, 0.05, 0, 0.71, 0, ry);
      part(leaf, 0.08, 0.34, 0.08, 0, 0.8, 0);
    } else {
      const r = { dekopon: 0.2, kaki: 0.19, apple: 0.23, pear: 0.23, peach: 0.24 }[kind];
      ball(color, r, 0, 0.46, 0);
      if (kind === 'dekopon') ball(color, 0.08, 0, 0.46 + r + 0.04, 0);
      if (kind === 'kaki') part('#4d6b22', 0.24, 0.05, 0.24, 0, 0.46 + r, 0);
      stem(0.46 + r + 0.13, 0.16);
      part(leaf, 0.16, 0.03, 0.1, 0.08, 0.46 + r + 0.14, 0);
    }
    return g;
  }

  // キノコ。[じく, かさ] の色で、かさの形を種類ごとに変える
  function mushShape(block) {
    const [stalk, cap] = COLORS[block.key];
    const g = new T.Group();
    const part = (c, w, h, d, x, y, z) => {
      const p = new T.Mesh(box, paint(c));
      p.scale.set(w, h, d);
      p.position.set(x, y, z);
      g.add(p);
    };
    // じくと、かさが1本分。x・z は置く場所、h はじくの高さ、w はかさの幅
    const one = (x, z, h, w, stemW = w * 0.4) => {
      part(stalk, stemW, h, stemW, x, h / 2, z);
      part(cap, w, w * 0.28, w, x, h + w * 0.14, z);
      part(cap, w * 0.65, w * 0.2, w * 0.65, x, h + w * 0.36, z);
    };
    const kind = block.mush;
    if (kind === 'enoki') {
      for (let i = 0; i < 9; i++) one((i % 3 - 1) * 0.1, (Math.floor(i / 3) - 1) * 0.1, 0.3 + (i * 7 % 5) * 0.04, 0.08, 0.03);
    } else if (kind === 'maitake') {
      part(stalk, 0.24, 0.18, 0.24, 0, 0.09, 0);
      for (const [x, y, z] of [[-0.18, 0.2, 0], [0.18, 0.24, 0.05], [0, 0.28, -0.17], [0.02, 0.22, 0.18], [0, 0.38, 0]]) part(cap, 0.26, 0.07, 0.2, x, y, z);
    } else if (kind === 'nameko' || kind === 'shimeji') {
      for (const [x, z, h] of [[-0.14, -0.06, 0.2], [0.12, -0.12, 0.28], [0.02, 0.12, 0.24], [0.17, 0.1, 0.15]]) one(x, z, h, 0.17, kind === 'shimeji' ? 0.08 : 0.06);
    } else if (kind === 'hiratake') {
      for (const [x, y, z] of [[-0.14, 0.2, 0.02], [0.14, 0.32, -0.04], [0.02, 0.44, 0.08]]) {
        part(stalk, 0.08, y, 0.08, x / 2, y / 2, z / 2);
        part(cap, 0.34, 0.06, 0.26, x, y, z);
      }
    } else if (kind === 'kaen') {
      for (const [x, z, h] of [[-0.14, 0, 0.34], [0, 0.1, 0.58], [0.13, -0.04, 0.44], [0.02, -0.14, 0.26]]) {
        part(cap, 0.1, h, 0.1, x, h / 2, z);
        part(stalk, 0.06, 0.1, 0.06, x, h + 0.05, z);
      }
    } else {
      const [h, w, stemW] = { shiitake: [0.2, 0.46, 0.14], mushroom: [0.16, 0.34, 0.16], beniten: [0.36, 0.46, 0.12], matsutake: [0.44, 0.32, 0.18] }[kind];
      one(0, 0, h, w, stemW);
      if (kind === 'beniten') for (const [x, z] of [[-0.14, -0.1], [0.12, 0.12], [0.1, -0.13], [-0.1, 0.13], [0, 0]]) part('#ffffff', 0.07, 0.04, 0.07, x, h + (x ? 0.29 : 0.47) * w, z);
    }
    return g;
  }

  // 手に持つ槍。魚や貝をねらっている間だけ出す
  const spear = new T.Group();
  for (const [color, w, h, d, z] of [['#9a6b3a', 0.025, 0.025, 0.8, 0], ['#d9dde6', 0.05, 0.02, 0.16, -0.47]]) {
    const p = new T.Mesh(box, paint(color));
    p.scale.set(w, h, d);
    p.position.z = z;
    spear.add(p);
  }
  spear.visible = false;
  camera.add(spear);
  scene.add(camera);

  // 空気にふれているブロックだけを並べる
  function rebuild() {
    const count = M.BLOCKS.map(() => 0);
    herd.clear();
    // 生きもののいるマスは、すき間があるので空気と同じにあつかう
    const see = (x, y, z) => { const v = M.get(world, x, y, z); return !v || isShape(M.BLOCKS[v]); };
    const m = new T.Matrix4();
    for (let x = 0; x < M.W; x++) {
      for (let y = 0; y < M.H; y++) {
        for (let z = 0; z < M.D; z++) {
          const v = M.get(world, x, y, z);
          if (!v) continue;
          if (isShape(M.BLOCKS[v])) {
            const b = M.BLOCKS[v];
            const g = (b.mush ? mushShape : b.fruit ? fruitShape : b.fish ? seafood : b.crop ? crop : animal)(b);
            g.position.set(x + 0.5, y, z + 0.5);
            g.rotation.y = (x * 7 + z * 3) % 8 * Math.PI / 4;
            herd.add(g);
            continue;
          }
          const open = see(x + 1, y, z) || see(x - 1, y, z) || see(x, y + 1, z)
            || see(x, y - 1, z) || see(x, y, z + 1) || see(x, y, z - 1);
          if (!open || count[v] >= 12000) continue;
          meshes[v].setMatrixAt(count[v]++, m.makeTranslation(x + 0.5, y + 0.5, z + 0.5));
        }
      }
    }
    meshes.forEach((mesh, v) => {
      if (!mesh) return;
      mesh.count = count[v];
      mesh.instanceMatrix.needsUpdate = true;
    });
  }

  // ねらっているブロックのわく
  const outline = new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1.01, 1.01, 1.01)), new T.LineBasicMaterial({ color: 0xffffff }));
  scene.add(outline);

  // 画面の一番上の、宝石の硬さの順（左ほどやわらかい）
  const order = list => list.sort((a, b) => a.time - b.time).map(b => `<span>${b.name}</span>`).join(' ＜ ');
  const ORDERS = {
    gem: '宝石: ' + order(M.BLOCKS.filter(b => b && b.price > 1 && !b.tool)),
    tree: '木: ' + order(M.BLOCKS.filter(b => b && b.tool === 'axe'))
      + '<br>キノコ: ' + order(M.BLOCKS.filter(b => b && b.tool === 'mush')),
    ranch: '牧場: ' + order(M.BLOCKS.filter(b => b && b.tool === 'ranch')),
    farm: '畑: ' + order(M.BLOCKS.filter(b => b && b.tool === 'farm'))
      + '<br>畑の果物: ' + order(M.BLOCKS.filter(b => b && b.field)),
    orchard: '果樹: ' + order(M.BLOCKS.filter(b => b && b.fruit && !b.field)),
    pond: '池: ' + order(M.BLOCKS.filter(b => b && b.tool === 'spear')),
  };
  // いる場所の順番だけを出す（地下は宝石、牧場は生きもの、畑は野菜、池は魚と貝、果樹園は果物、ほかの地上は木）
  let place = '';
  function showOrder() {
    const { x2, z1, z2 } = M.RANCH;
    const inRanch = body.x >= Math.floor(M.RANCH.gate.x) && body.x < x2 + 1 && body.z >= z1 && body.z < z2 + 1;
    const farm = M.FARM;
    const inFarm = body.x >= farm.x1 && body.x < Math.floor(farm.gate.x) + 1 && body.z >= farm.z1 && body.z < farm.z2 + 1;
    const pond = M.POND;
    const inPond = body.x >= pond.x1 && body.x < pond.x2 + 1 && body.z >= pond.z1 && body.z < Math.floor(pond.gate.z) + 1;
    const yard = M.ORCHARD;
    const inOrchard = body.x >= yard.x1 && body.x < yard.x2 + 1 && body.z >= yard.z1 - 2;
    const next = body.y < M.GROUND - 0.5 ? 'gem' : inRanch ? 'ranch' : inFarm ? 'farm' : inPond ? 'pond' : inOrchard ? 'orchard' : 'tree';
    if (next === place) return;
    place = next;
    $('order').innerHTML = ORDERS[place];
  }

  function say(text) {
    $('message').textContent = text;
  }

  function hud() {
    const count = M.bagCount(state);
    const size = M.BAGS[state.pack].size;
    $('money').textContent = `💰${state.money.toLocaleString('ja-JP')}円`;
    $('pick').textContent = `${M.PICKS[state.pick].name}・${M.AXES[state.axe].name}・${M.SPEARS[state.spear].name}\n検定 ${[M.RANKS[state.rank], M.FARM_RANKS[state.farm], M.FRUIT_RANKS[state.fruit], M.MUSH_RANKS[state.mush]].map(r => r.name.replace('検定', '')).join('・')}`;
    $('bag').textContent = `バックパック ${count}/${size}${count >= size ? ' いっぱい！' : ''}（${M.bagValue(state).toLocaleString('ja-JP')}円ぶん）`;
  }

  // ---- お店 ----

  function openShop() {
    shopOpen = true;
    digging = false;
    for (const k in keys) keys[k] = false;
    if (document.exitPointerLock) document.exitPointerLock();
    Object.assign(body, M.SPAWN, { vy: 0 });
    yaw = Math.PI;
    pitch = 0;
    disarmReset();
    for (const b of document.querySelectorAll('#shop .times button')) b.classList.toggle('on', b.dataset.time === time);
    renderShop();
    $('shop').hidden = false;
  }

  const yen = n => `${n.toLocaleString('ja-JP')}円`;

  // 買うボタン。お金が足りないときは、あといくらかを出す
  function buyButton(id, next) {
    const b = $(id);
    const short = next ? next.cost - state.money : 0;
    b.hidden = !next;
    b.disabled = short > 0;
    if (next) b.textContent = short > 0 ? `${yen(next.cost)}（あと${yen(short)}）` : `${yen(next.cost)}で買う`;
  }

  function renderShop() {
    const items = Object.entries(state.bag).map(([key, n]) => {
      const b = M.BLOCKS[M.ID[key]];
      const color = COLORS[key][1] || COLORS[key][0];
      return `<li><i style="background:${color}"></i>${b.name} ×${n}<b>${yen(b.price * n)}</b></li>`;
    });
    $('items').innerHTML = items.join('') || '<li class="empty">バックパックは空です</li>';
    $('sell').disabled = !items.length;
    $('sell').textContent = items.length ? `ぜんぶ売る ＋${yen(M.bagValue(state))}` : '売るものがありません';

    const pick = M.PICKS[state.pick];
    const nextPick = M.PICKS[state.pick + 1];
    const unlock = M.BLOCKS.filter(b => b && !b.tool && b.level === state.pick + 1).map(b => b.name).join('・');
    $('pickinfo').innerHTML = nextPick
      ? `⛏️ ${pick.name} →<br><b>${nextPick.name}</b><br>掘るはやさ ${(nextPick.power / pick.power).toFixed(1)}倍`
        + (unlock ? `<br>掘れるようになる: ${unlock}` : '')
      : `⛏️ <b>${pick.name}</b><br>最強です！`;
    buyButton('upgrade', nextPick);

    const axe = M.AXES[state.axe];
    const nextAxe = M.AXES[state.axe + 1];
    const woods = M.BLOCKS.filter(b => b && b.tool === 'axe' && b.level === state.axe + 1).map(b => b.name).join('・');
    $('axeinfo').innerHTML = nextAxe
      ? `🪓 ${axe.name} →<br><b>${nextAxe.name}</b><br>切るはやさ ${(nextAxe.power / axe.power).toFixed(1)}倍`
        + (woods ? `<br>切れるようになる: ${woods}` : '')
      : `🪓 <b>${axe.name}</b><br>最強です！`;
    buyButton('upaxe', nextAxe);

    const sp = M.SPEARS[state.spear];
    const nextSpear = M.SPEARS[state.spear + 1];
    const catches = M.BLOCKS.filter(b => b && b.tool === 'spear' && b.level === state.spear + 1).map(b => b.name).join('・');
    $('spearinfo').innerHTML = nextSpear
      ? `🔱 ${sp.name} →<br><b>${nextSpear.name}</b><br>捕るはやさ ${(nextSpear.power / sp.power).toFixed(1)}倍`
        + (catches ? `<br>捕れるようになる: ${catches}` : '')
      : `🔱 <b>${sp.name}</b><br>最強です！`;
    buyButton('upspear', nextSpear);

    const rank = M.RANKS[state.rank];
    const nextRank = M.RANKS[state.rank + 1];
    const newMeat = M.BLOCKS.find(b => b && b.tool === 'ranch' && b.level === state.rank + 1);
    $('rankinfo').innerHTML = nextRank
      ? `📜 ${rank.name} →<br><b>${nextRank.name}</b><br>つかまえられるようになる: ${newMeat.name}`
      : `📜 <b>${rank.name}</b><br>最高の級です！`;
    buyButton('exam', nextRank);
    if (nextRank && !$('exam').disabled) $('exam').textContent = `${yen(nextRank.cost)}で受検する`;

    const farm = M.FARM_RANKS[state.farm];
    const nextFarm = M.FARM_RANKS[state.farm + 1];
    const newVeg = M.BLOCKS.find(b => b && b.tool === 'farm' && b.level === state.farm + 1);
    $('farminfo').innerHTML = nextFarm
      ? `🌱 ${farm.name} →<br><b>${nextFarm.name}</b><br>とれるようになる: ${newVeg.name}`
      : `🌱 <b>${farm.name}</b><br>最高の級です！`;
    buyButton('farmexam', nextFarm);
    if (nextFarm && !$('farmexam').disabled) $('farmexam').textContent = `${yen(nextFarm.cost)}で受検する`;

    const fr = M.FRUIT_RANKS[state.fruit];
    const nextFr = M.FRUIT_RANKS[state.fruit + 1];
    const newFruit = M.BLOCKS.filter(b => b && b.fruit && b.level === state.fruit + 1).map(b => b.name).join('・');
    $('fruitinfo').innerHTML = nextFr
      ? `🍒 ${fr.name} →<br><b>${nextFr.name}</b><br>とれるようになる: ${newFruit}`
      : `🍒 <b>${fr.name}</b><br>最高の級です！`;
    buyButton('fruitexam', nextFr);
    if (nextFr && !$('fruitexam').disabled) $('fruitexam').textContent = `${yen(nextFr.cost)}で受検する`;

    const mr = M.MUSH_RANKS[state.mush];
    const nextMr = M.MUSH_RANKS[state.mush + 1];
    const newMush = M.BLOCKS.find(b => b && b.mush && b.level === state.mush + 1);
    $('mushinfo').innerHTML = nextMr
      ? `🍄 ${mr.name} →<br><b>${nextMr.name}</b><br>とれるようになる: ${newMush.name}`
      : `🍄 <b>${mr.name}</b><br>最高の級です！`;
    buyButton('mushexam', nextMr);
    if (nextMr && !$('mushexam').disabled) $('mushexam').textContent = `${yen(nextMr.cost)}で受検する`;

    const bag = M.BAGS[state.pack];
    const nextBag = M.BAGS[state.pack + 1];
    $('baginfo').innerHTML = nextBag
      ? `🎒 ${bag.name} →<br><b>${nextBag.name}</b><br>入る数 ${bag.size}個 → ${nextBag.size}個`
      : `🎒 <b>${bag.name}</b>（${bag.size}個）<br>最大です！`;
    buyButton('upbag', nextBag);

    $('now').textContent = yen(state.money);
    hud();
  }

  $('sell').onclick = () => {
    const got = M.sell(state);
    window.TKSound?.play('coin');
    say(`${got.toLocaleString('ja-JP')}円で売れた！`);
    save();
    renderShop();
  };
  $('upgrade').onclick = () => {
    if (!M.upgrade(state)) return;
    window.TKSound?.play('levelup');
    say(`${M.PICKS[state.pick].name}になった！`);
    save();
    renderShop();
  };
  $('upaxe').onclick = () => {
    if (!M.upgradeAxe(state)) return;
    window.TKSound?.play('levelup');
    say(`${M.AXES[state.axe].name}になった！`);
    save();
    renderShop();
  };
  $('upspear').onclick = () => {
    if (!M.upgradeSpear(state)) return;
    window.TKSound?.play('levelup');
    say(`${M.SPEARS[state.spear].name}になった！`);
    save();
    renderShop();
  };
  $('exam').onclick = () => {
    if (!M.takeExam(state)) return;
    window.TKSound?.play('levelup');
    say(`${M.RANKS[state.rank].name}に合格！`);
    save();
    renderShop();
  };
  $('farmexam').onclick = () => {
    if (!M.takeFarmExam(state)) return;
    window.TKSound?.play('levelup');
    say(`${M.FARM_RANKS[state.farm].name}に合格！`);
    save();
    renderShop();
  };
  $('fruitexam').onclick = () => {
    if (!M.takeFruitExam(state)) return;
    window.TKSound?.play('levelup');
    say(`${M.FRUIT_RANKS[state.fruit].name}に合格！`);
    save();
    renderShop();
  };
  $('mushexam').onclick = () => {
    if (!M.takeMushExam(state)) return;
    window.TKSound?.play('levelup');
    say(`${M.MUSH_RANKS[state.mush].name}に合格！`);
    save();
    renderShop();
  };
  $('upbag').onclick = () => {
    if (!M.upgradeBag(state)) return;
    window.TKSound?.play('levelup');
    say(`${M.BAGS[state.pack].name}に進化した！`);
    save();
    renderShop();
  };
  $('close').onclick = () => { shopOpen = false; $('shop').hidden = true; };
  // 朝・昼・夕方・夜。えらぶと、その時間の新しい洞窟になる
  function enter(key) {
    time = key;
    sky.set(SKY[key]);
    world = M.generate(Math.random, time);
    rebuild();
    Object.assign(body, M.SPAWN, { vy: 0 });
    yaw = 0;
    pitch = 0;
    progress = 0;
    target = null;
    $('start').hidden = true;
    $('close').onclick();
    say(`${M.TIMES[key].name}の洞窟ができた！ 階段をおりて、宝石を掘ろう`);
  }
  for (const box of document.querySelectorAll('.times')) {
    for (const [key, t] of Object.entries(M.TIMES)) {
      const b = document.createElement('button');
      b.type = 'button';
      b.dataset.time = key;
      b.innerHTML = `<b>${t.icon} ${t.name}</b><small>${t.text}</small>`;
      b.onclick = () => enter(key);
      box.appendChild(b);
    }
  }
  $('toshop').onclick = openShop;
  function goRanch() {
    if (shopOpen) return;
    Object.assign(body, M.RANCH.gate, { vy: 0 });
    yaw = -Math.PI / 2;
    pitch = -0.2;
    say('牧場についた！');
  }
  $('toranch').onclick = goRanch;

  function goFarm() {
    if (shopOpen) return;
    Object.assign(body, M.FARM.gate, { vy: 0 });
    yaw = Math.PI / 2;
    pitch = -0.2;
    say('畑についた！');
  }
  $('tofarm').onclick = goFarm;

  function goPond() {
    if (shopOpen) return;
    Object.assign(body, M.POND.gate, { vy: 0 });
    yaw = 0;
    pitch = -0.35;
    say('池についた！');
  }
  $('topond').onclick = goPond;

  function goOrchard() {
    if (shopOpen) return;
    Object.assign(body, M.ORCHARD.gate, { vy: 0 });
    yaw = Math.PI;
    pitch = 0;
    say('果樹園についた！');
  }
  $('toorchard').onclick = goOrchard;

  // お店のワープ（スマホ用）。お店をとじてから、行き先のボタンと同じ移動をする
  for (const b of document.querySelectorAll('#warp button')) {
    b.onclick = () => { $('close').onclick(); $(b.dataset.to).onclick(); };
  }

  // つかまえた生きものや、とった野菜は、30秒で同じ場所にもどる（体と重なるときは、もう少し待つ）
  function comeBack(cave, x, y, z, id) {
    setTimeout(() => {
      if (world !== cave || M.get(world, x, y, z)) return;
      M.set(world, x, y, z, id);
      if (M.blocked(world, body)) { M.set(world, x, y, z, 0); comeBack(cave, x, y, z, id); return; }
      rebuild();
    }, 30000);
  }

  // リセット。まちがえて消さないように、2回押す
  let armed = false;
  function disarmReset() {
    armed = false;
    $('reset').textContent = 'さいしょからやり直す';
  }
  $('reset').onclick = () => {
    if (!armed) {
      armed = true;
      $('reset').textContent = '本当に消す？ もう一度押す';
      return;
    }
    Object.assign(state, M.fresh());
    save();
    disarmReset();
    enter(time);
    hud();
    say('さいしょからスタート！');
  };

  // ---- 操作 ----

  const look = (dx, dy, speed) => {
    yaw -= dx * speed;
    pitch = Math.max(-1.5, Math.min(1.5, pitch - dy * speed));
  };

  window.addEventListener('keydown', e => {
    if (e.code === 'KeyR') { goRanch(); return; }
    if (e.code === 'KeyF') { goFarm(); return; }
    if (e.code === 'KeyG') { goPond(); return; }
    if (e.code === 'KeyH') { goOrchard(); return; }
    if (e.code === 'KeyE') { if (!$('start').hidden) return; if (shopOpen) $('close').onclick(); else openShop(); return; }
    // 前に押したボタン（牧場へ など）が、Enterでもう一度押されないようにする
    if ((e.code === 'Enter' || e.code === 'NumpadEnter') && !shopOpen) e.preventDefault();
    keys[e.code] = true;
    if (['Space', 'Slash', 'IntlRo'].includes(e.code) || e.code.startsWith('Arrow')) e.preventDefault();
  });
  window.addEventListener('keyup', e => {
    if (e.code === 'Space' && !shopOpen) e.preventDefault();
    keys[e.code] = false;
  });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; digging = false; });

  // マウス: クリックで視点を固定。固定できないときは、ドラッグで見回す
  const view = $('view');
  let drag = null;
  view.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') {
      if (e.button !== 0) return;
      digging = true;
      if (document.pointerLockElement !== view && view.requestPointerLock) view.requestPointerLock();
    }
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  window.addEventListener('pointermove', e => {
    if (document.pointerLockElement === view) { look(e.movementX, e.movementY, 0.0025); return; }
    if (!drag || drag.id !== e.pointerId) return;
    look(e.clientX - drag.x, e.clientY - drag.y, 0.006);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  for (const type of ['pointerup', 'pointercancel']) {
    window.addEventListener(type, e => {
      if (drag && drag.id === e.pointerId) drag = null;
      if (e.pointerType === 'mouse') digging = false;
    });
  }

  // 画面のボタン（スマホ用）。押している間だけ
  function hold(id, on, off) {
    const b = $(id);
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture?.(e.pointerId); on(); });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(type, off);
  }
  for (const [id, code] of [['up', 'KeyW'], ['left', 'KeyA'], ['down', 'KeyS'], ['right', 'KeyD'], ['jump', 'Slash']]) {
    hold(id, () => { keys[code] = true; }, () => { keys[code] = false; });
  }
  hold('dig', () => { digging = true; }, () => { digging = false; });

  // ---- 毎コマ ----

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);

  let knock = 0;
  function step(dt) {
    const forward = (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0);
    const side = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
    // 右シフトの隣の「ろ」を押している間はダッシュ
    const speed = (keys.IntlRo ? 8 : 4.5) / (Math.hypot(forward, side) || 1);
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    M.move(world, body, (-sin * forward + cos * side) * speed, (-cos * forward - sin * side) * speed, keys.Slash, dt);

    const eye = { x: body.x, y: body.y + EYE, z: body.z };
    const dir = { x: -sin * Math.cos(pitch), y: Math.sin(pitch), z: -cos * Math.cos(pitch) };
    const hit = M.raycast(world, eye, dir);
    if (!hit || !target || hit.x !== target.x || hit.y !== target.y || hit.z !== target.z) progress = 0;
    target = hit;

    let label = '';
    if (hit) {
      const block = M.BLOCKS[hit.id];
      label = block.name;
      if (hit.id === M.ID.wood) {
        if (digging) openShop();
      } else if (!M.canDig(state, hit.id)) {
        label += block.level >= M.toolsFor(hit.id).length ? '（こわせない）' : `（${M.toolsFor(hit.id)[block.level].name}から）`;
        if (digging && (knock -= dt) <= 0) { knock = 0.5; window.TKSound?.play('miss'); }
      } else if (!M.hasRoom(state, hit.id)) {
        label += '（バックパックがいっぱい）';
        if (digging && (knock -= dt) <= 0) { knock = 0.5; window.TKSound?.play('miss'); say('バックパックがいっぱい！ 店で売ろう'); }
      } else if (digging) {
        progress += dt / M.digTime(state, hit.id);
        if ((knock -= dt) <= 0) { knock = 0.22; window.TKSound?.play('hit'); }
        if (progress >= 1) {
          M.set(world, hit.x, hit.y, hit.z, 0);
          M.collect(state, hit.id);
          if (isShape(block)) comeBack(world, hit.x, hit.y, hit.z, hit.id);
          if (block.price > 1) { window.TKSound?.play('coin'); say(`${block.name}を手に入れた！`); }
          progress = 0;
          target = null;
          save();
          rebuild();
          hud();
        }
      }
    }
    $('target').textContent = label;
    $('bar').style.width = `${Math.min(1, progress) * 100}%`;
    outline.visible = !!hit;
    if (hit) outline.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);

    showOrder();
    spear.visible = !!hit && !!M.BLOCKS[hit.id].fish;
    // 長押し中は、突く動きをする
    spear.position.set(0.22, -0.2, -0.6 - (digging ? Math.abs(Math.sin(performance.now() / 90)) * 0.25 : 0));
    camera.position.set(eye.x, eye.y, eye.z);
    camera.rotation.set(pitch, yaw, 0);
    lamp.position.copy(camera.position);
    // 深くなるほど暗い
    const depth = Math.max(0, Math.min(1, (M.GROUND - body.y) / 7));
    scene.background.copy(sky).lerp(dark, depth);
    scene.fog.color.copy(scene.background);
    ambient.intensity = 0.8 - depth * 0.52;
    sun.intensity = 0.5 - depth * 0.35;
    $('depth').textContent = `${M.TIMES[time].icon}${M.TIMES[time].name}・` + (body.y >= M.GROUND - 0.5 ? '地上' : `地下${Math.ceil(M.GROUND - body.y)}m`);
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!shopOpen) step(dt);
    else { camera.position.set(body.x, body.y + EYE, body.z); camera.rotation.set(pitch, yaw, 0); }
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  resize();
  rebuild();
  hud();
  showOrder();
  requestAnimationFrame(frame);
})();
