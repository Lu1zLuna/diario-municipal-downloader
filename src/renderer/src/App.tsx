'use client';

import { DownloadList } from '@/components/download/DownloadList';
import { LogViewer } from '@/components/download/LogViewer';
import { DateRangePicker } from '@/components/forms/DateRangePicker';
import { FolderPicker } from '@/components/forms/FolderPicker';
import { NamingConventionEditor } from '@/components/forms/NamingConventionEditor';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Toaster } from '@/components/ui/toaster';
import { useConfig } from '@/hooks/useConfig';
import { useDownload } from '@/hooks/useDownload';
import { useToast } from '@/hooks/useToast';
import { useAppStore } from '@/store';
import type { NamingToken, ValidationResult } from '@/types';
import { cn } from '@/utils/cn';
import { firstDayOfCurrentMonth, today } from '@/utils/date';
import { validateDateRange } from '@/utils/validation';
import { AlertCircle, Calendar, Download, FolderOpen, Info, Settings, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

export default function App() {
  const { config, loading: configLoading, updateConfig } = useConfig();
  const { toast } = useToast();
  const { downloading, progress, report, error, startDownload, cancelDownload, clearReport } =
    useDownload();
  const { sidebarOpen, setSidebarOpen, theme, setTheme } = useAppStore();

  // Local state
  const [startDate, setStartDate] = useState(firstDayOfCurrentMonth());
  const [endDate, setEndDate] = useState(today());
  const [downloadFolder, setDownloadFolder] = useState('');
  const [namingConvention, setNamingConvention] = useState(
    'DO_MACEIO_{date}_EDICAO_{id}_{tipo}.pdf'
  );
  const [downloadSimples, setDownloadSimples] = useState(true);
  const [downloadCertificada, setDownloadCertificada] = useState(false);
  const [maxConcurrentDownloads, setMaxConcurrentDownloads] = useState(3);
  const [retryAttempts, setRetryAttempts] = useState(3);
  const [retryBaseDelayMs, setRetryBaseDelayMs] = useState(2000);
  const [tokens, setTokens] = useState<NamingToken[]>([]);
  const [validation, setValidation] = useState<ValidationResult>({ valid: true, preview: '' });
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showReport, setShowReport] = useState(false);

  // Load config on mount
  useEffect(() => {
    if (config && !configLoading) {
      setDownloadFolder(config.downloadFolder || '');
      setNamingConvention(config.namingConvention || 'DO_MACEIO_{date}_EDICAO_{id}_{tipo}.pdf');
      setDownloadSimples(config.downloadSimples ?? true);
      setDownloadCertificada(config.downloadCertificada ?? false);
      setMaxConcurrentDownloads(config.maxConcurrentDownloads ?? 3);
      setRetryAttempts(config.retryAttempts ?? 3);
      setRetryBaseDelayMs(config.retryBaseDelayMs ?? 2000);
      setTheme(config.theme ?? 'system');
    }
  }, [config, configLoading]);

  // Load tokens
  useEffect(() => {
    window.electronAPI?.naming.getTokens().then(setTokens).catch(console.error);
  }, []);

  // Validate convention on change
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

  // Sync config changes
  const handleConfigChange = useCallback(
    async (key: string, value: unknown) => {
      try {
        await updateConfig(key as any, value as any);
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

  const handleShowReport = () => {
    if (report) setShowReport(true);
  };

  // Overall progress
  const totalProgress =
    progress.length > 0
      ? Math.round(progress.reduce((sum, p) => sum + p.progress, 0) / progress.length)
      : 0;

  const completedCount = progress.filter(p => p.status === 'completed').length;
  const failedCount = progress.filter(p => p.status === 'failed').length;
  const inProgressCount = progress.filter(p => p.status === 'downloading').length;

  if (configLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-background font-sans antialiased">
      {/* Sidebar */}
      <aside
        className={cn(
          'flex flex-col w-80 border-r bg-card transition-all duration-200',
          sidebarOpen ? 'w-80' : 'w-0 overflow-hidden'
        )}
      >
        <div className="flex h-16 items-center justify-between border-b px-4">
          <h1 className="text-lg font-semibold">Diário Oficial</h1>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSidebarOpen(false)}
            className="md:hidden"
            aria-label="Fechar painel"
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {/* Datas */}
          <div className="space-y-4">
            <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
              Período
            </h2>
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
          </div>

          <Separator />

          {/* Pasta de destino */}
          <div className="space-y-4">
            <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
              Destino
            </h2>
            <FolderPicker
              value={downloadFolder}
              onChange={path => {
                setDownloadFolder(path);
                handleConfigChange('downloadFolder', path);
              }}
              disabled={downloading}
            />
          </div>

          <Separator />

          {/* Tipos de download */}
          <div className="space-y-4">
            <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
              Tipos de Arquivo
            </h2>
            <div className="space-y-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={downloadSimples}
                  onChange={e => {
                    setDownloadSimples(e.target.checked);
                    handleConfigChange('downloadSimples', e.target.checked);
                  }}
                  disabled={downloading}
                  className="h-4 w-4 rounded border-input text-primary"
                />
                <span className="text-sm">Edição Simples (PDF)</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={downloadCertificada}
                  onChange={e => {
                    setDownloadCertificada(e.target.checked);
                    handleConfigChange('downloadCertificada', e.target.checked);
                  }}
                  disabled={downloading}
                  className="h-4 w-4 rounded border-input text-primary"
                />
                <span className="text-sm">Versão Certificada (PDF assinado)</span>
              </label>
            </div>
          </div>

          <Separator />

          {/* Convenção de nomes */}
          <div className="space-y-4">
            <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
              Nomenclatura
            </h2>
            <NamingConventionEditor
              value={namingConvention}
              onChange={value => {
                setNamingConvention(value);
                handleConfigChange('namingConvention', value);
              }}
              tokens={tokens}
              validation={validation}
              disabled={downloading}
            />
          </div>

          <Separator />

          {/* Configurações avançadas */}
          <Button
            variant="ghost"
            size="sm"
            className="w-full justify-start"
            onClick={() => setShowAdvanced(!showAdvanced)}
          >
            <Settings className={cn('h-4 w-4 mr-2', showAdvanced && 'rotate-180')} />
            Configurações Avançadas
          </Button>

          {showAdvanced && (
            <div className="space-y-4 pt-2 border-t animate-slide-in">
              <div className="space-y-2">
                <Label>Downloads Simultâneos</Label>
                <Select
                  value={String(maxConcurrentDownloads)}
                  onValueChange={v => {
                    const val = parseInt(v, 10);
                    setMaxConcurrentDownloads(val);
                    handleConfigChange('maxConcurrentDownloads', val);
                  }}
                  disabled={downloading}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[1, 2, 3, 4, 5].map(n => (
                      <SelectItem key={n} value={String(n)}>
                        {n}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Tentativas de Retry</Label>
                <Select
                  value={String(retryAttempts)}
                  onValueChange={v => {
                    const val = parseInt(v, 10);
                    setRetryAttempts(val);
                    handleConfigChange('retryAttempts', val);
                  }}
                  disabled={downloading}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[1, 2, 3, 4, 5, 10].map(n => (
                      <SelectItem key={n} value={String(n)}>
                        {n}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Delay Base (ms)</Label>
                <Select
                  value={String(retryBaseDelayMs)}
                  onValueChange={v => {
                    const val = parseInt(v, 10);
                    setRetryBaseDelayMs(val);
                    handleConfigChange('retryBaseDelayMs', val);
                  }}
                  disabled={downloading}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[1000, 2000, 3000, 5000, 10000].map(n => (
                      <SelectItem key={n} value={String(n)}>
                        {n}ms
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
        </div>

        {/* Ações */}
        <div className="border-t p-4 space-y-2">
          <Button
            className="w-full"
            size="lg"
            onClick={handleStartDownload}
            disabled={downloading || !downloadFolder}
            loading={downloading && inProgressCount === 0}
          >
            <Download className="h-4 w-4 mr-2" />
            {downloading ? 'Baixando...' : 'Iniciar Download'}
          </Button>

          {downloading && (
            <Button className="w-full" variant="outline" onClick={handleCancelDownload}>
              <X className="h-4 w-4 mr-2" />
              Cancelar
            </Button>
          )}

          {!downloading && report && (
            <Button className="w-full" variant="secondary" onClick={handleShowReport}>
              <FolderOpen className="h-4 w-4 mr-2" />
              Ver Relatório
            </Button>
          )}

          {downloadFolder && !downloading && (
            <Button className="w-full" variant="ghost" onClick={handleOpenFolder}>
              <FolderOpen className="h-4 w-4 mr-2" />
              Abrir Pasta
            </Button>
          )}
        </div>
      </aside>

      {/* Toggle sidebar button (mobile) */}
      <button
        className="fixed bottom-4 right-4 z-40 md:hidden rounded-full bg-primary p-3 shadow-lg"
        onClick={() => setSidebarOpen(true)}
        aria-label="Abrir configurações"
      >
        <Settings className="h-6 w-6 text-primary-foreground" />
      </button>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="flex h-16 items-center justify-between border-b px-6">
          <div className="flex items-center gap-4">
            <Calendar className="h-6 w-6 text-primary" />
            <div>
              <h1 className="text-xl font-semibold">Diário Oficial Maceió Downloader</h1>
              <p className="text-sm text-muted-foreground">
                Baixe edições do Diário Oficial do Município de Maceió
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            >
              {theme === 'dark' ? <Info className="h-5 w-5" /> : <Info className="h-5 w-5" />}
            </Button>
          </div>
        </header>

        {/* Content */}
        <div className="flex-1 flex flex-col overflow-hidden p-6">
          {/* Progress Bar */}
          {(downloading || report) && (
            <Card className="mb-4">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className="h-2 w-2 rounded-full bg-primary" />
                    <span className="font-medium">
                      {downloading ? 'Download em andamento' : 'Download concluído'}
                    </span>
                  </div>
                  <span className="text-sm text-muted-foreground">{totalProgress}%</span>
                </div>
                <Progress value={totalProgress} className="h-3" />
                <div className="flex justify-between text-xs text-muted-foreground mt-2">
                  <span>✓ {completedCount} concluídos</span>
                  <span>⟳ {inProgressCount} em andamento</span>
                  <span>✗ {failedCount} falharam</span>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Error Alert */}
          {error && (
            <Alert variant="destructive" className="mb-4">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {/* Tabs */}
          <Tabs defaultValue="progress" className="flex-1">
            <TabsList className="mb-4">
              <TabsTrigger value="progress">
                <Download className="h-4 w-4 mr-2" />
                Progresso
              </TabsTrigger>
              <TabsTrigger value="logs">
                <Info className="h-4 w-4 mr-2" />
                Logs
              </TabsTrigger>
            </TabsList>

            <TabsContent value="progress" className="h-[calc(100%-48px)]">
              <DownloadList items={progress} />
            </TabsContent>

            <TabsContent value="logs" className="h-[calc(100%-48px)]">
              <LogViewer items={progress} />
            </TabsContent>
          </Tabs>
        </div>
      </main>

      {/* Report Modal */}
      {showReport && report && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="w-full max-w-3xl max-h-[80vh] bg-background rounded-lg shadow-xl overflow-hidden animate-slide-in">
            <div className="flex items-center justify-between border-b p-4">
              <h2 className="text-lg font-semibold">Relatório de Download</h2>
              <Button variant="ghost" size="icon" onClick={() => setShowReport(false)}>
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="p-4 overflow-y-auto max-h-[60vh]">
              <div className="grid grid-cols-2 gap-4 mb-4 text-sm">
                <div className="p-3 bg-muted rounded">
                  <p className="text-muted-foreground">Período</p>
                  <p className="font-mono">
                    {report.startDate} a {report.endDate}
                  </p>
                </div>
                <div className="p-3 bg-muted rounded">
                  <p className="text-muted-foreground">Duração</p>
                  <p className="font-mono">{(report.durationMs / 1000).toFixed(1)}s</p>
                </div>
                <div className="p-3 bg-green-50 dark:bg-green-900/30 rounded">
                  <p className="text-green-700 dark:text-green-300">Sucessos</p>
                  <p className="font-mono text-2xl">{report.totalDownloaded}</p>
                </div>
                <div className="p-3 bg-red-50 dark:bg-red-900/30 rounded">
                  <p className="text-red-700 dark:text-red-300">Falhas</p>
                  <p className="font-mono text-2xl">{report.totalFailed}</p>
                </div>
                <div className="p-3 bg-yellow-50 dark:bg-yellow-900/30 rounded col-span-2">
                  <p className="text-yellow-700 dark:text-yellow-300">Pulados (já existiam)</p>
                  <p className="font-mono text-2xl">{report.totalSkipped}</p>
                </div>
              </div>

              <h3 className="font-medium mb-2">Arquivos</h3>
              <div className="max-h-96 overflow-y-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      <th className="text-left p-2">Data</th>
                      <th className="text-left p-2">Edição</th>
                      <th className="text-left p-2">Tipo</th>
                      <th className="text-left p-2">Arquivo</th>
                      <th className="text-center p-2">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.files.map((file, i) => (
                      <tr key={i} className="border-b">
                        <td className="p-2">{file.date}</td>
                        <td className="p-2 font-mono">{file.edicaoId}</td>
                        <td className="p-2 capitalize">{file.tipo}</td>
                        <td className="p-2 font-mono text-xs truncate max-w-[200px]">
                          {file.fileName}
                        </td>
                        <td className="p-2 text-center">
                          <span
                            className={cn(
                              'px-2 py-0.5 rounded text-xs font-medium',
                              file.status === 'success' &&
                                'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300',
                              file.status === 'failed' &&
                                'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300',
                              file.status === 'skipped' &&
                                'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-300'
                            )}
                          >
                            {file.status === 'success'
                              ? 'OK'
                              : file.status === 'failed'
                                ? 'ERRO'
                                : 'PULADO'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div className="border-t p-4 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowReport(false)}>
                Fechar
              </Button>
              <Button onClick={handleOpenFolder}>
                <FolderOpen className="h-4 w-4 mr-2" />
                Abrir Pasta
              </Button>
            </div>
          </div>
        </div>
      )}

      <Toaster />
    </div>
  );
}
