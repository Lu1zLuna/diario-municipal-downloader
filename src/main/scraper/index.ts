import { logger } from '../logger.js';
import { scrapeIntervalo } from './calendar.js';
import { DownloadManager } from '../downloader/index.js';
import type { EdicaoDia, ScraperOptions, DownloadReport, DownloadProgress } from './types.js';

type ProgressCallback = (progress: DownloadProgress) => void;

export async function runDownload(
  options: ScraperOptions,
  onProgress: ProgressCallback
): Promise<DownloadReport> {
  logger.info(`Iniciando scraping para intervalo ${options.startDate} a ${options.endDate}`);

  // 1. Scrapear edições disponíveis
  const edicoes = await scrapeIntervalo(options.startDate, options.endDate);
  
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

  // 2. Baixar arquivos
  const downloader = new DownloadManager(options, onProgress);
  const report = await downloader.downloadEdicoes(edicoes);

  return report;
}

export { scrapeIntervalo } from './calendar.js';
export { DownloadManager } from '../downloader/index.js';
export type { EdicaoDia, ScraperOptions, DownloadReport, DownloadProgress } from './types.js';