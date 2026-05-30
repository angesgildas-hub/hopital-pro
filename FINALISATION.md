# 🚀 Finalisation de Santé Connect

Félicitations ! Votre application est prête pour une utilisation professionnelle. Voici comment l'utiliser sur les différentes plateformes.

## 🌐 Version Web (Live)
Votre application est actuellement déployée sur le Web.
- **Accès permanent** : Utilisez l'URL de partage fournie dans AI Studio.
- **Mise à jour** : Chaque modification apportée ici est instantanément répercutée sur le Web.

## 💻 Version Bureau (.exe pour Windows)
Pour obtenir votre fichier exécutable, suivez ces étapes simples :

1.  **Exportez le code** : Cliquez sur l'icône de paramètres (engrenage) en haut à droite d'AI Studio, puis choisissez **Export to ZIP** ou **Export to GitHub**.
2.  **Installez Node.js** : Si vous ne l'avez pas déjà, installez Node.js sur votre ordinateur (version 18+).
3.  **Installez les dépendances** : Ouvrez un terminal dans le dossier exporté et tapez :
    ```bash
    npm install
    ```
4.  **Générez le .exe** : Tapez la commande suivante :
    ```bash
    npm run electron:build
    ```
5.  **Récupérez le fichier** : Une fois terminé, votre installation Windows se trouvera dans le dossier `dist-electron`.

## 📱 Version Mobile (PWA)
L'application est configurée comme une **PWA (Progressive Web App)**.
- Ouvrez l'URL de l'application sur votre téléphone.
- Cliquez sur "Ajouter à l'écran d'accueil" (sur iPhone via Partager, sur Android via les 3 points).
- L'application s'installera comme une application native sans passer par l'App Store ou le Play Store.

---
**Note de sécurité** : N'oubliez pas de configurer vos propres clés API Firebase si vous prévoyez d'utiliser cette application en production réelle avec des données sensibles de patients.
