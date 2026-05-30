const { app, BrowserWindow, dialog } = require('electron');
const path = require('path');

let mainWindow;

function createWindow() {
  try {
    mainWindow = new BrowserWindow({
      width: 1280,
      height: 800,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        preload: path.join(__dirname, 'preload.js'),
        sandbox: false
      },
      title: "Hôpital Santé Connect",
      icon: path.join(__dirname, '../public/vite.svg'),
      autoHideMenuBar: true,
      show: false
    });

    if (app.isPackaged) {
      // Utilisation du chargement direct du fichier pour plus de stabilité sur Windows
      const indexPath = path.join(__dirname, '../dist/index.html');
      mainWindow.loadFile(indexPath).then(() => {
        mainWindow.show();
      }).catch(err => {
        dialog.showErrorBox('Erreur de Fichier', `Fichier manquant dans le package : ${indexPath}\nAssurez-vous d'avoir exécuté "npm run build" avant l'empaquetage.`);
      });
    } else {
      mainWindow.loadURL('http://localhost:3000');
      mainWindow.show();
    }

    mainWindow.on('page-title-updated', (e) => e.preventDefault());
    
  } catch (err) {
    dialog.showErrorBox('Erreur Fatale', `Erreur de création de fenêtre : ${err.message}`);
  }
}

// Intercepter toutes les erreurs non gérées pour éviter le crash silencieux
process.on('uncaughtException', (error) => {
  if (app.isReady()) {
    dialog.showErrorBox('Erreur Processus Principal', error.message || 'Une erreur inconnue est survenue');
  }
  console.error(error);
});

app.whenReady().then(createWindow).catch(err => {
  dialog.showErrorBox('Erreur Initialisation', err.message);
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
