import type { DownloadProgress } from '../types';

export function formatBytes(bytes: number, decimals = 2): string {
  if (bytes === 0) return '0 B';

  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];

  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

export function formatSpeed(bytesPerSecond: number): string {
  return `${formatBytes(bytesPerSecond)}/s`;
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  if (ms < 3600000) return `${Math.floor(ms / 60000)}m ${Math.floor((ms % 60000) / 1000)}s`;
  return `${Math.floor(ms / 3600000)}h ${Math.floor((ms % 3600000) / 60000)}m`;
}

export function formatDate(dateStr: string): string {
  // dateStr no formato YYYY-MM-DD
  const [year, month, day] = dateStr.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function formatDateTime(date: Date = new Date()): string {
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function getStatusLabel(status: DownloadProgress['status']): string {
  switch (status) {
    case 'pending':
      return 'Aguardando';
    case 'downloading':
      return 'Baixando';
    case 'completed':
      return 'Concluído';
    case 'failed':
      return 'Falhou';
    case 'skipped':
      return 'Pulado';
    default:
      return status;
  }
}

export function getStatusColor(status: DownloadProgress['status']): string {
  switch (status) {
    case 'pending':
      return 'text-muted-foreground';
    case 'downloading':
      return 'text-primary';
    case 'completed':
      return 'text-green-600 dark:text-green-400';
    case 'failed':
      return 'text-red-600 dark:text-red-400';
    case 'skipped':
      return 'text-yellow-600 dark:text-yellow-400';
    default:
      return 'text-muted-foreground';
  }
}

export function getStatusBgColor(status: DownloadProgress['status']): string {
  switch (status) {
    case 'pending':
      return 'bg-muted';
    case 'downloading':
      return 'bg-primary/10';
    case 'completed':
      return 'bg-green-100 dark:bg-green-900/30';
    case 'failed':
      return 'bg-red-100 dark:bg-red-900/30';
    case 'skipped':
      return 'bg-yellow-100 dark:bg-yellow-900/30';
    default:
      return 'bg-muted';
  }
}
