'use strict';

// 戦闘画面のロジックと描画。
// typing.js の pickTopic / createTyper と、main.js の CHARS / STAGES / charSvg / show / levelOf / statsAt を使う（呼ばれたときに参照する）。

// ===== 戦闘の数値（あとから変えやすいように定数化） =====
const BATTLE = {
  playerStartX: 1030,     // 味方の出発位置（盤面の横位置 px。自分の城の少し左）
  castleX: 1130,          // 自分の城の位置（右端）
  castleHp: 200,          // 自分の城の体力（敵に攻撃されて0になったら負け）
  baseX: 80,              // 敵拠点の位置（左端）
  baseHp: 200,            // 敵拠点の体力（合計これだけダメージを与えたら勝ち）
  body: 50,               // 体がぶつかる距離
  rangePx: [0, 140, 280, 420], // 射程の段階の境目。段階 n は rangePx[n-1]〜rangePx[n]
  playerSpeed: 42,        // 味方の移動速度 px/秒（タイピングに時間がかかるので遅め）
  maxEnemies: 6,          // 同時に出る敵の最大数
  countdown: 3,           // 戦闘が始まる前の、3・2・1 のカウント（秒）
  goShow: 0.7,            // カウントが終わったあと、「スタート！」を出しておく秒数
  aiStartDelay: 1.0,      // 戦闘が始まってから、敵（AI）が打ち始めるまでの秒数
  aiNextDelay: 0.6,       // 1つ打ち切ってから、次の言葉を打ち始めるまでの秒数
  aiMissRate: 0.06,       // 敵（AI）が打ちまちがえる確率（まちがえると少し止まる）
  aiMissPause: 0.4,       // 打ちまちがえたときに止まる秒数
  spawnOrder: ['near', 'near', 'far'], // 敵の出る順番（くり返し）
  enemyMaxX: 1050,        // 敵が右へ進める端（城に届く前に、これより右へは行かない）
  lanes: 4,               // すり抜けて重なったとき見やすいよう、ユニットを縦に何段ずらすか
  laneStep: 7,            // 1段ぶんずらす px
};
// 数字キーは「出すキャラを選ぶ」。選んだキャラのお題を打ち切ると、そのキャラが出る
// 5 は大剣士（進化で使えるようにしたときだけ）
const SELECT_KEYS = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4, Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3, Numpad5: 4 };
const ENEMY_TYPES = {
  // speed は進む速さ（px/秒）。種類ごとに違う。すり抜けできるので、速い敵は遅い敵を追い越す
  // 敵のステータスは、味方と同じ数字: 近い敵＝斧使い（レベル1）、遠い敵＝弓使い（レベル1、射程3）。移動の速さも味方と同じ（42）
  near: { range: 1, hp: 200, atk: 20, interval: 0.8, speed: 42, color: '#ffb020' },
  far:  { range: 3, hp: 150, atk: 15, interval: 1.2, speed: 42, color: '#b57bff' },
  // 大剣士の敵: こちらが大剣士を解放したときだけ出てくる。ステータスは味方の大剣士（レベル1）と同じ。体が大きく、絵も同じ（鎧と大きな剣）
  great: { range: 1, hp: 600, atk: 30, interval: 1.2, speed: BATTLE.playerSpeed, size: 1.4, body: 70, color: '#ff5a3d' },
  // 剣士の敵（チュートリアルで出る）: 味方の剣士（レベル1）と同じ数字・同じ絵（色だけ敵の色）。射程1・2＝2段階まで届く
  swordsman: { range: 2, hp: 150, atk: 15, interval: 1.2, speed: 42, color: '#ff8a3d' },
  // 盾持ちの敵（チュートリアル STAGE 2 で出る）: 味方の盾持ち（レベル1）と同じ数字・同じ絵（色だけ敵の色）。射程1
  shield: { range: 1, hp: 500, atk: 5, interval: 1.0, speed: 42, color: '#ffcf40' },
  // 弓使いの敵（チュートリアル STAGE 3 で出る）: 味方の弓使い（レベル1）と同じ数字・同じ絵（色だけ敵の色）。射程3（遠い敵 far と同じ数字）
  bow: { range: 3, hp: 150, atk: 15, interval: 1.2, speed: 42, color: '#b57bff' },
};

// 敵の出る順番。こちらが大剣士を解放していると、4体に1体、大剣士の敵が出てくる
function enemyOrder() {
  if (B && B.st.enemyOrder) return B.st.enemyOrder; // ステージで敵の順番が決まっているとき（チュートリアル）
  return isUnlocked('great') ? [...BATTLE.spawnOrder, 'great'] : BATTLE.spawnOrder;
}

const CASTLE_COLOR = '#38e8ff'; // 自分の城の色
const bq = (id) => document.getElementById(id);
let B = null; // 戦闘の状態（戦闘中だけ入っている）

// ===== 絵（画像は使わずコードで描く） =====
function enemySvg(type) {
  const c = ENEMY_TYPES[type].color;
  if (type === 'great') return greatSvg(c); // 味方の大剣士と同じ絵（main.js）
  if (type === 'swordsman' || type === 'shield' || type === 'bow') return charSvg(type, c); // 味方の剣士・盾持ち・弓使いと同じ絵を、敵の色で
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

function baseSvg(c = '#ff5a5a') {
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
    spawnIdx: 0, spawned: 0, enemies: [],
    count: BATTLE.countdown,        // 3・2・1 のカウントの残り（0になるまで、戦闘は始まらない）
    goTimer: 0,                     // 「スタート！」を出している残り秒数
    ai: null,                       // 敵（AI）がいま打っているお題 { key, item, typer }
    aiWait: BATTLE.aiStartDelay,    // 次に打ち始めるまでの秒数
    aiKeyTimer: 0,                  // 次のキーを打つまでの秒数
    allies: [], allyId: 0,
    types: st.allyTypes || Object.keys(CHARS).filter((t) => isUnlocked(t)), // 出せるキャラ（進化で解放したものを含む。チュートリアルは剣士だけ）
    sel: st.allyTypes ? st.allyTypes[0] : 'sword', // いま打っているお題のキャラ（枠がついているボタン）
    typing: null, // { type, item, typer }
    base: { x: BATTLE.baseX, hp: BATTLE.baseHp, maxHp: BATTLE.baseHp },
    castle: { x: BATTLE.castleX, hp: BATTLE.castleHp, maxHp: BATTLE.castleHp },
  };
  bq('units').innerHTML = '';
  bq('battle-result').hidden = true;
  bq('battle-stage').textContent = `STAGE ${st.no}　${st.name}`;
  bq('stage-hint').hidden = !st.hint; // チュートリアルの説明
  bq('stage-hint').textContent = st.hint || '';
  bq('hud-player-name').textContent = '自分の城';
  bq('hud-player').style.setProperty('--c', CASTLE_COLOR);
  B.base.el = makeUnit('base', baseSvg(), '#ff5a5a', 60);
  B.castle.el = makeUnit('base castle', baseSvg(CASTLE_COLOR), CASTLE_COLOR, 60);
  buildSummonBar();
  newTopic();
  renderEnemyTyping();
  renderCountdown();
  window.TKSound?.play('count');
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
    const pts = B.st.winPoints ?? WIN_POINTS; // ステージごとに変えられる（チュートリアルは0）
    if (pts > 0) {
      const r = awardPoints(pts);
      sub = `+${r.gained}pt`;
    } else {
      sub = 'ポイントはもらえません（練習用）';
    }
  }
  bq('result-sub').textContent = sub;
  bq('battle-result').hidden = false;
}

// ===== 出すキャラの選択（下に並ぶボタン。斧使い・剣士・盾持ち・弓使いの4つ、大剣士を解放していれば5つ） =====
function buildSummonBar() {
  const bar = bq('summon-bar');
  bar.dataset.n = B.types.length;
  bar.innerHTML = B.types.map((type, i) => {
    const c = CHARS[type];
    return `
      <button class="summon-btn" data-summon="${type}" style="--c:${c.color}">
        <span class="s-art">${charSvg(type)}</span>
        <span class="s-text">
          <span class="s-name">${c.name}</span>
          <span class="s-lv">Lv ${levelOf(type)}</span>
        </span>
        <kbd>${i + 1}</kbd>
      </button>`;
  }).join('');
  bar.querySelectorAll('[data-summon]').forEach((btn) => {
    btn.addEventListener('click', () => {
      btn.blur();
      select(btn.dataset.summon); // クリックは「選ぶ」だけ。出すにはお題を打つ
    });
  });
}

// そのキャラの新しいお題を出して、打ち直しにする
function newTopic() {
  const kind = CHARS[B.sel].topic || 'word';
  const item = pickTopic(kind, BATTLE_LEN[kind][1], BATTLE_LEN[kind][0]); // 長さは BATTLE_LEN（単語2〜5・文章6〜9）
  B.typing = { type: B.sel, item, typer: createTyper(item.yomi) };
  renderTyping();
}

// 出すキャラを選ぶ。違うキャラに変えると、打っていた途中の入力はやり直し
function select(type) {
  if (!B || !B.types.includes(type)) return;
  if (B.sel === type) return;
  B.sel = type;
  newTopic();
}

// 1文字打つ。お題を打ち切ったらキャラが出て、同じキャラの次のお題になる
function typeKey(k) {
  if (!B || B.over || !B.typing || B.count > 0) return; // 3・2・1 のあいだは、まだ打てない
  const r = B.typing.typer.key(k);
  if (r === 'miss') {
    window.TKSound?.play('miss');
    flashMiss();
  } else if (r === 'done') {
    summon(B.typing.type);
    newTopic();
    return;
  }
  if (r !== 'miss') window.TKSound?.play('type');
  renderTyping();
}

// 味方を1体出す（待ち時間・出せる数の制限はない）
function summon(type) {
  if (!B || B.over || !B.types.includes(type)) return false;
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
  window.TKSound?.play('spawn');
  return true;
}

// 出すキャラの選択を移す（←→・スペースキー用）。dir は 1 か -1
function moveSel(dir) {
  const i = B.types.indexOf(B.sel);
  select(B.types[(i + dir + B.types.length) % B.types.length]);
}

// ===== 敵（AI）のタイピング: 打ち切ると、敵が1体出てくる =====
function nextEnemyKey() {
  const order = enemyOrder();
  return order[B.spawnIdx % order.length]; // 次に出てくる敵の種類
}

function newEnemyTopic() {
  const key = nextEnemyKey();
  const kind = key === 'great' ? 'sentence' : 'word'; // 大剣士の敵は、味方の大剣士と同じく、文章を打つ
  const item = pickTopic(kind, BATTLE_LEN[kind][1], BATTLE_LEN[kind][0]);
  B.ai = { key, item, typer: createTyper(item.yomi) };
  B.aiKeyTimer = aiInterval();
  renderEnemyTyping();
}

// 1キーを打つ間隔（人が打つようにばらつかせる）
function aiInterval() {
  return (1 / B.st.aiSpeed) * (0.7 + Math.random() * 0.6);
}

function aiKey() {
  const ty = B.ai.typer;
  if (Math.random() < BATTLE.aiMissRate) { // 打ちまちがえ: 少し止まる
    flashEnemyMiss();
    B.aiKeyTimer += BATTLE.aiMissPause;
    return;
  }
  // あと1キーで打ち切るとき、画面の敵が多すぎるなら、空くまで待つ
  if (ty.rest.length <= 1 && B.enemies.length >= BATTLE.maxEnemies) { B.aiKeyTimer += 0.3; return; }
  const r = ty.key(ty.rest[0]);
  pulse(bq('enemy-panel'), 'tick', 90);
  if (r === 'done') {
    spawnEnemy(); // 打ち切ったので、敵が出てくる
    B.ai = null;
    B.aiWait = BATTLE.aiNextDelay;
    pulse(bq('enemy-panel'), 'pop', 400);
  } else {
    B.aiKeyTimer += aiInterval();
  }
  renderEnemyTyping();
}

function updateEnemyTyping(dt) {
  if (B.spawned >= B.st.enemies) return; // もう敵は出てこない
  if (!B.ai) {
    B.aiWait -= dt;
    if (B.aiWait <= 0) newEnemyTopic();
    return;
  }
  B.aiKeyTimer -= dt;
  while (B.ai && B.aiKeyTimer <= 0) {
    const before = B.aiKeyTimer;
    aiKey();
    if (B.aiKeyTimer === before) break; // 念のため（無限ループの防止）
  }
}

function renderEnemyTyping() {
  const panel = bq('enemy-panel');
  if (!B.ai) {
    const finished = B.spawned >= B.st.enemies;
    const c = ENEMY_TYPES[nextEnemyKey()].color;
    panel.style.setProperty('--c', c);
    bq('ep-label').innerHTML = `<span class="ep-icon">${enemySvg(nextEnemyKey())}</span>敵（AI）`;
    bq('ep-text').textContent = finished ? '全部打った' : '…';
    bq('ep-yomi').textContent = '';
    bq('ep-romaji').textContent = finished ? 'もう敵は出てこない' : 'つぎの言葉を考え中';
    return;
  }
  const { key, item, typer } = B.ai;
  panel.style.setProperty('--c', ENEMY_TYPES[key].color);
  bq('ep-label').innerHTML = `<span class="ep-icon">${enemySvg(key)}</span>敵（AI）が打っている`;
  bq('ep-text').textContent = item.text;
  const kana = typer.doneKana;
  bq('ep-yomi').innerHTML = item.text === item.yomi ? ''
    : `<span class="done">${escapeHtml(kana)}</span>${escapeHtml(item.yomi.slice(kana.length))}`;
  bq('ep-romaji').innerHTML = `<span class="done">${escapeHtml(typer.typed)}</span><span class="cursor"></span>${escapeHtml(typer.rest)}`;
}

let enemyMissTimer = null;
function flashEnemyMiss() {
  const panel = bq('enemy-panel');
  panel.classList.add('miss');
  clearTimeout(enemyMissTimer);
  enemyMissTimer = setTimeout(() => panel.classList.remove('miss'), 160);
}

// ===== 入力パネル（お題・読み・ローマ字） =====
function renderTyping() {
  const { type, item, typer } = B.typing;
  const c = CHARS[type];
  const panel = bq('typing-panel');
  panel.style.setProperty('--c', c.color);
  bq('tp-label').textContent = `${c.name}を出す`;
  bq('tp-text').textContent = item.text;
  const kana = typer.doneKana;
  const restKana = item.yomi.slice(kana.length);
  // 漢字まじりの言葉と読みが同じなら（ひらがなだけの言葉）、読みの行は出さない
  bq('tp-yomi').innerHTML = item.text === item.yomi ? ''
    : `<span class="done">${escapeHtml(kana)}</span>${escapeHtml(restKana)}`;
  bq('tp-romaji').innerHTML = `<span class="done">${escapeHtml(typer.typed)}</span>${escapeHtml(typer.rest)}`;
}

let missTimer = null;
function flashMiss() {
  const panel = bq('typing-panel');
  panel.classList.add('miss');
  clearTimeout(missTimer);
  missTimer = setTimeout(() => panel.classList.remove('miss'), 160);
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

function hurtCastle(amount) {
  const c = B.castle;
  c.hp = Math.max(0, c.hp - amount);
  pulse(c.el, 'hit', 100);
  floatDamage(c.x, amount, CASTLE_COLOR);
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

// 3・2・1 のカウント（数字を大きく出し、0 になったら「スタート！」を少し出す）
function renderCountdown() {
  const el = bq('battle-count');
  if (B.count > 0) {
    el.hidden = false;
    el.textContent = Math.ceil(B.count);
  } else if (B.goTimer > 0) {
    el.hidden = false;
    el.textContent = 'スタート！';
  } else {
    el.hidden = true;
  }
}

function update(dt) {
  // --- 始まる前の 3・2・1。数え終わるまで、敵も味方も動かず、打ってもまだ出ない ---
  if (B.count > 0) {
    const shown = Math.ceil(B.count);
    B.count -= dt;
    if (B.count <= 0) { B.count = 0; B.goTimer = BATTLE.goShow; window.TKSound?.play('call'); }
    else if (Math.ceil(B.count) !== shown) window.TKSound?.play('count');
    renderCountdown();
    return;
  }
  if (B.goTimer > 0) { B.goTimer -= dt; renderCountdown(); }

  // --- 敵（AI）がタイピングして、打ち切ると敵が出てくる（ステージごとの数だけ） ---
  updateEnemyTyping(dt);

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
    const dc = Math.abs(B.castle.x - e.x); // 自分の城も、射程に入ったら攻撃する
    if (dc <= BATTLE.rangePx[e.t.range] && dc < best) { best = dc; target = B.castle; }
    if (target) {
      if (e.cd <= 0) {
        e.cd = e.t.interval;
        pulse(e.el, 'atk', 160);
        fxLine(e.x, target.x, e.t.color);
        if (target === B.castle) hurtCastle(e.atk);
        else hurtAlly(target, e.atk);
        window.TKSound?.play(target === B.castle ? 'boom' : e.t.range > 1 ? 'shoot' : 'hit');
      }
    } else {
      const blocked = alive.some((a) => a.x > e.x && a.x - e.x < Math.max(bodyOf(a), bodyOf(e)))
        || e.x >= BATTLE.enemyMaxX;
      if (!blocked) e.x = Math.min(BATTLE.enemyMaxX, e.x + e.t.speed * dt);
    }
  }
  B.allies = B.allies.filter((a) => a.hp > 0);

  // --- 負け: 自分の城の体力が0になった ---
  if (B.castle.hp <= 0) endBattle('lose');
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

  place(B.castle.el, B.castle.x);
  B.castle.el._bar.style.width = pct(B.castle.hp, B.castle.maxHp);

  // 出撃ボタン: 選んでいるキャラに枠をつける
  bq('summon-bar').querySelectorAll('[data-summon]').forEach((btn) => {
    btn.classList.toggle('sel', btn.dataset.summon === B.sel);
  });

  bq('hud-player-bar').style.width = pct(B.castle.hp, B.castle.maxHp);
  bq('hud-player-hp').textContent = `${B.castle.hp}/${B.castle.maxHp}`;
  bq('hud-base-bar').style.width = pct(B.base.hp, B.base.maxHp);
  bq('hud-base-hp').textContent = `${B.base.hp}/${B.base.maxHp}`;
}

// ===== 操作 =====
// a〜z: お題を打つ（打ち切るとキャラが出る） / 1〜5・←→・スペース: 出すキャラを選ぶ（スペースは次のキャラへ）
// Esc: ステージ選択へ戻る / Enter: 終わったあとにもう一度
document.addEventListener('keydown', (e) => {
  if (!bq('view-battle').classList.contains('active')) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return; // ブラウザのショートカットは邪魔しない
  if (SELECT_KEYS[e.code] !== undefined) {
    e.preventDefault();
    if (B && B.types[SELECT_KEYS[e.code]]) select(B.types[SELECT_KEYS[e.code]]);
  } else if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
    e.preventDefault();
    if (B) moveSel(e.code === 'ArrowRight' ? 1 : -1);
  } else if (e.code === 'Escape') {
    e.preventDefault();
    leaveBattle();
  } else if (e.code === 'Enter' && B && B.over) {
    e.preventDefault();
    if (!e.repeat) startBattle(B.key);
  } else if (/^[a-zA-Z'-]$/.test(e.key)) {
    e.preventDefault();
    if (!e.repeat) typeKey(e.key);
  } else if (e.code === 'Space') {
    e.preventDefault(); // ページが動かないように
    if (B && !B.over && !e.repeat) moveSel(1); // スペース: 次のキャラへ（斧使い→剣士→盾持ち→弓使い→大剣士→斧使い…）
  }
});
bq('result-retry').addEventListener('click', () => { if (B) startBattle(B.key); });
// 戦闘をやめて、ステージを選ぶ画面にもどる（チュートリアルのステージは、チュートリアルの選択画面へ）
function leaveBattle() {
  show(B && B.st.group === 'tutorial' ? 'tutorial' : 'stages'); // show() で B が消えるので、先に決める
}
bq('result-stages').addEventListener('click', leaveBattle);
bq('battle-quit').addEventListener('click', leaveBattle);
