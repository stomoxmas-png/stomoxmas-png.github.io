(function () {
  const M = window.Mine;
  const $ = id => document.getElementById(id);
  const STORE = 'tkmine-save';
  const EYE = 1.5;

  if (!window.THREE) {
    $('notice').textContent = '3Dの部品を読みこめませんでした。インターネットにつないで、開き直してください。';
    $('notice').hidden = false;
    return;
  }
  const T = window.THREE;

  const state = M.fresh();
  try { Object.assign(state, JSON.parse(localStorage.getItem(STORE))); } catch (e) { /* 保存がなくても遊べる */ }
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) { /* 保存できなくても遊べる */ } };

  let world = M.generate();
  const body = { ...M.SPAWN, vy: 0, ground: false };
  let yaw = 0;
  let pitch = 0;
  const keys = {};
  let digging = false;
  let progress = 0;
  let target = null;
  let shopOpen = false;

  const renderer = new T.WebGLRenderer({ canvas: $('view') });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(75, 1, 0.1, 80);
  camera.rotation.order = 'YXZ';
  const sky = new T.Color(0x8fd0ff);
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
    grass: ['#5da844', '#7a5230'], stone: ['#8b8b92'], coal: ['#8b8b92', '#1d1d22'], quartz: ['#8b8b92', '#f4f4ff'],
    amethyst: ['#8b8b92', '#b45cf0'], sapphire: ['#8b8b92', '#2f7bff'], emerald: ['#8b8b92', '#23d468'],
    ruby: ['#8b8b92', '#ff3355'], diamond: ['#8b8b92', '#7ff4ff'],
    iron: ['#8b8b92', '#d8b59a'], copper: ['#8b8b92', '#d9732e'], silver: ['#8b8b92', '#dfe6ee'],
    gold: ['#8b8b92', '#ffd21f'], platinum: ['#8b8b92', '#b9f0e0'], rainbow: ['#8b8b92', '#ffffff'], bedrock: ['#3b3b44'], wood: ['#a8743c', '#d9a864'],
  };
  function texture(key) {
    const c = document.createElement('canvas');
    c.width = c.height = 16;
    const g = c.getContext('2d');
    const [base, extra] = COLORS[key];
    for (let x = 0; x < 16; x++) {
      for (let y = 0; y < 16; y++) {
        g.fillStyle = key === 'grass' && y > 3 ? extra : base;
        g.fillRect(x, y, 1, 1);
        g.fillStyle = `rgba(0,0,0,${Math.random() * 0.22})`;
        g.fillRect(x, y, 1, 1);
      }
    }
    if (extra && key !== 'grass') {
      g.fillStyle = extra;
      if (key === 'wood') for (let y = 3; y < 16; y += 5) g.fillRect(0, y, 16, 1);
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
  const meshes = M.BLOCKS.map(b => {
    if (!b) return null;
    const map = texture(b.key);
    // 宝石は、暗いところでも少し光る
    const glow = b.price > 5;
    const material = new T.MeshLambertMaterial({ map, emissive: glow ? 0xffffff : 0x000000, emissiveMap: glow ? map : null, emissiveIntensity: glow ? 0.25 : 0 });
    const mesh = new T.InstancedMesh(box, material, 6000);
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  });

  // 空気にふれているブロックだけを並べる
  function rebuild() {
    const count = M.BLOCKS.map(() => 0);
    const m = new T.Matrix4();
    for (let x = 0; x < M.W; x++) {
      for (let y = 0; y < M.H; y++) {
        for (let z = 0; z < M.D; z++) {
          const v = M.get(world, x, y, z);
          if (!v) continue;
          const open = !M.get(world, x + 1, y, z) || !M.get(world, x - 1, y, z) || !M.get(world, x, y + 1, z)
            || !M.get(world, x, y - 1, z) || !M.get(world, x, y, z + 1) || !M.get(world, x, y, z - 1);
          if (!open || count[v] >= 6000) continue;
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

  function say(text) {
    $('message').textContent = text;
  }

  function hud() {
    const count = M.bagCount(state);
    const size = M.BAGS[state.pack].size;
    $('money').textContent = `💰${state.money.toLocaleString('ja-JP')}円`;
    $('pick').textContent = M.PICKS[state.pick].name;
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
    renderShop();
    $('shop').hidden = false;
  }

  function renderShop() {
    const items = Object.entries(state.bag).map(([key, n]) => {
      const b = M.BLOCKS[M.ID[key]];
      return `${b.name} ×${n} = ${(b.price * n).toLocaleString('ja-JP')}円`;
    });
    $('items').textContent = items.length ? items.join('\n') : 'バックパックは空です';
    $('sell').disabled = !items.length;
    const next = M.PICKS[state.pick + 1];
    $('upgrade').textContent = next ? `${next.name}にする（${next.cost.toLocaleString('ja-JP')}円）` : 'ツルハシは最強です';
    $('upgrade').disabled = !next || state.money < next.cost;
    const bag = M.BAGS[state.pack + 1];
    $('upbag').textContent = bag ? `バックパック進化: ${bag.name}・${bag.size}個（${bag.cost.toLocaleString('ja-JP')}円）` : 'バックパックは最大です';
    $('upbag').disabled = !bag || state.money < bag.cost;
    $('now').textContent = `所持金 ${state.money.toLocaleString('ja-JP')}円／今は${M.PICKS[state.pick].name}・${M.BAGS[state.pack].name}（${M.BAGS[state.pack].size}個）`;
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
  $('upbag').onclick = () => {
    if (!M.upgradeBag(state)) return;
    window.TKSound?.play('levelup');
    say(`${M.BAGS[state.pack].name}に進化した！`);
    save();
    renderShop();
  };
  $('close').onclick = () => { shopOpen = false; $('shop').hidden = true; };
  $('newcave').onclick = () => {
    world = M.generate();
    rebuild();
    say('新しい洞窟ができた！');
    $('close').onclick();
  };
  $('toshop').onclick = openShop;

  // ---- 操作 ----

  const look = (dx, dy, speed) => {
    yaw -= dx * speed;
    pitch = Math.max(-1.5, Math.min(1.5, pitch - dy * speed));
  };

  window.addEventListener('keydown', e => {
    if (e.code === 'KeyE') { if (shopOpen) $('close').onclick(); else openShop(); return; }
    keys[e.code] = true;
    if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
  });
  window.addEventListener('keyup', e => { keys[e.code] = false; });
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
  for (const [id, code] of [['up', 'KeyW'], ['left', 'KeyA'], ['down', 'KeyS'], ['right', 'KeyD'], ['jump', 'Space']]) {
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
    const speed = 4.5 / (Math.hypot(forward, side) || 1);
    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    M.move(world, body, (-sin * forward + cos * side) * speed, (-cos * forward - sin * side) * speed, keys.Space, dt);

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
        label += block.level > M.PICKS.length ? '（こわせない）' : `（${M.PICKS[block.level].name}から）`;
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

    camera.position.set(eye.x, eye.y, eye.z);
    camera.rotation.set(pitch, yaw, 0);
    lamp.position.copy(camera.position);
    // 深くなるほど暗い
    const depth = Math.max(0, Math.min(1, (M.GROUND - body.y) / 7));
    scene.background.copy(sky).lerp(dark, depth);
    scene.fog.color.copy(scene.background);
    ambient.intensity = 0.8 - depth * 0.52;
    sun.intensity = 0.5 - depth * 0.35;
    $('depth').textContent = body.y >= M.GROUND - 0.5 ? '地上' : `地下${Math.ceil(M.GROUND - body.y)}m`;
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
  say('階段をおりて、宝石を掘ろう');
  requestAnimationFrame(frame);
})();
