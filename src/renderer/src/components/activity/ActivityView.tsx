import { AlertCircle, ArrowLeft, CheckCircle2, FolderOpen, X } from 'lucide-react';
import { useMemo } from 'react';
import type { DownloadProgress, DownloadReport } from '../../types';
import { formatDate, formatDuration, formatSpeed } from '../../utils/format';
import { Button } from '../ui/button';
import { Progress } from '../ui/progress';
import { FileList } from './FileList';

interface ActivityViewProps {
  downloading: boolean;
  progress: DownloadProgress[];
  report: DownloadReport | null;
  error: string | null;
  startDate: string;
  endDate: string;
  downloadFolder: string;
  onCancel: () => void;
  onNewDownload: () => void;
  onOpenFolder: () => void;
}

function toItems(report: DownloadReport | null): DownloadProgress[] {
  if (!report) return [];
  return report.files.map((file, index) => ({
    taskId: `report-${index}`,
    fileName: file.fileName,
    progress: file.status === 'failed' ? 0 : 100,
    downloadedBytes: 0,
    totalBytes: 0,
    speed: 0,
    status: file.status === 'success' ? 'completed' : (file.status as DownloadProgress['status']),
    error: file.error,
  }));
}

export function ActivityView({
  downloading,
  progress,
  report,
  error,
  startDate,
  endDate,
  downloadFolder,
  onCancel,
  onNewDownload,
  onOpenFolder,
}: ActivityViewProps) {
  const items = useMemo(
    () => (progress.length > 0 ? progress : toItems(report)),
    [progress, report]
  );

  const completed = items.filter(item => item.status === 'completed').length;
  const failed = items.filter(item => item.status === 'failed').length;
  const skipped = items.filter(item => item.status === 'skipped').length;

  const percent = downloading
    ? items.length > 0
      ? Math.round(items.reduce((sum, item) => sum + item.progress, 0) / items.length)
      : 0
    : report && report.totalFound > 0
      ? 100
      : 0;

  const currentFile = [...items].reverse().find(item => item.status === 'downloading')?.fileName;
  const speed = items
    .filter(item => item.status === 'downloading')
    .reduce((sum, item) => sum + item.speed, 0);

  const finished = report !== null && !downloading && !error;
  const noEditions = report !== null && report.totalFound === 0;

  return (
    <div className="view-in space-y-4">
      {downloading && (
        <section className="surface p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Em andamento
              </p>
              <h2 className="mt-1 text-base font-semibold">
                {items.length === 0 ? 'Preparando download' : 'Baixando edições'}
              </h2>
              <p className="mt-0.5 truncate text-xs text-muted-foreground" title={currentFile}>
                {items.length === 0
                  ? 'Consultando as edições disponíveis no site…'
                  : (currentFile ?? 'Preparando os próximos arquivos…')}
              </p>
            </div>
            <p className="tabular shrink-0 text-3xl font-semibold leading-none">{percent}%</p>
          </div>

          <Progress value={percent} className="mt-4 h-2" />

          <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
            <span>
              {items.length === 0
                ? 'Isso pode levar alguns segundos'
                : `${completed + failed + skipped} de ${items.length} arquivos`}
            </span>
            {speed > 0 && <span className="tabular">{formatSpeed(speed)}</span>}
          </div>

          {items.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <span className="status-dot bg-emerald-500" />
                {completed} baixados
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="status-dot bg-destructive" />
                {failed} falhas
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="status-dot bg-amber-400" />
                {skipped} pulados
              </span>
            </div>
          )}

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-4 w-full text-muted-foreground hover:text-destructive"
            onClick={onCancel}
          >
            <X className="mr-1.5 h-3.5 w-3.5" />
            Cancelar download
          </Button>
        </section>
      )}

      {finished && (
        <section className="surface p-4">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Concluído
              </p>
              <h2 className="mt-0.5 text-base font-semibold">
                {noEditions ? 'Nenhuma edição encontrada' : 'Download concluído'}
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {formatDate(startDate)} a {formatDate(endDate)}
                {report && report.totalFound > 0 ? ` · ${formatDuration(report.durationMs)}` : ''}
              </p>
            </div>
          </div>

          {noEditions ? (
            <p className="mt-3 rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
              Não há edições publicadas nesse intervalo. Tente um período maior ou inclua outros
              dias.
            </p>
          ) : (
            <div className="mt-4 grid grid-cols-3 divide-x rounded-lg border bg-muted/30 py-2.5">
              <div className="px-2 text-center">
                <p className="tabular text-lg font-semibold leading-tight text-emerald-700">
                  {completed}
                </p>
                <p className="text-[11px] text-muted-foreground">Baixados</p>
              </div>
              <div className="px-2 text-center">
                <p className="tabular text-lg font-semibold leading-tight text-amber-600">
                  {skipped}
                </p>
                <p className="text-[11px] text-muted-foreground">Já existiam</p>
              </div>
              <div className="px-2 text-center">
                <p className="tabular text-lg font-semibold leading-tight text-destructive">
                  {failed}
                </p>
                <p className="text-[11px] text-muted-foreground">Falhas</p>
              </div>
            </div>
          )}

          <div className="mt-4 flex gap-2">
            {!noEditions && downloadFolder && (
              <Button type="button" className="flex-1" onClick={onOpenFolder}>
                <FolderOpen className="mr-2 h-4 w-4" />
                Abrir pasta
              </Button>
            )}
            <Button
              type="button"
              variant={noEditions ? 'default' : 'outline'}
              className="flex-1"
              onClick={onNewDownload}
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Novo download
            </Button>
          </div>
        </section>
      )}

      {error && !downloading && (
        <section className="surface p-4">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <AlertCircle className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-destructive">
                Falhou
              </p>
              <h2 className="mt-0.5 text-base font-semibold">Não foi possível concluir</h2>
            </div>
          </div>

          <p className="mt-3 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5 text-xs leading-relaxed text-destructive">
            {error}
          </p>

          <Button type="button" className="mt-4 w-full" onClick={onNewDownload}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Voltar
          </Button>
        </section>
      )}

      {items.length > 0 && (
        <section className="surface overflow-hidden">
          <div className="flex items-center justify-between border-b px-3.5 py-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Arquivos
            </span>
            <span className="tabular text-[11px] text-muted-foreground">{items.length}</span>
          </div>
          <div className="max-h-[38vh] overflow-y-auto scrollbar-thin">
            <FileList items={items} />
          </div>
        </section>
      )}
    </div>
  );
}
