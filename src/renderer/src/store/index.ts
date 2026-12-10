import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Config, DownloadProgress, DownloadReport } from '../types';

interface AppState {
  // UI State
  sidebarOpen: boolean;
  theme: 'light' | 'dark' | 'system';

  // Download State
  downloadProgress: DownloadProgress[];
  downloadReport: DownloadReport | null;
  downloading: boolean;

  // Config (synced with electron-store)
  config: Config | null;

  // Actions
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  setTheme: (theme: 'light' | 'dark' | 'system') => void;
  setConfig: (config: Config) => void;
  updateConfig: (key: keyof Config, value: Config[keyof Config]) => void;
  setDownloadProgress: (progress: DownloadProgress[]) => void;
  addDownloadProgress: (progress: DownloadProgress) => void;
  updateDownloadProgress: (taskId: string, updates: Partial<DownloadProgress>) => void;
  setDownloadReport: (report: DownloadReport | null) => void;
  setDownloading: (downloading: boolean) => void;
  resetDownloadState: () => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set, get) => ({
      // Initial state
      sidebarOpen: true,
      theme: 'system',
      downloadProgress: [],
      downloadReport: null,
      downloading: false,
      config: null,

      // Actions
      toggleSidebar: () => set(state => ({ sidebarOpen: !state.sidebarOpen })),
      setSidebarOpen: open => set({ sidebarOpen: open }),
      setTheme: theme => set({ theme }),

      setConfig: config => set({ config }),
      updateConfig: (key, value) =>
        set(state => ({
          config: state.config ? { ...state.config, [key]: value } : null,
        })),

      setDownloadProgress: progress => set({ downloadProgress: progress }),
      addDownloadProgress: progress =>
        set(state => ({
          downloadProgress: [...state.downloadProgress, progress],
        })),
      updateDownloadProgress: (taskId, updates) =>
        set(state => ({
          downloadProgress: state.downloadProgress.map(p =>
            p.taskId === taskId ? { ...p, ...updates } : p
          ),
        })),

      setDownloadReport: report => set({ downloadReport: report }),
      setDownloading: downloading => set({ downloading }),

      resetDownloadState: () =>
        set({
          downloadProgress: [],
          downloadReport: null,
          downloading: false,
        }),
    }),
    {
      name: 'diario-oficial-app-state',
      partialize: state => ({
        sidebarOpen: state.sidebarOpen,
        theme: state.theme,
      }),
    }
  )
);
