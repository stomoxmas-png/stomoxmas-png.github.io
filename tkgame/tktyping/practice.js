'use strict';

// タイピングの練習（ホームの「タイピング」ボタン）。
// 制限時間のあいだ、言葉を打ち続ける。クリアはなく、お題を1つ打ち切るごとにポイントが貯まる。
// main.js の PRACTICE / show / awardPoints と、typing.js の pickTopic / createTyper / escapeHtml を使う（呼ばれたときに参照する）。

const pq = (id) => document.getElementById(id);
let P = null; // 練習の状態（練習中だけ入っている）

// ポイントの表示（プラスは + をつける）
function fmtPoints(n) {
  return n > 0 ? `+${n}pt` : `${n}pt`;
}

// ===== 練習の開始・終了 =====
function startPractice(key) {
  stopPractice();
  const mode = PRACTICE.modes[key];
  if (!mode) return;
  if (document.activeElement) document.activeElement.blur();
  P = {
    key, mode,
    count: PRACTICE.countdown,  // 始まる前の 3・2・1 のカウントの残り（0になるまで、時間は進まず、打ってもまだ数えない）
    goTimer: 0,        // 「スタート！」を出している残り秒数
    elapsed: 0,        // 経過時間（秒）
    over: false, raf: 0, last: performance.now(),
    keys: 0,           // 正しく打てた文字の数
    points: 0,         // 今回の練習のポイント（ミスで減るので、マイナスになることもある。時間が切れたとき財布に反映される）
    misses: 0,         // まちがえた数
    words: 0,          // 打ち切った言葉の数
    typing: null,      // { item, typer }
  };
  pq('practice-result').hidden = true;
  pq('pr-mode').textContent = mode.name;
  newPracticeTopic();
  renderPractice();
  renderPracticeCount();
  window.TKSound?.play('count');
  P.raf = requestAnimationFrame(practiceTick);
}

function stopPractice() {
  if (!P) return;
  cancelAnimationFrame(P.raf);
  P = null;
  pq('practice-result').hidden = true;
}

function newPracticeTopic() {
  const item = pickTopic('word', PRACTICE.word);
  P.typing = { item, typer: createTyper(item.yomi) };
}

// ===== 時間を進める =====
function practiceTick(now) {
  if (!P) return;
  const dt = Math.min((now - P.last) / 1000, 0.1); // タブを離れても、時間が一気に飛ばないよう上限をつける
  P.last = now;
  if (!P.over) advancePractice(dt);
  renderPractice();
  if (P.over) return;
  P.raf = requestAnimationFrame(practiceTick);
}

// 3・2・1 のカウント
function renderPracticeCount() {
  const el = pq('practice-count');
  if (P.count > 0) {
    el.hidden = false;
    el.textContent = Math.ceil(P.count);
  } else if (P.goTimer > 0) {
    el.hidden = false;
    el.textContent = 'スタート！';
  } else {
    el.hidden = true;
  }
}

function advancePractice(dt) {
  // 始まる前の 3・2・1。数え終わるまで、制限時間は進まない
  if (P.count > 0) {
    const shown = Math.ceil(P.count);
    P.count -= dt;
    if (P.count <= 0) { P.count = 0; P.goTimer = PRACTICE.goShow; window.TKSound?.play('call'); }
    else if (Math.ceil(P.count) !== shown) window.TKSound?.play('count');
    renderPracticeCount();
    return;
  }
  if (P.goTimer > 0) { P.goTimer -= dt; renderPracticeCount(); }
  P.elapsed = Math.min(P.mode.time, P.elapsed + dt);
  if (P.elapsed >= P.mode.time) finishPractice();
}

// 時間が切れた: 今回のポイントを財布に反映して、結果を出す
// プラスなら財布が増え、マイナスなら財布が減る。ただし、財布は 0 より少なくならない
function finishPractice() {
  P.over = true;
  const r = P.points !== 0 ? awardPoints(P.points) : { gained: 0, clamped: false };
  const speed = Math.round((P.keys * 60) / P.mode.time); // 1分あたりの文字数
  // スコア ＝ 打てた文字数 − ミスの数。最高記録（モードごと）を超えたら更新する
  const rec = recordBest(P.key, P.keys, P.misses);
  window.TKSound?.play(rec.isNew ? 'win' : 'call');
  pq('result-score').innerHTML = `打った文字 <b>${P.keys}</b> − ミス <b>${P.misses}</b> ＝ スコア <b class="${rec.score < 0 ? 'neg' : ''}">${rec.score}</b>`;
  pq('result-best').textContent = rec.isNew
    ? (rec.prev ? `新記録！（それまでの最高記録 ${rec.prev.score}）` : '新記録！（はじめての記録）')
    : `最高記録は ${rec.prev.score}（打った${rec.prev.keys} − ミス${rec.prev.misses}）`;
  pq('result-best').classList.toggle('on', rec.isNew);
  pq('result-keys').textContent = P.keys;
  pq('result-points').textContent = fmtPoints(P.points);
  pq('result-points').classList.toggle('neg', P.points < 0);
  pq('result-clamp').hidden = !r.clamped;
  pq('result-words').textContent = P.words;
  pq('result-miss').textContent = P.misses;
  pq('result-speed').textContent = speed;
  pq('practice-result').hidden = false;
}

// ===== 1文字打つ（正しく打てた1文字ごとにポイント、まちがえると減点） =====
// 1文字 = ローマ字の1キー。たとえば「うんこ」を unko と打てば 4pt（unnko なら 5pt）
function practiceKey(k) {
  if (!P || P.over || P.count > 0) return; // 3・2・1 のあいだは、まだ打てない
  const r = P.typing.typer.key(k);
  if (r === 'miss') {
    P.misses++;
    window.TKSound?.play('miss');
    P.points -= PRACTICE.missPenalty; // まちがえると、ポイントが減る（マイナスになることもある）
    flashPracticeMiss();
  } else {
    P.keys++;                          // 正しく打てた1文字
    window.TKSound?.play(r === 'done' ? 'ok' : 'type');
    P.points += PRACTICE.pointPerKey;  // 1文字ごとにポイントが貯まる
    if (r === 'done') {
      P.words++;
      newPracticeTopic();
    }
  }
  renderPractice();
}

let practiceMissTimer = null;
function flashPracticeMiss() {
  const panel = pq('practice-panel');
  panel.classList.add('miss');
  clearTimeout(practiceMissTimer);
  practiceMissTimer = setTimeout(() => panel.classList.remove('miss'), 160);
}

// ===== 描画 =====
function renderPractice() {
  if (!P) return;
  const left = Math.max(0, P.mode.time - P.elapsed);
  pq('pr-time').textContent = Math.ceil(left);
  pq('pr-bar').style.width = `${(left / P.mode.time) * 100}%`;
  pq('pr-rule').textContent = `1文字 ${PRACTICE.pointPerKey}pt　ミス -${PRACTICE.missPenalty}pt`;
  const b = best[P.key];
  pq('pr-best').textContent = b ? `最高記録 ${b.score}` : '最高記録 まだなし';
  pq('pr-words').textContent = P.words;
  pq('pr-points').textContent = P.points;
  pq('pr-points').classList.toggle('neg', P.points < 0);
  pq('pr-miss').textContent = P.misses;
  const { item, typer } = P.typing;
  pq('pr-text').textContent = item.text;
  const kana = typer.doneKana;
  // 漢字まじりの言葉と読みが同じなら（ひらがなだけの言葉）、読みの行は出さない
  pq('pr-yomi').innerHTML = item.text === item.yomi ? ''
    : `<span class="done">${escapeHtml(kana)}</span>${escapeHtml(item.yomi.slice(kana.length))}`;
  pq('pr-romaji').innerHTML = `<span class="done">${escapeHtml(typer.typed)}</span>${escapeHtml(typer.rest)}`;
}

// ===== 操作 =====
// a〜z: 打つ / Esc: やめてモードえらびへ（ポイントはもらえない） / Enter: 終わったあとにもう一度
document.addEventListener('keydown', (e) => {
  if (!pq('view-practice').classList.contains('active')) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.code === 'Escape') {
    e.preventDefault();
    show('practice-select');
  } else if (e.code === 'Enter' && P && P.over) {
    e.preventDefault();
    if (!e.repeat) startPractice(P.key);
  } else if (/^[a-zA-Z'-]$/.test(e.key)) {
    e.preventDefault();
    if (!e.repeat) practiceKey(e.key);
  } else if (e.code === 'Space') {
    e.preventDefault();
  }
});
pq('practice-retry').addEventListener('click', () => { if (P) startPractice(P.key); });
pq('practice-quit').addEventListener('click', () => show('practice-select'));
