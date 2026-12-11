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
  private cancelled = false;

  constructor(
    private options: ScraperOptions,
    private emitProgress: ProgressCallback
  ) {
    this.limit = pLimit(options.maxConcurrent);
    this.progressCallback = emitProgress;
  }

  abort(): void {
    this.cancelled = true;
    this.abortController?.abort();
  }

  private emit(progress: DownloadProgress): void {
    this.progressCallback?.(progress);
  }

  async downloadEdicoes(edicoes: EdicaoDia[]): Promise<DownloadReport> {
    const startTime = Date.now();
    this.abortController = new AbortController();
    this.cancelled = false;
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
    const usedPaths = new Set<string>();
    const extras = this.buildExtraSuffixes(edicoes);

    const addTask = (
      edicao: EdicaoDia,
      tipo: 'simples' | 'certificada',
      url: string,
      parte?: number
    ): void => {
      this.sequentialCounter++;
      const extra = extras.get(`${edicao.date}|${edicao.edicaoId}`) ?? '';
      const basePath = resolveOutputPath(
        this.options.downloadFolder,
        this.options.namingConvention,
        edicao.date,
        edicao.edicaoId,
        tipo,
        { extra, parte, sequencial: this.sequentialCounter }
      );
      const preferredSuffix = parte ? `_p${parte}` : tipo === 'certificada' ? '_certificada' : '';

      tasks.push({
        id: `${tipo}-${edicao.date}-${edicao.edicaoId}${parte ? `-p${parte}` : ''}`,
        date: edicao.date,
        edicaoId: edicao.edicaoId,
        tipo,
        url,
        parte,
        outputPath: this.uniquePath(basePath, preferredSuffix, usedPaths),
      });
    };

    for (const edicao of edicoes) {
      if (this.options.downloadSimples && edicao.urls.simples) {
        addTask(edicao, 'simples', edicao.urls.simples);
      }
      if (this.options.downloadCertificada && edicao.urls.certificada) {
        addTask(edicao, 'certificada', edicao.urls.certificada);
      }

      for (const parte of edicao.partes ?? []) {
        if (this.options.downloadSimples && parte.urls.simples) {
          addTask(edicao, 'simples', parte.urls.simples, parte.numero);
        }
        if (this.options.downloadCertificada && parte.urls.certificada) {
          addTask(edicao, 'certificada', parte.urls.certificada, parte.numero);
        }
      }
    }

    return tasks;
  }

  /**
   * O site publica mais de uma edição no mesmo dia e nomeia a segunda em diante
   * como `_extraA`, `_extraB`... A ordem vem do número da edição (`7542`,
   * `7542a`, `7542b`), não do id interno, que não é sequencial entre as extras.
   */
  private buildExtraSuffixes(edicoes: EdicaoDia[]): Map<string, string> {
    const extras = new Map<string, string>();
    const porData = new Map<string, number>();
    const ordenadas = [...edicoes].sort((a, b) => {
      const byDate = a.date.localeCompare(b.date);
      if (byDate !== 0) return byDate;

      const numeroA = a.numeroEdicao ?? a.edicaoId;
      const numeroB = b.numeroEdicao ?? b.edicaoId;
      return numeroA.localeCompare(numeroB, 'pt-BR', { numeric: true });
    });

    for (const edicao of ordenadas) {
      const indice = porData.get(edicao.date) ?? 0;
      const sufixo = indice === 0 ? '' : `_extra${String.fromCharCode(64 + indice)}`;
      extras.set(`${edicao.date}|${edicao.edicaoId}`, sufixo);
      porData.set(edicao.date, indice + 1);
    }

    return extras;
  }

  /** Evita colisão quando a convenção não distingue tipo, parte ou edição. */
  private uniquePath(basePath: string, preferredSuffix: string, used: Set<string>): string {
    const key = (value: string) => value.toLowerCase();
    if (!used.has(key(basePath))) {
      used.add(key(basePath));
      return basePath;
    }

    if (preferredSuffix) {
      const candidate = this.withSuffix(basePath, preferredSuffix);
      if (!used.has(key(candidate))) {
        used.add(key(candidate));
        return candidate;
      }
    }

    for (let i = 2; i < 1000; i++) {
      const candidate = this.withSuffix(basePath, ` (${i})`);
      if (!used.has(key(candidate))) {
        used.add(key(candidate));
        return candidate;
      }
    }

    return basePath;
  }

  private withSuffix(filePath: string, suffix: string): string {
    const ext = path.extname(filePath);
    return `${filePath.slice(0, filePath.length - ext.length)}${suffix}${ext}`;
  }

  private async downloadTask(
    task: DownloadTask,
    _report: DownloadReport
  ): Promise<DownloadReport['files'][0]> {
    const fileName = path.basename(task.outputPath);

    if (this.cancelled) {
      this.emit({
        taskId: task.id,
        fileName,
        progress: 0,
        downloadedBytes: 0,
        totalBytes: 0,
        speed: 0,
        status: 'failed',
        error: 'Cancelado pelo usuário',
      });
      return {
        date: task.date,
        edicaoId: task.edicaoId,
        tipo: task.tipo,
        fileName,
        status: 'failed',
        error: 'Cancelado pelo usuário',
      };
    }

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
