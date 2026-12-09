/// <reference types="vite/client" />
/// <reference types="electron" />

interface ImportMetaEnv {
  readonly NODE_ENV: 'development' | 'production' | 'test';
  readonly APP_VERSION: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare global {
  interface Window {
    electronAPI: import('../../preload/index').ElectronAPI;
  }
}