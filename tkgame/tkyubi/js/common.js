// 共通処理: 画面切り替え・ユーティリティ

const $ = (id) => document.getElementById(id);

// 0 以上 n 未満の整数乱数
function randInt(n) {
  return Math.floor(Math.random() * n);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// メッセージ表示。type は "win" / "lose" / ""
function setMessage(el, text, type) {
  el.textContent = text;
  el.className = "message" + (type ? " " + type : "");
}

// 画面切り替え（メニューに戻る、各ゲーム開始時の初期化もここで呼ぶ）
const screenHandlers = {};

function showScreen(name) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  $("screen-" + name).classList.add("active");
  if (screenHandlers[name]) screenHandlers[name]();
}

document.querySelectorAll("[data-goto]").forEach((btn) => {
  btn.addEventListener("click", () => showScreen(btn.dataset.goto));
});
