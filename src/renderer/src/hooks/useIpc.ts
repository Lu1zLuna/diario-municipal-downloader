import { useCallback } from 'react';

/**
 * Acesso dinâmico à API exposta pelo preload.
 * Use apenas quando o canal não estiver tipado em `ElectronAPI`.
 */
export function useIpc() {
  const invoke = useCallback(async <T>(channel: string, ...args: unknown[]): Promise<T> => {
    const api = window.electronAPI as unknown as Record<string, unknown> | undefined;
    if (!api) {
      throw new Error('electronAPI não disponível');
    }
    const fn = api[channel];
    if (typeof fn !== 'function') {
      throw new Error(`Canal ${channel} não encontrado`);
    }
    return (fn as (...fnArgs: unknown[]) => Promise<T>)(...args);
  }, []);

  const on = useCallback((channel: string, callback: (...args: unknown[]) => void) => {
    const api = window.electronAPI as unknown as Record<string, unknown> | undefined;
    if (!api) return () => {};
    const fn = api[channel];
    if (typeof fn !== 'function') return () => {};
    return (fn as (cb: (...args: unknown[]) => void) => () => void)(callback);
  }, []);

  return { invoke, on };
}
