# DavidOff — consignes pour les mises à jour

## Demander une modification
- Donner le lien https://github.com/drjingle33/DavidOff et dire : « Lis CONSIGNES.md ».
- Décrire la modification voulue. Une capture d'écran aide.

## Pour l'assistant qui prépare la mise à jour
- Partir de la dernière version en ligne sur GitHub.
- Livrer un ZIP avec un dossier `davidoff-v1.0.0`, **sans aucun dossier `.git`**, et le vérifier avant envoi.
- Augmenter le numéro de version (index.html et sw.js) et noter le changement dans README.md.
- N'inclure aucun mot de passe, clé secrète ni fichier de musique.

## Publier (avec le script)
Télécharger le ZIP sans le décompresser, puis dans PowerShell (remplacer 1.XX.0) :

    cd $env:USERPROFILE\Documents\Projets_Flutter
    powershell -ExecutionPolicy Bypass -File .\publier-davidoff.ps1 -Zip "$env:USERPROFILE\Downloads\DavidOff-V1.XX.0.zip" -Message "DavidOff V1.XX.0"

## Publier (à la main)
1. `cd $env:USERPROFILE\Documents\Projets_Flutter\davidoff-v1.0.0`
2. `git pull` (toujours AVANT de copier les fichiers)
3. Décompresser le ZIP et copier le contenu de son dossier `davidoff-v1.0.0` dans le projet.
4. `git add .` puis `git commit -m "DavidOff V1.XX.0"` puis `git push`

## À ne jamais faire
- `git push --force`
- Supprimer ou remplacer le dossier `.git` du projet.
- Continuer après une erreur : copier le message et demander de l'aide.

## Après publication
Attendre une à deux minutes, ouvrir DavidOff et vérifier le numéro de version en bas de l'accueil.
