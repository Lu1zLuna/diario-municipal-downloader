import Store from 'electron-store';
import type { Config } from '../../shared/types.js';

const DEFAULTS: Config = {
  downloadFolder: '',
  namingConvention: 'Diario Oficial {day}_{month}_{year}{extra}.pdf',
  downloadCertificada: false,
  downloadSimples: true,
  maxConcurrentDownloads: 3,
  retryAttempts: 3,
  retryBaseDelayMs: 2000,
  theme: 'system',
  language: 'pt-BR',
  autoCheckUpdates: true,
};

const store = new Store<Config>({
  name: 'config',
  defaults: DEFAULTS,
  schema: {
    downloadFolder: { type: 'string' },
    namingConvention: { type: 'string' },
    downloadCertificada: { type: 'boolean' },
    downloadSimples: { type: 'boolean' },
    maxConcurrentDownloads: { type: 'number', minimum: 1, maximum: 5 },
    retryAttempts: { type: 'number', minimum: 1, maximum: 10 },
    retryBaseDelayMs: { type: 'number', minimum: 100, maximum: 30000 },
    theme: { type: 'string', enum: ['light', 'dark', 'system'] },
    language: { type: 'string' },
    autoCheckUpdates: { type: 'boolean' },
  },
});

// Quem já rodou a versão anterior ficou com a convenção antiga salva; como ela
// era o padrão e não uma escolha, trocamos pela nova.
const LEGACY_DEFAULT_CONVENTION = 'DO_MACEIO_{date}_EDICAO_{id}_{tipo}.pdf';
if (store.get('namingConvention') === LEGACY_DEFAULT_CONVENTION) {
  store.set('namingConvention', DEFAULTS.namingConvention);
}

export interface ConfigStoreApi {
  get<K extends keyof Config>(key: K): Config[K];
  set<K extends keyof Config>(key: K, value: Config[K]): void;
  getAll(): Config;
  setAll(config: Partial<Config>): void;
  reset(): void;
  onDidChange(
    key: keyof Config,
    callback: (newValue: Config[keyof Config] | undefined) => void
  ): () => void;
}

export const configStore: ConfigStoreApi = {
  get: <K extends keyof Config>(key: K): Config[K] => store.get(key),
  set: <K extends keyof Config>(key: K, value: Config[K]): void => store.set(key, value),
  getAll: (): Config => store.store,
  setAll: (config: Partial<Config>): void => {
    for (const [key, value] of Object.entries(config)) {
      if (value !== undefined) {
        store.set(key as keyof Config, value as Config[keyof Config]);
      }
    }
  },
  reset: (): void => store.clear(),
  onDidChange: (key, callback): (() => void) => store.onDidChange(key, callback),
};

export type { Config };
