// 全ゲーム共通の BGM と効果音。素材ファイルは使わず、Web Audio で鳴らす（曲はオリジナル）
// 読みこみ: <script src="../sound.js" data-bgm="曲の名前"></script>（ゲームの script より前）
// 鳴らす: window.TKSound?.play('名前') ／ 曲をかえる: window.TKSound?.bgm('名前')（null で止める）
(function () {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  const STORE = 'tk-sound';
  const settings = { bgm: true, se: true };
  try { Object.assign(settings, JSON.parse(localStorage.getItem(STORE))); } catch (e) { /* 保存がなくても鳴る */ }

  // 1小節は8つ。chords は小節ごとの和音の根（半音）、melody は和音の根からの半音（null は休み）
  const SONGS = {
    battle: { bpm: 138, root: 45, wave: 'square', chords: [0, -4, -2, -5], melody: [12, null, 15, 12, 19, null, 17, 15], drum: true },
    typing: { bpm: 126, root: 48, wave: 'square', chords: [0, 7, 9, 5], melody: [12, 16, 19, 16, 24, null, 19, null], drum: true },
    hands: { bpm: 108, root: 50, wave: 'triangle', chords: [0, 5, 7, 0], melody: [12, null, 16, null, 19, 16, 12, null] },
    chase: { bpm: 160, root: 47, wave: 'square', chords: [0, 3, 5, 6], melody: [12, 15, 12, 19, 12, 18, 17, 15], drum: true },
    village: { bpm: 84, root: 45, wave: 'sine', chords: [0, 5, 3, 7], melody: [12, null, null, 15, 19, null, 17, null] },
    night: { bpm: 68, root: 40, wave: 'sine', chords: [0, 1, 0, -2], melody: [12, null, null, null, 18, null, null, null] },
    cards: { bpm: 112, root: 48, wave: 'triangle', chords: [0, 9, 5, 7], melody: [16, null, 19, 21, null, 19, 16, null], drum: true },
    lounge: { bpm: 92, root: 46, wave: 'triangle', chords: [2, 7, 0, 9], melody: [12, 15, null, 19, 22, null, 19, null] },
    space: { bpm: 76, root: 43, wave: 'sine', chords: [0, 4, 5, 2], melody: [24, null, 19, null, 28, null, 26, null] },
    cave: { bpm: 72, root: 41, wave: 'sine', chords: [0, 3, -2, 0], melody: [19, null, null, 22, null, 24, null, null] },
    money: { bpm: 118, root: 52, wave: 'triangle', chords: [0, 5, 2, 7], melody: [12, 19, 16, 19, 24, 19, 16, null] },
  };

  // 効果音: [高さHz, 始まる秒, 長さ秒, 音の形, 終わりの高さHz]。noise は形を 'noise' に
  const SOUNDS = {
    click: [[660, 0, 0.05, 'square']],
    count: [[660, 0, 0.12, 'square']],
    drop: [[420, 0, 0.1, 'sine', 200]],
    boom: [[200, 0, 0.25, 'noise'], [100, 0, 0.25, 'square', 40]],
    even: [[440, 0, 0.12, 'triangle'], [440, 0.16, 0.2, 'triangle']],
    card: [[1800, 0, 0.05, 'noise'], [320, 0.01, 0.05, 'triangle', 200]],
    draw: [[900, 0, 0.09, 'noise']],
    type: [[1200, 0, 0.025, 'square']],
    ok: [[880, 0, 0.07, 'square'], [1320, 0.07, 0.1, 'square']],
    miss: [[180, 0, 0.18, 'sawtooth', 110]],
    hit: [[400, 0, 0.1, 'noise'], [150, 0, 0.1, 'square', 60]],
    shoot: [[900, 0, 0.1, 'sawtooth', 200]],
    spawn: [[300, 0, 0.12, 'triangle', 700]],
    jump: [[260, 0, 0.14, 'square', 620]],
    coin: [[988, 0, 0.06, 'square'], [1319, 0.06, 0.14, 'square']],
    levelup: [[523, 0, 0.08, 'square'], [659, 0.08, 0.08, 'square'], [784, 0.16, 0.08, 'square'], [1047, 0.24, 0.2, 'square']],
    fever: [[523, 0, 0.1, 'sawtooth', 1047], [659, 0.1, 0.1, 'sawtooth', 1319], [784, 0.2, 0.3, 'sawtooth', 1568]],
    merge: [[440, 0, 0.16, 'sine', 880]],
    alert: [[740, 0, 0.12, 'square'], [740, 0.18, 0.12, 'square']],
    call: [[784, 0, 0.1, 'square'], [1175, 0.1, 0.22, 'square']],
    win: [[523, 0, 0.14, 'square'], [523, 0.16, 0.08, 'square'], [659, 0.26, 0.14, 'square'], [784, 0.42, 0.14, 'square'], [1047, 0.58, 0.45, 'square']],
    lose: [[392, 0, 0.2, 'triangle'], [370, 0.22, 0.2, 'triangle'], [349, 0.44, 0.2, 'triangle'], [262, 0.66, 0.5, 'triangle', 220]],
  };

  const script = document.currentScript;
  let song = (script && script.dataset.bgm) || null;
  let ctx = null;
  let noise = null;
  let timer = null;
  let step = 0;
  let next = 0;
  let played = 0;
  const lastAt = {};

  const hz = note => 440 * 2 ** ((note - 69) / 12);

  function tone(freq, at, length, wave, volume, end) {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + length);
    gain.connect(ctx.destination);
    let source;
    if (wave === 'noise') {
      source = ctx.createBufferSource();
      source.buffer = noise;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = freq;
      source.connect(filter);
      filter.connect(gain);
    } else {
      source = ctx.createOscillator();
      source.type = wave;
      source.frequency.setValueAtTime(freq, at);
      if (end) source.frequency.exponentialRampToValueAtTime(end, at + length);
      source.connect(gain);
    }
    source.start(at);
    source.stop(at + length + 0.02);
  }

  // 少し先の分まで予約する
  function schedule() {
    const s = SONGS[song];
    if (!s || ctx.state !== 'running') return;
    const eighth = 30 / s.bpm;
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
    while (next < ctx.currentTime + 0.35) {
      const beat = step % 8;
      const bar = Math.floor(step / 8);
      const chord = s.root + s.chords[bar % s.chords.length];
      // 4小節ごとにメロディを少し変える
      const note = s.melody[bar % 8 < 4 ? beat : (beat + 4) % 8];
      if (note !== null) tone(hz(chord + note), next, eighth * 1.6, s.wave, s.wave === 'square' ? 0.025 : 0.06);
      if (beat % 2 === 0) tone(hz(chord - 12 + (beat === 4 ? 7 : 0)), next, eighth * 1.7, 'triangle', 0.09);
      if (s.drum && beat % 4 === 0) tone(150, next, 0.1, 'sine', 0.12, 50);
      if (s.drum && beat % 4 === 2) tone(3000, next, 0.06, 'noise', 0.05);
      next += eighth;
      step++;
    }
  }

  function updateBgm() {
    const on = ctx && settings.bgm && SONGS[song] && !document.hidden;
    if (on && !timer) { timer = setInterval(schedule, 100); schedule(); }
    if (!on && timer) { clearInterval(timer); timer = null; }
  }

  // ブラウザは、操作があるまで音を出せない
  function unlock() {
    if (!ctx) {
      ctx = new Ctx();
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    updateBgm();
  }

  // pitch は高さの倍率
  function play(name, pitch = 1) {
    const list = SOUNDS[name];
    if (!list) return;
    played++;
    if (!ctx || !settings.se) return;
    // 同じ音が重なりすぎないようにする
    const now = ctx.currentTime;
    if (now - (lastAt[name] || -1) < 0.04) return;
    lastAt[name] = now;
    for (const [freq, at, length, wave, end] of list) {
      tone(freq * pitch, now + at, length, wave, wave === 'noise' ? 0.2 : 0.08, end && end * pitch);
    }
  }

  function bgm(name) {
    if (name === song) return;
    song = name;
    step = 0;
    updateBgm();
  }

  window.TKSound = { play, bgm };

  for (const type of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(type, unlock, { capture: true });
  document.addEventListener('visibilitychange', updateBgm);

  // ボタンには自動でクリック音。そのボタンで別の効果音が鳴ったときは、重ねない
  let before = 0;
  const isButton = e => e.target && e.target.closest && e.target.closest('button, a.tab, input[type="checkbox"]');
  document.addEventListener('click', () => { before = played; }, true);
  window.addEventListener('click', e => {
    const b = isButton(e);
    if (b && !b.closest('#tk-sound') && !b.dataset.silent && played === before) play('click');
  });

  // 右下の入り切りボタン
  function addSwitch() {
    const box = document.createElement('div');
    box.id = 'tk-sound';
    box.style.cssText = 'position:fixed;right:6px;bottom:6px;z-index:9999;display:flex;gap:4px;';
    for (const [key, label] of [['bgm', 'BGM'], ['se', '効果音']]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.tabIndex = -1;
      const show = () => {
        b.textContent = `${settings[key] ? '🔊' : '🔇'}${label}`;
        b.style.cssText = `font:12px sans-serif;padding:4px 8px;border-radius:8px;border:1px solid #888;background:#222;color:#fff;cursor:pointer;opacity:${settings[key] ? 0.85 : 0.5};`;
      };
      // ゲームのキー操作を取らないように、フォーカスしない
      b.onmousedown = e => e.preventDefault();
      b.onclick = e => {
        e.stopPropagation();
        settings[key] = !settings[key];
        try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch (err) { /* 保存できなくても切りかわる */ }
        show();
        updateBgm();
      };
      show();
      box.appendChild(b);
    }
    document.body.appendChild(box);
  }
  if (document.body) addSwitch();
  else document.addEventListener('DOMContentLoaded', addSwitch);
})();
