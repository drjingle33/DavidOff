'use strict';
window.DavidUpdate = (() => {
  let registration = null;
  let waitingWorker = null;
  let reloading = false;

  const status = (message) => {
    const element = document.getElementById('updateStatus');
    if (element) element.textContent = message;
  };

  const showInstall = (worker) => {
    if (!worker || !navigator.serviceWorker.controller) return;
    waitingWorker = worker;
    const button = document.getElementById('installUpdate');
    if (button) button.hidden = false;
    status('Nouvelle version disponible. Cliquez sur « Installer ».');
  };

  const watchRegistration = (reg) => {
    if (reg.waiting) showInstall(reg.waiting);

    reg.addEventListener('updatefound', () => {
      const worker = reg.installing;
      if (!worker) return;
      status('Téléchargement de la mise à jour…');
      worker.addEventListener('statechange', () => {
        if (worker.state === 'installed') {
          if (navigator.serviceWorker.controller) {
            showInstall(worker);
          } else {
            status('Application installée. Rechargez la page pour terminer.');
          }
        } else if (worker.state === 'redundant') {
          status('La mise à jour a échoué. Réessayez.');
        }
      });
    });
  };

  async function check() {
    if (!('serviceWorker' in navigator)) {
      status('Mises à jour automatiques non prises en charge par ce navigateur.');
      return;
    }
    if (!registration) {
      status('Service de mise à jour en cours de démarrage…');
      return;
    }
    if (!navigator.onLine) {
      status('Connexion Internet nécessaire pour rechercher une mise à jour.');
      return;
    }
    try {
      await registration.update();
      if (registration.waiting) {
        showInstall(registration.waiting);
      } else if (registration.installing) {
        status('Une mise à jour est en cours de téléchargement…');
      } else {
        status('Application à jour.');
      }
    } catch (error) {
      status('Vérification impossible. Vérifiez la connexion puis réessayez.');
    }
  }

  function install() {
    if (!waitingWorker) {
      status('Aucune mise à jour prête à installer.');
      return;
    }
    status('Installation de la mise à jour…');
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
  }

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    });

    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
      .then((reg) => {
        registration = reg;
        watchRegistration(reg);
        check();

        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') check();
        });

        window.addEventListener('pageshow', (event) => {
          if (event.persisted) check();
        });

        window.addEventListener('online', check);
        window.setInterval(() => {
          if (document.visibilityState === 'visible') check();
        }, 60 * 60 * 1000);
      })
      .catch(() => status('Service de mise à jour indisponible. Ouvrez l’application en HTTPS.'));
  }

  function ready() {
    if (registration && registration.waiting) showInstall(registration.waiting);
  }

  return { check, install, ready };
})();
