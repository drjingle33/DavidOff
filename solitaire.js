'use strict';
// Solitaire adapté : un toucher déplace la carte, sans chronomètre ni points. Aide et annulation.
(() => {
  const SUITS = ['♥', '♠', '♦', '♣'], NAMES = ['cœur', 'pique', 'carreau', 'trèfle'];
  const LEVELS = {
    facile: { label: 'Facile', top: 6, cols: 4, open: true },
    moyen: { label: 'Moyen', top: 9, cols: 5, open: false },
    normal: { label: 'Normal', top: 13, cols: 7, open: false }
  };
  const label = r => ({ 1: 'A', 11: 'V', 12: 'D', 13: 'R' })[r] || String(r);
  const last = a => a[a.length - 1];
  const copy = g => JSON.parse(JSON.stringify(g));

  function shuffle(level) {
    const L = LEVELS[level], deck = [];
    for (let s = 0; s < 4; s++) for (let r = 1; r <= L.top; r++) deck.push({ r, s, up: false });
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    const cols = Array.from({ length: L.cols }, (_, i) => deck.splice(0, i + 1));
    cols.forEach(c => c.forEach((card, i) => { card.up = L.open || i === c.length - 1; }));
    return { level, cols, stock: deck, waste: [], found: [[], [], [], []] };
  }

  // Où peut aller la carte ? 'f' (pile du haut), un numéro de colonne, ou null.
  function target(g, col, i) {
    const L = LEVELS[g.level], from = col === 'w' ? g.waste : g.cols[col];
    const card = from[i];
    if (!card?.up) return null;
    if (i === from.length - 1 && card.r === g.found[card.s].length + 1) return 'f';
    const fits = g.cols.findIndex((c, n) => {
      const under = last(c);
      return n !== col && under && under.up && under.r === card.r + 1 && under.s % 2 !== card.s % 2;
    });
    if (fits >= 0) return fits;
    const empty = g.cols.findIndex(c => !c.length);
    // Inutile de promener une carte déjà seule au bas de sa colonne.
    return empty >= 0 && (L.open || card.r === L.top) && (col === 'w' || i > 0) ? empty : null;
  }
  function move(g, col, i, to) {
    const from = col === 'w' ? g.waste : g.cols[col];
    const moved = from.splice(i);
    if (to === 'f') g.found[moved[0].s].push(...moved);
    else g.cols[to].push(...moved);
    if (col !== 'w' && from.length) last(from).up = true;
  }
  function draw(g) {
    if (g.stock.length) g.waste.push({ ...g.stock.pop(), up: true });
    else g.stock = g.waste.reverse().map(c => ({ ...c, up: false })), g.waste = [];
  }
  // Un coup qui fait avancer la partie : [colonne, position, destination].
  function useful(g) {
    for (let n = 0; n < g.cols.length; n++) {
      const c = g.cols[n];
      if (c.length && target(g, n, c.length - 1) === 'f') return [n, c.length - 1, 'f'];
    }
    for (let n = 0; n < g.cols.length; n++) {
      const i = g.cols[n].findIndex(x => x.up);
      if (i < 0) continue;
      const to = target(g, n, i);
      if (to !== null && to !== 'f' && (i > 0 || g.cols[to].length)) return [n, i, to];
    }
    const i = g.waste.length - 1, to = i < 0 ? null : target(g, 'w', i);
    return to === null ? null : ['w', i, to];
  }
  const won = g => g.found.every(f => f.length === LEVELS[g.level].top);
  // Donne de préférence une partie qu'on peut réussir : on la joue d'abord « à blanc ».
  function deal(level) {
    let g;
    for (let attempt = 0; attempt < 300; attempt++) {
      g = shuffle(level);
      const trial = copy(g);
      for (let step = 0, idle = 0; step < 600 && idle <= trial.stock.length + trial.waste.length + 1; step++) {
        const m = useful(trial);
        if (m) { move(trial, ...m); idle = 0; } else { draw(trial); idle++; }
      }
      if (won(trial)) break;
    }
    return g;
  }

  window.solitaireGame = () => {
    document.body.classList.add('playing');
    let level = 'facile';
    try { level = LEVELS[localStorage.getItem('davidoff-solitaire')] ? localStorage.getItem('davidoff-solitaire') : level; } catch {}
    let g = deal(level), history = [], hint = null, said = '';
    const area = el('div'); area.className = 'solitaire';
    $('content').append(area);

    const restart = () => { g = deal(level); history = []; hint = null; said = ''; render(); };
    function play(col, i) {
      const to = target(g, col, i);
      hint = null;
      if (to === null) { said = 'Cette carte ne peut pas bouger pour le moment.'; render(); return; }
      history.push(copy(g)); move(g, col, i, to); said = ''; render();
    }
    function view(card, action, name) {
      const b = button('', action);
      b.className = 'card';
      if (!card) { b.classList.add('empty'); b.textContent = name || ''; }
      else if (!card.up) { b.classList.add('back'); b.setAttribute('aria-label', 'Carte cachée'); b.disabled = !action; }
      else {
        if (card.s % 2 === 0) b.classList.add('red');
        b.append(el('strong', label(card.r) + SUITS[card.s]), el('span', SUITS[card.s]));
        b.setAttribute('aria-label', `${label(card.r)} de ${NAMES[card.s]}`);
      }
      return b;
    }
    function render() {
      const bar = el('div'); bar.className = 'solitaire-bar';
      for (const [key, L] of Object.entries(LEVELS)) {
        const b = button(L.label, () => {
          level = key;
          try { localStorage.setItem('davidoff-solitaire', key); } catch {}
          restart();
        });
        if (key === level) { b.className = 'chosen'; b.setAttribute('aria-pressed', 'true'); }
        bar.append(b);
      }
      bar.append(button('💡 Aide', () => {
        hint = useful(g);
        said = hint ? 'Touche la carte entourée.'
          : g.stock.length || g.waste.length > 1 ? 'Touche la pioche.' : 'Plus de coup : annule ou recommence.';
        if (!hint) hint = ['stock'];
        render();
      }), button('↩️ Annuler', () => { if (history.length) { g = history.pop(); hint = null; said = ''; render(); } }),
      button('🔄 Nouvelle partie', restart));

      const table = el('div'); table.className = 'solitaire-table';
      table.style.setProperty('--cols', Math.max(g.cols.length, 6));
      const top = el('div'); top.className = 'solitaire-row';
      const stock = view(g.stock.length ? { up: false } : null, () => {
        if (!g.stock.length && !g.waste.length) return;
        history.push(copy(g)); draw(g); hint = null; said = ''; render();
      }, '↻');
      stock.setAttribute('aria-label', 'Pioche');
      if (hint?.[0] === 'stock') stock.classList.add('hint');
      const waste = view(last(g.waste), () => g.waste.length && play('w', g.waste.length - 1));
      if (hint?.[0] === 'w') waste.classList.add('hint');
      const piles = el('div'); piles.className = 'solitaire-found';
      g.found.forEach((f, s) => piles.append(view(last(f), null, SUITS[s])));
      top.append(stock, waste, piles);

      const cols = el('div'); cols.className = 'solitaire-row';
      g.cols.forEach((c, n) => {
        const col = el('div'); col.className = 'solitaire-col';
        c.forEach((card, i) => {
          const b = view(card, card.up ? () => play(n, i) : null);
          if (hint?.[0] === n && hint[1] === i) b.classList.add('hint');
          col.append(b);
        });
        if (!c.length) col.append(view(null, null));
        cols.append(col);
      });
      const message = el('p', won(g) ? '🏆 Bravo ! Tu as gagné !' : said);
      message.setAttribute('role', 'status'); message.className = 'solitaire-message';
      table.append(top, cols);
      area.replaceChildren(bar, message, table);
    }
    render();
  };
})();
