import { BrowserWindow, dialog, ipcMain, screen, shell } from 'electron';
import { z } from 'zod';
import { configStore, type Config } from './config/store.js';
import { getAvailableTokens, validateConvention } from './downloader/file-namer.js';
import { logger } from './logger.js';
import { closeBrowser } from './scraper/calendar.js';
import {
  cancelActiveDownload,
  runDownload,
  type DownloadProgress,
  type ScraperOptions,
} from './scraper/index.js';

let downloadAbortController: { abort: () => void } | null = null;

const StartDownloadSchema = z.object({
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  downloadFolder: z.string().min(1),
  namingConvention: z.string().min(1),
  downloadSimples: z.boolean(),
  downloadCertificada: z.boolean(),
  maxConcurrentDownloads: z.number().int().min(1).max(5),
  retryAttempts: z.number().int().min(1).max(10),
  retryBaseDelayMs: z.number().int().min(100).max(30000),
});

export function setupIpcHandlers(): void {
  // === Config ===
  ipcMain.handle('config:get', async (_event, key: keyof Config) => {
    return configStore.get(key);
  });

  ipcMain.handle('config:getAll', async () => {
    return configStore.getAll();
  });

  ipcMain.handle('config:set', async (_event, key: keyof Config, value: Config[keyof Config]) => {
    configStore.set(key, value);
    return { success: true };
  });

  ipcMain.handle('config:setAll', async (_event, config: Partial<Config>) => {
    configStore.setAll(config);
    return { success: true };
  });

  ipcMain.handle('config:reset', async () => {
    configStore.reset();
    return { success: true };
  });

  // === Tokens de nomeação ===
  ipcMain.handle('naming:getTokens', async () => {
    return getAvailableTokens();
  });

  ipcMain.handle('naming:validate', async (_event, convention: string) => {
    return validateConvention(convention);
  });

  // === Janela compacta / expandida ===
  ipcMain.handle('window:set-expanded', (event, expanded: boolean) => {
    const window = BrowserWindow.fromWebContents(event.sender);
    if (!window) {
      return { success: false };
    }

    const bounds = window.getBounds();
    const workArea = screen.getDisplayMatching(bounds).workArea;
    const width = expanded ? Math.min(1040, workArea.width) : 420;
    const x = Math.min(Math.max(bounds.x, workArea.x), workArea.x + workArea.width - width);
    const height = Math.max(bounds.height, 660);

    window.setBounds({ x, y: bounds.y, width, height });
    return { success: true, expanded };
  });

  // === Seleção de pasta ===
  ipcMain.handle('dialog:selectFolder', async () => {
    const result = await dialog.showOpenDialog({
      title: 'Selecionar pasta de destino',
      properties: ['openDirectory', 'createDirectory'],
      buttonLabel: 'Selecionar',
    });
    return result.filePaths[0] || null;
  });

  // === Download ===
  ipcMain.handle('download:start', async (_event, params: unknown) => {
    const parsed = StartDownloadSchema.safeParse(params);
    if (!parsed.success) {
      logger.error('Parâmetros inválidos para download:', parsed.error.flatten());
      return { success: false, error: 'Parâmetros inválidos', details: parsed.error.flatten() };
    }

    const options = parsed.data;

    // Validar intervalo de datas
    if (options.startDate > options.endDate) {
      return { success: false, error: 'Data inicial deve ser anterior à data final' };
    }

    // Verificar se pasta existe
    try {
      const fs = await import('node:fs/promises');
      await fs.access(options.downloadFolder);
    } catch {
      return { success: false, error: 'Pasta de destino não existe ou não é acessível' };
    }

    // Validar convenção
    const validation = validateConvention(options.namingConvention);
    if (!validation.valid) {
      return { success: false, error: validation.error };
    }

    // Preparar opções do scraper
    const scraperOptions: ScraperOptions = {
      startDate: options.startDate,
      endDate: options.endDate,
      downloadFolder: options.downloadFolder,
      namingConvention: options.namingConvention,
      downloadSimples: options.downloadSimples,
      downloadCertificada: options.downloadCertificada,
      maxConcurrent: options.maxConcurrentDownloads,
      retryAttempts: options.retryAttempts,
      retryBaseDelayMs: options.retryBaseDelayMs,
    };

    // Criar wrapper para emitir progresso via IPC
    const progressCallback = (progress: DownloadProgress) => {
      _event.sender.send('download:progress', progress);
    };

    // Registra o download ativo para o handler de cancelamento.
    downloadAbortController = { abort: () => cancelActiveDownload() };

    try {
      logger.info('Iniciando processo de download...');
      const report = await runDownload(scraperOptions, progressCallback);
      return { success: true, report };
    } catch (error) {
      logger.error('Erro no download:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Erro desconhecido',
      };
    } finally {
      downloadAbortController = null;
    }
  });

  ipcMain.handle('download:cancel', async () => {
    if (downloadAbortController) {
      downloadAbortController.abort();
      return { success: true };
    }
    return { success: false, error: 'Nenhum download em andamento' };
  });

  // === Sistema ===
  ipcMain.handle('system:openFolder', async (_event, folderPath: string) => {
    try {
      await shell.openPath(folderPath);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Erro ao abrir pasta',
      };
    }
  });

  ipcMain.handle('system:showItemInFolder', async (_event, filePath: string) => {
    try {
      shell.showItemInFolder(filePath);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Erro ao mostrar arquivo',
      };
    }
  });

  ipcMain.handle('system:openExternal', async (_event, url: string) => {
    try {
      await shell.openExternal(url);
      return { success: true };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Erro ao abrir URL',
      };
    }
  });

  // === App Info ===
  ipcMain.handle('app:getVersion', async () => {
    const { app } = await import('electron');
    return app.getVersion();
  });

  ipcMain.handle('app:quit', async () => {
    const { app } = await import('electron');
    app.quit();
    return { success: true };
  });

  // === Atualizações ===
  ipcMain.handle('updater:check', async () => {
    const { autoUpdater } = await import('electron-updater');
    try {
      const result = await autoUpdater.checkForUpdates();
      return { success: true, updateInfo: result?.updateInfo };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Erro ao verificar atualizações',
      };
    }
  });

  ipcMain.handle('updater:install', async () => {
    const { autoUpdater } = await import('electron-updater');
    autoUpdater.quitAndInstall();
    return { success: true };
  });

  // Cleanup ao fechar
  ipcMain.on('app:will-quit', async () => {
    await closeBrowser();
  });

  logger.info('Handlers IPC configurados');
}
