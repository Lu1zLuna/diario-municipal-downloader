import { CheckCircle2, CircleSlash2, Clock3, DownloadCloud, XCircle } from 'lucide-react';
import type { DownloadProgress } from '../../types';
import { cn } from '../../utils/cn';
import { formatBytes } from '../../utils/format';

interface FileListProps {
  items: DownloadProgress[];
}

const STATUS = {
  pending: {
    label: 'Na fila',
    Icon: Clock3,
    iconClass: 'text-muted-foreground',
  },
  downloading: {
    label: 'Baixando',
    Icon: DownloadCloud,
    iconClass: 'text-primary animate-pulse-soft',
  },
  completed: {
    label: 'Concluído',
    Icon: CheckCircle2,
    iconClass: 'text-emerald-600',
  },
  failed: {
    label: 'Falhou',
    Icon: XCircle,
    iconClass: 'text-destructive',
  },
  skipped: {
    label: 'Já existia',
    Icon: CircleSlash2,
    iconClass: 'text-amber-500',
  },
} as const;

function metaFor(item: DownloadProgress): string {
  if (item.status === 'downloading') return `${item.progress}%`;
  if (item.status === 'completed') {
    return item.totalBytes > 0 ? formatBytes(item.totalBytes) : 'Salvo';
  }
  if (item.status === 'pending') return '—';
  return '';
}

export function FileList({ items }: FileListProps) {
  if (items.length === 0) return null;

  return (
    <ul className="divide-y divide-border/70">
      {items.map(item => {
        const status = STATUS[item.status];
        const Icon = status.Icon;
        const meta = metaFor(item);

        return (
          <li key={item.taskId} className="flex items-start gap-2.5 px-3.5 py-2.5">
            <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', status.iconClass)} aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium leading-snug" title={item.fileName}>
                {item.fileName || 'Arquivo'}
              </p>
              {item.error ? (
                <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-destructive">
                  {item.error}
                </p>
              ) : (
                <p className="mt-0.5 text-[11px] text-muted-foreground">{status.label}</p>
              )}
            </div>
            {meta && (
              <span className="tabular mt-0.5 shrink-0 text-[11px] text-muted-foreground">
                {meta}
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
