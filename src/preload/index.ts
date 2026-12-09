import { contextBridge, ipcRenderer, IpcRendererEvent } from 'electron';
import type { Config } from '../main/config/store.js';
import type { DownloadProgress, DownloadReport } from '../main/scraper/types.js';
import type { NamingToken } from '../main/downloader/file-namer.js';

// Tipos para a API exposta
interface ElectronAPI {
  // Config
  config: {
    get: <K extends keyof Config>(key: K) => Promise<Config[K]>;
    getAll: () => Promise<Config>;
    set: <K extends keyof Config>(key: K, value: Config[K]) => Promise<{ success: boolean }>;
    setAll: (config: Partial<Config>) => Promise<{ success: boolean }>;
    reset: () => Promise<{ success: boolean }>;
  };

  // Naming
  naming: {
    getTokens: () => Promise<NamingToken[]>;
    validate: (convention: string) => Promise<{ valid: boolean; error?: string; preview: string }>;
  };

  // Dialog
  dialog: {
    selectFolder: () => Promise<string | null>;
  };

  // Download
  download: {
    start: (params: {
      startDate: string;
      endDate: string;
      downloadFolder: string;
      namingConvention: string;
      downloadSimples: boolean;
      downloadCertificada: boolean;
      maxConcurrentDownloads: number;
      retryAttempts: number;
      retryBaseDelayMs: number;
    }) => Promise<{ success: boolean; report?: DownloadReport; error?: string; details?: unknown }>;
    cancel: () => Promise<{ success: boolean; error?: string }>;
    onProgress: (callback: (progress: DownloadProgress) => void) => () => void;
  };

  // System
  system: {
    openFolder: (path: string) => Promise<{ success: boolean; error?: string }>;
    showItemInFolder: (path: string) => Promise<{ success: boolean; error?: string }>;
    openExternal: (url: string) => Promise<{ success: boolean; error?: string }>;
  };

  // App
  app: {
    getVersion: () => Promise<string>;
    quit: () => Promise<{ success: boolean }>;
  };

  // Updater
  updater: {
    check: () => Promise<{ success: boolean; updateInfo?: unknown; error?: string }>;
    install: () => Promise<{ success: boolean }>;
    onUpdateAvailable: (callback: (info: unknown) => void) => () => void;
    onUpdateDownloaded: (callback: (info: unknown) => void) => () => void;
  };
}

// Helper para criar listeners removíveis
function createListener<T>(channel: string, callback: (data: T) => void) {
  const listener = (_event: IpcRendererEvent, data: T) => callback(data);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.off(channel, listener);
}

const electronAPI: ElectronAPI = {
  config: {
    get: (key) => ipcRenderer.invoke('config:get', key),
    getAll: () => ipcRenderer.invoke('config:getAll'),
    set: (key, value) => ipcRenderer.invoke('config:set', key, value),
    setAll: (config) => ipcRenderer.invoke('config:setAll', config),
    reset: () => ipcRenderer.invoke('config:reset'),
  },

  naming: {
    getTokens: () => ipcRenderer.invoke('naming:getTokens'),
    validate: (convention) => ipcRenderer.invoke('naming:validate', convention),
  },

  dialog: {
    selectFolder: () => ipcRenderer.invoke('dialog:selectFolder'),
  },

  download: {
    start: (params) => ipcRenderer.invoke('download:start', params),
    cancel: () => ipcRenderer.invoke('download:cancel'),
    onProgress: (callback) => createListener<DownloadProgress>('download:progress', callback),
  },

  system: {
    openFolder: (path) => ipcRenderer.invoke('system:openFolder', path),
    showItemInFolder: (path) => ipcRenderer.invoke('system:showItemInFolder', path),
    openExternal: (url) => ipcRenderer.invoke('system:openExternal', url),
  },

  app: {
    getVersion: () => ipcRenderer.invoke('app:getVersion'),
    quit: () => ipcRenderer.invoke('app:quit'),
  },

  updater: {
    check: () => ipcRenderer.invoke('updater:check'),
    install: () => ipcRenderer.invoke('updater:install'),
    onUpdateAvailable: (callback) => createListener('update-available', callback),
    onUpdateDownloaded: (callback) => createListener('update-downloaded', callback),
  },
};

// Expor API via contextBridge
contextBridge.exposeInMainWorld('electronAPI', electronAPI);

// Tipos para TypeScript no renderer
declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}