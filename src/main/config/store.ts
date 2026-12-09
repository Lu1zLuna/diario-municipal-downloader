import Store from 'electron-store';
import { z } from 'zod';

const ConfigSchema = z.object({
  downloadFolder: z.string().default(''),
  namingConvention: z.string().default('DO_MACEIO_{date}_EDICAO_{id}_{tipo}.pdf'),
  downloadCertificada: z.boolean().default(false),
  downloadSimples: z.boolean().default(true),
  maxConcurrentDownloads: z.number().int().min(1).max(5).default(3),
  retryAttempts: z.number().int().min(1).max(10).default(3),
  retryBaseDelayMs: z.number().int().min(100).max(30000).default(2000),
  theme: z.enum(['light', 'dark', 'system']).default('system'),
  language: z.string().default('pt-BR'),
  autoCheckUpdates: z.boolean().default(true),
});

type Config = z.infer<typeof ConfigSchema>;

const store = new Store<Config>({
  name: 'config',
  schema: {
    downloadFolder: { type: 'string', default: '' },
    namingConvention: { type: 'string', default: 'DO_MACEIO_{date}_EDICAO_{id}_{tipo}.pdf' },
    downloadCertificada: { type: 'boolean', default: false },
    downloadSimples: { type: 'boolean', default: true },
    maxConcurrentDownloads: { type: 'number', default: 3, minimum: 1, maximum: 5 },
    retryAttempts: { type: 'number', default: 3, minimum: 1, maximum: 10 },
    retryBaseDelayMs: { type: 'number', default: 2000, minimum: 100, maximum: 30000 },
    theme: { type: 'string', default: 'system', enum: ['light', 'dark', 'system'] },
    language: { type: 'string', default: 'pt-BR' },
    autoCheckUpdates: { type: 'boolean', default: true },
  },
  migrations: {
    '0.1.0': (store) => {
      // Migrações futuras
    },
  },
});

export const configStore = {
  get: <K extends keyof Config>(key: K): Config[K] => store.get(key),
  set: <K extends keyof Config>(key: K, value: Config[K]): void => store.set(key, value),
  getAll: (): Config => store.store,
  setAll: (config: Partial<Config>): void => {
    Object.entries(config).forEach(([key, value]) => {
      store.set(key as keyof Config, value);
    });
  },
  reset: (): void => store.clear(),
  onDidChange: (key: keyof Config, callback: (newValue: Config[keyof Config]) => void) => {
    return store.onDidChange(key, callback);
  },
};

export type { Config };