/// <reference types="vite/client" />

import type { ElectronAPI } from '../../preload/index';

interface ImportMetaEnv {
  readonly NODE_ENV: 'development' | 'production' | 'test';
  readonly APP_VERSION: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

export {};
