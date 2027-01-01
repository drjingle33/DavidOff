'use strict';
// Jeux : pour en ajouter un, écrire sa fonction puis une ligne dans GAMES.
const GAMES = [
  { icon: '💎', name: 'Bijoux', start: () => jewelsGame('', 'Bijoux') },
  { icon: '💠', name: 'Bijoux calmes', start: () => jewelsGame('#calme', 'Bijoux calmes') },
  { icon: '🍓', name: 'Fruits', start: fruitsGame },
  { icon: '🐱', name: 'Paires', start: pairsGame },
  { icon: '🃏', name: 'Solitaire', start: () => solitaireGame() },
  { icon: '🎲', name: 'Yams', start: () => yamsGame() }
];

$('games').onclick = () => {
  show('games'); title('Choisis un jeu'); $('backGames').hidden = true;
  const menu = el('div'); menu.className = 'tiles';
  for (const g of GAMES) {
    const b = button('', () => { show('games'); g.start(); });
    b.append(el('div', g.icon), el('span', g.name));
    menu.append(b);
  }
  $('content').append(menu);
};

function jewelsGame(mode, name) {
  const frame = el('iframe'); frame.className = 'gameframe'; frame.title = name;
  frame.src = './games/bijoux/index.html' + mode;
  $('content').append(frame);
  document.body.classList.add('playing');
}

function pairsGame() {
  title('Jeu des paires');
  document.body.classList.add('playing');
  const area = el('div'); area.className = 'pairs-game';
  const grid = el('div'); grid.className = 'pairs';
  const message = el('p'); message.setAttribute('role', 'status');
  const replay = button('🔄 Rejouer', startRound);
  replay.hidden = true;
  // Colonnes et rangées choisies par le joueur, gardées sur l'appareil.
  const ANIMALS = ['🐱', '🐶', '🌳', '🐰', '🦊', '🐸', '🐼', '🦁', '🐮', '🐷', '🐵', '🐔'];
  const choice = el('div'); choice.className = 'pairs-choice';
  function chooser(key, word, min, max, initial) {
    let value = initial;
    try { value = Math.min(max, Math.max(min, Number(localStorage.getItem(key)) || initial)); } catch {}
    const row = el('div'), count = el('span'); row.className = 'pairs-size';
    const change = step => {
      value = Math.min(max, Math.max(min, value + step));
      try { localStorage.setItem(key, value); } catch {}
      startRound();
    };
    const less = button('➖', () => change(-1)), more = button('➕', () => change(1));
    less.setAttribute('aria-label', 'Moins de ' + word);
    more.setAttribute('aria-label', 'Plus de ' + word);
    row.append(less, count, more); choice.append(row);
    return () => {
      count.textContent = value + ' ' + word;
      less.disabled = value === min; more.disabled = value === max;
      return value;
    };
  }
  const readCols = chooser('davidoff-pairs-cols', 'colonnes', 2, 6, 3);
  const readRows = chooser('davidoff-pairs-rows', 'rangées', 2, 4, 2);
  area.append(choice, grid, message, replay);
  $('content').append(area);

  function startRound() {
    grid.replaceChildren();
    message.textContent = '';
    replay.hidden = true;
    const cols = readCols(), rows = readRows(), pairs = Math.floor(cols * rows / 2);
    grid.style.setProperty('--cols', cols);
    grid.style.setProperty('--rows', rows);
    const values = ANIMALS.slice(0, pairs).flatMap(a => [a, a])
      .sort(() => Math.random() - .5);
    // Nombre impair de cases : une étoile offerte, déjà retournée.
    if (cols * rows % 2) values.splice(Math.floor(values.length / 2), 0, '⭐');
    let open = [], matched = 0, finished = false;
    values.forEach(v => {
      const b = button('❓', () => {
        if (finished || open.length >= 2 || b.disabled) return;
        b.textContent = v; b.disabled = true; open.push([b, v]);
        if (open.length < 2) return;
        if (open[0][1] === open[1][1]) {
          open = []; matched += 2;
          if (matched === pairs * 2) {
            finished = true;
            message.textContent = 'Bravo ! Tu as trouvé toutes les paires.';
            replay.hidden = false;
          }
        } else {
          const previous = open;
          open = [];
          setTimeout(() => {
            if (!previous[0][0].isConnected || finished) return;
            previous.forEach(([x]) => { x.textContent = '❓'; x.disabled = false; });
          }, 900);
        }
      });
      if (v === '⭐') { b.textContent = v; b.disabled = true; }
      grid.append(b);
    });
  }
  startRound();
}

// Fruits : aligner 3 fruits identiques. Ni chronomètre, ni partie perdue.
function fruitsGame() {
  const SIZE = 6, FRUITS = ['🍓', '🍋', '🍇', '🍏', '🍊'];
  const random = () => Math.floor(Math.random() * FRUITS.length);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let grid, score = 0, selected = null, locked = false, start = null;

  function matches() {
    const found = new Set();
    for (let i = 0; i < SIZE * SIZE; i++) {
      for (const [step, fits] of [[1, i % SIZE <= SIZE - 3], [SIZE, i < SIZE * (SIZE - 2)]]) {
        if (fits && grid[i] === grid[i + step] && grid[i] === grid[i + 2 * step])
          found.add(i).add(i + step).add(i + 2 * step);
      }
    }
    return found;
  }
  const swap = (a, b) => { [grid[a], grid[b]] = [grid[b], grid[a]]; };
  const adjacent = (a, b) =>
    Math.abs(a % SIZE - b % SIZE) + Math.abs(Math.floor(a / SIZE) - Math.floor(b / SIZE)) === 1;
  function hasMove() {
    for (let a = 0; a < SIZE * SIZE; a++) {
      for (const b of [a + 1, a + SIZE]) {
        if (b >= SIZE * SIZE || !adjacent(a, b)) continue;
        swap(a, b); const ok = matches().size > 0; swap(a, b);
        if (ok) return true;
      }
    }
    return false;
  }
  function newGrid() {
    do grid = Array.from({ length: SIZE * SIZE }, random);
    while (matches().size || !hasMove());
  }

  const wrap = el('div'), panel = el('div'), board = el('div'), points = el('p'), message = el('p');
  wrap.className = 'game'; panel.className = 'panel'; board.className = 'board';
  message.setAttribute('role', 'status');
  const cells = Array.from({ length: SIZE * SIZE }, (_, i) => {
    const b = button('', e => { if (e.detail === 0) pick(i); }); // clavier
    b.onpointerdown = e => { start = { i, x: e.clientX, y: e.clientY }; };
    board.append(b);
    return b;
  });
  function draw(popping = new Set()) {
    cells.forEach((b, i) => {
      b.textContent = grid[i] === null ? '' : FRUITS[grid[i]];
      b.classList.toggle('selected', i === selected);
      b.classList.toggle('pop', popping.has(i));
    });
    points.textContent = '⭐ ' + score;
  }

  async function move(a, b) {
    locked = true; selected = null; message.textContent = '';
    swap(a, b); draw();
    let found = matches();
    if (!found.size) { await wait(350); swap(a, b); draw(); }
    while (found.size) {
      score += found.size; draw(found); await wait(400);
      if (!board.isConnected) return;
      found.forEach(i => { grid[i] = null; });
      for (let col = 0; col < SIZE; col++) {
        const kept = [];
        for (let row = SIZE - 1; row >= 0; row--) {
          const v = grid[row * SIZE + col];
          if (v !== null) kept.push(v);
        }
        for (let row = SIZE - 1, k = 0; row >= 0; row--, k++)
          grid[row * SIZE + col] = k < kept.length ? kept[k] : random();
      }
      draw(); await wait(300);
      message.textContent = 'Bravo !';
      found = matches();
    }
    if (!hasMove()) { newGrid(); draw(); message.textContent = 'Nouveaux fruits !'; }
    locked = false;
  }
  function pick(i) {
    if (locked) return;
    if (selected !== null && adjacent(selected, i)) { move(selected, i); return; }
    selected = selected === i ? null : i; draw();
  }
  // Toucher deux voisins, ou glisser le doigt.
  board.onpointerup = e => {
    if (!start) return;
    const { i, x, y } = start; start = null;
    const dx = e.clientX - x, dy = e.clientY - y;
    if (Math.hypot(dx, dy) < 25) { pick(i); return; }
    const to = Math.abs(dx) > Math.abs(dy) ? i + Math.sign(dx) : i + SIZE * Math.sign(dy);
    if (!locked && to >= 0 && to < SIZE * SIZE && adjacent(i, to)) move(i, to);
  };
  board.onpointercancel = () => { start = null; };

  newGrid(); draw();
  panel.append(points, message, button('🔄 Recommencer', () => {
    if (locked) return;
    score = 0; selected = null; message.textContent = ''; newGrid(); draw();
  }));
  wrap.append(board, panel);
  $('content').append(wrap);
  document.body.classList.add('playing');
}

// Depuis un jeu : revenir au choix des jeux.
$('backGames').onclick = () => $('games').onclick();
