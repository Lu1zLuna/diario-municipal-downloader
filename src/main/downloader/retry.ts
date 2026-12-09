import { logger } from '../logger.js';

export interface RetryOptions {
  attempts: number;
  baseDelayMs: number;
  maxDelayMs?: number;
  shouldRetry?: (error: Error) => boolean;
  onRetry?: (error: Error, attempt: number) => void;
}

export interface RetryResult<T> {
  success: boolean;
  data?: T;
  error?: Error;
  attempts: number;
}

const DEFAULT_OPTIONS: RetryOptions = {
  attempts: 3,
  baseDelayMs: 2000,
  maxDelayMs: 30000,
  shouldRetry: (error: Error) => {
    // Retry em erros de rede, timeout, 5xx
    const networkErrors = ['ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'EAI_AGAIN', 'ECONNREFUSED'];
    if (networkErrors.some(e => error.message.includes(e))) return true;
    
    // Retry em erros HTTP 5xx, 429
    const statusMatch = error.message.match(/status[:\s]*(\d{3})/i);
    if (statusMatch) {
      const status = parseInt(statusMatch[1], 10);
      if (status >= 500 || status === 429) return true;
    }
    
    return false;
  },
};

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export async function withRetry<T>(
  operation: () => Promise<T>,
  options: Partial<RetryOptions> = {}
): Promise<RetryResult<T>> {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  let lastError: Error | undefined;
  
  for (let attempt = 1; attempt <= opts.attempts; attempt++) {
    try {
      const data = await operation();
      if (attempt > 1) {
        logger.info(`Sucesso na tentativa ${attempt}/${opts.attempts}`);
      }
      return { success: true, data, attempts: attempt };
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
      
      logger.warn(`Tentativa ${attempt}/${opts.attempts} falhou:`, lastError.message);
      
      if (attempt < opts.attempts && opts.shouldRetry?.(lastError)) {
        const delay = Math.min(
          opts.baseDelayMs * Math.pow(2, attempt - 1),
          opts.maxDelayMs ?? 30000
        );
        
        opts.onRetry?.(lastError, attempt);
        logger.info(`Aguardando ${delay}ms antes da próxima tentativa...`);
        await sleep(delay);
      } else {
        break;
      }
    }
  }
  
  return { 
    success: false, 
    error: lastError, 
    attempts: opts.attempts 
  };
}

export async function downloadWithRetry(
  url: string,
  outputPath: string,
  options: RetryOptions & { 
    onProgress?: (downloaded: number, total: number) => void;
    signal?: AbortSignal;
  } = { attempts: 3, baseDelayMs: 2000 }
): Promise<RetryResult<{ bytesDownloaded: number }>> {
  const fs = await import('node:fs/promises');
  const { default: axios } = await import('axios');
  
  return withRetry(async () => {
    const response = await axios.get(url, {
      responseType: 'stream',
      timeout: 60000,
      signal: options.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/pdf,*/*',
      },
      onDownloadProgress: (progressEvent) => {
        if (options.onProgress && progressEvent.total) {
          options.onProgress(progressEvent.loaded, progressEvent.total);
        }
      },
    });

    if (response.status >= 400) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    // Verificar Content-Type
    const contentType = response.headers['content-type'] || '';
    if (!contentType.includes('pdf') && !contentType.includes('octet-stream')) {
      logger.warn(`Content-Type inesperado: ${contentType}`);
    }

    const writer = fs.createWriteStream(outputPath);
    response.data.pipe(writer);

    return new Promise((resolve, reject) => {
      writer.on('finish', () => resolve({ bytesDownloaded: response.data.bytesRead || 0 }));
      writer.on('error', reject);
      response.data.on('error', reject);
    });
  }, options);
}