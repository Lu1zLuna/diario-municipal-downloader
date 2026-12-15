import { ActivityView } from '@/components/activity/ActivityView';
import { DateRangeField } from '@/components/setup/DateRangeField';
import { DestinationField } from '@/components/setup/DestinationField';
import { DEFAULT_CONVENTION, NamingField } from '@/components/setup/NamingField';
import { Button } from '@/components/ui/button';
import { Toaster } from '@/components/ui/toaster';
import { useConfig } from '@/hooks/useConfig';
import { useDownload } from '@/hooks/useDownload';
import { useToast } from '@/hooks/useToast';
import type { NamingToken, ValidationResult } from '@/types';
import { cn } from '@/utils/cn';
import { firstDayOfCurrentMonth, today } from '@/utils/date';
import { formatDate } from '@/utils/format';
import { validateDateRange } from '@/utils/validation';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import { CalendarDays, ChevronDown, Download, SlidersHorizontal } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

export default function App() {
  const { config, loading: configLoading, updateConfig } = useConfig();
  const { toast } = useToast();
  const {
    downloading,
    progress,
    report,
    error,
    startDownload,
    cancelDownload,
    clearProgress,
    clearReport,
  } = useDownload();

  const [view, setView] = useState<'setup' | 'activity'>('setup');
  const [advancedOpen, setAdvancedOpen] = useState(false);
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

  const handleConfigChange = useCallback(
    async (key: 'downloadFolder' | 'namingConvention', value: string) => {
      try {
        await updateConfig(key, value);
      } catch (err) {
        console.error(`Erro ao salvar config ${key}:`, err);
      }
    },
    [updateConfig]
  );

  const handleStartDownload = () => {
    const dateValidation = validateDateRange(startDate, endDate);
    if (!dateValidation.valid) {
      toast({ title: 'Data inválida', description: dateValidation.error, variant: 'destructive' });
      return;
    }

    if (!downloadFolder) {
      toast({
        title: 'Pasta não selecionada',
        description: 'Escolha onde os PDFs serão salvos.',
        variant: 'destructive',
      });
      return;
    }

    if (!validation.valid) {
      setAdvancedOpen(true);
      toast({
        title: 'Convenção inválida',
        description: validation.error || 'Revise o nome dos arquivos.',
        variant: 'destructive',
      });
      return;
    }

    clearReport();
    setView('activity');

    void startDownload({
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
    const cancelled = await cancelDownload();
    clearProgress();
    clearReport();
    setView('setup');

    if (cancelled) {
      toast({
        title: 'Download cancelado',
        description: 'O processo foi interrompido.',
      });
    }
  };

  const handleNewDownload = () => {
    clearProgress();
    clearReport();
    setView('setup');
  };

  const handleOpenFolder = async () => {
    if (downloadFolder && window.electronAPI) {
      await window.electronAPI.system.openFolder(downloadFolder);
    }
  };

  const days = Math.max(1, differenceInCalendarDays(parseISO(endDate), parseISO(startDate)) + 1);

  const status = downloading
    ? { label: 'Baixando', dot: 'bg-primary' }
    : error
      ? { label: 'Falhou', dot: 'bg-destructive' }
      : report
        ? { label: 'Concluído', dot: 'bg-emerald-500' }
        : { label: 'Pronto', dot: 'bg-muted-foreground/40' };

  if (configLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary/20 border-t-primary" />
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-background antialiased">
      <header className="flex h-14 shrink-0 items-center gap-2.5 border-b border-border/70 bg-card/80 px-4 backdrop-blur">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
          <CalendarDays className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold leading-tight">Diário Municipal</p>
          <p className="text-[11px] leading-tight text-muted-foreground">Maceió · Alagoas</p>
        </div>
        <div className="ml-auto flex items-center gap-1.5 rounded-full border border-border/70 bg-background px-2.5 py-1">
          <span className={cn('status-dot', status.dot)} />
          <span className="text-[11px] font-medium text-muted-foreground">{status.label}</span>
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto scrollbar-thin">
        <div className="mx-auto w-full max-w-[560px] px-4 py-5">
          {view === 'setup' ? (
            <div className="view-in space-y-4">
              <div>
                <h1 className="text-xl font-semibold tracking-tight">Baixar edições</h1>
                <p className="mt-1 text-sm leading-snug text-muted-foreground">
                  Escolha o período e o destino. Os PDFs são salvos direto na sua pasta.
                </p>
              </div>

              <section className="surface p-4">
                <h2 className="mb-3 text-[13px] font-semibold">Período</h2>
                <DateRangeField
                  startDate={startDate}
                  endDate={endDate}
                  onChange={(start, end) => {
                    setStartDate(start);
                    setEndDate(end);
                  }}
                  minDate="2009-01-01"
                  maxDate={today()}
                />
              </section>

              <section>
                <h2 className="mb-2 text-[13px] font-semibold">Destino</h2>
                <DestinationField
                  value={downloadFolder}
                  onChange={path => {
                    setDownloadFolder(path);
                    void handleConfigChange('downloadFolder', path);
                  }}
                />
              </section>

              <section className="surface">
                <button
                  type="button"
                  onClick={() => setAdvancedOpen(open => !open)}
                  aria-expanded={advancedOpen}
                  className="flex w-full items-center gap-3 rounded-xl p-3.5 text-left transition-colors hover:bg-accent/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
                    <SlidersHorizontal className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">Opções avançadas</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      Padrão do nome dos arquivos
                    </span>
                  </span>
                  {!validation.valid && (
                    <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                      Revisar
                    </span>
                  )}
                  <ChevronDown
                    className={cn(
                      'h-4 w-4 shrink-0 text-muted-foreground transition-transform',
                      advancedOpen && 'rotate-180'
                    )}
                  />
                </button>

                {advancedOpen && (
                  <div className="view-in border-t border-border/70 p-4">
                    <NamingField
                      value={namingConvention}
                      onChange={value => {
                        setNamingConvention(value);
                        void handleConfigChange('namingConvention', value);
                      }}
                      tokens={tokens}
                      validation={validation}
                    />
                  </div>
                )}
              </section>
            </div>
          ) : (
            <div className="view-in">
              <ActivityView
                downloading={downloading}
                progress={progress}
                report={report}
                error={error}
                startDate={startDate}
                endDate={endDate}
                downloadFolder={downloadFolder}
                onCancel={handleCancelDownload}
                onNewDownload={handleNewDownload}
                onOpenFolder={handleOpenFolder}
              />
            </div>
          )}
        </div>
      </main>

      {view === 'setup' && (
        <footer className="shrink-0 border-t border-border/70 bg-card/90 px-4 py-3 backdrop-blur">
          <div className="mx-auto w-full max-w-[560px]">
            <Button
              type="button"
              size="lg"
              className="h-11 w-full text-sm font-semibold shadow-sm"
              onClick={handleStartDownload}
              disabled={!downloadFolder}
            >
              <Download className="mr-2 h-4 w-4" />
              Baixar edições
            </Button>
            <p className="mt-1.5 text-center text-[11px] text-muted-foreground">
              {downloadFolder
                ? `${days === 1 ? '1 dia' : `${days} dias`} · ${formatDate(startDate)} a ${formatDate(endDate)}`
                : 'Selecione a pasta de destino para continuar'}
            </p>
          </div>
        </footer>
      )}

      <Toaster />
    </div>
  );
}
