'use strict';

// ===== ポイント・レベル・強化 =====
// ポイントは戦闘に勝つと貯まり、強化で使うと減る。保存されるので次に開いても残る。
// レベルはキャラごとに持ち、最初は全員レベル1。強化画面で自分で選んでポイントを使って上げる。
const POINTS_KEY = 'tktyping.points';
const LEVELS_KEY = 'tktyping.levels';
const HISTORY_KEY = 'tktyping.history';
const UNLOCK_KEY = 'tktyping.unlocked';
const BEST_KEY = 'tktyping.best';
const WIN_POINTS = 25;      // 戦闘に勝ったときにもらえるポイント
const UPGRADE_COST = 300;   // 強化1回（レベル+1）に使うポイント（キャラごとに upgradeCost があればそちら）
const HISTORY_MAX = 50;     // 消費の履歴を残す件数

function readJson(key, fallback) {
  try {
    const v = JSON.parse(localStorage.getItem(key));
    return v ?? fallback;
  } catch (e) {
    return fallback;
  }
}
function writeJson(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* 保存できなくても続行 */ }
}

const PLAYER = {
  points: Math.max(0, Math.floor(Number(readJson(POINTS_KEY, 0))) || 0),
};
const levels = { sword: 1, swordsman: 1, shield: 1, bow: 1, great: 1 };
{
  const saved = readJson(LEVELS_KEY, {});
  for (const k of Object.keys(levels)) {
    const v = Math.floor(Number(saved[k]));
    if (v >= 1) levels[k] = v;
  }
}
// 進化（解放）したキャラ。大剣士は最初は使えず、ポイントを使って解放する
const unlocked = {};
{
  const saved = readJson(UNLOCK_KEY, {});
  for (const k of Object.keys(levels)) unlocked[k] = !!saved[k];
}
function isUnlocked(type) {
  return !CHARS[type].unlockCost || !!unlocked[type]; // 解放にポイントが要らないキャラは最初から使える
}
function upgradeCostOf(type) {
  return CHARS[type].upgradeCost ?? UPGRADE_COST;
}
// 練習の最高記録（モードごと）: { '60': { score, keys, misses }, … }。score ＝ 打てた文字数 − ミスの数
let best = {};
{
  const saved = readJson(BEST_KEY, {});
  for (const k of ['60', '90', '120']) {
    const b = saved[k];
    if (b && Number.isFinite(b.score)) best[k] = { score: b.score, keys: Number(b.keys) || 0, misses: Number(b.misses) || 0 };
  }
}
// 今回のスコアが最高記録を超えたら、記録を更新する。{ isNew: 新記録か, prev: それまでの最高記録（なければ null） } を返す
function recordBest(modeKey, keys, misses) {
  const score = keys - misses;
  const prev = best[modeKey] || null;
  const isNew = !prev || score > prev.score;
  if (isNew) {
    best[modeKey] = { score, keys, misses };
    writeJson(BEST_KEY, best);
  }
  return { isNew, prev, score };
}
// モードえらびのカードに、最高記録を出す
function renderBest() {
  for (const k of ['60', '90', '120']) {
    const el = document.getElementById(`best-${k}`);
    if (!el) continue;
    const b = best[k];
    el.innerHTML = b
      ? `最高記録 <b>${b.score}</b><small>打った${b.keys} − ミス${b.misses}</small>`
      : '最高記録 <b>—</b><small>まだ記録なし</small>';
  }
}

// 最初にもどす（ポイント・レベル・大剣士の解放・消費の履歴・最高記録を、ぜんぶ消す。もとにもどせない）
function resetAll() {
  try {
    for (const k of [POINTS_KEY, LEVELS_KEY, HISTORY_KEY, UNLOCK_KEY, BEST_KEY]) localStorage.removeItem(k);
  } catch (e) { /* 消せなくても、画面の中のデータは初期化する */ }
  PLAYER.points = 0;
  for (const k of Object.keys(levels)) levels[k] = 1;
  for (const k of Object.keys(unlocked)) unlocked[k] = false;
  history = [];
  best = {};
  renderPoints();
  renderBest();
}

// 消費の履歴（新しいものが先頭）: { t: 時刻, type: キャラ, from: 前のLv, to: 後のLv, cost: 使ったポイント, kind: 'unlock' なら解放（進化） }
let history = readJson(HISTORY_KEY, []);
if (!Array.isArray(history)) history = [];

function levelOf(type) {
  return levels[type];
}
// そのレベルでの攻撃力・体力（レベルが1上がるごとに growAtk / growHp ずつ増える）
function statsAt(type, level) {
  const c = CHARS[type];
  return {
    atk: c.atk + c.growAtk * (level - 1),
    hp: c.hp + c.growHp * (level - 1),
  };
}
// ポイントを増やす（n がマイナスなら減らす）。ゲームのポイントは 0 より少なくならない。
// 返すもの: gained = 実際に増えた（減った）ポイント、clamped = 0 で止まったか
function awardPoints(n) {
  const before = PLAYER.points;
  PLAYER.points = Math.max(0, before + n);
  writeJson(POINTS_KEY, PLAYER.points);
  renderPoints();
  return { gained: PLAYER.points - before, clamped: before + n < 0 };
}
// 強化: ポイントを使って、選んだキャラのレベルを1上げる。足りない・未解放なら false
function upgradeChar(type) {
  const cost = upgradeCostOf(type);
  if (!levels[type] || !isUnlocked(type) || PLAYER.points < cost) return false;
  const from = levels[type];
  PLAYER.points -= cost;
  levels[type] = from + 1;
  history.unshift({ t: Date.now(), type, from, to: from + 1, cost });
  history = history.slice(0, HISTORY_MAX);
  writeJson(POINTS_KEY, PLAYER.points);
  writeJson(LEVELS_KEY, levels);
  writeJson(HISTORY_KEY, history);
  renderPoints();
  return true;
}
// 進化（解放）: ポイントを使って、使えなかったキャラを使えるようにする。1回だけ
function unlockChar(type) {
  const cost = CHARS[type].unlockCost;
  if (!cost || isUnlocked(type) || PLAYER.points < cost) return false;
  PLAYER.points -= cost;
  unlocked[type] = true;
  history.unshift({ t: Date.now(), type, from: 1, to: 1, cost, kind: 'unlock' });
  history = history.slice(0, HISTORY_MAX);
  writeJson(POINTS_KEY, PLAYER.points);
  writeJson(UNLOCK_KEY, unlocked);
  writeJson(HISTORY_KEY, history);
  renderPoints();
  return true;
}

// ===== タイピングの練習 =====
// 制限時間のあいだ、言葉を打ち続ける。クリアはなく、正しく打てた1文字（ローマ字の1キー）ごとに pointPerKey が貯まり、
// まちがえて打つと missPenalty が減る。時間が切れたときに、ゲームのポイントに反映される。
// モードの違いは制限時間だけ（60秒・90秒・120秒）。
// 練習のポイントはマイナスになることもあり、マイナスのまま時間が切れると、ゲームのポイントが減る（ゲームのポイントは 0 より少なくならない）。
// word は言葉の長さの上限（読みの文字数）。難易度はなく、どのモードでも同じ。
const PRACTICE = {
  word: 7,
  pointPerKey: 1,  // 正しく打てた1文字（ローマ字の1キー）につき、もらえるポイント
  missPenalty: 1,  // まちがえて打つたびに、減るポイント
  countdown: 3,  // 始まる前の 3・2・1 のカウント（秒）
  goShow: 0.7,   // カウントのあと、「スタート！」を出しておく秒数
  modes: {
    60:  { name: '60秒モード',  time: 60 },
    90:  { name: '90秒モード',  time: 90 },
    120: { name: '120秒モード', time: 120 },
  },
};

// ===== ステージ定義 =====
// enemies: そのステージで出てくる敵の数 / aiSpeed: 敵（AI）が打つ速さ（1秒に何キー。打ち切ると敵が1体出る）
// 戦闘で打つお題の長さ（読みのひらがなの数）[最小, 最大]。どのステージも同じ。単語（斧使い・剣士・盾持ち・弓使い・敵）は2〜5文字、文章（大剣士）は6〜9文字
const BATTLE_LEN = { word: [2, 5], sentence: [6, 9] };
// 別枠: チュートリアル（ステージ選択の下に別カードで出る）。
//   allyTypes = 出せる味方、enemyOrder = 出てくる敵の順番（くり返し）、winPoints = 勝ったときのポイント（無ければ WIN_POINTS）、hint = 戦闘画面に出す説明
//   値は仮。敵の数・速さ・ポイントはここを変えるだけで直せる。
const TUTORIAL = {
  group: 'tutorial', no: 1, name: 'チュートリアル', enemies: 4, aiSpeed: 0.8,
  allyTypes: ['swordsman'], enemyOrder: ['swordsman'], winPoints: 0,
  hint: 'タイピングするとキャラが出るよ',
};
// チュートリアル STAGE 2: 味方も敵も、剣士と盾持ちが出る。敵は 剣士→盾持ち の順にくり返し出てくる（値は仮）
const TUTORIAL2 = {
  group: 'tutorial', no: 2, name: 'チュートリアル２', enemies: 6, aiSpeed: 1.0,
  allyTypes: ['swordsman', 'shield'], enemyOrder: ['swordsman', 'shield'], winPoints: 0,
};
// チュートリアル STAGE 3: 味方も敵も、剣士・盾持ち・弓使いが出る。敵は 剣士→盾持ち→弓使い の順にくり返し出てくる（値は仮）
const TUTORIAL3 = {
  group: 'tutorial', no: 3, name: 'チュートリアル３', enemies: 8, aiSpeed: 1.2,
  allyTypes: ['swordsman', 'shield', 'bow'], enemyOrder: ['swordsman', 'shield', 'bow'], winPoints: 0,
};
// チュートリアル STAGE 4: 味方も敵も、剣士・盾持ち・弓使い・大剣士が出る。大剣士はまだ解放していなくても出せる。
// 敵は 剣士→盾持ち→弓使い→大剣士 の順にくり返し出てくる（大剣士の敵は文章を打つ）（値は仮）
const TUTORIAL4 = {
  group: 'tutorial', no: 4, name: 'チュートリアル４', enemies: 8, aiSpeed: 1.4,
  allyTypes: ['swordsman', 'shield', 'bow', 'great'], enemyOrder: ['swordsman', 'shield', 'bow', 'great'], winPoints: 0,
};
// group: 'tutorial' のステージは、ステージ選択の「チュートリアル」ボタンから開く専用の画面（view-tutorial）に並ぶ。戦闘が終わったら、その画面にもどる
const STAGES = {
  tutorial: TUTORIAL,
  tutorial2: TUTORIAL2,
  tutorial3: TUTORIAL3,
  tutorial4: TUTORIAL4,
  easy:   { no: 1, name: 'かんたん',   enemies: 6,  aiSpeed: 1.6 },
  normal: { no: 2, name: 'ふつう',     enemies: 12, aiSpeed: 2.4 },
  hard:   { no: 3, name: 'むずかしい', enemies: 20, aiSpeed: 3.2 },
};

// ===== キャラクター定義 =====
// range は [最小段階, 最大段階]（1=近 / 2=中 / 3=遠）。最小段階より手前の敵は攻撃できない。
// interval は攻撃の間隔（秒）。topic は出すときに打つお題（word=単語 / sentence=文章）、size は体の大きさ（倍）、body は体がぶつかる距離（px）。
// 出せる数の制限と待ち時間はない（タイピングで出す）。
// unlockCost は解放（進化）に使うポイント、upgradeCost は強化1回のポイント。いずれも無ければ共通の値。atk / hp はレベル1のとき。growAtk / growHp はレベルが1上がるごとの増え方。
const CHARS = {
  sword: {
    name: '斧使い', item: '斧を持った人間', color: '#ff4fd8',
    atk: 20, hp: 200, growAtk: 1, growHp: 1, range: [1, 1], interval: 0.8, topic: 'word',
    desc: '攻撃力が高いが、体力が低い。出すときは言葉を打つ',
  },
  // 剣士: ステータスは弓使いと同じ。射程1と2（自分に近い2つの段階）の敵を攻撃できる
  swordsman: {
    name: '剣士', item: '剣を持った人間', color: '#4f8bff',
    atk: 15, hp: 150, growAtk: 1, growHp: 1, range: [1, 2], interval: 1.2, topic: 'word',
    desc: '近くの敵と、少し離れた敵（射程1・2）を攻撃できる',
  },
  shield: {
    name: '盾持ち', item: '盾を持った人間', color: '#38e8ff',
    atk: 5, hp: 500, growAtk: 1, growHp: 1, range: [1, 1], interval: 1.0, topic: 'word',
    desc: '体力が高いが、攻撃力が低い',
  },
  bow: {
    name: '弓使い', item: '弓を持った人間', color: '#5dffa0',
    atk: 15, hp: 150, growAtk: 1, growHp: 1, range: [3, 3], interval: 1.2, topic: 'word',
    desc: '遠くの敵（射程3）だけを攻撃できる。近くの敵は攻撃できない',
  },
  // 大剣士: 最初は使えない。800pt で進化（解放）。体が大きい。出すときは、単語ではなく文章を打つ
  great: {
    name: '大剣士', item: '大きな剣を持った人間', color: '#ffe14a',
    atk: 30, hp: 600, growAtk: 1, growHp: 1, range: [1, 1], interval: 1.2, topic: 'sentence',
    size: 1.4, body: 70,
    unlockCost: 800, upgradeCost: 800,
    desc: '体が大きく頑丈。出すときは6〜9文字の文章を打つ',
  },
};
const RANGE_NAMES = ['近距離', '中距離', '遠距離']; // 射程の3段階

const BASE_W = 1280;
const BASE_H = 720;

const $ = (id) => document.getElementById(id);

// ホームのポイントとレベルの表示
function renderPoints() {
  document.querySelectorAll('.js-points').forEach((el) => {
    el.textContent = PLAYER.points.toLocaleString();
  });
}
renderPoints();

// ===== 強化画面 =====
// 射程の表示（例: 斧使い・盾持ち「1 近距離」、剣士「1〜2 中距離」、弓使い「3 遠距離」）
function rangeText(range) {
  const [mn, mx] = range;
  const name = RANGE_NAMES[mx - 1];
  return mn === mx ? `${mx}　${name}` : `${mn}〜${mx}　${name}`;
}

function fmtTime(t) {
  const d = new Date(t);
  const z = (n) => String(n).padStart(2, '0');
  return `${d.getMonth() + 1}/${d.getDate()} ${z(d.getHours())}:${z(d.getMinutes())}`;
}

function renderUpgrade(flashType) {
  const types = Object.keys(CHARS);
  // 各カードで次にやること（解放 or 強化）に必要なポイント
  const costFor = (type) => (isUnlocked(type) ? upgradeCostOf(type) : CHARS[type].unlockCost);
  $('upgrade-list').innerHTML = types.map((type) => {
    const c = CHARS[type];
    const open = isUnlocked(type);
    const lv = levelOf(type);
    const now = statsAt(type, lv);
    const next = statsAt(type, lv + 1);
    const cost = costFor(type);
    const can = PLAYER.points >= cost;
    const rows = open
      ? `<div class="up-row"><span>攻撃力</span><b>${now.atk}</b><i>→</i><b class="nx">${next.atk}</b></div>
         <div class="up-row"><span>体力</span><b>${now.hp}</b><i>→</i><b class="nx">${next.hp}</b></div>`
      : `<div class="up-row"><span>攻撃力</span><b>${now.atk}</b></div>
         <div class="up-row"><span>体力</span><b>${now.hp}</b></div>`;
    const lvRow = open ? `<div class="up-lv">Lv <b>${lv}</b></div>` : '<div class="up-lv lock">未解放</div>';
    const btn = open
      ? `<button class="up-btn" data-up="${type}"${can ? '' : ' disabled'}>強化する<small>-${cost}pt</small></button>`
      : `<button class="up-btn" data-unlock="${type}"${can ? '' : ' disabled'}>進化する<small>-${cost}pt</small></button>`;
    return `
      <div class="up-card${type === flashType ? ' flash' : ''}${open ? '' : ' locked'}" style="--c:${c.color}">
        <div class="up-art">${charSvg(type)}</div>
        <div class="up-name">${c.name}</div>
        ${lvRow}
        ${rows}
        <div class="up-row"><span>射程</span><b class="rg">${rangeText(c.range)}</b></div>
        <div class="up-desc">${c.desc}</div>
        ${btn}
      </div>`;
  }).join('');
  $('upgrade-list').querySelectorAll('[data-up]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const type = btn.dataset.up;
      if (upgradeChar(type)) { window.TKSound?.play('levelup'); renderUpgrade(type); }
    });
  });
  $('upgrade-list').querySelectorAll('[data-unlock]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const type = btn.dataset.unlock;
      if (unlockChar(type)) { window.TKSound?.play('fever'); renderUpgrade(type); }
    });
  });
  const minCost = Math.min(...types.map(costFor));
  $('upgrade-note').textContent = PLAYER.points >= minCost ? '' : `ポイントが足りません（${minCost}pt 必要）`;

  $('history-list').innerHTML = history.length
    ? history.map((h) => {
        const c = CHARS[h.type];
        const name = c ? c.name : h.type;
        const body = h.kind === 'unlock' ? `${name} 進化（解放）` : `${name} Lv${h.from} → Lv${h.to}`;
        return `<li><span class="h-time">${fmtTime(h.t)}</span>
          <span class="h-body" style="--c:${c ? c.color : '#fff'}">${body}</span>
          <span class="h-cost">-${h.cost}pt</span></li>`;
      }).join('')
    : '<li class="h-empty">まだ使っていません</li>';
}

// 16:9 の固定キャンバスを画面サイズに合わせて拡縮
function fit() {
  const s = Math.min(window.innerWidth / BASE_W, window.innerHeight / BASE_H);
  $('screen').style.transform = `translate(-50%, -50%) scale(${s})`;
}
window.addEventListener('resize', fit);
fit();

// ===== 画面切り替え =====
function show(name) {
  if (name === 'practice-select') renderBest(); // モードえらびに来たとき、最高記録を出し直す
  if (name !== 'battle') stopBattle(); // 戦闘画面を離れたら戦闘を止める
  if (name !== 'practice') stopPractice(); // 練習の画面を離れたら練習を止める
  document.querySelectorAll('.view').forEach((v) => {
    v.classList.toggle('active', v.id === `view-${name}`);
  });
}

// トースト
let toastTimer = null;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1200);
}

// ===== 大剣士: 体が大きく、鎧を着て、大きな剣を持つ =====
function greatSvg(c) {
  const dark = '#0b1026';
  return `<svg viewBox="0 0 120 160" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <!-- 足（すね当てとブーツ） -->
    <line x1="52" y1="104" x2="45" y2="144" stroke="${c}" stroke-width="10" stroke-linecap="round"/>
    <line x1="68" y1="104" x2="75" y2="144" stroke="${c}" stroke-width="10" stroke-linecap="round"/>
    <rect x="33" y="142" width="22" height="12" rx="4" fill="${dark}" stroke="${c}" stroke-width="4"/>
    <rect x="65" y="142" width="22" height="12" rx="4" fill="${dark}" stroke="${c}" stroke-width="4"/>
    <!-- 腕 -->
    <line x1="36" y1="60" x2="26" y2="88" stroke="${c}" stroke-width="9" stroke-linecap="round"/>
    <line x1="84" y1="60" x2="92" y2="84" stroke="${c}" stroke-width="9" stroke-linecap="round"/>
    <!-- 胸当てと腰のベルト -->
    <path d="M40 52 H80 L77 102 H43 Z" fill="${dark}" stroke="${c}" stroke-width="5" stroke-linejoin="round"/>
    <line x1="60" y1="54" x2="60" y2="92" stroke="${c}" stroke-width="3"/>
    <line x1="46" y1="72" x2="74" y2="72" stroke="${c}" stroke-width="3"/>
    <rect x="42" y="92" width="36" height="10" rx="3" fill="${c}" opacity=".85"/>
    <!-- 肩当て -->
    <circle cx="36" cy="58" r="12" fill="${dark}" stroke="${c}" stroke-width="5"/>
    <circle cx="84" cy="58" r="12" fill="${dark}" stroke="${c}" stroke-width="5"/>
    <!-- 兜 -->
    <path d="M42 36 C42 16 78 16 78 36 V44 H42 Z" fill="${dark}" stroke="${c}" stroke-width="5" stroke-linejoin="round"/>
    <line x1="48" y1="36" x2="72" y2="36" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
    <path d="M60 18 C54 8 64 2 72 8" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round"/>
    <!-- 大きな剣 -->
    <polygon points="89,71 101,74 114,2" fill="#e8f4ff" stroke="${c}" stroke-width="3" stroke-linejoin="round"/>
    <line x1="81" y1="69" x2="109" y2="76" stroke="${c}" stroke-width="7" stroke-linecap="round"/>
    <line x1="95" y1="74" x2="90" y2="94" stroke="${c}" stroke-width="6" stroke-linecap="round"/>
    <circle cx="89" cy="97" r="4" fill="${c}"/>
  </svg>`;
}

// ===== キャラのSVG（画像は使わずコードで描く） =====
function charSvg(type, color) {
  const c = color || CHARS[type].color; // color を渡すと、その色で描く（敵の剣士用）
  if (type === 'great') return greatSvg(c);
  const body = `
    <circle cx="60" cy="34" r="16" fill="#0b1026" stroke="${c}" stroke-width="5"/>
    <line x1="60" y1="50" x2="60" y2="100" stroke="${c}" stroke-width="6" stroke-linecap="round"/>
    <line x1="60" y1="100" x2="42" y2="144" stroke="${c}" stroke-width="6" stroke-linecap="round"/>
    <line x1="60" y1="100" x2="78" y2="144" stroke="${c}" stroke-width="6" stroke-linecap="round"/>`;
  let items = '';
  if (type === 'sword') {
    items = `
      <line x1="60" y1="64" x2="38" y2="84" stroke="${c}" stroke-width="6" stroke-linecap="round"/>
      <!-- 斧の柄（太い木の柄） -->
      <line x1="70" y1="104" x2="82" y2="30" stroke="#ffd9a0" stroke-width="8" stroke-linecap="round"/>
      <!-- 斧の刃（大きな刃と、うしろの金具） -->
      <path d="M81 12 L94 6 C120 20 122 62 94 86 L80 64 Z"
            fill="#e8f4ff" stroke="${c}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M93 20 C108 32 108 58 94 74" fill="none" stroke="#9fb4d6" stroke-width="3" stroke-linecap="round"/>
      <rect x="73" y="28" width="9" height="26" rx="2" fill="#9fb4d6" stroke="${c}" stroke-width="3"/>
      <!-- 柄をにぎる腕 -->
      <line x1="60" y1="64" x2="75" y2="80" stroke="${c}" stroke-width="6" stroke-linecap="round"/>`;
  } else if (type === 'swordsman') {
    items = `
      <line x1="60" y1="64" x2="38" y2="84" stroke="${c}" stroke-width="6" stroke-linecap="round"/>
      <!-- 大剣士と同じ形の大きな剣（刃・つば・にぎり・柄頭） -->
      <polygon points="89,71 101,74 114,2" fill="#e8f4ff" stroke="${c}" stroke-width="3" stroke-linejoin="round"/>
      <line x1="81" y1="69" x2="109" y2="76" stroke="${c}" stroke-width="7" stroke-linecap="round"/>
      <line x1="95" y1="74" x2="90" y2="94" stroke="${c}" stroke-width="6" stroke-linecap="round"/>
      <circle cx="89" cy="97" r="4" fill="${c}"/>
      <!-- にぎる腕 -->
      <line x1="60" y1="64" x2="93" y2="82" stroke="${c}" stroke-width="6" stroke-linecap="round"/>`;
  } else if (type === 'shield') {
    items = `
      <line x1="60" y1="64" x2="84" y2="86" stroke="${c}" stroke-width="6" stroke-linecap="round"/>
      <line x1="60" y1="64" x2="34" y2="82" stroke="${c}" stroke-width="6" stroke-linecap="round"/>
      <path d="M12 60 H48 V92 C48 108 30 118 30 118 C30 118 12 108 12 92 Z"
            fill="#0b1026" stroke="${c}" stroke-width="5" stroke-linejoin="round"/>
      <line x1="30" y1="68" x2="30" y2="106" stroke="${c}" stroke-width="3"/>
      <line x1="19" y1="82" x2="41" y2="82" stroke="${c}" stroke-width="3"/>`;
  } else if (type === 'bow') {
    items = `
      <line x1="60" y1="64" x2="86" y2="72" stroke="${c}" stroke-width="6" stroke-linecap="round"/>
      <line x1="60" y1="64" x2="82" y2="86" stroke="${c}" stroke-width="6" stroke-linecap="round"/>
      <path d="M96 30 C120 60 120 100 96 130" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
      <line x1="96" y1="30" x2="96" y2="130" stroke="${c}" stroke-width="2"/>
      <line x1="62" y1="80" x2="112" y2="80" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
      <path d="M112 80 l-9 -5 v10 z" fill="#fff"/>`;
  }
  return `<svg viewBox="0 0 120 160" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}${items}</svg>`;
}

// ===== キーボード操作 =====
document.addEventListener('keydown', (e) => {
  // F: 全画面の切り替え（小さい画面でブラウザの枠ぶん広く使える）。戦闘中は F もタイピングの文字なので使わない
  if (e.code === 'KeyF' && !e.repeat && !$('view-battle').classList.contains('active') && !$('view-practice').classList.contains('active')) {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => {});
    return;
  }
  // チュートリアルのステージ選び: Esc でステージ選択へ
  if (e.code === 'Escape' && $('view-tutorial').classList.contains('active')) {
    e.preventDefault();
    show('stages');
    return;
  }
  // 強化画面・練習のモードえらび: Esc でホームへ
  if (e.code === 'Escape' && ($('view-upgrade').classList.contains('active') || $('view-practice-select').classList.contains('active'))) {
    e.preventDefault();
    show('home');
  }
});

// ホーム: 出撃 → ステージ選択 / 強化 → 強化画面
document.querySelector('[data-action="start"]').addEventListener('click', () => show('stages'));
document.querySelector('[data-action="upgrade"]').addEventListener('click', () => {
  renderUpgrade();
  show('upgrade');
});

// ホーム: タイピング → 練習のモードえらび / モードをえらぶ → 練習
document.querySelector('[data-action="typing"]').addEventListener('click', () => show('practice-select'));
document.querySelectorAll('[data-practice]').forEach((btn) => {
  btn.addEventListener('click', () => {
    show('practice');
    startPractice(btn.dataset.practice);
  });
});

// ステージ選択 → 戦闘
document.querySelectorAll('[data-stage]').forEach((btn) => {
  btn.addEventListener('click', () => {
    show('battle');
    startBattle(btn.dataset.stage);
  });
});

// 戻る系
document.querySelectorAll('[data-nav]').forEach((btn) => {
  btn.addEventListener('click', () => show(btn.dataset.nav));
});

// ===== 起動 =====
show('home');

// ===== リセット（最初にもどす）: 押すと、かならず一度、本当にいいか聞く =====
const confirmEl = document.getElementById('confirm');
function openConfirm() {
  confirmEl.hidden = false;
  document.getElementById('confirm-no').focus(); // 初めに選ばれているのは「やめる」（まちがえて Enter を押しても消えない）
}
function closeConfirm() { confirmEl.hidden = true; }
document.querySelector('[data-action="reset"]').addEventListener('click', openConfirm);
document.getElementById('confirm-no').addEventListener('click', closeConfirm);
document.getElementById('confirm-yes').addEventListener('click', () => {
  closeConfirm();
  resetAll();
  show('home');
  toast('さいしょに もどしました');
});
document.addEventListener('keydown', (e) => {
  if (!confirmEl.hidden && e.code === 'Escape') { e.preventDefault(); closeConfirm(); }
});
renderBest();
