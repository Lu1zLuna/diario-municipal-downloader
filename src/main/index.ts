import { app, BrowserWindow } from 'electron';
import { autoUpdater } from 'electron-updater';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { setupIpcHandlers } from './ipc-handlers.js';
import { logger } from './logger.js';

let mainWindow: BrowserWindow | null = null;

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 580,
    height: 820,
    minWidth: 480,
    minHeight: 640,
    title: 'Diário Municipal Downloader',
    backgroundColor: '#F4F7F9',
    autoHideMenuBar: true,
    icon: path.join(__dirname, '../../resources/icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
    show: false,
  });

  // Carregar a aplicação React
  if (process.env.NODE_ENV === 'development') {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Configurar auto-updater
  setupAutoUpdater();
}

function setupAutoUpdater(): void {
  // Builds `--dir` (e testes locais) não têm app-update.yml; sem ele o
  // checkForUpdatesAndNotify rejeita e polui o log.
  const updateConfig = path.join(process.resourcesPath, 'app-update.yml');
  if (!fs.existsSync(updateConfig)) {
    logger.info('Auto-update desativado: app-update.yml não encontrado');
    return;
  }

  autoUpdater.logger = logger;
  autoUpdater.checkForUpdatesAndNotify();

  autoUpdater.on('update-available', info => {
    logger.info('Atualização disponível:', info.version);
    mainWindow?.webContents.send('update-available', info);
  });

  autoUpdater.on('update-downloaded', info => {
    logger.info('Atualização baixada:', info.version);
    mainWindow?.webContents.send('update-downloaded', info);
  });

  autoUpdater.on('error', err => {
    logger.error('Erro no auto-updater:', err);
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// Configurar handlers IPC
setupIpcHandlers();

// Tratamento de erros não capturados
process.on('uncaughtException', error => {
  logger.error('Uncaught Exception:', error);
});

process.on('unhandledRejection', reason => {
  logger.error('Unhandled Rejection:', reason);
});

logger.info('Aplicação iniciada');
