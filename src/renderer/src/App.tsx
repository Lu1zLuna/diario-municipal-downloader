'use client';

import { DownloadList } from '@/components/download/DownloadList';
import { LogViewer } from '@/components/download/LogViewer';
import { DateRangePicker } from '@/components/forms/DateRangePicker';
import { FolderPicker } from '@/components/forms/FolderPicker';
import { NamingConventionEditor } from '@/components/forms/NamingConventionEditor';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Toaster } from '@/components/ui/toaster';
import { useConfig } from '@/hooks/useConfig';
import { useDownload } from '@/hooks/useDownload';
import { useToast } from '@/hooks/useToast';
import type { NamingToken, ValidationResult } from '@/types';
import { cn } from '@/utils/cn';
import { firstDayOfCurrentMonth, today } from '@/utils/date';
import { validateDateRange } from '@/utils/validation';
import {
  AlertCircle,
  Calendar,
  Download,
  FolderOpen,
  Info,
  PanelRightClose,
  PanelRightOpen,
  Settings,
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

export default function App() {
  const { config, loading: configLoading, updateConfig } = useConfig();
  const { toast } = useToast();
  const { downloading, progress, report, error, startDownload, cancelDownload, clearReport } =
    useDownload();

  // Estado do formulário
  const [expanded, setExpanded] = useState(false);
  const [startDate, setStartDate] = useState(firstDayOfCurrentMonth());
  const [endDate, setEndDate] = useState(today());
  const [downloadFolder, setDownloadFolder] = useState('');
  const [namingConvention, setNamingConvention] = useState(DEFAULT_CONVENTION);
  const [downloadSimples, setDownloadSimples] = useState(true);
  const [downloadCertificada, setDownloadCertificada] = useState(false);
  const [maxConcurrentDownloads, setMaxConcurrentDownloads] = useState(3);
  const [retryAttempts, setRetryAttempts] = useState(3);
  const [retryBaseDelayMs, setRetryBaseDelayMs] = useState(2000);
  const [tokens, setTokens] = useState<NamingToken[]>([]);
  const [validation, setValidation] = useState<ValidationResult>({ valid: true, preview: '' });
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showReport, setShowReport] = useState(false);

  // Carrega a configuração salva
  useEffect(() => {
    if (config && !configLoading) {
      setDownloadFolder(config.downloadFolder || '');
      setNamingConvention(config.namingConvention || DEFAULT_CONVENTION);
      setDownloadSimples(config.downloadSimples ?? true);
      setDownloadCertificada(config.downloadCertificada ?? false);
      setMaxConcurrentDownloads(config.maxConcurrentDownloads ?? 3);
      setRetryAttempts(config.retryAttempts ?? 3);
      setRetryBaseDelayMs(config.retryBaseDelayMs ?? 2000);
    }
  }, [config, configLoading]);

  // Tokens da convenção
  useEffect(() => {
    window.electronAPI?.naming.getTokens().then(setTokens).catch(console.error);
  }, []);

  // Valida a convenção quando ela muda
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

    if (!downloadSimples && !downloadCertificada) {
      toast({
        title: 'Nenhum tipo selecionado',
        description: 'Selecione pelo menos Simples ou Certificada',
        variant: 'destructive',
      });
      return;
    }

    clearReport();
    await applyExpanded(true);

    await startDownload({
      startDate,
      endDate,
      downloadFolder,
      namingConvention,
      downloadSimples,
      downloadCertificada,
      maxConcurrentDownloads,
      retryAttempts,
      retryBaseDelayMs,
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

  const handleShowReport = async () => {
    if (!report) return;
    if (!expanded) await applyExpanded(true);
    setShowReport(true);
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
        <header className="flex h-11 items-center gap-2 border-b px-3">
          <Calendar className="h-4 w-4 text-primary" />
          <h1 className="truncate text-sm font-semibold">Diário Municipal</h1>
          <span className="ml-auto text-[10px] uppercase tracking-wider text-muted-foreground">
            Maceió
          </span>
        </header>

        <div className="flex-1 space-y-4 overflow-y-auto p-3">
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
            <SectionLabel>Tipos de arquivo</SectionLabel>
            <div className="space-y-1.5">
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={downloadSimples}
                  onChange={event => {
                    setDownloadSimples(event.target.checked);
                    void handleConfigChange('downloadSimples', event.target.checked);
                  }}
                  disabled={downloading}
                  className="h-4 w-4 rounded border-input text-primary"
                />
                Edição Simples (PDF)
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={downloadCertificada}
                  onChange={event => {
                    setDownloadCertificada(event.target.checked);
                    void handleConfigChange('downloadCertificada', event.target.checked);
                  }}
                  disabled={downloading}
                  className="h-4 w-4 rounded border-input text-primary"
                />
                Versão Certificada
              </label>
            </div>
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

          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start px-0"
            onClick={() => setShowAdvanced(!showAdvanced)}
          >
            <Settings className={cn('mr-2 h-4 w-4', showAdvanced && 'rotate-180')} />
            Configurações avançadas
          </Button>

          {showAdvanced && (
            <div className="space-y-3 border-t pt-3">
              <div className="space-y-1">
                <Label className="text-xs">Downloads simultâneos</Label>
                <Select
                  value={String(maxConcurrentDownloads)}
                  onValueChange={value => {
                    const parsed = parseInt(value, 10);
                    setMaxConcurrentDownloads(parsed);
                    void handleConfigChange('maxConcurrentDownloads', parsed);
                  }}
                  disabled={downloading}
                >
                  <SelectTrigger className="h-9 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[1, 2, 3, 4, 5].map(value => (
                      <SelectItem key={value} value={String(value)}>
                        {value}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Tentativas de retry</Label>
                <Select
                  value={String(retryAttempts)}
                  onValueChange={value => {
                    const parsed = parseInt(value, 10);
                    setRetryAttempts(parsed);
                    void handleConfigChange('retryAttempts', parsed);
                  }}
                  disabled={downloading}
                >
                  <SelectTrigger className="h-9 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[1, 2, 3, 4, 5, 10].map(value => (
                      <SelectItem key={value} value={String(value)}>
                        {value}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1">
                <Label className="text-xs">Delay base (ms)</Label>
                <Select
                  value={String(retryBaseDelayMs)}
                  onValueChange={value => {
                    const parsed = parseInt(value, 10);
                    setRetryBaseDelayMs(parsed);
                    void handleConfigChange('retryBaseDelayMs', parsed);
                  }}
                  disabled={downloading}
                >
                  <SelectTrigger className="h-9 w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[1000, 2000, 3000, 5000, 10000].map(value => (
                      <SelectItem key={value} value={String(value)}>
                        {value}ms
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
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

          <Button
            className="w-full"
            onClick={handleStartDownload}
            disabled={downloading || !downloadFolder}
            loading={downloading && inProgressCount === 0}
          >
            <Download className="mr-2 h-4 w-4" />
            {downloading ? 'Baixando...' : 'Iniciar Download'}
          </Button>

          {downloading && (
            <Button className="w-full" variant="outline" onClick={handleCancelDownload}>
              <X className="mr-2 h-4 w-4" />
              Cancelar
            </Button>
          )}

          <div className="flex gap-2">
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
            <Button variant="secondary" className="flex-1" onClick={toggleDownloads}>
              {expanded ? (
                <PanelRightClose className="mr-2 h-4 w-4" />
              ) : (
                <PanelRightOpen className="mr-2 h-4 w-4" />
              )}
              Downloads
              {progress.length > 0 && (
                <Badge variant="outline" className="ml-2 h-5 px-1.5 text-[10px]">
                  {progress.length}
                </Badge>
              )}
            </Button>
          </div>

          {!downloading && report && (
            <Button className="w-full" variant="ghost" onClick={handleShowReport}>
              <Info className="mr-2 h-4 w-4" />
              Ver relatório
            </Button>
          )}
        </footer>
      </div>

      {/* Painel de downloads, exibido quando a janela é expandida */}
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
            </TabsList>

            <TabsContent value="progress" className="min-h-0 flex-1">
              <DownloadList items={progress} />
            </TabsContent>

            <TabsContent value="logs" className="min-h-0 flex-1">
              <LogViewer items={progress} />
            </TabsContent>
          </Tabs>
        </main>
      )}

      {/* Relatório */}
      {showReport && report && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[80vh] w-full max-w-2xl overflow-hidden rounded-lg bg-background shadow-xl animate-slide-in">
            <div className="flex items-center justify-between border-b p-3">
              <h2 className="text-sm font-semibold">Relatório de download</h2>
              <Button variant="ghost" size="icon" onClick={() => setShowReport(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="max-h-[55vh] overflow-y-auto p-3">
              <div className="mb-3 grid grid-cols-3 gap-2 text-xs">
                <div className="rounded bg-muted p-2">
                  <p className="text-muted-foreground">Sucessos</p>
                  <p className="text-lg font-semibold">{report.totalDownloaded}</p>
                </div>
                <div className="rounded bg-muted p-2">
                  <p className="text-muted-foreground">Falhas</p>
                  <p className="text-lg font-semibold">{report.totalFailed}</p>
                </div>
                <div className="rounded bg-muted p-2">
                  <p className="text-muted-foreground">Pulados</p>
                  <p className="text-lg font-semibold">{report.totalSkipped}</p>
                </div>
              </div>

              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="p-1">Data</th>
                    <th className="p-1">Edição</th>
                    <th className="p-1">Arquivo</th>
                    <th className="p-1 text-center">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {report.files.map((file, index) => (
                    <tr key={`${file.fileName}-${index}`} className="border-b">
                      <td className="p-1">{file.date}</td>
                      <td className="p-1 font-mono">{file.edicaoId}</td>
                      <td className="max-w-[260px] truncate p-1 font-mono" title={file.fileName}>
                        {file.fileName}
                      </td>
                      <td className="p-1 text-center">
                        {file.status === 'success'
                          ? 'OK'
                          : file.status === 'failed'
                            ? 'ERRO'
                            : 'PULADO'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex justify-end gap-2 border-t p-3">
              <Button variant="outline" onClick={() => setShowReport(false)}>
                Fechar
              </Button>
              <Button onClick={handleOpenFolder}>
                <FolderOpen className="mr-2 h-4 w-4" />
                Abrir pasta
              </Button>
            </div>
          </div>
        </div>
      )}

      <Toaster />
    </div>
  );
}
