'use client';

import { DownloadList } from '@/components/download/DownloadList';
import { LogViewer } from '@/components/download/LogViewer';
import { DateRangePicker } from '@/components/forms/DateRangePicker';
import { FolderPicker } from '@/components/forms/FolderPicker';
import { NamingConventionEditor } from '@/components/forms/NamingConventionEditor';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Toaster } from '@/components/ui/toaster';
import { useConfig } from '@/hooks/useConfig';
import { useDownload } from '@/hooks/useDownload';
import { useToast } from '@/hooks/useToast';
import type { DownloadReport, NamingToken, ValidationResult } from '@/types';
import { firstDayOfCurrentMonth, today } from '@/utils/date';
import { validateDateRange } from '@/utils/validation';
import {
  AlertCircle,
  Calendar,
  Download,
  FolderOpen,
  PanelRightClose,
  PanelRightOpen,
  X,
} from 'lucide-react';
import { type ReactNode, useCallback, useEffect, useState } from 'react';

const DEFAULT_CONVENTION = 'Diario Oficial {day}_{month}_{year}{extra}.pdf';

function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <h2 className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
      {children}
    </h2>
  );
}

function ReportView({
  report,
  onOpenFolder,
}: {
  report: DownloadReport;
  onOpenFolder: () => void;
}) {
  return (
    <div className="flex h-full flex-col gap-3 overflow-hidden">
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-md border bg-card p-2">
          <p className="text-[11px] text-muted-foreground">Sucessos</p>
          <p className="text-lg font-semibold">{report.totalDownloaded}</p>
        </div>
        <div className="rounded-md border bg-card p-2">
          <p className="text-[11px] text-muted-foreground">Falhas</p>
          <p className="text-lg font-semibold">{report.totalFailed}</p>
        </div>
        <div className="rounded-md border bg-card p-2">
          <p className="text-[11px] text-muted-foreground">Pulados</p>
          <p className="text-lg font-semibold">{report.totalSkipped}</p>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto rounded-md border">
        <table className="w-full text-xs">
          <thead className="sticky top-0 bg-card">
            <tr className="border-b text-left text-muted-foreground">
              <th className="p-2">Data</th>
              <th className="p-2">Arquivo</th>
              <th className="p-2 text-center">Status</th>
            </tr>
          </thead>
          <tbody>
            {report.files.map((file, index) => (
              <tr key={`${file.fileName}-${index}`} className="border-b last:border-0">
                <td className="whitespace-nowrap p-2">{file.date}</td>
                <td className="max-w-[420px] truncate p-2 font-mono" title={file.fileName}>
                  {file.fileName}
                </td>
                <td className="p-2 text-center">
                  {file.status === 'success' ? 'OK' : file.status === 'failed' ? 'ERRO' : 'PULADO'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Button variant="outline" size="sm" className="w-fit" onClick={onOpenFolder}>
        <FolderOpen className="mr-2 h-4 w-4" />
        Abrir pasta de destino
      </Button>
    </div>
  );
}

export default function App() {
  const { config, loading: configLoading, updateConfig } = useConfig();
  const { toast } = useToast();
  const { downloading, progress, report, error, startDownload, cancelDownload, clearReport } =
    useDownload();

  const [expanded, setExpanded] = useState(false);
  const [startDate, setStartDate] = useState(firstDayOfCurrentMonth());
  const [endDate, setEndDate] = useState(today());
  const [downloadFolder, setDownloadFolder] = useState('');
  const [namingConvention, setNamingConvention] = useState(DEFAULT_CONVENTION);
  const [tokens, setTokens] = useState<NamingToken[]>([]);
  const [validation, setValidation] = useState<ValidationResult>({ valid: true, preview: '' });

  useEffect(() => {
    if (config && !configLoading) {
      setDownloadFolder(config.downloadFolder || '');
      setNamingConvention(config.namingConvention || DEFAULT_CONVENTION);
    }
  }, [config, configLoading]);

  useEffect(() => {
    window.electronAPI?.naming.getTokens().then(setTokens).catch(console.error);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function validate() {
      if (!window.electronAPI) return;
      try {
        const result = await window.electronAPI.naming.validate(namingConvention);
        if (!cancelled) setValidation(result);
      } catch (err) {
        console.error('Erro ao validar convenção:', err);
      }
    }

    void validate();
    return () => {
      cancelled = true;
    };
  }, [namingConvention]);

  const applyExpanded = useCallback(async (next: boolean) => {
    setExpanded(next);
    try {
      await window.electronAPI?.window.setExpanded(next);
    } catch (err) {
      console.error('Erro ao redimensionar a janela:', err);
    }
  }, []);

  const toggleDownloads = useCallback(() => {
    void applyExpanded(!expanded);
  }, [applyExpanded, expanded]);

  const handleConfigChange = useCallback(
    async (key: string, value: unknown) => {
      try {
        await updateConfig(key as never, value as never);
      } catch (err) {
        console.error(`Erro ao salvar config ${key}:`, err);
      }
    },
    [updateConfig]
  );

  const handleStartDownload = async () => {
    const dateValidation = validateDateRange(startDate, endDate);
    if (!dateValidation.valid) {
      toast({ title: 'Data inválida', description: dateValidation.error, variant: 'destructive' });
      return;
    }

    if (!downloadFolder) {
      toast({
        title: 'Pasta não selecionada',
        description: 'Selecione uma pasta de destino',
        variant: 'destructive',
      });
      return;
    }

    if (!validation.valid) {
      toast({ title: 'Convenção inválida', description: validation.error, variant: 'destructive' });
      return;
    }

    clearReport();
    await applyExpanded(true);

    await startDownload({
      startDate,
      endDate,
      downloadFolder,
      namingConvention,
      downloadSimples: true,
      downloadCertificada: false,
      maxConcurrentDownloads: 3,
      retryAttempts: 3,
      retryBaseDelayMs: 2000,
    });
  };

  const handleCancelDownload = async () => {
    await cancelDownload();
    toast({ title: 'Download cancelado', description: 'O processo foi interrompido pelo usuário' });
  };

  const handleOpenFolder = async () => {
    if (downloadFolder && window.electronAPI) {
      await window.electronAPI.system.openFolder(downloadFolder);
    }
  };

  const totalProgress =
    progress.length > 0
      ? Math.round(progress.reduce((sum, item) => sum + item.progress, 0) / progress.length)
      : 0;

  const completedCount = progress.filter(item => item.status === 'completed').length;
  const failedCount = progress.filter(item => item.status === 'failed').length;
  const inProgressCount = progress.filter(item => item.status === 'downloading').length;

  if (configLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-background font-sans antialiased">
      {/* Coluna compacta: formulário */}
      <div className="flex w-full flex-col bg-card md:w-[380px] md:shrink-0 md:border-r">
        <header className="flex h-12 items-center gap-2 border-b px-3">
          <Calendar className="h-4 w-4 shrink-0 text-primary" />
          <h1 className="truncate text-sm font-semibold">Diário Municipal de Maceió</h1>
          <Button
            variant="ghost"
            size="icon"
            className="ml-auto h-8 w-8 shrink-0"
            onClick={toggleDownloads}
            aria-label={expanded ? 'Recolher downloads' : 'Mostrar downloads'}
          >
            {expanded ? (
              <PanelRightClose className="h-4 w-4" />
            ) : (
              <PanelRightOpen className="h-4 w-4" />
            )}
          </Button>
        </header>

        <div className="flex-1 space-y-5 overflow-y-auto p-3">
          <section className="space-y-2">
            <SectionLabel>Período</SectionLabel>
            <DateRangePicker
              startDate={startDate}
              endDate={endDate}
              onChange={(start, end) => {
                setStartDate(start);
                setEndDate(end);
              }}
              disabled={downloading}
              minDate="2009-01-01"
              maxDate={today()}
            />
          </section>

          <section className="space-y-2">
            <SectionLabel>Destino</SectionLabel>
            <FolderPicker
              value={downloadFolder}
              onChange={path => {
                setDownloadFolder(path);
                void handleConfigChange('downloadFolder', path);
              }}
              disabled={downloading}
            />
          </section>

          <section className="space-y-2">
            <SectionLabel>Nomenclatura</SectionLabel>
            <NamingConventionEditor
              value={namingConvention}
              onChange={value => {
                setNamingConvention(value);
                void handleConfigChange('namingConvention', value);
              }}
              tokens={tokens}
              validation={validation}
              disabled={downloading}
            />
          </section>
        </div>

        <footer className="space-y-2 border-t p-3">
          {downloading && (
            <div className="space-y-1">
              <Progress value={totalProgress} className="h-1.5" />
              <p className="text-[11px] text-muted-foreground">
                {completedCount} ok · {inProgressCount} baixando · {failedCount} falhas
              </p>
            </div>
          )}

          <div className="flex gap-2">
            <Button
              className="flex-1"
              onClick={handleStartDownload}
              disabled={downloading || !downloadFolder}
              loading={downloading && inProgressCount === 0}
            >
              <Download className="mr-2 h-4 w-4" />
              {downloading ? 'Baixando...' : 'Iniciar Download'}
            </Button>
            {downloadFolder && !downloading && (
              <Button
                variant="outline"
                size="icon"
                className="shrink-0"
                onClick={handleOpenFolder}
                aria-label="Abrir pasta de destino"
              >
                <FolderOpen className="h-4 w-4" />
              </Button>
            )}
          </div>

          {downloading && (
            <Button className="w-full" variant="outline" onClick={handleCancelDownload}>
              <X className="mr-2 h-4 w-4" />
              Cancelar
            </Button>
          )}
        </footer>
      </div>

      {/* Painel de downloads */}
      {expanded && (
        <main className="flex min-w-0 flex-1 flex-col gap-3 overflow-hidden p-4">
          <header className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Downloads</h2>
            <Button variant="ghost" size="sm" onClick={toggleDownloads}>
              <PanelRightClose className="mr-2 h-4 w-4" />
              Recolher
            </Button>
          </header>

          <div className="flex items-center justify-between rounded-md border bg-card px-3 py-2">
            <span className="text-xs text-muted-foreground">
              {downloading ? 'Download em andamento' : report ? 'Download concluído' : 'Aguardando'}
            </span>
            <span className="text-xs font-medium">{totalProgress}%</span>
          </div>
          <Progress value={totalProgress} className="h-2" />

          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <Tabs defaultValue="progress" className="flex min-h-0 flex-1 flex-col">
            <TabsList className="w-fit">
              <TabsTrigger value="progress">Progresso</TabsTrigger>
              <TabsTrigger value="logs">Logs</TabsTrigger>
              <TabsTrigger value="report">Relatório</TabsTrigger>
            </TabsList>

            <TabsContent value="progress" className="min-h-0 flex-1">
              <DownloadList items={progress} />
            </TabsContent>

            <TabsContent value="logs" className="min-h-0 flex-1">
              <LogViewer items={progress} />
            </TabsContent>

            <TabsContent value="report" className="min-h-0 flex-1">
              {report ? (
                <ReportView report={report} onOpenFolder={handleOpenFolder} />
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  Nenhum relatório ainda
                </div>
              )}
            </TabsContent>
          </Tabs>
        </main>
      )}

      <Toaster />
    </div>
  );
}
