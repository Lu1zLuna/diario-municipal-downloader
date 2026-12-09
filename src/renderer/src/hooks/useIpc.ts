import { useCallback } from 'react';

export function useIpc() {
  const invoke = useCallback(async <T,>(channel: string, ...args: unknown[]): Promise<T> => {
    if (!window.electronAPI) {
      throw new Error('electronAPI não disponível');
    }
    // @ts-expect-error - dynamic channel access
    return window.electronAPI[channel]?.(...args) ?? Promise.reject(new Error(`Canal ${channel} não encontrado`));
  }, []);

  const on = useCallback((channel: string, callback: (...args: unknown[]) => void) => {
    if (!window.electronAPI) return () => {};
    // @ts-expect-error
    return window.electronAPI[channel]?.(callback) ?? (() => {});
  }, []);

  return { invoke, on };
}