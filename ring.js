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
  window.ringStop = () => { clearInterval(timer); timer = null; };
  window.ringStart = slot => { ringStop(); play(slot); timer = setInterval(() => play(slot), 2500); };

  window.deviceOwner = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };

  window.initRingSettings = () => {
    const select = $('owner');
    select.append(new Option('Non choisi (reçoit tous les appels)', ''), new Option('La tablette', 'tablette'));
    for (const c of data.contacts) {
      select.append(new Option('Le téléphone de ' + c.name, c.slot));
      $('tunes').append(button('🔔 Sonnerie de ' + c.name, () => { unlock(); setTimeout(() => play(c.slot), 100); }));
    }
    select.value = deviceOwner();
    select.onchange = () => {
      try { localStorage.setItem(KEY, select.value); } catch { setStatus('Choix non enregistré.'); }
    };
  };
})();
