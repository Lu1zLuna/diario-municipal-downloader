'use client';

import { AlertCircle, CheckCircle, Clock, Download, FileText, SkipForward } from 'lucide-react';
import type { DownloadProgress, DownloadStatus } from '../../types';
import { cn } from '../../utils/cn';
import { formatBytes, formatSpeed, getStatusBgColor, getStatusLabel } from '../../utils/format';
import { Badge } from '../ui/badge';
import { Progress } from '../ui/progress';

interface DownloadListProps {
  items: DownloadProgress[];
  maxHeight?: number;
}

const statusIcons = {
  pending: Clock,
  downloading: Download,
  completed: CheckCircle,
  failed: AlertCircle,
  skipped: SkipForward,
};

const statusColors = {
  pending: 'text-muted-foreground',
  downloading: 'text-primary',
  completed: 'text-green-500',
  failed: 'text-red-500',
  skipped: 'text-yellow-500',
};

/** Rótulos curtos para caber na coluna estreita de status. */
const shortStatusLabels: Record<DownloadStatus, string> = {
  pending: 'Fila',
  downloading: 'Baixando',
  completed: 'OK',
  failed: 'Erro',
  skipped: 'Pulado',
};

export function DownloadList({ items, maxHeight = 400 }: DownloadListProps) {
  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[200px] text-muted-foreground">
        <FileText className="h-12 w-12 mb-3 opacity-50" />
        <p className="text-center">Nenhum download iniciado</p>
        <p className="text-sm mt-1">Configure as opções e clique em "Iniciar Download"</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <div className="px-3 py-2 text-xs font-medium text-muted-foreground uppercase tracking-wider border-b">
        Arquivos ({items.length})
      </div>
      <div className="flex-1 overflow-y-auto scrollbar-thin" style={{ maxHeight }}>
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b sticky top-0 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
              <th className="text-left p-2">Status</th>
              <th className="text-left p-2">Arquivo</th>
              <th className="text-right p-2 w-24">Progresso</th>
              <th className="text-right p-2 w-20">Tamanho</th>
              <th className="text-right p-2 w-20">Velocidade</th>
            </tr>
          </thead>
          <tbody>
            {items.map(item => {
              const Icon = statusIcons[item.status];
              const statusColor = statusColors[item.status];

              return (
                <tr key={item.taskId} className="border-b transition-colors hover:bg-muted/30">
                  <td className="p-2">
                    <div
                      className={cn(
                        'flex items-center gap-1.5 rounded px-1.5 py-1',
                        getStatusBgColor(item.status)
                      )}
                      title={getStatusLabel(item.status)}
                    >
                      <Icon
                        className={cn('h-3.5 w-3.5 shrink-0', statusColor)}
                        aria-hidden="true"
                      />
                      <Badge
                        variant="outline"
                        className={cn('text-[10px]', statusColor.replace('text-', 'border-'))}
                      >
                        {shortStatusLabels[item.status]}
                      </Badge>
                    </div>
                  </td>
                  <td className="p-2 truncate max-w-[300px]" title={item.fileName}>
                    <span className="font-mono text-xs">{item.fileName}</span>
                    {item.error && (
                      <div className="text-xs text-red-500 mt-0.5 truncate" title={item.error}>
                        {item.error}
                      </div>
                    )}
                  </td>
                  <td className="p-2 text-right">
                    <div className="w-24">
                      <Progress value={item.progress} className="h-1.5" />
                      <span className="text-xs text-muted-foreground">{item.progress}%</span>
                    </div>
                  </td>
                  <td className="p-2 text-right text-xs text-muted-foreground font-mono">
                    {item.totalBytes > 0
                      ? formatBytes(item.totalBytes)
                      : item.downloadedBytes > 0
                        ? formatBytes(item.downloadedBytes)
                        : '—'}
                  </td>
                  <td className="p-2 text-right text-xs text-muted-foreground font-mono">
                    {item.status === 'downloading' ? formatSpeed(item.speed) : '—'}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="px-3 py-2 border-t bg-muted/30">
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <span>
            {items.filter(i => i.status === 'completed').length} concluídos ·{' '}
            {items.filter(i => i.status === 'failed').length} falharam ·{' '}
            {items.filter(i => i.status === 'skipped').length} pulados
          </span>
          <span>{items.filter(i => i.status === 'downloading').length} em andamento</span>
        </div>
      </div>
    </div>
  );
}
