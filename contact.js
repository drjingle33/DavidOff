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

function showContact(c) {
  show('contact');
  openContactSlot = c.slot;
  const page = el('div'), left = el('div'), right = el('div'), video = el('video'), info = el('p');
  page.className = 'person'; left.className = 'left'; right.className = 'right';
  if (c.photo) { const img = el('img'); img.src = c.photo; img.alt = ''; left.append(img); }
  else { const p = el('div', '👤'); p.className = 'placeholder'; left.append(p); }
  left.append(el('h2', c.name), volumeButtons());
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
