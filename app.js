'use strict';
const $ = id => document.getElementById(id);
const configKey = 'davidoff-config-v1';
const dataKey = 'davidoff-data-v1';
const bucket = 'davidoff-private';
const defaultConfig = { url: '', key: 'sb_publishable_BmHeQE0ej0d5WQIU41hOWg_MNJFOn88' };
const defaultGreeting = 'Bonjour David, que veux-tu faire ?';
const defaultContacts = () => ['Maman', 'Papa', 'Ma sœur', 'Mon frère']
  .map((name, i) => ({ slot: i + 1, name, phone: '', photo_path: null, photo: null, newPhoto: false }));
const emptyData = () => ({
  contacts: defaultContacts(), greeting: defaultGreeting,
  missed: {}, seen: {}, wallpaper: null, wallpaperName: null, veil: 60, media: [], removed: [], birthdays: {}, tileBg: {}, trash: [],
  dirty: { contacts: false, greeting: false, wallpaper: false, veil: false, media: false }
});

let client = null, user = null, camera = null, queue = Promise.resolve();
const maxContacts = 12;
// Compte les modifications : un envoi ne valide pas un changement fait pendant qu'il était en cours.
const rev = {};
function touch(key) { data.dirty[key] = true; rev[key] = (rev[key] || 0) + 1; }
let data = loadData();

// --- Stockage sur l'appareil (fonctionne même sans connexion) ---
function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(dataKey) || 'null');
    return saved ? { ...emptyData(), ...saved } : emptyData();
  } catch { return emptyData(); }
}
function persist() {
  try { localStorage.setItem(dataKey, JSON.stringify(data)); return true; }
  catch { return false; }
}
const isDirty = () => Object.values(data.dirty).some(Boolean);

// --- Affichage ---
// Taille des proches et tuiles visibles : propres à chaque appareil.
const displayKey = 'davidoff-display';
const tiles = { music: '🎵 Musique', ytmusic: '🎧 YouTube Music', birthdays: '🎂 Anniversaires', videos: '▶️ Vidéos', games: '🎮 Jeux', video: '📹 Caméra' };
function loadDisplay() {
  try { return { size: 'large', hidden: [], ...JSON.parse(localStorage.getItem(displayKey)) }; }
  catch { return { size: 'large', hidden: [] }; }
}
let display = loadDisplay();
function applyDisplay() {
  document.body.dataset.size = display.size;
  for (const id in tiles) $(id).hidden = display.hidden.includes(id);
}
function saveDisplay() {
  applyDisplay();
  try { localStorage.setItem(displayKey, JSON.stringify(display)); }
  catch { report('Réglage non enregistré sur cet appareil.'); }
}
function initDisplaySettings() {
  $('contactSize').value = display.size;
  $('contactSize').onchange = () => { display.size = $('contactSize').value; saveDisplay(); };
  for (const [id, name] of Object.entries(tiles)) {
    const label = el('label'), box = el('input');
    label.className = 'choice'; box.type = 'checkbox'; box.checked = !display.hidden.includes(id);
    box.onchange = () => {
      display.hidden = display.hidden.filter(x => x !== id);
      if (!box.checked) display.hidden.push(id);
      saveDisplay();
    };
    label.append(box, el('span', name));
    $('tileChoices').append(label);
  }
}
const errorText = e => e?.message || String(e);
const setStatus = t => { $('status').textContent = t; };
function report(t) {
  setStatus(t);
  for (const id of ['cloudStatus', 'saveStatus']) if ($(id)) $(id).textContent = t;
}
function el(tag, text) { const n = document.createElement(tag); if (text) n.textContent = text; return n; }
function button(text, fn) { const b = el('button', text); b.type = 'button'; b.onclick = fn; return b; }
function field(label, type, value = '') {
  const l = el('label', label), i = el('input');
  i.type = type; if (type !== 'file') i.value = value;
  l.append(i); return [l, i];
}
function applyWallpaper(veil) {
  const v = veil / 100;
  paint($('wallpaper'), 'wallpaper');
  let cover = $('wallpaper').querySelector('.veil');
  if (!cover) { cover = el('i'); cover.className = 'veil'; $('wallpaper').append(cover); }
  cover.style.background = `rgba(255,255,255,${v})`;
}
// --- Fonds en carrousel (écran et tuiles) ---
const maxImages = 5;
let turn = 0;
// Accepte aussi l'ancien format (une seule image).
function bgOf(key) {
  const b = data.tileBg[key];
  if (b?.images) return b;
  if (b) return { images: [b], size: 100 };
  const legacy = key === 'wallpaper' && data.wallpaper;
  return { images: legacy ? [{ path: null, image: data.wallpaper }] : [], size: 100 };
}
function paint(node, key, size) {
  const b = bgOf(key);
  let layer = node.querySelector('.bg');
  if (!b.images.length) { layer?.remove(); return; }
  if (!layer) { layer = el('i'); layer.className = 'bg'; layer.setAttribute('aria-hidden', 'true'); node.prepend(layer); }
  const url = `url("${b.images[turn % b.images.length].image}")`;
  if (layer.style.backgroundImage !== url) layer.style.backgroundImage = url;
  layer.style.transform = `scale(${(size || b.size) / 100})`;
}
function applyTiles() {
  for (const id in tiles) {
    paint($(id), id);
    $(id).classList.toggle('has-bg', !!bgOf(id).images.length);
  }
}
setInterval(() => {
  if (document.hidden) return;
  turn++;
  applyTiles();
  paint($('wallpaper'), 'wallpaper');
}, 6000);

async function setBg(key, images, size) {
  const before = { bg: data.tileBg[key], wallpaper: data.wallpaper };
  const gone = bgOf(key).images.filter(i => i.path && !images.includes(i)).map(i => i.path);
  if (images.length) data.tileBg[key] = { images, size }; else delete data.tileBg[key];
  if (key === 'wallpaper') data.wallpaper = null;
  if (!persist()) {
    if (before.bg) data.tileBg[key] = before.bg; else delete data.tileBg[key];
    data.wallpaper = before.wallpaper;
    throw Error('plus assez de place sur cet appareil. Retirez une image.');
  }
  data.trash.push(...gone);
  if (key === 'wallpaper' && before.wallpaper) touch('wallpaper');
  touch('tileBg');
  await save();
}

// Réglages : bande d'images à faire défiler, taille, ajout et retrait.
function initBgSettings(key, prefix) {
  const current = () => typeof key === 'function' ? key() : key;
  const strip = $(prefix + 'Strip'), size = $(prefix + 'Size'), input = $(prefix + 'Input');
  const say = t => { $(prefix + 'Status').textContent = t; };
  const label = () => { $(prefix + 'SizeText').textContent = size.value + ' %'; };
  const list = () => {
    const b = bgOf(current());
    size.value = b.size; label();
    size.disabled = !b.images.length;
    strip.replaceChildren(...b.images.map((item, n) => {
      const figure = el('figure'), img = el('img');
      img.src = item.image; img.alt = `Image ${n + 1}`;
      figure.append(img, button('Retirer', () => change(b.images.filter(x => x !== item))));
      return figure;
    }));
    if (!b.images.length) strip.append(el('p', 'Aucune image pour le moment.'));
  };
  const change = async (images, value = bgOf(current()).size) => {
    try { await setBg(current(), images, value); say($('status').textContent); }
    catch (e) { say(errorText(e)); }
    list();
  };
  input.onchange = async () => {
    const files = [...input.files], id = current();
    if (!files.length) return;
    const room = maxImages - bgOf(id).images.length;
    try {
      const added = [];
      for (const file of files.slice(0, room)) {
        added.push({ path: null, image: await compress(file, id === 'wallpaper' ? 1600 : 600, false) });
      }
      if (added.length) await change([...bgOf(id).images, ...added]);
      if (files.length > room) say(`Maximum ${maxImages} images : retirez-en pour en ajouter.`);
    } catch (e) { say('Image illisible : ' + errorText(e)); }
    input.value = '';
  };
  size.oninput = () => {
    label();
    const id = current();
    paint($(id), id, Number(size.value));
  };
  size.onchange = () => change(bgOf(current()).images, Number(size.value));
  $(prefix + 'Prev').onclick = () => strip.scrollBy({ left: -strip.clientWidth, behavior: 'smooth' });
  $(prefix + 'Next').onclick = () => strip.scrollBy({ left: strip.clientWidth, behavior: 'smooth' });
  $(prefix === 'wallpaper' ? 'removeWallpaper' : 'removeTile').onclick = () => change([]);
  list();
  return list;
}

// --- Anniversaires ---
function nextBirthday(date) {
  const [year, month, day] = date.split('-').map(Number);
  const now = new Date(), today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  let y = now.getFullYear();
  if (Date.UTC(y, month - 1, day) < today) y++;
  return { days: Math.round((Date.UTC(y, month - 1, day) - today) / 864e5), age: y - year, month, day };
}
const birthdayList = () => data.contacts.filter(c => data.birthdays[c.slot])
  .map(c => ({ c, ...nextBirthday(data.birthdays[c.slot]) })).sort((a, b) => a.days - b.days);
function showBirthdays() {
  show('birthdays');
  title('Anniversaires');
  const list = el('div'); list.className = 'birthdays';
  for (const { c, days, age, month, day } of birthdayList()) {
    const row = el('article');
    if (c.photo) { const img = el('img'); img.src = c.photo; img.alt = ''; row.append(img); }
    else row.append(el('div', '👤'));
    const date = new Date(2000, month - 1, day).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
    const when = days === 0 ? '🎉 Aujourd’hui !' : days === 1 ? 'Demain' : `Dans ${days} jours`;
    const text = el('div');
    text.append(el('strong', c.name), el('span', date + (age > 0 ? ` – ${age} an${age > 1 ? 's' : ''}` : '')), el('span', when));
    if (days === 0) row.className = 'today';
    row.append(text); list.append(row);
  }
  if (!list.children.length) list.append(el('p', 'Aucun anniversaire enregistré.'));
  $('content').append(list);
}

// Le proche à qui appartient cet appareil (rien sur la tablette de David).
const relative = () => data.contacts.find(c => c.slot === Number(window.deviceOwner?.()));
// Photo de David : rangée avec les images de fond pour être partagée entre appareils.
const davidPhoto = () => bgOf('david').images[0]?.image || null;
function initDavidPhoto() {
  const input = $('davidInput'), preview = $('davidPreview'), remove = $('removeDavid');
  const draw = () => {
    const photo = davidPhoto();
    preview.hidden = remove.hidden = !photo;
    if (photo) preview.src = photo;
  };
  const change = async images => {
    try { await setBg('david', images, 100); $('davidStatus').textContent = $('status').textContent; }
    catch (e) { $('davidStatus').textContent = errorText(e); }
    draw();
  };
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    try { await change([{ path: null, image: await compress(file, 600, true) }]); }
    catch (e) { $('davidStatus').textContent = 'Image illisible : ' + errorText(e); }
    input.value = '';
  };
  remove.onclick = () => change([]);
  draw();
}
function render() {
  applyTiles();
  $('birthdays').classList.toggle('today', birthdayList().some(b => b.days === 0));
  const mine = relative();
  $('greeting').textContent = mine ? `Bonjour ${mine.name}, que veux-tu faire ?` : data.greeting;
  $('contacts').parentElement.querySelector('h2').textContent = mine ? 'J’appelle David' : 'J’appelle mes proches';
  document.body.classList.toggle('has-wallpaper', !!bgOf('wallpaper').images.length);
  applyWallpaper(data.veil);
  const root = $('contacts');
  root.replaceChildren();
  const shown = mine ? [{ slot: mine.slot, name: 'David', phone: '', photo: davidPhoto() }] : data.contacts;
  shown.forEach(c => {
    const b = el('button'); b.className = 'contact';
    if (c.photo) { const img = el('img'); img.src = c.photo; img.alt = ''; b.append(img); }
    else { const p = el('div', '👤'); p.className = 'placeholder'; p.setAttribute('aria-hidden', 'true'); b.append(p); }
    b.append(el('span', c.name));
    const at = mine ? null : data.missed[c.slot];
    if (at && data.seen[c.slot] !== at) {
      const badge = el('strong', '📞'); badge.className = 'missed';
      badge.setAttribute('aria-label', 'a essayé de t’appeler');
      b.append(badge);
    }
    b.onclick = () => {
      if (at) { data.seen[c.slot] = at; persist(); render(); }
      showContact(c);
    };
    root.append(b);
  });
}
function show(id) {
  stopPreview(); // coupe la musique écoutée sur la page d'un proche
  $('home').hidden = id !== 'home';
  $('page').hidden = id === 'home';
  $('back').hidden = id === 'home';
  $('backGames').hidden = id !== 'games'; // le menu des jeux le masque
  $('pageTitle').textContent = '';
  document.body.classList.toggle('subpage', id !== 'home');
  $('content').replaceChildren(); // arrête aussi la vidéo ou la musique en cours
  document.body.classList.remove('playing', 'contact-view');
  window.scrollTo(0, 0);
}

// --- Images ---
const toDataURL = blob => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result);
  r.onerror = () => reject(r.error);
  r.readAsDataURL(blob);
});
const toBlob = async dataURL => (await fetch(dataURL)).blob();
async function compress(file, maxSide, square) {
  if (!file.type.startsWith('image/')) throw Error('Choisissez une image.');
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    let sx = 0, sy = 0, sw = bitmap.width, sh = bitmap.height;
    if (square) {
      sw = sh = Math.min(sw, sh);
      sx = (bitmap.width - sw) / 2; sy = (bitmap.height - sh) / 2;
      canvas.width = canvas.height = maxSide;
    } else {
      const scale = Math.min(1, maxSide / Math.max(sw, sh));
      canvas.width = Math.round(sw * scale); canvas.height = Math.round(sh * scale);
    }
    canvas.getContext('2d').drawImage(bitmap, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', .8);
  } finally { bitmap.close(); }
}

// --- Synchronisation ---
function config() {
  try { return JSON.parse(localStorage.getItem(configKey) || 'null') || defaultConfig; }
  catch { return defaultConfig; }
}
function initClient() {
  const cfg = config();
  if (!cfg.url || !cfg.key || !window.supabase) return false;
  try { client = window.supabase.createClient(cfg.url, cfg.key); return true; }
  catch { return false; }
}
function offlineReason() {
  if (!config().url) return 'adresse du projet Supabase non renseignée';
  if (!client) return 'bibliothèque Supabase indisponible (vérifiez Internet)';
  if (!user) return 'vous n’êtes pas connecté';
  return '';
}

// Envoie vers le cloud ce qui a été modifié sur cet appareil.
async function push() {
  if (data.dirty.contacts) {
    const at = rev.contacts, old = [], gone = data.removed.slice();
    if (gone.length) {
      const { data: rows, error } = await client.from('davidoff_contacts').delete().in('slot', gone).select('photo_path');
      if (error) throw error;
      old.push(...(rows || []).map(r => r.photo_path).filter(Boolean));
      data.removed = data.removed.filter(slot => !gone.includes(slot)); persist();
    }
    for (const c of data.contacts) {
      if (!c.newPhoto) continue;
      const photo = c.photo, path = `${user.id}/${crypto.randomUUID()}.jpg`;
      const { error } = await client.storage.from(bucket).upload(path, await toBlob(photo), { contentType: 'image/jpeg' });
      if (error) throw error;
      if (c.photo_path) old.push(c.photo_path);
      c.photo_path = path;
      if (c.photo === photo) c.newPhoto = false;
    }
    const rows = data.contacts.map(c => ({
      owner_id: user.id, slot: c.slot, name: c.name, phone: c.phone,
      photo_path: c.photo_path, updated_at: new Date().toISOString()
    }));
    const { error } = await client.from('davidoff_contacts').upsert(rows, { onConflict: 'owner_id,slot' });
    if (error) throw error.code === '23514' && rows.some(r => r.slot > 4)
      ? Error('pour plus de 4 contacts, exécutez supabase/mise-a-jour-1.12.sql dans Supabase') : error;
    if (rev.contacts === at) data.dirty.contacts = false;
    persist();
    if (old.length) await client.storage.from(bucket).remove(old);
  }
  if (data.dirty.greeting) {
    const at = rev.greeting;
    const { error } = await client.from('davidoff_settings')
      .upsert({ owner_id: user.id, greeting: data.greeting, updated_at: new Date().toISOString() });
    if (error) throw error;
    if (rev.greeting === at) data.dirty.greeting = false;
    persist();
  }
  for (const key of ['veil', 'media']) {
    if (!data.dirty[key]) continue;
    const at = rev[key];
    const { error } = await client.from('davidoff_settings')
      .upsert({ owner_id: user.id, [key]: data[key], updated_at: new Date().toISOString() });
    if (error) throw Error(`${error.message} — avez-vous exécuté supabase/mise-a-jour-1.3.sql ?`);
    if (rev[key] === at) data.dirty[key] = false;
    persist();
  }
  if (data.dirty.wallpaper) {
    const at = rev.wallpaper;
    const old = await listWallpapers();
    let name = null;
    if (data.wallpaper) {
      name = `wallpaper-${Date.now()}.jpg`;
      const { error } = await client.storage.from(bucket).upload(`${user.id}/${name}`, await toBlob(data.wallpaper), { contentType: 'image/jpeg' });
      if (error) throw error;
    }
    if (old.length) {
      const { error } = await client.storage.from(bucket).remove(old.map(n => `${user.id}/${n}`));
      if (error) throw error;
    }
    data.wallpaperName = name;
    if (rev.wallpaper === at) data.dirty.wallpaper = false;
    persist();
  }
  await pushExtras();
}

async function pushExtras() {
  const missing = e => Error(`${e.message} — avez-vous exécuté supabase/mise-a-jour-1.14.sql ?`);
  const send = async values => {
    const { error } = await client.from('davidoff_settings')
      .upsert({ owner_id: user.id, ...values, updated_at: new Date().toISOString() });
    if (error) throw missing(error);
  };
  if (data.dirty.birthdays) {
    const at = rev.birthdays;
    await send({ birthdays: data.birthdays });
    if (rev.birthdays === at) data.dirty.birthdays = false;
    persist();
  }
  if (data.dirty.tileBg) {
    const at = rev.tileBg;
    const saved = {};
    for (const id of Object.keys(data.tileBg)) {
      const b = bgOf(id);
      data.tileBg[id] = b;
      for (const item of b.images) {
        if (item.path) continue;
        const path = `${user.id}/tile-${id}-${crypto.randomUUID()}.jpg`;
        const { error } = await client.storage.from(bucket).upload(path, await toBlob(item.image), { contentType: 'image/jpeg' });
        if (error) throw error;
        item.path = path;
      }
      saved[id] = { paths: b.images.map(i => i.path), size: b.size };
    }
    await send({ tile_backgrounds: saved });
    if (rev.tileBg === at) data.dirty.tileBg = false;
    const old = data.trash.slice();
    if (old.length) await client.storage.from(bucket).remove(old);
    data.trash = data.trash.filter(p => !old.includes(p));
    persist();
  }
}

async function listWallpapers() {
  const { data: files, error } = await client.storage.from(bucket).list(user.id, { limit: 100, search: 'wallpaper-' });
  if (error) throw error;
  return files.map(f => f.name).filter(n => n.startsWith('wallpaper-')).sort();
}
async function download(path) {
  const { data: blob, error } = await client.storage.from(bucket).download(path);
  if (error) throw error;
  return toDataURL(blob);
}

// Récupère le cloud, sans écraser les modifications locales pas encore envoyées.
async function pull() {
  const warnings = [];
  if (!data.dirty.contacts) {
    const { data: rows, error } = await client.from('davidoff_contacts').select('slot,name,phone,photo_path').order('slot');
    if (error) throw error;
    if (rows.length) {
      const next = [];
      for (const row of rows) {
        const c = { photo: null, newPhoto: false, ...row };
        const before = data.contacts.find(x => x.slot === c.slot);
        if (c.photo_path) {
          if (before?.photo_path === c.photo_path && before.photo) c.photo = before.photo;
          else try { c.photo = await download(c.photo_path); } catch { warnings.push('photo de ' + c.name); }
        }
        next.push(c);
      }
      if (!data.dirty.contacts) data.contacts = next;
    }
  }
  // Un problème d'accueil ou de fond d'écran ne doit pas bloquer les contacts.
  try {
    const { data: row, error } = await client.from('davidoff_settings').select('*').maybeSingle();
    if (error) throw error;
    if (!data.dirty.greeting && row?.greeting) data.greeting = row.greeting;
    if (row && row.media === undefined) warnings.push('vidéos et voile (SQL 1.3 non exécuté)');
    if (!data.dirty.veil && typeof row?.veil === 'number') data.veil = row.veil;
    if (!data.dirty.media && Array.isArray(row?.media)) data.media = row.media;
    if (!data.dirty.birthdays && row?.birthdays) data.birthdays = row.birthdays;
    if (!data.dirty.tileBg && row?.tile_backgrounds) {
      const next = {};
      for (const [id, value] of Object.entries(row.tile_backgrounds)) {
        const paths = typeof value === 'string' ? [value] : value.paths;
        const images = [];
        for (const path of paths) {
          const before = bgOf(id).images.find(i => i.path === path);
          if (before) images.push(before);
          else try { images.push({ path, image: await download(path) }); } catch { warnings.push('une image de fond'); }
        }
        if (images.length) next[id] = { images, size: value.size || 100 };
      }
      if (!data.dirty.tileBg) data.tileBg = next;
    }
  } catch { warnings.push('message d’accueil'); }
  try {
    const name = (await listWallpapers()).pop() || null;
    if (!data.dirty.wallpaper && (name !== data.wallpaperName || (name && !data.wallpaper))) {
      const image = name ? await download(`${user.id}/${name}`) : null;
      if (!data.dirty.wallpaper) { data.wallpaper = image; data.wallpaperName = name; }
    }
  } catch { warnings.push('fond d’écran'); }
  try { await window.syncTunes(); }
  catch { warnings.push('musiques d’appel (script SQL 1.32 exécuté ?)'); }
  return warnings;
}

// Les synchronisations passent l'une après l'autre : aucune demande n'est abandonnée.
function sync() {
  const run = queue.then(runSync);
  queue = run.catch(() => {});
  return run;
}
async function runSync() {
  const reason = offlineReason();
  if (reason) { report(`Pas de synchronisation : ${reason}.`); return false; }
  try {
    // Envoie d'abord ce qui attend ; un échec d'envoi n'empêche pas de recevoir.
    let failed = null;
    try { await push(); } catch (e) { failed = e; }
    const warnings = await pull();
    persist(); render();
    if (failed) { report('Envoi impossible : ' + errorText(failed)); return false; }
    if (isDirty()) report('Des modifications de cet appareil ne sont pas encore envoyées.');
    else report(warnings.length ? 'Synchronisé, sauf : ' + warnings.join(', ') + '.' : 'Synchronisé.');
    return true;
  } catch (e) {
    report('Synchronisation impossible : ' + errorText(e));
    return false;
  }
}

// --- Signal « J'ai essayé de t'appeler » ---
async function checkSignals() {
  if (!user || document.visibilityState !== 'visible') return;
  const { data: rows, error } = await client.from('davidoff_contacts').select('slot,missed_at');
  if (error) return; // hors connexion ou SQL 1.4 non exécuté : on réessaiera
  const missed = Object.fromEntries(rows.filter(r => r.missed_at).map(r => [r.slot, r.missed_at]));
  if (JSON.stringify(missed) === JSON.stringify(data.missed)) return;
  data.missed = missed; persist(); render();
}
async function sendSignal(slot, name) {
  const reason = offlineReason();
  if (reason) { $('signalStatus').textContent = `Signal non envoyé : ${reason}.`; return; }
  const { data: rows, error } = await client.from('davidoff_contacts')
    .update({ missed_at: new Date().toISOString() }).eq('slot', slot).select('slot');
  $('signalStatus').textContent = error
    ? `Signal non envoyé : ${error.message} (avez-vous exécuté supabase/mise-a-jour-1.4.sql ?)`
    : rows.length ? `Signal envoyé pour ${name}.`
    : 'Signal non envoyé : ce proche n’est pas encore dans le cloud. Modifiez sa fiche en étant connecté.';
}

// Enregistre sur l'appareil, puis envoie au cloud si possible.
async function save() {
  const stored = persist();
  render();
  if (!stored) report('Attention : ce navigateur refuse l’enregistrement sur l’appareil.');
  const reason = offlineReason();
  if (reason) {
    if (stored) report(`Enregistré sur cet appareil seulement : ${reason}. Les autres appareils ne le verront pas.`);
    return;
  }
  report('Envoi en cours…');
  await sync();
}

async function session() {
  if (!client) return;
  const { data: auth, error } = await client.auth.getSession();
  if (error) throw error;
  user = auth.session?.user || null;
  if (user) { await sync(); await checkSignals(); }
  else setStatus('Non connecté : modifications non partagées.');
}

// --- Réglages accompagnant ---
function settings() {
  stopCamera();
  // Les blocs restent ouverts quand les réglages sont réaffichés (connexion, récupération…).
  const opened = [...$('content').querySelectorAll('details')].map(d => d.open);
  show('settings'); title('Réglages accompagnant');
  $('content').append($('settingsTemplate').content.cloneNode(true));
  $('content').querySelectorAll('details').forEach((d, i) => { d.open = !!opened[i]; });
  const cfg = config();
  $('url').value = cfg.url;
  $('key').value = cfg.key;
  $('login').hidden = !!user;
  $('logout').hidden = !user;
  const reason = offlineReason();
  $('cloudStatus').textContent = reason ? `Non synchronisé : ${reason}.` : 'Connecté.';

  $('configure').onclick = async () => {
    try {
      const url = new URL($('url').value.trim());
      if (url.protocol !== 'https:' || !url.hostname.endsWith('.supabase.co')) throw Error('Adresse Supabase invalide.');
      const key = $('key').value.trim();
      if (!key.startsWith('sb_publishable_') && !key.startsWith('eyJ')) throw Error('Clé publique invalide.');
      localStorage.setItem(configKey, JSON.stringify({ url: url.origin, key }));
      client = null; user = null;
      if (!initClient()) throw Error('Bibliothèque Supabase indisponible. Rechargez en ligne.');
      await session();
      settings();
      report(user ? 'Configuration enregistrée. Session conservée.' : 'Configuration enregistrée. Connectez-vous.');
    } catch (e) { report(errorText(e)); }
  };
  $('login').onsubmit = async e => {
    e.preventDefault();
    if (!client) { report('Enregistrez d’abord la configuration Supabase (en ligne).'); return; }
    try {
      const { error } = await client.auth.signInWithPassword({ email: $('email').value.trim(), password: $('password').value });
      if (error) throw error;
      await session();
      const message = $('status').textContent;
      settings();
      report('Connecté. ' + message);
    } catch (err) { report(errorText(err)); }
  };
  $('logout').onclick = async () => {
    if (client) await client.auth.signOut();
    user = null;
    if (!isDirty()) { data = emptyData(); persist(); }
    render(); settings();
    report('Déconnecté.');
  };
  $('refresh').onclick = async () => {
    if (offlineReason()) { await sync(); return; }
    if (isDirty() && !confirm('Remplacer les modifications non envoyées de cet appareil par celles du cloud ?')) return;
    data.dirty = emptyData().dirty;
    data.removed = [];
    data.trash = [];
    data.wallpaperName = null;
    if (await sync()) { const message = $('status').textContent; settings(); report(message); }
  };

  listContactActions();
  initDisplaySettings();
  initYamsSettings();
  // Efface les 📞 sur cet appareil et, si connecté, sur tous les autres.
  $('clearMissed').onclick = async () => {
    Object.assign(data.seen, data.missed);
    data.missed = {}; persist(); render();
    const reason = offlineReason();
    if (reason) { $('signalStatus').textContent = `Effacé sur cet appareil seulement : ${reason}.`; return; }
    const { error } = await client.from('davidoff_contacts').update({ missed_at: null }).gte('slot', 1);
    $('signalStatus').textContent = error ? 'Effacement impossible : ' + error.message : 'Appels en absence effacés.';
  };

  $('greetingInput').value = data.greeting;
  $('greetingInput').onchange = async () => {
    const value = $('greetingInput').value.trim();
    if (!value) { $('greetingInput').value = data.greeting; report('Le message ne peut pas être vide.'); return; }
    if (value === data.greeting) return;
    data.greeting = value; touch('greeting');
    await save();
  };

  for (const [id, name] of Object.entries(tiles)) $('tileSelect').append(new Option(name, id));
  initDavidPhoto();
  initBgSettings('wallpaper', 'wallpaper');
  $('tileSelect').onchange = initBgSettings(() => $('tileSelect').value, 'tile');

  $('veilInput').value = data.veil;
  $('veilInput').oninput = () => applyWallpaper(Number($('veilInput').value));
  $('veilInput').onchange = async () => {
    data.veil = Number($('veilInput').value); touch('veil');
    await save();
  };

  listMedia();
  $('addMedia').onclick = async () => {
    const link = parseYouTube($('mediaUrl').value);
    const name = $('mediaTitle').value.trim();
    if (!link) { $('mediaStatus').textContent = 'Lien non reconnu : copiez le lien d’une vidéo ou d’une playlist (pas d’une chaîne ni d’une recherche).'; return; }
    if (!name) { $('mediaStatus').textContent = 'Donnez un nom.'; return; }
    data.media = [...data.media, { title: name, kind: $('mediaKind').value, ...link }];
    touch('media');
    $('mediaUrl').value = ''; $('mediaTitle').value = '';
    listMedia();
    await save();
    if ($('mediaStatus')) $('mediaStatus').textContent = 'Ajouté. ' + $('status').textContent;
  };

  const inputs = [];
  let saving = Promise.resolve();
  // Chaque champ modifié est enregistré tout de suite, l'un après l'autre.
  const autoSave = () => { saving = saving.then(saveEditors); };
  function addEditor(c, isNew = false) {
    const article = el('article'), heading = el('h4', isNew ? 'Nouveau contact' : c.name);
    const [nameLabel, name] = field('Nom', 'text', c.name);
    const [phoneLabel, phone] = field('Téléphone', 'tel', c.phone);
    const shownBirthday = data.birthdays[c.slot] || '';
    const [birthdayLabel, birthday] = field('Anniversaire', 'date', shownBirthday);
    const [fileLabel, file] = field('Nouvelle photo', 'file');
    // Photo actuellement choisie.
    const preview = el('div'); preview.className = 'preview';
    const showPhoto = photo => {
      const img = el(photo ? 'img' : 'span', photo ? '' : '👤');
      if (photo) { img.src = photo; img.alt = 'Photo choisie'; }
      preview.replaceChildren(img);
    };
    showPhoto(c.photo);
    name.maxLength = 60; phone.maxLength = 40; file.accept = 'image/*';
    const entry = { slot: c.slot, isNew, name, phone, file, heading, shownName: c.name, shownPhone: c.phone, birthday, shownBirthday, showPhoto };
    const remove = button('🗑️ Supprimer', async () => {
      if (!entry.isNew) {
        if (data.contacts.length < 2) { report('Gardez au moins un contact.'); return; }
        if (!confirm(`Supprimer « ${entry.shownName} » ?`)) return;
        data.contacts = data.contacts.filter(x => x.slot !== entry.slot);
        data.removed.push(entry.slot);
        if (data.birthdays[entry.slot]) { delete data.birthdays[entry.slot]; touch('birthdays'); }
        touch('contacts');
      }
      inputs.splice(inputs.indexOf(entry), 1);
      article.remove();
      if (!entry.isNew) { listContactActions(); await save(); }
    });
    inputs.push(entry);
    for (const input of [name, phone, birthday, file]) input.onchange = autoSave;
    article.append(heading, preview, nameLabel, phoneLabel, birthdayLabel, fileLabel, remove);
    $('editContacts').append(article);
    return entry;
  }
  data.contacts.forEach(c => addEditor(c));
  $('addContact').onclick = () => {
    if (inputs.length >= maxContacts) { report(`Maximum ${maxContacts} contacts.`); return; }
    const slot = Math.max(0, ...inputs.map(i => i.slot), ...data.contacts.map(c => c.slot), ...data.removed) + 1;
    addEditor({ slot, name: '', phone: '' }, true).name.focus();
  };
  async function saveEditors() {
    try {
      const changes = [];
      for (const i of inputs.slice()) {
        // Nom vide : un nouveau contact attend son nom, un ancien garde le sien.
        const name = i.name.value.trim() || (i.isNew ? '' : i.shownName);
        if (!name) continue;
        const chosen = i.file.files[0];
        const changed = i.isNew || name !== i.shownName || i.phone.value.trim() !== i.shownPhone
          || i.birthday.value !== i.shownBirthday || !!chosen;
        if (!changed) continue;
        let photo = null;
        if (chosen) {
          try { photo = await compress(chosen, 400, true); }
          catch (e) { i.file.value = ''; report('Image illisible : ' + errorText(e)); }
        }
        changes.push({ i, name, phone: i.phone.value.trim(), birthday: i.birthday.value, photo });
      }
      let any = false;
      for (const { i, name, phone, birthday, photo } of changes) {
        if (!inputs.includes(i)) continue; // supprimé pendant la préparation
        let c = data.contacts.find(x => x.slot === i.slot);
        if (i.isNew && !c) {
          c = { slot: i.slot, name, phone, photo_path: null, photo: null, newPhoto: false };
          data.contacts.push(c);
        }
        if (!c) continue; // supprimé entre-temps sur un autre appareil
        // Seuls les champs modifiés ici remplacent les valeurs reçues du cloud.
        if (name !== i.shownName) c.name = name;
        if (phone !== i.shownPhone) c.phone = phone;
        if (photo) { c.photo = photo; c.newPhoto = true; i.file.value = ''; i.showPhoto(photo); }
        if (birthday !== i.shownBirthday) {
          if (birthday) data.birthdays[i.slot] = birthday; else delete data.birthdays[i.slot];
          touch('birthdays');
        }
        i.isNew = false; i.shownName = name; i.shownPhone = phone; i.shownBirthday = birthday;
        i.heading.textContent = c.name;
        any = true;
      }
      if (!any) return;
      touch('contacts');
      listContactActions();
      // L'envoi au cloud ne retient pas la saisie suivante.
      save().catch(e => report('Enregistrement impossible : ' + errorText(e)));
    } catch (e) { report('Enregistrement impossible : ' + errorText(e)); }
  }

  $('checkUpdate').onclick = () => window.DavidUpdate.check();
  $('installUpdate').onclick = () => window.DavidUpdate.install();
  if (window.DavidUpdate.ready) window.DavidUpdate.ready();
}

// Boutons d'appel et sonneries des réglages, reconstruits quand la liste change.
function listContactActions() {
  if (!$('tunes')) return; // réglages déjà fermés
  for (const id of ['signals', 'owner', 'tunes']) $(id).replaceChildren();
  const mine = relative();
  for (const c of mine ? [mine] : data.contacts) {
    $('signals').append(button(`📞 ${c.name} : j’ai essayé de t’appeler`, () => sendSignal(c.slot, c.name)));
    $('signals').append(button(mine ? '📹 Appeler David en vidéo' : `📹 ${c.name} : appel vidéo`, () => startCall(c.slot, c.name)));
  }
  initRingSettings();
}

let caregiverTaps = 0, caregiverTapTimer;
document.querySelector('header h1').addEventListener('click', () => {
  caregiverTaps++;
  clearTimeout(caregiverTapTimer);
  if (caregiverTaps >= 5) { caregiverTaps = 0; settings(); return; }
  caregiverTapTimer = setTimeout(() => caregiverTaps = 0, 1800);
});

// --- YouTube ---
function parseYouTube(text) {
  // Accepte aussi un lien sans « https:// » ou collé avec du texte autour (titre partagé…).
  const found = text.match(/(?:https?:\/\/)?(?:[\w-]+\.)*(?:youtube\.com|youtube-nocookie\.com|youtu\.be)\/[^\s<>"']*/i);
  if (!found) return null;
  let url;
  try { url = new URL(/^https?:/i.test(found[0]) ? found[0] : 'https://' + found[0]); } catch { return null; }
  const host = url.hostname.replace(/^(www|m|music)\./, '');
  let video = null;
  if (host === 'youtu.be') video = url.pathname.split('/')[1];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com')
    video = url.searchParams.get('v') || url.pathname.match(/^\/(?:shorts|embed|live|v)\/([^/]+)/)?.[1];
  else return null;
  if (video && /^[\w-]{11}$/.test(video)) return { video };
  const list = url.searchParams.get('list');
  return list && /^[\w-]+$/.test(list) ? { list } : null;
}
function listMedia() {
  const root = $('mediaList');
  root.replaceChildren();
  data.media.forEach((m, index) => {
    const row = el('article');
    row.append(el('span', (m.kind === 'musique' ? '🎵 ' : '▶️ ') + m.title), button('Supprimer', async () => {
      if (!confirm(`Supprimer « ${m.title} » ?`)) return;
      data.media = data.media.filter((_, i) => i !== index);
      touch('media');
      listMedia();
      await save();
    }));
    root.append(row);
  });
}
function showMedia(kind, heading) {
  show(kind);
  title(heading);
  const player = el('div'), grid = el('div');
  grid.className = 'tiles';
  const items = data.media.filter(m => m.kind === kind);
  items.forEach(m => {
    const b = button('', () => {
      const frame = el('iframe');
      const query = 'autoplay=1&rel=0&playsinline=1&enablejsapi=1';
      frame.src = 'https://www.youtube.com/embed/' +
        (m.video ? `${encodeURIComponent(m.video)}?${query}` : `videoseries?list=${encodeURIComponent(m.list)}&${query}`);
      frame.title = m.title;
      frame.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture';
      frame.allowFullscreen = true;
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      player.replaceChildren(frame);
      window.scrollTo(0, 0);
    });
    if (m.video) {
      const img = el('img');
      img.src = `https://i.ytimg.com/vi/${encodeURIComponent(m.video)}/hqdefault.jpg`;
      img.alt = '';
      b.append(img);
    } else b.append(el('div', kind === 'musique' ? '🎵' : '▶️'));
    b.append(el('span', m.title));
    grid.append(b);
  });
  // Tablette en paysage : la liste à gauche, la vidéo à droite (voir style.css).
  if (items.length) {
    const page = el('div'); page.className = 'media';
    player.className = 'media-player'; grid.classList.add('media-list');
    player.append(el('p', 'Touche une image à gauche.'));
    // Fenêtre de la liste, avec deux gros boutons pour la faire défiler.
    const pane = el('div'); pane.className = 'media-window';
    const scroll = way => grid.scrollBy({ top: way * grid.clientHeight * .8, behavior: 'smooth' });
    const up = button('▲', () => scroll(-1)), down = button('▼', () => scroll(1));
    up.setAttribute('aria-label', 'Monter dans la liste'); down.setAttribute('aria-label', 'Descendre dans la liste');
    pane.append(up, grid, down);
    page.append(player, pane);
    $('content').append(page);
    document.body.classList.add('playing');
  }
  return items.length;
}

// --- Activités ---
function title(t) { $('pageTitle').textContent = t; } // titre affiché dans le bandeau du haut
function stopCamera() { camera?.getTracks().forEach(t => t.stop()); camera = null; }
// Valide le champ en cours de saisie avant de quitter la page ou l'application.
const commitField = () => { if (document.activeElement?.matches('#content input')) document.activeElement.blur(); };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') commitField(); });
$('back').onclick = () => { commitField(); stopCamera(); show('home'); render(); checkSignals().catch(() => {}); };
$('music').onclick = () => {
  if (showMedia('musique', 'Musique')) return;
  const f = el('input'); f.type = 'file'; f.accept = 'audio/*';
  const a = el('audio'); a.controls = true;
  f.onchange = () => { if (f.files[0]) { a.src = URL.createObjectURL(f.files[0]); a.play().catch(() => {}); } };
  $('content').append(f, a);
};
// S'ouvre hors de DavidOff (application YouTube Music si l'appareil la propose).
$('ytmusic').onclick = () => window.open('https://music.youtube.com/', '_blank', 'noopener');
$('birthdays').onclick = showBirthdays;
$('videos').onclick = () => {
  if (!showMedia('video', 'Vidéos')) $('content').append(el('p', 'Aucune vidéo pour le moment.'));
};
$('video').onclick = () => {
  show('video'); title('Caméra locale – test');
  const v = el('video'); v.autoplay = true; v.playsInline = true;
  const b = button('Activer la caméra', async () => {
    try {
      camera = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      v.srcObject = camera;
    } catch { setStatus('Caméra indisponible ou autorisation refusée.'); }
  });
  $('content').append(b, v);
};

// Au retour dans l'application, on récupère les changements faits ailleurs.
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && user && !$('home').hidden) sync().then(checkSignals);
});
// Au retour d'Internet, les modifications en attente partent toutes seules.
window.addEventListener('online', () => { if (user && isDirty()) sync(); });
setInterval(() => { if (!$('home').hidden) checkSignals().catch(() => {}); }, 60000);

applyDisplay();
render();
if (initClient()) session().catch(e => setStatus('Connexion impossible : ' + errorText(e)));
else setStatus('Non synchronisé – configurez Supabase dans les réglages.');
