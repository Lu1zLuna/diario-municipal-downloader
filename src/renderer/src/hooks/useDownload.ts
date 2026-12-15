import { useCallback, useEffect, useRef, useState } from 'react';
import type { DownloadParams, DownloadProgress, DownloadReport } from '../types';

interface UseDownloadReturn {
  downloading: boolean;
  progress: DownloadProgress[];
  report: DownloadReport | null;
  error: string | null;
  startDownload: (params: DownloadParams) => Promise<void>;
  cancelDownload: () => Promise<boolean>;
  clearProgress: () => void;
  clearReport: () => void;
}

export function useDownload(): UseDownloadReturn {
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState<DownloadProgress[]>([]);
  const [report, setReport] = useState<DownloadReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  const progressMapRef = useRef<Map<string, DownloadProgress>>(new Map());
  const unsubscribeRef = useRef<(() => void) | null>(null);
  /** Só aceita eventos da execução atual; descarta eventos de um download cancelado. */
  const acceptProgressRef = useRef(false);
  const runIdRef = useRef(0);

  // Subscrever a eventos de progresso
  useEffect(() => {
    if (!window.electronAPI) return;

    unsubscribeRef.current = window.electronAPI.download.onProgress((p: DownloadProgress) => {
      if (!acceptProgressRef.current) return;
      progressMapRef.current.set(p.taskId, p);
      setProgress(Array.from(progressMapRef.current.values()));
    });

    return () => {
      unsubscribeRef.current?.();
    };
  }, []);

  const startDownload = useCallback(async (params: DownloadParams) => {
    if (!window.electronAPI) {
      setError('API do Electron não disponível');
      return;
    }

    const runId = ++runIdRef.current;
    acceptProgressRef.current = true;
    setDownloading(true);
    setError(null);
    setReport(null);
    progressMapRef.current.clear();
    setProgress([]);

    try {
      const result = await window.electronAPI.download.start(params);
      if (runId !== runIdRef.current) return;

      if (result.success && result.report) {
        setReport(result.report);
      } else {
        setError(result.error || 'Erro desconhecido no download');
      }
    } catch (err) {
      if (runId !== runIdRef.current) return;
      setError(err instanceof Error ? err.message : 'Erro ao iniciar download');
    } finally {
      if (runId === runIdRef.current) {
        acceptProgressRef.current = false;
        setDownloading(false);
      }
    }
  }, []);

  const cancelDownload = useCallback(async (): Promise<boolean> => {
    if (!window.electronAPI) return false;

    // Invalida a execução atual para que o resultado pendente seja ignorado.
    runIdRef.current += 1;
    acceptProgressRef.current = false;

    try {
      const result = await window.electronAPI.download.cancel();
      return result.success;
    } catch (err) {
      console.error('Erro ao cancelar download:', err);
      return false;
    } finally {
      setDownloading(false);
    }
  }, []);

  const clearProgress = useCallback(() => {
    progressMapRef.current.clear();
    setProgress([]);
  }, []);

  const clearReport = useCallback(() => {
    setReport(null);
    setError(null);
  }, []);

  return {
    downloading,
    progress,
    report,
    error,
    startDownload,
    cancelDownload,
    clearProgress,
    clearReport,
  };
}
