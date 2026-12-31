(function () {
  const S = window.Shogi;
  const { button, el, ask } = window.TKBoard;
  const $ = id => document.getElementById(id);
  // index.html?size=5 で、五五将棋
  const size = new URLSearchParams(location.search).get('size') === '5' ? 5 : 9;
  if (size === 5) {
    document.title = '25マス将棋';
    $('name').textContent = '25マス将棋';
    $('rule-size').textContent = '盤は5×5（五五将棋）。駒は王・飛・角・銀・金・歩が1枚ずつ。いちばん奥の1段に入ると成れる';
  }

  let picked = null; // { from } か { drop }

  function piece(t, side, flip) {
    const box = el('span', `koma${(side === 1) !== flip ? ' turned' : ''}${t > 8 ? ' promoted' : ''}`);
    // 後手の王は、玉
    box.appendChild(el('span', '', t === 8 && side === 1 ? '玉' : S.NAME[t]));
    return box;
  }

  function render(game, mine, commit) {
    if (!mine) picked = null;
    const moves = mine ? S.legal(game) : [];
    const chosen = m => picked && (picked.drop ? m.drop === picked.drop : m.from === picked.from);
    const again = () => render(game, mine, commit);
    const select = next => {
      picked = picked && picked.from === next.from && picked.drop === next.drop ? null : next;
      again();
    };

    function go(list) {
      picked = null;
      // 成るかどうかをえらべるときは聞く
      if (list.length === 2) ask('成りますか？', [['成る', true], ['成らない', false]], yes => commit(list.find(m => m.promote === yes)));
      else commit(list[0]);
    }

    const order = [...Array(size * size).keys()];
    if (game.flip) order.reverse();
    const board = $('board');
    board.style.gridTemplateColumns = board.style.gridTemplateRows = `repeat(${size}, 1fr)`;
    board.className = size === 5 ? 'mini' : '';
    board.replaceChildren(...order.map(i => {
      const v = game.board[i];
      const side = v > 0 ? 0 : 1;
      const targets = moves.filter(m => chosen(m) && m.to === i);
      const own = v && side === game.side && moves.some(m => m.from === i);
      const b = button('', 'cell', () => (targets.length ? go(targets) : select({ from: i })));
      b.disabled = !(targets.length || own);
      if (targets.length) b.className += ' target';
      if (picked && picked.from === i) b.className += ' picked';
      if (game.last && game.last.to === i) b.className += ' last';
      b.ariaLabel = `${Math.floor(i / size) + 1}段${(i % size) + 1}列${v ? ` ${S.NAME[Math.abs(v)]}` : ''}`;
      if (v) b.appendChild(piece(Math.abs(v), side, game.flip));
      return b;
    }));

    // 持ち駒。下が自分の側
    const bottom = game.flip ? 1 : 0;
    for (const [id, side] of [['hand-bottom', bottom], ['hand-top', 1 - bottom]]) {
      const list = [];
      for (let t = 7; t >= 1; t--) {
        const n = game.hands[side][t];
        if (!n) continue;
        const can = side === game.side && moves.some(m => m.drop === t);
        const b = button(`${S.NAME[t]}${n > 1 ? `×${n}` : ''}`, `hand${picked && picked.drop === t && side === game.side ? ' on' : ''}`, () => select({ drop: t }));
        b.disabled = !can;
        list.push(b);
      }
      $(id).replaceChildren(el('span', 'label', `${side ? '後手' : '先手'}の持ち駒${list.length ? '' : ' なし'}`), ...list);
    }
  }

  window.TKBoard.start({
    store: `tkshogi-settings-${size}`,
    sides: ['先手', '後手'],
    create: () => { picked = null; return S.createGame(size); },
    side: game => game.side,
    cpu: S.cpuMove,
    play: S.play,
    check: game => S.inCheck(game, game.side),
    result: game => ({ side: game.winner, reason: game.reason }),
    render,
  });
})();
