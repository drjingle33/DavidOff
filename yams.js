'use strict';
// Yams : contre l'ordinateur, ou contre un proche (même écran ou sur son appareil).
// Aucun chronomètre. La partie est gardée sur l'appareil et reprise au retour.
(() => {
  const SETTINGS = 'davidoff-yams-settings', SAVE = 'davidoff-yams-game';
  const FACES = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
  const PIPS = [[5], [1, 9], [1, 5, 9], [1, 3, 7, 9], [1, 3, 5, 7, 9], [1, 3, 4, 6, 7, 9]];
  const sum = d => d.reduce((a, b) => a + b, 0);
  const counts = d => [1, 2, 3, 4, 5, 6].map(v => d.filter(x => x === v).length);
  const run = (d, n) => {
    let length = 0;
    return counts(d).some(c => (length = c ? length + 1 : 0) >= n);
  };
  const number = v => d => v * d.filter(x => x === v).length;
  // [clé, nom, calcul, valeur moyenne attendue (sert à l'ordinateur)]
  const ROWS = [
    ...[1, 2, 3, 4, 5, 6].map(v => ['n' + v, `${FACES[v - 1]} Total des ${v}`, number(v), v * 3]),
    ['brelan', 'Brelan', d => Math.max(...counts(d)) >= 3 ? sum(d) : 0, 22],
    ['carre', 'Carré', d => Math.max(...counts(d)) >= 4 ? sum(d) : 0, 13],
    ['full', 'Full (25)', d => counts(d).includes(3) && counts(d).includes(2) ? 25 : 0, 18],
    ['petite', 'Petite suite (30)', d => run(d, 4) ? 30 : 0, 22],
    ['grande', 'Grande suite (40)', d => run(d, 5) ? 40 : 0, 16],
    ['yams', 'Yams (50)', d => Math.max(...counts(d)) === 5 ? 50 : 0, 10],
    ['chance', 'Chance', sum, 23]
  ];
  const upper = s => ROWS.slice(0, 6).reduce((t, [k]) => t + (s[k] || 0), 0);
  const total = s => ROWS.reduce((t, [k]) => t + (s[k] || 0), 0) + (upper(s) >= 63 ? 35 : 0);
  const isOver = g => g.scores.every(s => ROWS.every(([k]) => k in s));
  const die = () => 1 + Math.floor(Math.random() * 6);

  // --- Ordinateur ---
  function rate(dice, scores) {
    let best = null;
    for (const [key, , score, average] of ROWS) {
      if (key in scores) continue;
      const points = score(dice);
      let value = points - average * .8;
      // Partie haute : trois dés identiques ou plus rapprochent du bonus.
      if (key[0] === 'n' && key.length === 2) value += (points - 3 * Number(key[1])) * 1.2;
      if (!best || value > best.value) best = { key, points, value };
    }
    return best;
  }
  // Quels dés garder : essaie les 32 choix et retient la meilleure moyenne.
  function chooseHeld(dice, scores) {
    let best = null;
    for (let mask = 0; mask < 32; mask++) {
      const trial = dice.slice(), free = [0, 1, 2, 3, 4].filter(i => !(mask & 1 << i));
      let sumValue = 0, n = 0;
      (function fill(k) {
        if (k === free.length) { sumValue += rate(trial, scores).value; n++; return; }
        for (let v = 1; v <= 6; v++) { trial[free[k]] = v; fill(k + 1); }
      })(0);
      const value = sumValue / n;
      if (!best || value > best.value) best = { value, held: dice.map((_, i) => !!(mask & 1 << i)) };
    }
    return best.held;
  }

  // --- Réglages (propres à chaque appareil) ---
  const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
  const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };
  const owner = () => Number(deviceOwner()) || 0;
  const contact = slot => data.contacts.find(c => c.slot === slot);
  const where = () => read(SETTINGS)?.where === 'distance' ? 'distance' : 'ici';
  window.initYamsSettings = () => {
    const select = $('yamsWhere');
    select.value = where();
    select.onchange = () => write(SETTINGS, { where: select.value });
  };

  // --- Partie ---
  const device = Math.random().toString(36).slice(2);
  let game = null, seat = 0, screen = null, seen = 0, thinking = null, armed = null, invitation = null;
  const declined = new Set();
  const myName = () => contact(owner())?.name || 'David';

  function create(slot) {
    // Sur l'appareil d'un proche : partie à distance avec David, et rien d'autre.
    const toDavid = !!owner() && slot === owner();
    const mode = toDavid ? 'distance' : !slot ? 'ordi' : where() === 'distance' ? 'distance' : 'ici';
    return {
      id: Math.random().toString(36).slice(2), mode, slot, toDavid, host: device, ver: 0,
      players: [myName(), toDavid ? 'David' : slot ? contact(slot).name : 'Ordinateur'],
      turn: 0, rolls: 0, dice: [1, 2, 3, 4, 5], held: [false, false, false, false, false],
      scores: [{}, {}], last: ''
    };
  }
  // Une partie gardée par adversaire : en changer ne fait rien perdre.
  const saves = () => read(SAVE) || {};
  const resumable = slot => {
    const g = saves()[slot]?.game, fresh = create(slot);
    return g && g.mode === fresh.mode && g.players[0] === fresh.players[0] ? g : null;
  };
  function keep() { write(SAVE, { ...saves(), [seat ? 'guest' : game.slot]: { game, seat } }); }
  function send() {
    if (game?.mode === 'distance') window.sendGame?.({ game, from: device });
  }
  function changed() { game.ver++; armed = null; keep(); send(); draw(); }

  // Les actions sont les mêmes pour un joueur et pour l'ordinateur.
  function roll() {
    if (game.rolls >= 3 || isOver(game)) return;
    game.dice = game.dice.map((v, i) => game.rolls && game.held[i] ? v : die());
    game.rolls++; game.last = '';
    changed();
  }
  function score(key) {
    const [, label, points] = ROWS.find(r => r[0] === key);
    if (!game.rolls || key in game.scores[game.turn]) return;
    const value = points(game.dice);
    game.scores[game.turn][key] = value;
    game.last = `${game.players[game.turn]} : ${label}, ${value} point${value > 1 ? 's' : ''}.`;
    game.turn = 1 - game.turn; game.rolls = 0; game.held = game.held.map(() => false);
    changed();
  }
  const computerTurn = () => game.mode === 'ordi' && game.turn === 1 && !isOver(game);
  const myTurn = () => !isOver(game) && (game.mode === 'ici' || game.turn === seat);

  function think() {
    clearTimeout(thinking);
    if (!screen?.isConnected || !computerTurn()) return;
    thinking = setTimeout(() => {
      if (!screen?.isConnected || !computerTurn()) return;
      if (!game.rolls) return roll();
      const scores = game.scores[1];
      if (game.rolls < 3) {
        const held = chooseHeld(game.dice, scores);
        if (!held.every(Boolean)) { game.held = held; return roll(); }
      }
      score(rate(game.dice, scores).key);
    }, 1100);
  }

  function face(value) {
    const box = el('span'); box.className = 'die-face';
    for (let p = 1; p <= 9; p++) box.append(el('i', ''));
    PIPS[value - 1].forEach(p => box.children[p - 1].className = 'pip');
    return box;
  }

  function draw() {
    if (!screen?.isConnected) return;
    const over = isOver(game), mine = myTurn(), name = game.players[game.turn];
    const message = el('p'); message.className = 'yams-turn'; message.setAttribute('role', 'status');
    if (over) {
      const [a, b] = game.scores.map(total);
      message.textContent = a === b ? `Égalité : ${a} partout !`
        : `🏆 ${game.players[a > b ? 0 : 1]} gagne : ${Math.max(a, b)} à ${Math.min(a, b)} !`;
    } else if (game.mode === 'ici') message.textContent = `Au tour de ${name}`;
    else message.textContent = mine ? 'À toi de jouer !' : `${name} joue…`;

    const dice = el('div'); dice.className = 'dice';
    game.dice.forEach((value, i) => {
      const b = button('', () => { game.held[i] = !game.held[i]; changed(); });
      b.className = game.held[i] ? 'die held' : 'die';
      b.disabled = !mine || !game.rolls || game.rolls >= 3;
      b.setAttribute('aria-label', game.rolls ? `Dé ${value}${game.held[i] ? ', gardé' : ''}` : 'Dé pas encore lancé');
      b.append(game.rolls ? face(value) : el('span', '?'), el('small', game.held[i] ? '🔒 gardé' : ''));
      dice.append(b);
    });
    const go = button(game.rolls >= 3 ? 'Choisis une ligne' : `🎲 Lancer (${3 - game.rolls})`, roll);
    go.className = 'go'; go.disabled = !mine || game.rolls >= 3;
    go.hidden = over;

    const table = el('table'); table.className = 'sheet';
    const head = el('tr'); head.append(el('th', ''));
    game.players.forEach((p, i) => {
      const th = el('th', p); if (!over && i === game.turn) th.className = 'active'; head.append(th);
    });
    table.append(head);
    const line = (label, values, className) => {
      const tr = el('tr'); tr.className = className;
      tr.append(el('th', label));
      values.forEach(v => { const td = el('td'); td.append(v); tr.append(td); });
      table.append(tr);
    };
    ROWS.forEach(([key, label, points], index) => {
      line(label, game.scores.map((s, i) => {
        if (key in s) return String(s[key]);
        if (i !== game.turn || !mine || !game.rolls) return '';
        const value = points(game.dice);
        // Barrer une ligne (0 point) demande un second toucher.
        // Minimum : trois dés identiques en partie haute (bonus), sinon la combinaison réussie.
        const reached = index < 6 ? value >= 3 * (index + 1) : value > 0;
        const b = button(armed === key ? 'Barrer ?' : `${reached ? '✓' : '✗'} ${value}`, () => {
          if (!value && armed !== key) { armed = key; draw(); return; }
          score(key);
        });
        b.className = reached ? 'offer ok' : 'offer low';
        b.setAttribute('aria-label', `${label} : ${value} points, minimum ${reached ? 'atteint' : 'non atteint'}`);
        return b;
      }), '');
      if (index === 5) line('Bonus (35 si 63)',
        game.scores.map(s => upper(s) >= 63 ? '35' : `${upper(s)}/63`), 'sub');
    });
    line('TOTAL', game.scores.map(s => String(total(s))), 'total');

    const info = el('p', game.last); info.className = 'yams-info';
    if (game.mode === 'distance' && !over) {
      const other = game.players[1 - seat];
      if (!window.sendGame?.ready()) info.textContent = 'Pas de connexion au compte : la partie à distance ne peut pas commencer.';
      else if (Date.now() - seen > 8000) info.textContent = `En attente de ${other} : DavidOff doit être ouvert sur son appareil.`;
    }
    const table1 = el('div'); table1.className = 'yams-table';
    dice.hidden = over;
    table1.append(message, dice, go, info);
    // « Nouvelle partie » : toujours confirmé tant que la partie n'est pas finie.
    if (game.mode !== 'distance' || seat === 0) table1.append(button('🔄 Nouvelle partie', () => {
      if (!isOver(game) && !confirm('Arrêter cette partie et recommencer ?')) return;
      game = create(game.slot); seat = 0; seen = 0; armed = null; keep(); send(); draw();
    }));
    if (seat === 0 && !owner()) table1.append(button('👥 Changer d’adversaire', () => { show('games'); yamsGame(); }));
    screen.replaceChildren(table1, table);
    think();
  }

  function open() {
    document.body.classList.add('playing');
    screen = el('div'); screen.className = 'yams';
    $('content').append(screen);
    draw();
    // En partie à distance : on redit régulièrement où en est la partie (message perdu, arrivée en retard).
    const here = screen;
    let waiting = null;
    const beat = setInterval(() => {
      if (!here.isConnected) { clearInterval(beat); return; }
      if (game.mode !== 'distance') return;
      send();
      const state = `${!!window.sendGame?.ready()} ${Date.now() - seen > 8000}`;
      if (state !== waiting) { waiting = state; draw(); }
    }, 2000);
  }

  function start(slot) {
    const saved = resumable(slot);
    game = saved && !isOver(saved) ? saved : create(slot);
    seat = 0; seen = 0; armed = null; keep();
    show('games'); open(); send();
  }
  // Choix de l'adversaire avec les photos.
  window.yamsGame = () => {
    screen = null;
    title(owner() ? 'Joue avec David' : 'Contre qui veux-tu jouer ?');
    const list = el('div'); list.className = 'yams-choice';
    const add = (slot, name, photo, icon) => {
      const b = button('', () => start(slot));
      if (photo) { const img = el('img'); img.src = photo; img.alt = ''; b.append(img); }
      else { const p = el('div', icon); p.className = 'placeholder'; p.setAttribute('aria-hidden', 'true'); b.append(p); }
      b.append(el('span', name));
      const g = resumable(slot);
      if (g && !isOver(g) && g.ver) b.append(el('small', '▶️ Partie en cours'));
      list.append(b);
    };
    if (owner()) add(owner(), 'David', davidPhoto(), '👤');
    else {
      add(0, 'Ordinateur', null, '🤖');
      for (const c of data.contacts) add(c.slot, c.name, c.photo, '👤');
    }
    $('content').append(list);
  };

  // --- Invitation reçue d'un autre appareil ---
  let ringing = null;
  const inCall = () => document.body.classList.contains('calling');
  function hush() {
    if (!ringing) return;
    clearTimeout(ringing); ringing = null;
    if (!inCall()) window.ringStop?.();
  }
  function dismiss() { hush(); invitation?.box.remove(); invitation = null; }
  function invite(g) {
    if (invitation?.game.id === g.id) { invitation.game = g; invitation.at = Date.now(); return; }
    dismiss();
    const box = el('div'); box.id = 'yamsInvite'; box.setAttribute('role', 'alertdialog');
    const current = invitation = { game: g, box, at: Date.now() };
    box.append(el('p', `🎲 ${g.players[0]} t’invite à jouer au Yams`), button('Jouer', () => {
      game = current.game; seat = 1; seen = Date.now(); armed = null; keep(); dismiss();
      show('games'); open(); send();
    }), button('Plus tard', () => { declined.add(g.id); dismiss(); }));
    document.body.append(box);
    if (!inCall()) { stopPreview(); window.ringStart?.(g.slot); ringing = setTimeout(hush, 12000); }
  }
  setInterval(() => { if (invitation && Date.now() - invitation.at > 8000) dismiss(); }, 2000);

  document.addEventListener('gamemessage', ({ detail }) => {
    const g = detail?.game;
    if (!g || g.mode !== 'distance' || detail.from === device) return;
    const playing = screen?.isConnected && game?.mode === 'distance';
    if (playing && game.id === g.id) {
      const back = Date.now() - seen > 8000;
      seen = Date.now();
      if (g.ver > game.ver) { game = g; armed = null; keep(); draw(); }
      else if (back) draw();
      return;
    }
    // Un proche invite David ; David invite le proche désigné.
    const forMe = g.toDavid ? !owner() : !!owner() && g.slot === owner();
    if (!forMe || isOver(g) || declined.has(g.id)) return;
    // L'hôte a recommencé : on suit sans redemander.
    if (playing && seat === 1 && game.host === g.host) {
      game = g; seen = Date.now(); armed = null; keep(); draw(); return;
    }
    // Retour dans une partie déjà acceptée : on reprend la version la plus avancée.
    const saved = saves().guest;
    invite(saved?.game.id === g.id && saved.game.ver > g.ver ? saved.game : g);
  });
})();
