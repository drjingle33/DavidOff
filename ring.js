'use strict';
// Sonneries (une mélodie par proche) et propriétaire de l'appareil.
(() => {
  const KEY = 'davidoff-owner'; // '' non choisi, 'tablette', ou numéro du proche
  const TUNES = [[523, 659, 784, 1047], [784, 523, 784, 523], [659, 659, 880, 0, 880], [1047, 784, 659, 523]];
  let context = null, timer = null;

  // Le navigateur n'autorise le son qu'après un premier toucher sur la page.
  function unlock() {
    if (!window.AudioContext) return;
    context ||= new AudioContext();
    if (context.state !== 'running') context.resume();
  }
  document.addEventListener('pointerdown', unlock, true);

  function play(slot) {
    if (context?.state !== 'running') return;
    TUNES[(slot - 1) % TUNES.length].forEach((note, i) => {
      if (!note) return;
      const tone = context.createOscillator(), gain = context.createGain();
      const t = context.currentTime + i * .28;
      tone.frequency.value = note;
      gain.gain.setValueAtTime(.4, t);
      gain.gain.exponentialRampToValueAtTime(.001, t + .26);
      tone.connect(gain).connect(context.destination);
      tone.start(t); tone.stop(t + .28);
    });
  }

  // Musique choisie par proche : fichier gardé sur cet appareil (IndexedDB).
  const store = (mode, action) => new Promise((resolve, reject) => {
    const open = indexedDB.open('davidoff-tunes', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('tunes');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result, tx = db.transaction('tunes', mode), request = action(tx.objectStore('tunes'));
      tx.oncomplete = () => { db.close(); resolve(request.result); };
      tx.onerror = tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
  const saved = slot => store('readonly', s => s.get(slot));

  // Synchronisation : un fichier « tune-<proche>-<date>-<nom> » par proche dans le stockage privé.
  const encode = t => btoa(unescape(encodeURIComponent(t.slice(0, 60)))).replace(/\+/g, '.').replace(/\//g, '_').replace(/=/g, '');
  const decode = t => { try { return decodeURIComponent(escape(atob(t.replace(/\./g, '+').replace(/_/g, '/')))); } catch { return 'Musique'; } };
  const check = ({ data: result, error }) => { if (error) throw error; return result; };
  // N'écrit que si le choix n'a pas changé sur cet appareil pendant l'envoi ou la réception.
  async function replace(slot, before, after) {
    if ((await saved(slot))?.stamp !== before?.stamp) return;
    await store('readwrite', s => after ? s.put(after, slot) : s.delete(slot));
  }
  window.syncTunes = async () => {
    const files = () => client.storage.from(bucket);
    const list = check(await files().list(user.id, { limit: 100, search: 'tune-' }))
      .map(f => f.name).filter(n => n.startsWith('tune-')).sort();
    for (const { slot } of data.contacts) {
      const local = await saved(slot);
      const mine = list.filter(n => n.startsWith(`tune-${slot}-`)), remote = mine.at(-1);
      const drop = async () => { if (mine.length) check(await files().remove(mine.map(n => `${user.id}/${n}`))); };
      if (local?.removed) { await drop(); await replace(slot, local, null); }
      else if (local && (local.pending || (!local.remote && !remote))) {
        const name = `tune-${slot}-${Date.now()}-${encode(local.name)}`;
        check(await files().upload(`${user.id}/${name}`, new Blob([local.data], { type: 'audio/mpeg' }), { contentType: 'audio/mpeg' }));
        await drop();
        await replace(slot, local, { ...local, pending: false, remote: name });
      } else if (remote && local?.remote !== remote) {
        const blob = check(await files().download(`${user.id}/${remote}`));
        await replace(slot, local, { name: decode(remote.split('-').slice(3).join('-')), data: await blob.arrayBuffer(), remote, stamp: Date.now() });
      } else if (!remote && local?.remote) await replace(slot, local, null); // retirée sur un autre appareil
    }
  };

  let source = null, turn = 0;
  function beeps(slot) { play(slot); timer = setInterval(() => play(slot), 2500); }
  window.ringStop = () => {
    turn++; clearInterval(timer); timer = null;
    source?.stop(); source = null;
  };
  // La musique du proche en boucle ; à défaut, sa petite mélodie.
  window.ringStart = async slot => {
    ringStop();
    const mine = turn;
    try {
      const tune = await saved(slot);
      if (!tune || context?.state !== 'running') throw Error('pas de musique');
      const buffer = await context.decodeAudioData(tune.data.slice(0));
      if (mine !== turn) return;
      const gain = context.createGain();
      const volume = Number(localStorage.getItem('davidoff-volume') ?? 100);
      gain.gain.value = volume / 100;
      source = context.createBufferSource();
      source.buffer = buffer; source.loop = true;
      source.connect(gain).connect(context.destination);
      source.start();
    } catch { if (mine === turn) beeps(slot); }
  };

  function tuneRow(c) {
    const row = el('div'), name = el('strong', c.name), info = el('span'), file = el('input');
    row.className = 'tune';
    file.type = 'file'; file.accept = 'audio/*,.mp3,.m4a,.wav'; file.hidden = true;
    let stopper = null;
    const listen = button('🔔 Écouter', () => {
      unlock(); clearTimeout(stopper);
      setTimeout(() => ringStart(c.slot), 100);
      stopper = setTimeout(() => ringStop(), 10000);
    });
    const stop = button('⏹️ Arrêter', () => { clearTimeout(stopper); ringStop(); });
    const remove = button('🗑️ Retirer', async () => {
      ringStop();
      try {
        await store('readwrite', s => s.put({ removed: true, stamp: Date.now() }, c.slot));
        await show();
        if (!offlineReason()) await sync();
      }
      catch { info.textContent = 'Impossible de retirer la musique.'; }
    });
    async function show() {
      let tune = null;
      try { tune = await saved(c.slot); } catch {}
      if (tune?.removed) tune = null;
      info.textContent = tune ? '🎵 ' + tune.name : 'Mélodie simple';
      remove.hidden = !tune;
    }
    file.onchange = async () => {
      const chosen = file.files[0];
      file.value = '';
      if (!chosen) return;
      if (chosen.size > 10 * 1024 * 1024) { info.textContent = 'Fichier trop gros (10 Mo au maximum).'; return; }
      info.textContent = 'Lecture du fichier…';
      try {
        unlock();
        const data = await chosen.arrayBuffer();
        await context.decodeAudioData(data.slice(0)); // refuse un fichier illisible
        await store('readwrite', s => s.put({ name: chosen.name, data, pending: true, stamp: Date.now() }, c.slot));
        await show();
        if (!offlineReason()) await sync();
      } catch { info.textContent = 'Ce fichier audio n’a pas pu être enregistré (essayez un MP3).'; }
    };
    row.append(name, info, button('🎵 Choisir une musique', () => file.click()), listen, stop, remove, file);
    show();
    return row;
  }

  window.deviceOwner = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };

  window.initRingSettings = () => {
    const select = $('owner');
    select.append(new Option('Non choisi (reçoit tous les appels)', ''), new Option('La tablette', 'tablette'));
    for (const c of data.contacts) {
      select.append(new Option('Le téléphone de ' + c.name, c.slot));
      $('tunes').append(tuneRow(c));
    }
    select.value = deviceOwner();
    select.onchange = () => {
      try { localStorage.setItem(KEY, select.value); } catch { setStatus('Choix non enregistré.'); }
      render(); listContactActions();
    };
  };
})();
