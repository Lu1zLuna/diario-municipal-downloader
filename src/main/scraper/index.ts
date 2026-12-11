import { DownloadManager } from '../downloader/index.js';
import { logger } from '../logger.js';
import { scrapeIntervalo } from './calendar.js';
import type { DownloadProgress, DownloadReport, EdicaoDia, ScraperOptions } from './types.js';

type ProgressCallback = (progress: DownloadProgress) => void;

/** Download em andamento, para o botão Cancelar da interface. */
let activeDownload: DownloadManager | null = null;
/** Scraping em andamento (antes de existir um DownloadManager). */
let scraping = false;
let cancelRequested = false;

export function cancelActiveDownload(): boolean {
  if (!activeDownload && !scraping) {
    return false;
  }

  cancelRequested = true;
  activeDownload?.abort();
  return true;
}

export async function runDownload(
  options: ScraperOptions,
  onProgress: ProgressCallback
): Promise<DownloadReport> {
  logger.info(`Iniciando scraping para intervalo ${options.startDate} a ${options.endDate}`);

  cancelRequested = false;
  scraping = true;

  // 1. Scrapear edições disponíveis
  let edicoes: EdicaoDia[];
  try {
    edicoes = await scrapeIntervalo(options.startDate, options.endDate, () => cancelRequested);
  } finally {
    scraping = false;
  }

  logger.info(`Total de edições encontradas no intervalo: ${edicoes.length}`);

  if (edicoes.length === 0) {
    logger.warn('Nenhuma edição encontrada no intervalo especificado');
    return {
      startDate: options.startDate,
      endDate: options.endDate,
      totalFound: 0,
      totalDownloaded: 0,
      totalFailed: 0,
      totalSkipped: 0,
      files: [],
      durationMs: 0,
    };
  }

  // Cancelado durante a consulta ao calendário: não inicia nenhum download.
  if (cancelRequested) {
    logger.warn('Download cancelado pelo usuário antes de começar');
    return {
      startDate: options.startDate,
      endDate: options.endDate,
      totalFound: edicoes.length,
      totalDownloaded: 0,
      totalFailed: 0,
      totalSkipped: 0,
      files: [],
      durationMs: 0,
    };
  }

  // 2. Baixar arquivos
  const downloader = new DownloadManager(options, onProgress);
  activeDownload = downloader;

  try {
    return await downloader.downloadEdicoes(edicoes);
  } finally {
    activeDownload = null;
  }
}

export { DownloadManager } from '../downloader/index.js';
export { scrapeIntervalo } from './calendar.js';
export type { DownloadProgress, DownloadReport, EdicaoDia, ScraperOptions } from './types.js';
