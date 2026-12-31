'use strict';
// Curseur du son à côté du titre, micro sur le côté pendant l’appel. Ils règlent le son de l'application, pas les boutons de la tablette.
(() => {
  const read = (key, def) => { try { const v = localStorage.getItem(key); return v === null ? def : Number(v); } catch { return def; } };
  const write = (key, v) => { try { localStorage.setItem(key, v); } catch {} };
  let volume = read('davidoff-volume', 100), micLevel = read('davidoff-mic', 100), gain = null;

  // iPhone et iPad interdisent à une page web de changer le volume.
  const test = new Audio(); test.volume = .5;
  const canVolume = test.volume === .5;

  function slider(icon, label, max, value, change) {
    const box = el('label'), input = el('input');
    input.type = 'range'; input.min = 0; input.max = max; input.step = 5; input.value = value;
    input.setAttribute('aria-label', label);
    input.oninput = () => change(Number(input.value));
    box.append(el('span', icon), input);
    return box;
  }
  const youtube = frame => frame.contentWindow?.postMessage(
    JSON.stringify({ event: 'command', func: 'setVolume', args: [volume] }), 'https://www.youtube-nocookie.com');
  function apply() {
    if (!canVolume) return;
    document.querySelectorAll('audio,video').forEach(m => { m.volume = volume / 100; });
    document.querySelectorAll('iframe[src*="youtube"]').forEach(youtube);
  }

  const side = el('div'); side.id = 'sound';
  const mic = slider('🎤', 'Volume du micro', 200, micLevel, v => {
    micLevel = v; write('davidoff-mic', v); if (gain) gain.gain.value = v / 100;
  });
  mic.hidden = true;
  if (canVolume) $('headSound').append(slider('🔊', 'Volume du son', 100, volume, v => { volume = v; write('davidoff-volume', v); apply(); }));
  side.append(mic);
  document.body.append(side);

  // Applique le niveau aux lecteurs ajoutés ensuite.
  document.addEventListener('play', apply, true);
  document.addEventListener('load', e => {
    if (e.target.tagName === 'IFRAME' && e.target.src.includes('youtube') && canVolume) [500, 1500, 3000].forEach(ms => setTimeout(() => youtube(e.target), ms));
  }, true);

  // Gros boutons - et + pour la page d'un proche et l'appel.
  window.volumeButtons = () => {
    const box = el('div'); box.className = 'volume';
    if (!canVolume) { box.append(el('p', 'Volume : boutons de la tablette')); return box; }
    const text = el('p');
    const refresh = () => { text.textContent = 'Volume ' + volume + ' %'; };
    const change = step => {
      volume = Math.min(100, Math.max(0, volume + step)); write('davidoff-volume', volume);
      const range = document.querySelector('[aria-label="Volume du son"]'); if (range) range.value = volume;
      apply(); document.querySelectorAll('.volume p').forEach(p => { p.textContent = 'Volume ' + volume + ' %'; });
    };
    refresh();
    box.append(text, button('🔉 −', () => change(-10)), button('🔊 +', () => change(10)));
    return box;
  };

  // Micro de l'appel vidéo : passe par un amplificateur réglable.
  window.boostMic = async stream => {
    const raw = stream.getAudioTracks()[0];
    if (!raw || !window.AudioContext) return stream;
    const context = new AudioContext();
    await Promise.race([context.resume(), new Promise(r => setTimeout(r, 500))]);
    if (context.state !== 'running') { context.close(); return stream; } // micro normal
    const node = context.createGain(), out = context.createMediaStreamDestination();
    node.gain.value = micLevel / 100;
    context.createMediaStreamSource(stream).connect(node).connect(out);
    const track = out.stream.getAudioTracks()[0], stop = track.stop.bind(track);
    track.stop = () => { stop(); raw.stop(); context.close(); if (gain === node) { gain = null; mic.hidden = true; } };
    gain = node; mic.hidden = false;
    return new MediaStream([...stream.getVideoTracks(), track]);
  };
})();
