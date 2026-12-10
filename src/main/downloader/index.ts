import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import pLimit from 'p-limit';
import { logger } from '../logger.js';
import type {
  DownloadProgress,
  DownloadReport,
  DownloadTask,
  EdicaoDia,
  ScraperOptions,
} from '../scraper/types.js';
import { resolveOutputPath } from './file-namer.js';
import type { RetryOptions } from './retry.js';
import { downloadWithRetry } from './retry.js';

type ProgressCallback = (progress: DownloadProgress) => void;

export class DownloadManager {
  private limit: ReturnType<typeof pLimit>;
  private abortController: AbortController | null = null;
  private progressCallback: ProgressCallback | null = null;
  private sequentialCounter = 0;

  constructor(
    private options: ScraperOptions,
    private emitProgress: ProgressCallback
  ) {
    this.limit = pLimit(options.maxConcurrent);
    this.progressCallback = emitProgress;
  }

  abort(): void {
    this.abortController?.abort();
    this.abortController = new AbortController();
  }

  private emit(progress: DownloadProgress): void {
    this.progressCallback?.(progress);
  }

  async downloadEdicoes(edicoes: EdicaoDia[]): Promise<DownloadReport> {
    const startTime = Date.now();
    this.abortController = new AbortController();
    this.sequentialCounter = 0;

    const tasks = this.createDownloadTasks(edicoes);
    const report: DownloadReport = {
      startDate: this.options.startDate,
      endDate: this.options.endDate,
      totalFound: tasks.length,
      totalDownloaded: 0,
      totalFailed: 0,
      totalSkipped: 0,
      files: [],
      durationMs: 0,
    };

    logger.info(
      `Iniciando download de ${tasks.length} arquivos (máx. ${this.options.maxConcurrent} paralelos)`
    );

    const results = await Promise.allSettled(
      tasks.map(task => this.limit(() => this.downloadTask(task, report)))
    );

    for (const result of results) {
      if (result.status === 'fulfilled') {
        const fileReport = result.value;
        report.files.push(fileReport);
        if (fileReport.status === 'success') report.totalDownloaded++;
        else if (fileReport.status === 'failed') report.totalFailed++;
        else report.totalSkipped++;
      } else {
        report.totalFailed++;
        report.files.push({
          date: '',
          edicaoId: '',
          tipo: '',
          fileName: '',
          status: 'failed',
          error: result.reason?.message || 'Erro desconhecido',
        });
      }
    }

    report.durationMs = Date.now() - startTime;
    logger.info(
      `Download concluído: ${report.totalDownloaded} sucessos, ${report.totalFailed} falhas, ${report.totalSkipped} pulados em ${(report.durationMs / 1000).toFixed(1)}s`
    );

    return report;
  }

  private createDownloadTasks(edicoes: EdicaoDia[]): DownloadTask[] {
    const tasks: DownloadTask[] = [];

    for (const edicao of edicoes) {
      if (this.options.downloadSimples && edicao.urls.simples) {
        this.sequentialCounter++;
        tasks.push({
          id: `simples-${edicao.date}-${edicao.edicaoId}`,
          date: edicao.date,
          edicaoId: edicao.edicaoId,
          tipo: 'simples',
          url: edicao.urls.simples,
          outputPath: resolveOutputPath(
            this.options.downloadFolder,
            this.options.namingConvention,
            edicao.date,
            edicao.edicaoId,
            'simples',
            undefined,
            this.sequentialCounter
          ),
        });
      }

      if (this.options.downloadCertificada && edicao.urls.certificada) {
        this.sequentialCounter++;
        tasks.push({
          id: `certificada-${edicao.date}-${edicao.edicaoId}`,
          date: edicao.date,
          edicaoId: edicao.edicaoId,
          tipo: 'certificada',
          url: edicao.urls.certificada,
          outputPath: resolveOutputPath(
            this.options.downloadFolder,
            this.options.namingConvention,
            edicao.date,
            edicao.edicaoId,
            'certificada',
            undefined,
            this.sequentialCounter
          ),
        });
      }

      // Partes (se houver)
      if (edicao.partes) {
        for (const parte of edicao.partes) {
          if (this.options.downloadSimples && parte.urls.simples) {
            this.sequentialCounter++;
            tasks.push({
              id: `simples-${edicao.date}-${edicao.edicaoId}-p${parte.numero}`,
              date: edicao.date,
              edicaoId: edicao.edicaoId,
              tipo: 'simples',
              url: parte.urls.simples,
              parte: parte.numero,
              outputPath: resolveOutputPath(
                this.options.downloadFolder,
                this.options.namingConvention,
                edicao.date,
                edicao.edicaoId,
                'simples',
                parte.numero,
                this.sequentialCounter
              ),
            });
          }
          if (this.options.downloadCertificada && parte.urls.certificada) {
            this.sequentialCounter++;
            tasks.push({
              id: `certificada-${edicao.date}-${edicao.edicaoId}-p${parte.numero}`,
              date: edicao.date,
              edicaoId: edicao.edicaoId,
              tipo: 'certificada',
              url: parte.urls.certificada,
              parte: parte.numero,
              outputPath: resolveOutputPath(
                this.options.downloadFolder,
                this.options.namingConvention,
                edicao.date,
                edicao.edicaoId,
                'certificada',
                parte.numero,
                this.sequentialCounter
              ),
            });
          }
        }
      }
    }

    return tasks;
  }

  private async downloadTask(
    task: DownloadTask,
    report: DownloadReport
  ): Promise<DownloadReport['files'][0]> {
    const fileName = path.basename(task.outputPath);

    this.emit({
      taskId: task.id,
      fileName,
      progress: 0,
      downloadedBytes: 0,
      totalBytes: 0,
      speed: 0,
      status: 'downloading',
    });

    // Verificar se arquivo já existe
    try {
      await fs.access(task.outputPath);
      const stats = await fs.stat(task.outputPath);
      if (stats.size > 0) {
        logger.info(`Arquivo já existe, pulando: ${fileName}`);
        this.emit({
          taskId: task.id,
          fileName,
          progress: 100,
          downloadedBytes: stats.size,
          totalBytes: stats.size,
          speed: 0,
          status: 'skipped',
        });
        return {
          date: task.date,
          edicaoId: task.edicaoId,
          tipo: task.tipo,
          fileName,
          status: 'skipped',
        };
      }
    } catch {
      // Arquivo não existe, continuar
    }

    // Garantir que pasta existe
    await fs.mkdir(path.dirname(task.outputPath), { recursive: true });

    const retryOptions: RetryOptions = {
      attempts: this.options.retryAttempts,
      baseDelayMs: this.options.retryBaseDelayMs,
      onRetry: (error, attempt) => {
        this.emit({
          taskId: task.id,
          fileName,
          progress: 0,
          downloadedBytes: 0,
          totalBytes: 0,
          speed: 0,
          status: 'downloading',
          error: `Tentativa ${attempt}: ${error.message}`,
        });
      },
    };

    const downloadStartedAt = Date.now();

    const result = await downloadWithRetry(task.url, task.outputPath, {
      ...retryOptions,
      signal: this.abortController?.signal,
      onProgress: (downloaded, total) => {
        const progress = total > 0 ? Math.round((downloaded / total) * 100) : 0;
        const elapsedSeconds = Math.max(1, (Date.now() - downloadStartedAt) / 1000);
        const speed = downloaded / elapsedSeconds;
        this.emit({
          taskId: task.id,
          fileName,
          progress,
          downloadedBytes: downloaded,
          totalBytes: total,
          speed,
          status: 'downloading',
        });
      },
    });

    if (result.success) {
      const stats = await fs.stat(task.outputPath);
      this.emit({
        taskId: task.id,
        fileName,
        progress: 100,
        downloadedBytes: stats.size,
        totalBytes: stats.size,
        speed: 0,
        status: 'completed',
      });
      return {
        date: task.date,
        edicaoId: task.edicaoId,
        tipo: task.tipo,
        fileName,
        status: 'success',
      };
    } else {
      // Limpar arquivo parcial se houver
      try {
        await fs.unlink(task.outputPath);
      } catch {
        // Arquivo pode não existir — nada a fazer
      }

      this.emit({
        taskId: task.id,
        fileName,
        progress: 0,
        downloadedBytes: 0,
        totalBytes: 0,
        speed: 0,
        status: 'failed',
        error: result.error?.message,
      });
      return {
        date: task.date,
        edicaoId: task.edicaoId,
        tipo: task.tipo,
        fileName,
        status: 'failed',
        error: result.error?.message,
      };
    }
  }
}
