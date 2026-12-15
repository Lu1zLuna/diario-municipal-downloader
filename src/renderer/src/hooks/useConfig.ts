import { useCallback, useEffect, useState } from 'react';
import type { Config } from '../types';

export function useConfig() {
  const [config, setConfigState] = useState<Config | null>(null);
  const [loading, setLoading] = useState(true);

  const loadConfig = useCallback(async () => {
    if (!window.electronAPI) {
      setLoading(false);
      return;
    }
    try {
      const cfg = await window.electronAPI.config.getAll();
      setConfigState(cfg);
    } catch (error) {
      console.error('Erro ao carregar config:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  const updateConfig = useCallback(async (key: keyof Config, value: Config[keyof Config]) => {
    if (!window.electronAPI) return;
    try {
      await window.electronAPI.config.set(key, value);
      setConfigState(prev => (prev ? { ...prev, [key]: value } : null));
    } catch (error) {
      console.error(`Erro ao atualizar config ${key}:`, error);
      throw error;
    }
  }, []);

  const updateConfigAll = useCallback(async (newConfig: Partial<Config>) => {
    if (!window.electronAPI) return;
    try {
      await window.electronAPI.config.setAll(newConfig);
      setConfigState(prev => (prev ? { ...prev, ...newConfig } : null));
    } catch (error) {
      console.error('Erro ao atualizar config:', error);
      throw error;
    }
  }, []);

  const resetConfig = useCallback(async () => {
    if (!window.electronAPI) return;
    try {
      await window.electronAPI.config.reset();
      await loadConfig();
    } catch (error) {
      console.error('Erro ao resetar config:', error);
      throw error;
    }
  }, [loadConfig]);

  return { config, loading, updateConfig, updateConfigAll, resetConfig, reload: loadConfig };
}
