'use client';

import { Copy, Trash2 } from 'lucide-react';
import * as React from 'react';
import type { DownloadProgress } from '../../types';
import { cn } from '../../utils/cn';
import { formatDateTime } from '../../utils/format';
import { Button } from '../ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';

interface LogViewerProps {
  items: DownloadProgress[];
  maxHeight?: number;
  /** Limpa a lista de logs/progresso (desabilitado durante um download). */
  onClear?: () => void;
  canClear?: boolean;
}

const LOG_LEVELS = ['all', 'info', 'warning', 'error'] as const;
type LogLevel = (typeof LOG_LEVELS)[number];

export function LogViewer({ items, maxHeight = 300, onClear, canClear = true }: LogViewerProps) {
  const [filter, setFilter] = React.useState<LogLevel>('all');
  const [autoScroll, setAutoScroll] = React.useState(true);
  const logRef = React.useRef<HTMLDivElement>(null);

  const filteredItems = React.useMemo(() => {
    if (filter === 'all') return items;
    if (filter === 'error') return items.filter(i => i.status === 'failed' || i.error);
    if (filter === 'warning') return items.filter(i => i.status === 'skipped');
    return items.filter(i => i.status === 'completed' || i.status === 'downloading');
  }, [items, filter]);

  const scrollToBottom = React.useCallback(() => {
    if (logRef.current && autoScroll) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [autoScroll]);

  React.useEffect(() => {
    scrollToBottom();
  }, [filteredItems, scrollToBottom]);

  const handleCopy = async () => {
    const text = filteredItems
      .map(
        log =>
          `[${formatDateTime(new Date())}] ${log.fileName}: ${getStatusLabel(log.status)}${log.error ? ` - ${log.error}` : ''}`
      )
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
    } catch (err) {
      console.error('Erro ao copiar logs:', err);
    }
  };

  const handleClear = () => {
    onClear?.();
  };

  if (items.length === 0) {
    return (
      <div className="flex flex-col h-full">
        <div className="px-3 py-2 border-b flex items-center gap-2">
          <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
            Logs
          </span>
          <div className="flex-1" />
          <Button variant="ghost" size="icon" onClick={handleCopy} title="Copiar logs">
            <Copy className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleClear}
            disabled={!onClear || !canClear}
            title="Limpar logs"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
        <div
          className="flex-1 flex items-center justify-center text-muted-foreground"
          style={{ maxHeight }}
        >
          <p className="text-center">Nenhum log disponível</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full" style={{ maxHeight }}>
      <div className="px-3 py-2 border-b flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
          Logs ({filteredItems.length})
        </span>
        <div className="flex-1" />
        <Select value={filter} onValueChange={value => setFilter(value as LogLevel)}>
          <SelectTrigger className="h-8 text-xs">
            <SelectValue placeholder="Todos" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            <SelectItem value="info">Sucessos</SelectItem>
            <SelectItem value="warning">Pulados</SelectItem>
            <SelectItem value="error">Erros</SelectItem>
          </SelectContent>
        </Select>
        <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <input
            type="checkbox"
            checked={autoScroll}
            onChange={e => setAutoScroll(e.target.checked)}
            className="h-3 w-3 rounded border-input"
          />
          Auto-scroll
        </label>
        <Button variant="ghost" size="icon" onClick={handleCopy} title="Copiar logs">
          <Copy className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={handleClear}
          disabled={!onClear || !canClear}
          title="Limpar logs"
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
      <div
        ref={logRef}
        className="flex-1 overflow-y-auto scrollbar-thin p-2 font-mono text-xs"
        onWheel={e => {
          if (e.deltaY !== 0) setAutoScroll(false);
        }}
      >
        {filteredItems.map((log, index) => (
          <div
            key={`${log.taskId}-${index}`}
            className={cn(
              'py-0.5 px-2 border-b border-border/50 last:border-0',
              log.status === 'failed' && 'bg-red-50 dark:bg-red-900/20',
              log.status === 'skipped' && 'bg-yellow-50 dark:bg-yellow-900/20',
              log.status === 'completed' && 'bg-green-50 dark:bg-green-900/20'
            )}
          >
            <span className="text-muted-foreground">[{formatDateTime(new Date())}]</span>
            <span className="mx-2 font-medium">{log.fileName}</span>
            <span
              className={cn(
                'px-1.5 py-0.5 rounded text-[10px] font-medium',
                getStatusBgColor(log.status)
              )}
            >
              {getStatusLabel(log.status)}
            </span>
            {log.progress > 0 && log.status === 'downloading' && (
              <span className="ml-2 text-primary">{log.progress}%</span>
            )}
            {log.error && <span className="ml-2 text-red-500">- {log.error}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

function getStatusBgColor(status: DownloadProgress['status']): string {
  switch (status) {
    case 'completed':
      return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300';
    case 'failed':
      return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300';
    case 'skipped':
      return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300';
    case 'downloading':
      return 'bg-primary/10 text-primary dark:bg-primary/20';
    default:
      return 'bg-muted text-muted-foreground';
  }
}

function getStatusLabel(status: DownloadProgress['status']): string {
  switch (status) {
    case 'pending':
      return 'AGUARDANDO';
    case 'downloading':
      return 'BAIXANDO';
    case 'completed':
      return 'OK';
    case 'failed':
      return 'ERRO';
    case 'skipped':
      return 'PULADO';
    default:
      return String(status).toUpperCase();
  }
}
