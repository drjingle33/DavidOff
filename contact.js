'use strict';
// Page d'un proche : photo et volume à gauche (1/3), caméra et appel à droite (2/3).
let openContactSlot = null;

async function previewCamera(video) {
  stopCamera();
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
    if (!video.isConnected || !$('call').hidden) { stream.getTracks().forEach(t => t.stop()); return; }
    camera = video.srcObject = stream;
  } catch { setStatus('Caméra indisponible ou autorisation refusée.'); if ($('signalStatus')) $('signalStatus').textContent = 'Caméra indisponible.'; }
}

// Écoute de la musique de reconnaissance d'un proche (30 secondes au plus).
let stopPreview = () => {};
function tuneButton(slot) {
  const idle = '🎵 Écouter sa musique';
  let timer = null;
  const b = button(idle, () => {
    if (timer) { stopPreview(); return; }
    b.textContent = '⏹️ Arrêter la musique';
    // Petit délai : le son doit d'abord être autorisé par ce toucher.
    timer = setTimeout(() => {
      ringStart(slot);
      timer = setTimeout(() => stopPreview(), 30000);
    }, 100);
  });
  stopPreview = () => {
    if (!timer) return;
    clearTimeout(timer); timer = null; b.textContent = idle; ringStop();
  };
  b.className = 'listen';
  return b;
}

function showContact(c) {
  show('contact');
  openContactSlot = c.slot;
  const page = el('div'), left = el('div'), right = el('div'), video = el('video'), info = el('p');
  page.className = 'person'; left.className = 'left'; right.className = 'right';
  if (c.photo) { const img = el('img'); img.src = c.photo; img.alt = ''; left.append(img); }
  else { const p = el('div', '👤'); p.className = 'placeholder'; left.append(p); }
  left.append(el('h2', c.name), tuneButton(c.slot), volumeButtons());
  video.autoplay = video.muted = video.playsInline = true;
  info.id = 'signalStatus'; info.setAttribute('role', 'status');
  const videoCall = button('📹 Appeler en vidéo', () => { info.textContent = ''; startCall(c.slot, c.name, true); });
  videoCall.className = 'go';
  right.append(video, videoCall);
  if (c.phone) right.append(button('📞 Téléphoner', () => { location.href = 'tel:' + c.phone; }));
  right.append(info);
  page.append(left, right);
  $('content').append(page);
  document.body.classList.add('playing', 'contact-view');
  previewCamera(video);
}

// Après un appel, la caméra revient sur la page du proche.
document.addEventListener('callend', () => {
  const video = document.querySelector('.person video');
  if (video) previewCamera(video);
});
