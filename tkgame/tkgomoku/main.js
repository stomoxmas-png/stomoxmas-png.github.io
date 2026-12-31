(function () {
  const G = window.Gomoku;
  const { button, el } = window.TKBoard;
  const COLOR = ['黒', '白'];
  window.TKBoard.start({
    store: 'tkgomoku-settings',
    sides: COLOR,
    create: G.createGame,
    side: game => game.turn - 1,
    cpu: G.cpuMove,
    play: G.play,
    result: game => ({ side: game.winner - 1, reason: game.winner ? '5つならんだ' : '盤が埋まった' }),
    render(game, mine, commit) {
      const board = document.getElementById('board');
      board.style.gridTemplateColumns = board.style.gridTemplateRows = `repeat(${game.size}, 1fr)`;
      board.replaceChildren(...game.board.map((v, i) => {
        const b = button('', 'cell', () => commit(i));
        b.disabled = !mine || !!v;
        b.ariaLabel = `${Math.floor(i / game.size) + 1}行${(i % game.size) + 1}列${v ? ` ${COLOR[v - 1]}` : ''}`;
        if (v) b.appendChild(el('span', `stone ${v === 1 ? 'black' : 'white'}${game.last === i ? ' last' : ''}${game.line.includes(i) ? ' line' : ''}`));
        return b;
      }));
    },
  });
})();
