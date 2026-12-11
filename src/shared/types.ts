/**
 * Tipos compartilhados entre main, preload e renderer.
 * Não deve conter código de runtime — apenas contratos.
 */

export interface Config {
  downloadFolder: string;
  namingConvention: string;
  downloadCertificada: boolean;
  downloadSimples: boolean;
  maxConcurrentDownloads: number;
  retryAttempts: number;
  retryBaseDelayMs: number;
  theme: 'light' | 'dark' | 'system';
  language: string;
  autoCheckUpdates: boolean;
}

export interface EdicaoDia {
  /** Data no formato YYYY-MM-DD */
  date: string;
  edicaoId: string;
  /** Número da edição no site (ex.: "7542", "7542a"); define a ordem das extras. */
  numeroEdicao?: string;
  urls: {
    simples?: string;
    certificada?: string;
  };
  partes?: Array<{
    numero: number;
    urls: {
      simples?: string;
      certificada?: string;
    };
  }>;
}

export type DownloadStatus = 'pending' | 'downloading' | 'completed' | 'failed' | 'skipped';

export interface DownloadProgress {
  taskId: string;
  fileName: string;
  /** 0-100 */
  progress: number;
  downloadedBytes: number;
  totalBytes: number;
  /** bytes por segundo */
  speed: number;
  status: DownloadStatus;
  error?: string;
}

export interface DownloadFileReport {
  date: string;
  edicaoId: string;
  tipo: string;
  fileName: string;
  status: 'success' | 'failed' | 'skipped';
  error?: string;
}

export interface DownloadReport {
  startDate: string;
  endDate: string;
  totalFound: number;
  totalDownloaded: number;
  totalFailed: number;
  totalSkipped: number;
  files: DownloadFileReport[];
  durationMs: number;
}

export interface DownloadParams {
  startDate: string;
  endDate: string;
  downloadFolder: string;
  namingConvention: string;
  downloadSimples: boolean;
  downloadCertificada: boolean;
  maxConcurrentDownloads: number;
  retryAttempts: number;
  retryBaseDelayMs: number;
}

export interface NamingToken {
  token: string;
  description: string;
  example: string;
}

export interface ValidationResult {
  valid: boolean;
  error?: string;
  preview: string;
}
