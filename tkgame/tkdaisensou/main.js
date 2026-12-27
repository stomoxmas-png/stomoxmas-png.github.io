'use strict';

// ===== ポイント・レベル・強化 =====
// ポイントは戦闘に勝つと貯まり、強化で使うと減る。保存されるので次に開いても残る。
// レベルはキャラごとに持ち、最初は全員レベル1。強化画面で自分で選んでポイントを使って上げる。
const POINTS_KEY = 'tkgame.points';
const LEVELS_KEY = 'tkgame.levels';
const HISTORY_KEY = 'tkgame.history';
const UNLOCK_KEY = 'tkgame.unlocked';
const WIN_POINTS = 50;      // 戦闘に勝ったときにもらえるポイント
const UPGRADE_COST = 150;   // 強化1回（レベル+1）に使うポイント（キャラごとに upgradeCost があればそちら）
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
const levels = { sword: 1, shield: 1, bow: 1, great: 1 };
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
function awardPoints(n) {
  PLAYER.points += n;
  writeJson(POINTS_KEY, PLAYER.points);
  renderPoints();
  return { gained: n };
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

// ===== ステージ定義 =====
// enemies: そのステージで出てくる敵の数（難易度の違いは敵の数） / spawn: 敵が出てくる間隔（秒）
const STAGES = {
  easy:   { no: 1, name: 'かんたん',   enemies: 6,  spawn: 1.5 },
  normal: { no: 2, name: 'ふつう',     enemies: 12, spawn: 1.5 },
  hard:   { no: 3, name: 'むずかしい', enemies: 20, spawn: 1.5 },
};

// ===== キャラクター定義 =====
// range は [最小段階, 最大段階]（1=近 / 2=中 / 3=遠）。最小段階より手前の敵は攻撃できない。
// interval は攻撃の間隔（秒）。limit は1回の戦闘で出せる数、cooldown は専用の待ち時間（秒）、size は体の大きさ（倍）、body は体がぶつかる距離（px）。
// unlockCost は解放（進化）に使うポイント、upgradeCost は強化1回のポイント。いずれも無ければ共通の値。atk / hp はレベル1のとき。growAtk / growHp はレベルが1上がるごとの増え方。
const CHARS = {
  sword: {
    name: '剣士', item: '剣を持った人間', color: '#ff4fd8',
    atk: 5, hp: 3, growAtk: 1, growHp: 1, range: [1, 1], interval: 0.8,
    desc: '攻撃力が高いが、体力が低い',
  },
  shield: {
    name: '盾持ち', item: '盾を持った人間', color: '#38e8ff',
    atk: 3, hp: 5, growAtk: 1, growHp: 1, range: [1, 1], interval: 1.0,
    desc: '体力が高いが、攻撃力が低い',
  },
  bow: {
    name: '弓使い', item: '弓を持った人間', color: '#5dffa0',
    atk: 4, hp: 3, growAtk: 1, growHp: 1, range: [2, 2], interval: 1.2,
    desc: '少し離れた敵を攻撃できるが、すぐ前の敵は攻撃できない',
  },
  // 大剣士: 最初は使えない。400pt で進化（解放）。体が大きい。出せるのは2体まで、出すのに15秒かかる
  great: {
    name: '大剣士', item: '大きな剣を持った人間', color: '#ffe14a',
    atk: 7, hp: 7, growAtk: 1, growHp: 1, range: [1, 1], interval: 1.2,
    limit: 2, cooldown: 15, size: 1.4, body: 70,
    unlockCost: 400, upgradeCost: 400,
    desc: '体が大きく頑丈。2体までで、出すのに15秒かかる',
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
// 射程の表示（例: 剣士・盾持ち「1 近距離」、弓使い「3 遠距離」）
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
  if (name !== 'battle') stopBattle(); // 戦闘画面を離れたら戦闘を止める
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
function charSvg(type) {
  const c = CHARS[type].color;
  if (type === 'great') return greatSvg(c);
  const body = `
    <circle cx="60" cy="34" r="16" fill="#0b1026" stroke="${c}" stroke-width="5"/>
    <line x1="60" y1="50" x2="60" y2="100" stroke="${c}" stroke-width="6" stroke-linecap="round"/>
    <line x1="60" y1="100" x2="42" y2="144" stroke="${c}" stroke-width="6" stroke-linecap="round"/>
    <line x1="60" y1="100" x2="78" y2="144" stroke="${c}" stroke-width="6" stroke-linecap="round"/>`;
  let items = '';
  if (type === 'sword') {
    items = `
      <line x1="60" y1="64" x2="86" y2="78" stroke="${c}" stroke-width="6" stroke-linecap="round"/>
      <line x1="60" y1="64" x2="38" y2="84" stroke="${c}" stroke-width="6" stroke-linecap="round"/>
      <line x1="86" y1="78" x2="104" y2="22" stroke="#fff" stroke-width="6" stroke-linecap="round"/>
      <line x1="78" y1="68" x2="96" y2="84" stroke="${c}" stroke-width="6" stroke-linecap="round"/>`;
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
  // F: 全画面の切り替え（小さい画面でブラウザの枠ぶん広く使える）
  if (e.code === 'KeyF' && !e.repeat) {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => {});
    return;
  }
  // 強化画面: Esc でホームへ
  if (e.code === 'Escape' && $('view-upgrade').classList.contains('active')) {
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
