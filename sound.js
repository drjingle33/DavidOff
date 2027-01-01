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
    box.input = input;
    return box;
  }
  const youtube = frame => frame.contentWindow?.postMessage(
    JSON.stringify({ event: 'command', func: 'setVolume', args: [volume] }), 'https://www.youtube-nocookie.com');
  function apply() {
    if (!canVolume) return;
    document.querySelectorAll('audio,video').forEach(m => { m.volume = volume / 100; });
    document.querySelectorAll('iframe[src*="youtube"]').forEach(youtube);
  }

  // « Coin-coin » fabriqué par l'application, au niveau choisi : on entend le nouveau volume.
  let duck = null, last = null;
  function quack() {
    if (!window.AudioContext || !volume) return;
    duck ||= new AudioContext();
    if (duck.state !== 'running') duck.resume();
    last?.stop(); // pas de canards qui se superposent
    const t = duck.currentTime + .01;
    const voice = last = duck.createOscillator(), nose = duck.createBiquadFilter(), out = duck.createGain();
    voice.type = 'sawtooth';
    voice.frequency.setValueAtTime(420, t);
    voice.frequency.linearRampToValueAtTime(560, t + .04);
    voice.frequency.exponentialRampToValueAtTime(260, t + .2);
    nose.type = 'bandpass'; nose.Q.value = 3;
    nose.frequency.setValueAtTime(1500, t);
    nose.frequency.exponentialRampToValueAtTime(900, t + .2);
    out.gain.setValueAtTime(0, t);
    out.gain.linearRampToValueAtTime(volume / 100, t + .02);
    out.gain.exponentialRampToValueAtTime(.001, t + .22);
    voice.connect(nose).connect(out).connect(duck.destination);
    voice.start(t); voice.stop(t + .23);
  }

  const side = el('div'); side.id = 'sound';
  const mic = slider('🎤', 'Volume du micro', 200, micLevel, v => {
    micLevel = v; write('davidoff-mic', v); if (gain) gain.gain.value = v / 100;
  });
  mic.hidden = true;
  if (canVolume) {
    const main = slider('🔊', 'Volume du son', 100, volume, v => { volume = v; write('davidoff-volume', v); apply(); });
    main.input.onchange = quack; // au relâchement du curseur
    $('headSound').append(main);
  }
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
      quack();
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
