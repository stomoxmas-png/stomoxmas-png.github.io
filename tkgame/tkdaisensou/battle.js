'use strict';

// 戦闘画面のロジックと描画。
// main.js の CHARS / STAGES / charSvg / show / levelOf / statsAt を使う（呼ばれたときに参照する）。

// ===== 戦闘の数値（あとから変えやすいように定数化） =====
const BATTLE = {
  playerStartX: 1090,     // 自分の出発位置（盤面の横位置 px。右端）
  baseX: 80,              // 敵拠点の位置（左端）
  baseHp: 35,             // 敵拠点の体力（合計これだけダメージを与えたら勝ち）
  body: 50,               // 体がぶつかる距離
  rangePx: [0, 140, 280, 420], // 射程の段階の境目。段階 n は rangePx[n-1]〜rangePx[n]
  playerSpeed: 70,        // 自分の移動速度 px/秒
  maxEnemies: 6,          // 同時に出る敵の最大数
  firstSpawn: 1.5,        // 最初の敵が出るまでの秒数
  spawnOrder: ['near', 'near', 'far'], // 敵の出る順番（くり返し）
  summonLimit: 5,         // 剣・盾・弓をそれぞれ1回の戦闘で出せる数（合計15体）
  summonCooldown: 2.5,    // 1体出したあと、次に出せるまでの待ち時間（秒）
  enemyMaxX: 1090,        // 敵が右へ進める端（味方が全員いなくなっても画面の外へ出ない）
  lanes: 4,               // すり抜けて重なったとき見やすいよう、ユニットを縦に何段ずらすか
  laneStep: 7,            // 1段ぶんずらす px
};
// 数字キーは「出すキャラを選ぶ」だけ。実際に出すのはスペースキー（またはボタンのクリック）
// 4 は大剣士（進化で使えるようにしたときだけ）
const SELECT_KEYS = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3 };
const ENEMY_TYPES = {
  // speed は進む速さ（px/秒）
  // 敵のステータスは、味方と同じ数字: 近い敵＝剣士（レベル1）、遠い敵＝弓使い（レベル1）。移動の速さも味方と同じ
  near: { range: 1, hp: 3, atk: 5, interval: 0.8, speed: BATTLE.playerSpeed, color: '#ffb020' },
  far:  { range: 2, hp: 3, atk: 4, interval: 1.2, speed: BATTLE.playerSpeed, color: '#b57bff' },
  // 大剣士の敵: こちらが大剣士を解放したときだけ出てくる。ステータスは味方の大剣士（レベル1）と同じ。体が大きく、絵も同じ（鎧と大きな剣）
  great: { range: 1, hp: 7, atk: 7, interval: 1.2, speed: BATTLE.playerSpeed, size: 1.4, body: 70, color: '#ff5a3d' },
};

// 敵の出る順番。こちらが大剣士を解放していると、4体に1体、大剣士の敵が出てくる
function enemyOrder() {
  return isUnlocked('great') ? [...BATTLE.spawnOrder, 'great'] : BATTLE.spawnOrder;
}

const bq = (id) => document.getElementById(id);
let B = null; // 戦闘の状態（戦闘中だけ入っている）

// ===== 絵（画像は使わずコードで描く） =====
function enemySvg(type) {
  const c = ENEMY_TYPES[type].color;
  if (type === 'great') return greatSvg(c); // 味方の大剣士と同じ絵（main.js）
  let art;
  if (type === 'near') {
    art = `
      <path d="M24 112 C24 72 44 58 60 58 C76 58 96 72 96 112 C96 136 80 146 60 146 C40 146 24 136 24 112Z"
            fill="#0b1026" stroke="${c}" stroke-width="5" stroke-linejoin="round"/>
      <polyline points="36,64 30,36 52,58" fill="none" stroke="${c}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>
      <polyline points="84,64 90,36 68,58" fill="none" stroke="${c}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>
      <circle cx="64" cy="96" r="6" fill="#fff"/>
      <circle cx="82" cy="96" r="6" fill="#fff"/>
      <polyline points="62,120 72,128 82,120" fill="none" stroke="#fff" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>`;
  } else {
    art = `
      <path d="M56 40 C80 40 86 70 86 100 L96 146 L16 146 L26 100 C26 70 32 40 56 40Z"
            fill="#0b1026" stroke="${c}" stroke-width="5" stroke-linejoin="round"/>
      <line x1="62" y1="82" x2="72" y2="82" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
      <line x1="78" y1="82" x2="86" y2="82" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
      <line x1="106" y1="64" x2="106" y2="146" stroke="${c}" stroke-width="5" stroke-linecap="round"/>
      <circle cx="106" cy="54" r="10" fill="${c}"/>
      <line x1="84" y1="104" x2="100" y2="92" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`;
  }
  return `<svg viewBox="0 0 120 160" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${art}</svg>`;
}

function baseSvg() {
  const c = '#ff5a5a';
  return `<svg viewBox="0 0 120 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <path d="M28 196 V92 H14 V56 H34 V72 H50 V56 H70 V72 H86 V56 H106 V92 H92 V196 Z"
          fill="#0b1026" stroke="${c}" stroke-width="5" stroke-linejoin="round"/>
    <rect x="50" y="112" width="20" height="40" rx="10" fill="${c}" opacity=".85"/>
    <line x1="60" y1="44" x2="60" y2="56" stroke="${c}" stroke-width="5"/>
    <circle cx="60" cy="30" r="14" fill="${c}"/>
  </svg>`;
}

// ===== ユニット（自分・敵・拠点）の部品 =====
function makeUnit(cls, svg, color, half, size = 1) {
  const el = document.createElement('div');
  el.className = `unit ${cls}`;
  el.style.setProperty('--c', color);
  el.innerHTML = `<div class="hp"><i></i></div><div class="sprite">${svg}</div>`;
  el._bar = el.querySelector('.hp i');
  el._half = half;
  if (size !== 1 && !cls.includes('base')) { // 体の大きいキャラ（大剣士）
    el.style.width = `${90 * size}px`;
    el.style.height = `${120 * size}px`;
  }
  bq('units').appendChild(el);
  return el;
}

function pulse(el, cls, ms) {
  el.classList.add(cls);
  setTimeout(() => el.classList.remove(cls), ms);
}

function fxLine(x1, x2, color) {
  const el = document.createElement('div');
  el.className = 'fx-line';
  el.style.setProperty('--c', color);
  el.style.left = `${Math.min(x1, x2)}px`;
  el.style.width = `${Math.abs(x1 - x2)}px`;
  bq('units').appendChild(el);
  setTimeout(() => el.remove(), 260);
}

function floatDamage(x, amount, color) {
  const el = document.createElement('div');
  el.className = 'dmg';
  el.style.setProperty('--c', color);
  el.style.left = `${x - 14}px`;
  el.textContent = `-${amount}`;
  bq('units').appendChild(el);
  setTimeout(() => el.remove(), 720);
}

// ===== 戦闘の開始・終了 =====
function startBattle(stageKey) {
  stopBattle();
  if (document.activeElement) document.activeElement.blur();
  const st = STAGES[stageKey];
  B = {
    key: stageKey, st,
    over: false, raf: 0, last: performance.now(),
    spawnTimer: BATTLE.firstSpawn, spawnIdx: 0, spawned: 0, enemies: [],
    allies: [], allyId: 0,
    types: Object.keys(CHARS).filter((t) => isUnlocked(t)), // 出せるキャラ（進化で解放したものを含む）
    summoned: {}, // 出した数（倒れても戻らない）
    summonCd: 0,  // 共通の待ち時間（剣・盾・弓）
    typeCd: {},   // 専用の待ち時間があるキャラ（大剣士）のぶん
    sel: 'sword', // スペースキーで出すキャラ（枠がついているボタン）
    base: { x: BATTLE.baseX, hp: BATTLE.baseHp, maxHp: BATTLE.baseHp },
  };
  for (const t of B.types) { B.summoned[t] = 0; B.typeCd[t] = 0; }
  bq('units').innerHTML = '';
  bq('battle-result').hidden = true;
  bq('battle-stage').textContent = `STAGE ${st.no}　${st.name}`;
  bq('hud-player-name').textContent = '出せる数';
  B.base.el = makeUnit('base', baseSvg(), '#ff5a5a', 60);
  buildSummonBar();
  render();
  B.raf = requestAnimationFrame(tick);
}

function stopBattle() {
  if (!B) return;
  cancelAnimationFrame(B.raf);
  B = null;
  bq('units').innerHTML = '';
  bq('battle-result').hidden = true;
}

function endBattle(result) {
  if (B.over) return;
  B.over = true;
  const t = bq('result-text');
  t.textContent = result === 'win' ? '勝ち！' : '負け…';
  t.className = `result-text ${result}`;
  window.TKSound?.play(result === 'win' ? 'win' : 'lose');
  // 勝つとポイントがもらえる（負けたらポイントなし）
  let sub = '';
  if (result === 'win') {
    const r = awardPoints(WIN_POINTS);
    sub = `+${r.gained}pt`;
  }
  bq('result-sub').textContent = sub;
  bq('battle-result').hidden = false;
}

// ===== 出撃ボタン（下に並ぶ。大剣士を解放していれば4つ） =====
function limitOf(type) {
  return CHARS[type].limit ?? BATTLE.summonLimit; // 出せる数（大剣士は2体）
}

function buildSummonBar() {
  const bar = bq('summon-bar');
  bar.dataset.n = B.types.length;
  bar.innerHTML = B.types.map((type, i) => {
    const c = CHARS[type];
    return `
      <button class="summon-btn" data-summon="${type}" style="--c:${c.color}">
        <span class="s-cd"></span>
        <span class="s-art">${charSvg(type)}</span>
        <span class="s-text">
          <span class="s-name">${c.name} <small>Lv ${levelOf(type)}</small></span>
          <span class="s-left">のこり <b></b></span>
        </span>
        <kbd>${i + 1}</kbd>
      </button>`;
  }).join('');
  bar.querySelectorAll('[data-summon]').forEach((btn) => {
    btn.addEventListener('click', () => {
      btn.blur();
      B.sel = btn.dataset.summon;
      summon(btn.dataset.summon);
    });
  });
}

function remainingOf(type) {
  return limitOf(type) - B.summoned[type];
}
function remainingTotal() {
  return B.types.reduce((n, t) => n + remainingOf(t), 0);
}
function totalLimit() {
  return B.types.reduce((n, t) => n + limitOf(t), 0);
}
// いま待ち時間が残っている秒数（専用の待ち時間があるキャラはそれ、なければ共通）
function cooldownLeft(type) {
  return CHARS[type].cooldown ? B.typeCd[type] : B.summonCd;
}
function cooldownMax(type) {
  return CHARS[type].cooldown || BATTLE.summonCooldown;
}

// 味方を1体出す。出せない（終了・待ち時間・使い切り）ときは false
function summon(type) {
  if (!B || B.over || !B.types.includes(type) || cooldownLeft(type) > 0 || remainingOf(type) <= 0) return false;
  const ch = CHARS[type];
  const stats = statsAt(type, levelOf(type)); // 出すときのレベルで決まる
  const a = {
    id: B.allyId++, type, ch,
    x: BATTLE.playerStartX,
    atk: stats.atk, hp: stats.hp, maxHp: stats.hp,
    cd: 0,
    lane: B.allyId % BATTLE.lanes,
  };
  a.el = makeUnit('player', charSvg(type), ch.color, 45 * (ch.size || 1), ch.size || 1);
  B.allies.push(a);
  B.summoned[type]++;
  window.TKSound?.play('spawn');
  // 専用の待ち時間があるキャラ（大剣士）は、そのボタンだけ止まる。共通の待ち時間は動かさない
  if (ch.cooldown) B.typeCd[type] = ch.cooldown;
  else B.summonCd = BATTLE.summonCooldown;
  // 選んでいたキャラを使い切ったら、まだ出せる次のキャラに枠を移す
  if (remainingOf(B.sel) <= 0) {
    const next = B.types.find((t) => remainingOf(t) > 0);
    if (next) B.sel = next;
  }
  return true;
}

// 出すキャラの選択を移す（←→キー用）。dir は 1 か -1
function moveSel(dir) {
  const i = B.types.indexOf(B.sel);
  B.sel = B.types[(i + dir + B.types.length) % B.types.length];
}

// ===== 1フレームの更新 =====
function tick(now) {
  if (!B) return;
  const dt = Math.min((now - B.last) / 1000, 0.05); // タブを離れても飛ばないよう上限をつける
  B.last = now;
  if (!B.over) update(dt);
  render();
  if (B.over) return; // 終わったら止める（最後の1コマは描画済み）
  B.raf = requestAnimationFrame(tick);
}

// 体がぶつかる距離（体の大きいキャラは長い）
function bodyOf(unit) {
  const kind = unit.ch || unit.t; // 味方は ch、敵は t（種類の定義）
  return Math.max(BATTLE.body, (kind && kind.body) || 0);
}

// 味方 a の射程（段階の範囲）に、相手の位置が入っているか
function inReach(a, tx) {
  const [mn, mx] = a.ch.range;
  const d = Math.abs(a.x - tx);
  return d >= BATTLE.rangePx[mn - 1] && d <= BATTLE.rangePx[mx];
}

function kill(unit) {
  unit.el.classList.add('dead');
  const el = unit.el;
  setTimeout(() => el.remove(), 320);
}

function hurtEnemy(e, amount) {
  e.hp = Math.max(0, e.hp - amount);
  pulse(e.el, 'hit', 100);
  floatDamage(e.x, amount, e.t.color);
  if (e.hp <= 0) kill(e);
}

function hurtBase(amount) {
  const b = B.base;
  b.hp = Math.max(0, b.hp - amount);
  pulse(b.el, 'hit', 100);
  floatDamage(b.x, amount, '#ff5a5a');
}

function hurtAlly(a, amount) {
  a.hp = Math.max(0, a.hp - amount);
  pulse(a.el, 'hit', 100);
  floatDamage(a.x, amount, a.ch.color);
  if (a.hp <= 0) kill(a); // 体力が0になったら消える
}

function spawnEnemy() {
  const order = enemyOrder();
  const key = order[B.spawnIdx++ % order.length];
  const t = ENEMY_TYPES[key];
  const e = {
    key, t, hp: t.hp, maxHp: t.hp, atk: t.atk,
    x: BATTLE.baseX + 70,
    cd: t.interval * 0.5,
    lane: B.spawned % BATTLE.lanes,
  };
  e.el = makeUnit('enemy', enemySvg(key), t.color, 45 * (t.size || 1), t.size || 1);
  B.enemies.push(e);
  B.spawned++;
  window.TKSound?.play('spawn', 0.6);
}

function update(dt) {
  // --- 出撃の待ち時間 ---
  B.summonCd = Math.max(0, B.summonCd - dt);
  for (const t of B.types) B.typeCd[t] = Math.max(0, B.typeCd[t] - dt);

  // --- 敵を増やす（ステージごとの数だけ） ---
  B.spawnTimer -= dt;
  if (B.spawnTimer <= 0 && B.spawned < B.st.enemies && B.enemies.length < BATTLE.maxEnemies) {
    spawnEnemy(); // 敵どうしはすり抜けできるので、出る場所が空くのを待たない
    B.spawnTimer = B.st.spawn;
  }

  // --- 味方: 攻撃できる相手がいれば止まって攻撃、いなければ進む（味方どうしはすり抜けできる） ---
  // 攻撃を受けても止まらない。止まるのは、攻撃できる相手が射程に入ったときだけ。
  for (const a of B.allies) {
    if (a.hp <= 0) continue;
    a.cd = Math.max(0, a.cd - dt);
    let target = null;
    let best = Infinity;
    for (const e of B.enemies) {
      if (e.hp > 0 && inReach(a, e.x)) {
        const d = Math.abs(a.x - e.x);
        if (d < best) { best = d; target = e; }
      }
    }
    if (inReach(a, B.base.x)) {
      const d = Math.abs(a.x - B.base.x);
      if (d < best) { best = d; target = B.base; }
    }
    if (target) {
      if (a.cd <= 0) {
        a.cd = a.ch.interval;
        pulse(a.el, 'atk', 160);
        fxLine(a.x, target.x, a.ch.color);
        if (target === B.base) hurtBase(a.atk);
        else hurtEnemy(target, a.atk);
        window.TKSound?.play(target === B.base ? 'boom' : a.ch.range[0] > 1 ? 'shoot' : 'hit');
      }
    } else {
      // 攻撃できない敵が体にぶつかる距離にいる間は先に進めない（味方どうしは邪魔にならない）
      const blocked = B.enemies.some((e) => e.hp > 0 && Math.abs(a.x - e.x) < Math.max(bodyOf(a), bodyOf(e)))
        || a.x - B.base.x <= bodyOf(a);
      if (!blocked) a.x -= BATTLE.playerSpeed * dt;
    }
  }
  B.enemies = B.enemies.filter((e) => e.hp > 0);
  if (B.base.hp <= 0) { endBattle('win'); return; }

  // --- 敵: 味方が射程に入るまで進み、入ったら止まって一番近い味方を攻撃（敵どうしはすり抜けできる） ---
  // 攻撃を受けても止まらない。止まるのは、攻撃できる味方が射程に入ったときだけ。
  const alive = B.allies.filter((a) => a.hp > 0);
  for (const e of B.enemies) {
    e.cd = Math.max(0, e.cd - dt);
    let target = null;
    let best = Infinity;
    for (const a of alive) {
      const d = Math.abs(a.x - e.x);
      if (a.hp > 0 && d <= BATTLE.rangePx[e.t.range] && d < best) { best = d; target = a; }
    }
    if (target) {
      if (e.cd <= 0) {
        e.cd = e.t.interval;
        pulse(e.el, 'atk', 160);
        fxLine(e.x, target.x, e.t.color);
        hurtAlly(target, e.atk);
        window.TKSound?.play(e.t.range > 1 ? 'shoot' : 'hit');
      }
    } else {
      const blocked = alive.some((a) => a.x > e.x && a.x - e.x < Math.max(bodyOf(a), bodyOf(e)))
        || e.x >= BATTLE.enemyMaxX;
      if (!blocked) e.x = Math.min(BATTLE.enemyMaxX, e.x + e.t.speed * dt);
    }
  }
  B.allies = B.allies.filter((a) => a.hp > 0);

  // --- 負け: 出せる数を全部使って、全員倒れた ---
  if (remainingTotal() === 0 && B.allies.length === 0) endBattle('lose');
}

// ===== 描画 =====
function place(el, x, lane = 0) {
  el.style.transform = `translate(${x - el._half}px, ${-lane * BATTLE.laneStep}px)`;
}
function pct(hp, max) {
  return `${Math.max(0, (hp / max) * 100)}%`;
}

function render() {
  place(B.base.el, B.base.x);
  B.base.el._bar.style.width = pct(B.base.hp, B.base.maxHp);
  for (const a of B.allies) {
    place(a.el, a.x, a.lane);
    a.el._bar.style.width = pct(a.hp, a.maxHp);
  }
  for (const e of B.enemies) {
    place(e.el, e.x, e.lane);
    e.el._bar.style.width = pct(e.hp, e.maxHp);
  }

  // 出撃ボタン: のこり数、待ち時間の覆い、押せないとき
  bq('summon-bar').querySelectorAll('[data-summon]').forEach((btn) => {
    const type = btn.dataset.summon;
    const left = remainingOf(type);
    const cdLeft = cooldownLeft(type);
    btn.querySelector('.s-left b').textContent = `${left}/${limitOf(type)}`;
    btn.querySelector('.s-cd').style.height = `${Math.min(1, cdLeft / cooldownMax(type)) * 100}%`;
    btn.classList.toggle('empty', left <= 0);
    btn.classList.toggle('sel', type === B.sel);
    btn.disabled = B.over || left <= 0 || cdLeft > 0;
  });

  const total = totalLimit();
  const rem = remainingTotal();
  bq('hud-player-bar').style.width = pct(rem, total);
  bq('hud-player-hp').textContent = `${rem}/${total}`;
  bq('hud-base-bar').style.width = pct(B.base.hp, B.base.maxHp);
  bq('hud-base-hp').textContent = `${B.base.hp}/${B.base.maxHp}`;
}

// ===== 操作 =====
// スペース: 選んでいるキャラを出す（ボタンのクリックでも出せる）
// 1・2・3（・4）/ ←→: 出すキャラを選ぶ / Esc: ステージ選択へ戻る / Enter: 終わったあとにもう一度
document.addEventListener('keydown', (e) => {
  if (!bq('view-battle').classList.contains('active')) return;
  if (e.code === 'Space') {
    e.preventDefault();
    if (document.activeElement) document.activeElement.blur(); // ボタンのクリック扱いで二重に出ないように
    if (B && !e.repeat) summon(B.sel);
  } else if (SELECT_KEYS[e.code] !== undefined) {
    e.preventDefault();
    if (B && B.types[SELECT_KEYS[e.code]]) B.sel = B.types[SELECT_KEYS[e.code]];
  } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
    e.preventDefault();
    if (B) moveSel(e.code === 'ArrowRight' ? 1 : -1);
  } else if (e.code === 'Escape') {
    e.preventDefault();
    show('stages');
  } else if (e.code === 'Enter' && B && B.over) {
    e.preventDefault();
    if (!e.repeat) startBattle(B.key);
  }
});
document.addEventListener('keyup', (e) => {
  // ボタンにフォーカスがあるとスペースの keyup でクリック扱いになるのを防ぐ
  if (e.code === 'Space' && bq('view-battle').classList.contains('active')) e.preventDefault();
});
bq('result-retry').addEventListener('click', () => { if (B) startBattle(B.key); });
bq('result-stages').addEventListener('click', () => show('stages'));
