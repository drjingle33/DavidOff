'use strict';
// Appel vidéo entre deux appareils connectés au même compte (WebRTC, signaux via Supabase).
(() => {
  const me = crypto.randomUUID();
  let channel = null, channelUser = null;
  let call = null; // { id, peer, pc, stream, ice, ringer, expiry }
  const box = el('div'), text = el('p'), remote = el('video'), local = el('video');
  const answer = button('📹 Répondre', accept), hang = button('Raccrocher', () => end(true));
  box.id = 'call'; box.hidden = true; answer.className = 'answer'; hang.className = 'hang';
  remote.autoplay = local.autoplay = true; remote.playsInline = local.playsInline = true;
  local.muted = true; local.className = 'self';
  const photo = el('img'); photo.alt = '';
  const left = el('div'), right = el('div');
  left.append(photo, answer, hang); right.append(text, remote, local);
  box.append(left, right);
  document.body.append(box);

  const send = (type, extra) => channel?.send({ type: 'broadcast', event: 'call', payload: { type, from: me, id: call?.id, ...extra } });
  const media = async () => boostMic(await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: true }));
  function open(message, ringing) {
    box.hidden = false; text.textContent = message; document.body.classList.add('calling');
    left.querySelector('.volume')?.remove(); photo.after(volumeButtons()); stopCamera();
    answer.hidden = !ringing; remote.hidden = local.hidden = ringing; photo.hidden = !photo.getAttribute('src');
  }
  function end(notify, message) {
    if (!call) return;
    ringStop();
    if (notify) send('bye');
    clearInterval(call.ringer); clearTimeout(call.expiry);
    call.pc?.close(); call.stream?.getTracks().forEach(t => t.stop());
    call = null; remote.srcObject = local.srcObject = null; box.hidden = true;
    document.body.classList.remove('calling'); document.dispatchEvent(new Event('callend'));
    if (message) { setStatus(message); if ($('signalStatus')) $('signalStatus').textContent = message; }
  }
  function connect() {
    const c = call, pc = c.pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    c.stream.getTracks().forEach(t => pc.addTrack(t, c.stream));
    pc.onicecandidate = e => { if (e.candidate && call === c) send('ice', { to: c.peer, candidate: e.candidate.toJSON() }); };
    pc.ontrack = e => { remote.srcObject = e.streams[0]; remote.play().catch(() => {}); };
    pc.onconnectionstatechange = () => {
      if (call !== c) return;
      if (pc.connectionState === 'connected') { clearTimeout(c.expiry); text.textContent = ''; }
      if (pc.connectionState === 'failed') end(true, 'La liaison vidéo a échoué. Essayez en Wi-Fi.');
    };
    return pc;
  }
  async function flush(c) {
    for (const x of c.ice.splice(0)) await c.pc.addIceCandidate(x);
  }

  window.startCall = async (slot, name, fromTablet = false) => {
    if (call) return;
    stopPreview();
    const owner = Number(deviceOwner());
    if (owner) { slot = owner; name = 'David'; fromTablet = false; }
    if (!channel) { $('signalStatus').textContent = 'Appel impossible : non connecté au compte.'; return; }
    const c = call = { id: crypto.randomUUID(), ice: [] };
    const who = owner ? { photo: davidPhoto() } : data.contacts.find(x => x.slot === slot);
    if (who?.photo) photo.src = who.photo; else photo.removeAttribute('src');
    open(`Appel en cours… (${name})`, false);
    try {
      const stream = await media();
      if (call !== c) { stream.getTracks().forEach(t => t.stop()); return; }
      c.stream = local.srcObject = stream;
    } catch { end(false, 'Caméra ou micro refusé.'); return; }
    send('ring', { slot, fromTablet });
    c.ringer = setInterval(() => send('ring', { slot, fromTablet }), 3000);
    c.expiry = setTimeout(() => end(true, 'Pas de réponse.'), 60000);
  };

  async function accept() {
    const c = call;
    answer.hidden = true; ringStop();
    try {
      const stream = await media();
      if (call !== c) { stream.getTracks().forEach(t => t.stop()); return; }
      c.stream = local.srcObject = stream;
    } catch { end(true, 'Caméra ou micro refusé.'); return; }
    clearTimeout(c.expiry);
    c.expiry = setTimeout(() => end(true, 'La liaison vidéo a échoué.'), 30000);
    open('Connexion…', false);
    send('accept', { to: c.peer });
  }

  async function receive({ payload: m }) {
    if (m.type === 'ring') {
      if (call && call.id !== m.id) return;
      const owner = deviceOwner();
      if (owner === 'tablette' && m.fromTablet) return;
      if (Number(owner) && !(m.fromTablet && m.slot === Number(owner))) return;
      if (!call) {
        call = { id: m.id, peer: m.from, ice: [] };
        const who = data.contacts.find(x => x.slot === m.slot);
        const shown = Number(owner) ? davidPhoto() : who?.photo;
        if (shown) photo.src = shown; else photo.removeAttribute('src');
        stopPreview();
        ringStart(m.slot);
        open(Number(owner) ? 'David vous appelle' : m.fromTablet ? `Appel de la tablette pour ${who?.name || 'un proche'}` : `${who?.name || 'Un proche'} vous appelle`, true);
      }
      if (!call.stream) { clearTimeout(call.expiry); call.expiry = setTimeout(() => end(false), 8000); }
      return;
    }
    const c = call;
    if (!c || m.id !== c.id) return;
    if (m.type === 'bye') { if (!c.peer || m.from === c.peer) end(false, 'Appel terminé.'); return; }
    if (m.to !== me) { if (m.type === 'offer') end(false); return; } // un autre appareil a répondu
    try {
      if (m.type === 'accept' && !c.pc && c.ringer) {
        clearInterval(c.ringer); clearTimeout(c.expiry);
        c.expiry = setTimeout(() => end(true, 'La liaison vidéo a échoué.'), 30000);
        c.peer = m.from; const pc = connect();
        await pc.setLocalDescription(await pc.createOffer());
        send('offer', { to: c.peer, sdp: pc.localDescription.toJSON() });
      } else if (m.type === 'offer') {
        const pc = connect();
        await pc.setRemoteDescription(m.sdp);
        await pc.setLocalDescription(await pc.createAnswer());
        send('answer', { to: c.peer, sdp: pc.localDescription.toJSON() });
        await flush(c);
      } else if (m.type === 'answer') {
        await c.pc.setRemoteDescription(m.sdp);
        await flush(c);
      } else if (m.type === 'ice') {
        c.ice.push(m.candidate);
        if (c.pc?.remoteDescription) await flush(c);
      }
    } catch (e) { end(true, 'Appel impossible : ' + errorText(e)); }
  }

  // Les jeux à distance passent par le même canal privé que les appels.
  window.sendGame = payload => { channel?.send({ type: 'broadcast', event: 'game', payload }); };
  window.sendGame.ready = () => !!channel;

  // Écoute les appels tant qu'un compte est connecté.
  let joining = false;
  async function listen() {
    if (joining || (user?.id || null) === channelUser) return;
    joining = true;
    try {
      if (channel) { end(false); await client?.removeChannel(channel); channel = null; }
      channelUser = user?.id || null;
      if (!channelUser) return;
      await client.realtime.setAuth();
      channel = client.channel(`davidoff-call-${channelUser}`, { config: { private: true } });
      channel.on('broadcast', { event: 'game' }, ({ payload }) =>
        document.dispatchEvent(new CustomEvent('gamemessage', { detail: payload })));
      channel.on('broadcast', { event: 'call' }, receive).subscribe(status => {
        if (status === 'CHANNEL_ERROR') setStatus('Appel vidéo indisponible (SQL 1.5 exécuté ?).');
      });
    } finally { joining = false; }
  }
  setInterval(() => listen().catch(() => { channelUser = null; }), 2000);
})();
