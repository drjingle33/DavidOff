# DavidOff V1.1.3 — Installation complète

Ce ZIP remplace la base V1.0.0 et le correctif précédent. Faites une copie du dossier existant, puis copiez le contenu du ZIP à la racine du dépôt local, sans supprimer .git. Aucun secret Supabase dans GitHub.

## 1. Supabase
Choisir un projet existant (éventuellement celui du club, avec tables/bucket distincts) ou un nouveau projet. Exécuter supabase/schema.sql dans SQL Editor. Créer un utilisateur Auth dans Authentication > Users, avec adresse e-mail et mot de passe, pour l'administrateur. Utiliser le même compte sur les appareils de confiance. Ne pas ouvrir les inscriptions publiques si un seul compte est prévu. Copier l'URL du projet et la clé publishable (ou anon legacy) dans les réglages de l'app. Ne jamais utiliser service_role/secret.
Le bucket davidoff-private doit rester privé. Les politiques RLS limitent l'accès au compte connecté. La création du bucket par SQL nécessite les droits du propriétaire du projet ; si elle échoue, créer manuellement le bucket privé davidoff-private, limite 5 Mo, puis relancer les politiques.

## 2. Publication
Dans VS Code, vérifier que les fichiers index.html, app.js, updater.js, style.css, sw.js, manifest.webmanifest et icons sont à la racine. Terminal :
git add .
git commit -m "DavidOff V1.1.3 Supabase et mises a jour"
git push

## 3. Connexion
Ouvrir l'app en ligne. Réglages > configurer URL et clé publique > se connecter > saisir noms, numéros, photos > enregistrer et synchroniser. Sur un autre appareil, entrer la même configuration et se connecter avec le même compte. La clé publique est non secrète, mais les données sont protégées par Auth/RLS. Ne pas mettre les identifiants dans le dépôt. La bibliothèque Supabase JS est chargée depuis jsDelivr ; première connexion nécessite Internet.

## 4. Mise à jour
Le Service Worker vérifie au lancement, au retour au premier plan et toutes les heures quand la page reste active. En réglages, cliquer Vérifier les mises à jour puis Installer si proposé. La première transition depuis V1.0.0 peut nécessiter deux ouvertures ou une vérification manuelle ; les appareils doivent être connectés. Les mises à jour ne sont pas garanties en arrière-plan sur iOS.

## 5. Limites
- Appels via tel: uniquement si l'appareil sait les gérer ; pas de visiophonie distante.
- Musique locale et jeu des paires ; fichiers audio non synchronisés.
- Caméra locale uniquement.
- Photos privées téléchargées en mémoire, non disponibles hors ligne ; noms et numéros cloud non mis en cache dans cette version.
- Anciennes données locales V1.0.0 non migrées automatiquement : recopier les contacts après connexion si nécessaire. Ne pas effacer l'ancien projet avant vérification.
- Test syntaxique et structurel effectué ; non testé sur Supabase réel ni sur Samsung/iPad/iPhone. Faire un essai sur deux appareils et vérifier les politiques avant usage familial.
- Pour sauvegarde hors incident, configurer une stratégie de sauvegarde/export indépendante sur Supabase.

## 6. Passage de 1.1.0 à 1.1.1
La clé publiable du projet est préremplie. L'adresse exacte du projet doit être saisie dans Réglages : copiez la Project URL depuis Supabase. Aucun mot de passe ni clé secrète n'est fourni dans ce ZIP.
Les fichiers sont à copier par-dessus le projet existant, sans supprimer .git.
Après publication, sur chaque appareil : ouvrir DavidOff, Réglages, Vérifier les mises à jour, puis Installer si proposé. La première installation du nouveau service worker peut demander un rechargement. Saisir l'adresse Supabase exacte puis se connecter.
Les paramètres sont synchronisés au lancement et à la demande ; ce n'est pas une synchronisation en temps réel pendant que l'écran reste ouvert.


## 7. Correctif V1.1.3 — mises à jour iPhone et PC
- Le Service Worker recharge les fichiers de l'application depuis le réseau lors de l'installation d'une nouvelle version, au lieu de risquer de reprendre des fichiers présents dans le cache HTTP.
- La vérification est relancée au démarrage, au retour dans l'application, au retour depuis le cache de navigation, à la reconnexion Internet et toutes les heures lorsque la page est visible.
- L'état de téléchargement et l'état « Application à jour » sont affichés plus clairement.
- Sur iPhone/iPad, iOS peut suspendre les vérifications en arrière-plan : la recherche reprend lorsque l'application est rouverte. Il faut publier le site en HTTPS et ouvrir l'application au moins une fois avec Internet.
- Sur PC, les mises à jour sont vérifiées lorsque le navigateur est ouvert et que l'application est visible.


## V1.1.3 — accès accompagnant
- Le bouton Réglages n'est plus affiché à l'utilisateur.
- L'accompagnant ouvre les réglages en touchant rapidement 5 fois le titre DavidOff.
- Correction de l'affichage du bouton d'installation d'une mise à jour déjà en attente.


## V1.2.0 — enregistrement et fond d'écran
- Noms, numéros, photos, accueil et fond d'écran sont enregistrés sur l'appareil, même sans connexion.
- Ils sont partagés entre appareils seulement après connexion au même compte Supabase.
- Une modification faite hors connexion n'est pas écrasée : « Enregistrer et synchroniser » l'envoie, « Récupérer depuis le cloud » l'abandonne.
- La synchronisation est relancée à l'ouverture et au retour sur l'accueil de l'application.
- Aucune modification SQL nécessaire si supabase/schema.sql a déjà été exécuté en entier.
- Les mises à jour s'installent automatiquement (l'application se recharge seule), sans bouton à toucher.

## V1.3.0 — voile du fond d'écran, vidéos et musique YouTube
- Exécuter une fois supabase/mise-a-jour-1.3.sql dans le SQL Editor.
- Réglages : coller un lien YouTube, donner un nom, choisir Musique ou Vidéos, puis Ajouter.
- YouTube nécessite Internet ; certaines vidéos interdisent la lecture intégrée et des publicités peuvent apparaître.

## V1.4.0 — « J'ai essayé de t'appeler »
- Exécuter une fois supabase/mise-a-jour-1.4.sql.
- Sur votre appareil : Réglages (5 touches sur le titre) > Prévenir d'un appel sans réponse.
- La tablette vérifie chaque minute, application ouverte sur l'accueil. Pas de sonnerie.
- Toucher la photo lance l'appel et efface le 📞 sur cet appareil.

## V1.6.0 — jeux et rotation
- Nouveau jeu « Fruits » (aligner 3) et menu des jeux dans games.js.
- L'application suit l'orientation portrait ou paysage.

## V1.7.0 — curseurs son et micro
- Volume de l'application sur le côté (masqué sur iPhone/iPad).
- Niveau du micro pendant l'appel vidéo.

## V1.8.0 — page d'un proche
- Toucher un proche ouvre sa page : photo et volume (1/3), caméra et boutons d'appel (2/3).

## V1.9.0 — sonneries
- Réglages > Appel vidéo : « Cet appareil est… » et écoute des sonneries (une par proche).

## V1.10.0 — Bijoux et curseur du son
- Jeux « Bijoux » (niveaux, reprise automatique) et « Bijoux calmes », adaptés de Jewelsback (MIT).
- Curseur du son horizontal à côté du titre.

## V1.11.0 — affichage
- Réglages > Affichage : taille des proches et tuiles visibles (par appareil).

## V1.12.0 — ajout de contacts, enregistrement
- Exécuter une fois supabase/mise-a-jour-1.12.sql dans le SQL Editor.
- Réglages > Mes proches : « Ajouter un contact » (12 au maximum) et « Supprimer ».
- Un enregistrement lancé pendant une synchronisation n'est plus abandonné.
- Les modifications faites hors connexion partent dès le retour de la connexion ou à la réouverture.

## V1.12.1 — liens YouTube
- Liens acceptés sans « https:// » ou avec du texte autour.

## V1.13.0 — YouTube Music
- Tuile « YouTube Music » sur l’accueil (masquable dans Réglages > Affichage).

## V1.14.0 — anniversaires et fonds des tuiles
- Exécuter une fois supabase/mise-a-jour-1.14.sql.
- Date d’anniversaire dans Réglages > Mes proches ; tuile « Anniversaires » sur l’accueil.
- Réglages > Fond des tuiles : une image par tuile.

## V1.15.0
- Jeu des paires ajusté à la hauteur de l’écran.
- Réglages > Appel vidéo et appel sans réponse : « Effacer les appels en absence ».

## V1.16.0 — Yams
- Jeux > Yams : 5 dés, 3 lancers, toucher un dé pour le garder, puis toucher une ligne pour marquer. Bonus de 35 à partir de 63 en partie haute.
- Réglages > Yams : adversaire (ordinateur ou un proche). Un proche joue sur le même écran ou sur son appareil.
- À distance : même compte Supabase sur les deux appareils, DavidOff ouvert, « Cet appareil est » réglé sur le nom du proche. Utilise le canal privé de l’appel vidéo (supabase/mise-a-jour-1.5.sql) ; aucune nouvelle requête SQL.

## V1.16.1 — Yams en vert et rouge
- Cases proposées : vert ✓ si le minimum est atteint (trois dés identiques de 1 à 6, combinaison réussie ailleurs), rouge ✗ sinon. La Chance est toujours verte.

## V1.17.0 — jeu des paires
- Boutons ➖ et ➕ dans le jeu : de 2 à 6 colonnes (4 à 12 cartes). Le choix est gardé sur l'appareil. Changer la taille recommence la partie.

## V1.18.0 — une musique par proche
- Réglages > Appel vidéo : « Choisir une musique » pour chaque proche (fichier audio, 10 Mo au maximum). Jouée à l’appel et à l’invitation au Yams.
- Le fichier reste sur l’appareil : à choisir sur chaque appareil qui doit le jouer. Ne pas mettre de fichiers de musique dans le dépôt GitHub.

## V1.19.0 — enregistrement automatique
- Réglages : message d’accueil, fond d’écran, images des tuiles et proches sont enregistrés dès la modification. Les boutons d’enregistrement sont supprimés.
- Restent à valider : connexion Supabase et ajout d’un lien YouTube.

## V1.20.0 — choisir son adversaire au Yams avec les photos
- Jeux > Yams affiche les photos des proches et l’ordinateur. Une partie en cours est gardée pour chaque adversaire.
- Réglages > Yams ne garde que « Où jouent les proches ? » (même écran ou à distance).

## V1.21.0
- Fond d’écran et fonds des tuiles : jusqu’à 5 images qui défilent toutes les 6 secondes.
- Réglage de la taille de l’image (50 à 200 %). Aucun nouveau script SQL (1.14 requis).

## V1.22.0
- Appareil d’un proche : seul David apparaît sur l’accueil et dans les boutons d’appel.
- Photo de David (Réglages > Mes proches).

## V1.23.0
- Yams : sur l’appareil d’un proche, partie à distance avec David uniquement.

## V1.24.0
- Réglages > Mes proches : la photo choisie apparaît sur chaque fiche.

## V1.25.0
- Jeu des paires : nombre de rangées réglable (2 à 4), en plus des colonnes.

## V1.26.0
- Le numéro de version installée s’affiche en haut à droite.

## V1.27.0
- Un « coin-coin » de canard joue quand on monte ou baisse le son.

## V1.28.0
- Tablette en paysage : proches à gauche (1/3), tuiles à droite (2/3).

## V1.29.0
- Page d’un proche : bouton pour écouter sa musique de reconnaissance.

## V1.30.0
- Nouveau jeu : Solitaire (Facile, Moyen, Normal), un toucher pour jouer, aide et annulation.

## V1.31.0
- Musique et Vidéos, tablette en paysage : liste à gauche (1/3), lecteur à droite (2/3).

## V1.32.0
- Les musiques d’appel des proches sont synchronisées entre appareils.
- Exécuter une fois supabase/mise-a-jour-1.32.sql dans Supabase (SQL Editor).

## V1.33.0
- Musique et Vidéos : liste dans une fenêtre à gauche, avec boutons ▲ ▼.

## V1.34.0
- Correction : sur les tablettes au navigateur ancien (sans l’unité CSS dvh), la liste Musique / Vidéos défile de nouveau avec le doigt en paysage.

## V1.35.0
- Gain de place : sur les pages intérieures, Accueil, son et titre sont sur une seule ligne en haut (à la place de « DavidOff »).

## V1.36.0
- YouTube : le lecteur utilise youtube.com, pour profiter de la connexion YouTube de la tablette (message « vous n’êtes pas un robot »).

## V1.37.0
- Dans un jeu : nouveau bouton « 🎮 Jeux » à côté d’Accueil pour revenir au choix des jeux.
