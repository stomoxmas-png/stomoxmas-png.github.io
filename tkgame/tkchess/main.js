(function () {
  const C = window.Chess;
  const { button, el, ask } = window.TKBoard;
  // 白も黒もぬりつぶしの形を使い、色は CSS でつける（\uFE0E は絵文字にしないため）
  const SHAPE = ['', '♟\uFE0E', '♞\uFE0E', '♝\uFE0E', '♜\uFE0E', '♛\uFE0E', '♚\uFE0E'];
  const NAME = ['', 'ポーン', 'ナイト', 'ビショップ', 'ルーク', 'クイーン', 'キング'];
  let picked = null;

  function render(game, mine, commit) {
    if (!mine) picked = null;
    const moves = mine ? C.legal(game) : [];
    const order = [...Array(64).keys()];
    if (game.flip) order.reverse();
    const board = document.getElementById('board');
    board.style.gridTemplateColumns = board.style.gridTemplateRows = 'repeat(8, 1fr)';
    board.replaceChildren(...order.map(i => {
      const v = game.board[i];
      const targets = moves.filter(m => m.from === picked && m.to === i);
      const own = moves.some(m => m.from === i);
      const b = button('', `cell ${((i >> 3) + (i & 7)) % 2 ? 'dark' : 'light'}`, () => {
        if (!targets.length) {
          picked = picked === i ? null : i;
          render(game, mine, commit);
          return;
        }
        picked = null;
        if (targets.length === 1) commit(targets[0]);
        else ask('なにに成りますか？', targets.map(m => [NAME[m.promote], m]), commit);
      });
      b.disabled = !(targets.length || own);
      if (targets.length) b.className += v ? ' target take' : ' target';
      if (picked === i) b.className += ' picked';
      if (game.last && (game.last.from === i || game.last.to === i)) b.className += ' last';
      b.ariaLabel = `${'abcdefgh'[i & 7]}${8 - (i >> 3)}${v ? ` ${v > 0 ? '白' : '黒'}の${NAME[Math.abs(v)]}` : ''}`;
      if (v) b.appendChild(el('span', `man ${v > 0 ? 'white' : 'black'}`, SHAPE[Math.abs(v)]));
      return b;
    }));
  }

  window.TKBoard.start({
    store: 'tkchess-settings',
    sides: ['白', '黒'],
    create: () => { picked = null; return C.createGame(); },
    side: game => game.side,
    cpu: C.cpuMove,
    play: C.play,
    check: game => C.inCheck(game, game.side),
    result: game => ({ side: game.winner, reason: game.reason }),
    render,
  });
})();
