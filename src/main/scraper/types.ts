export interface EdicaoDia {
  date: string; // YYYY-MM-DD
  edicaoId: string; // Ex: "118748"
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

export interface MesEdicoes {
  ano: number;
  mes: number; // 1-12
  dias: EdicaoDia[];
}

export interface DownloadTask {
  id: string;
  date: string;
  edicaoId: string;
  tipo: 'simples' | 'certificada';
  url: string;
  parte?: number;
  outputPath: string;
}

export interface DownloadProgress {
  taskId: string;
  fileName: string;
  progress: number; // 0-100
  downloadedBytes: number;
  totalBytes: number;
  speed: number; // bytes/sec
  status: 'pending' | 'downloading' | 'completed' | 'failed' | 'skipped';
  error?: string;
}

export interface DownloadReport {
  startDate: string;
  endDate: string;
  totalFound: number;
  totalDownloaded: number;
  totalFailed: number;
  totalSkipped: number;
  files: Array<{
    date: string;
    edicaoId: string;
    tipo: string;
    fileName: string;
    status: 'success' | 'failed' | 'skipped';
    error?: string;
  }>;
  durationMs: number;
}

export interface ScraperOptions {
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  downloadFolder: string;
  namingConvention: string;
  downloadSimples: boolean;
  downloadCertificada: boolean;
  maxConcurrent: number;
  retryAttempts: number;
  retryBaseDelayMs: number;
}
