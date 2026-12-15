import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  parseISO,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { cn } from '../../utils/cn';
import { toISODate, today } from '../../utils/date';
import { Button } from '../ui/button';

interface DateRangeFieldProps {
  startDate: string;
  endDate: string;
  onChange: (start: string, end: string) => void;
  disabled?: boolean;
  minDate?: string;
  maxDate?: string;
}

const WEEKDAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const FALLBACK_MIN = '2009-01-01';

function display(iso: string): string {
  return format(parseISO(iso), 'dd/MM/yyyy');
}

function daysBetween(start: string, end: string): number {
  return (
    Math.round((parseISO(end).getTime() - parseISO(start).getTime()) / (1000 * 60 * 60 * 24)) + 1
  );
}

/** Seletor de intervalo com calendário embutido (sem popover). */
export function DateRangeField({
  startDate,
  endDate,
  onChange,
  disabled,
  minDate,
  maxDate,
}: DateRangeFieldProps) {
  const min = minDate || FALLBACK_MIN;
  const max = maxDate || today();

  const [open, setOpen] = useState<'start' | 'end' | null>(null);
  const [month, setMonth] = useState(() => startOfMonth(parseISO(startDate)));
  const [anchor, setAnchor] = useState<string | null>(null);

  const days = daysBetween(startDate, endDate);

  useEffect(() => {
    if (!open) setAnchor(null);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const gridDays = useMemo(() => {
    return eachDayOfInterval({
      start: startOfWeek(startOfMonth(month), { weekStartsOn: 0 }),
      end: endOfWeek(endOfMonth(month), { weekStartsOn: 0 }),
    });
  }, [month]);

  const openCalendar = (field: 'start' | 'end') => {
    if (disabled) return;
    setMonth(startOfMonth(parseISO(field === 'start' ? startDate : endDate)));
    setAnchor(field === 'end' ? startDate : null);
    setOpen(field);
  };

  const selectDay = (day: Date) => {
    const iso = toISODate(day);

    // Primeiro clique (data inicial): guarda a âncora e passa para a final.
    if (open === 'start' || !anchor) {
      setAnchor(iso);
      setOpen('end');
      onChange(iso, iso);
      return;
    }

    const start = iso < anchor ? iso : anchor;
    const end = iso < anchor ? anchor : iso;
    onChange(start, end);
    setOpen(null);
  };

  const canGoBack = toISODate(startOfMonth(month)) > min;
  const canGoForward = toISODate(endOfMonth(month)) < max;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        {(
          [
            { field: 'start', label: 'De', value: startDate },
            { field: 'end', label: 'Até', value: endDate },
          ] as const
        ).map(({ field, label, value }) => (
          <button
            key={field}
            type="button"
            disabled={disabled}
            onClick={() => openCalendar(field)}
            aria-label={`Escolher data ${label.toLowerCase()}`}
            className={cn(
              'group relative flex h-[58px] flex-col items-start justify-center rounded-lg border bg-background px-3 text-left transition-colors',
              'hover:border-primary/40 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1',
              open === field && 'border-primary bg-accent/50',
              disabled && 'pointer-events-none opacity-60'
            )}
          >
            <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              {label}
            </span>
            <span className="tabular text-sm font-medium">{display(value)}</span>
            <CalendarDays
              className={cn(
                'absolute right-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground/60 transition-colors',
                open === field && 'text-primary'
              )}
            />
          </button>
        ))}
      </div>

      <p className="text-xs text-muted-foreground">
        {days === 1 ? '1 dia no período' : `${days} dias no período`}
      </p>

      {open && (
        <div className="view-in rounded-lg border bg-background p-3">
          <div className="mb-2 flex items-center justify-between">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setMonth(current => addMonths(current, -1))}
              disabled={!canGoBack}
              aria-label="Mês anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm font-medium capitalize">
              {format(month, "MMMM 'de' yyyy", { locale: ptBR })}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => setMonth(current => addMonths(current, 1))}
              disabled={!canGoForward}
              aria-label="Próximo mês"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <div className="mb-1 grid grid-cols-7 text-center text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
            {WEEKDAYS.map(day => (
              <span key={day}>{day}</span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {gridDays.map(day => {
              const iso = toISODate(day);
              const isDisabled = iso < min || iso > max;
              const inMonth = isSameMonth(day, month);
              const isStart = iso === startDate;
              const isEnd = iso === endDate;
              const inRange = iso >= startDate && iso <= endDate;
              const isToday = iso === today();

              return (
                <button
                  key={iso}
                  type="button"
                  disabled={isDisabled}
                  onClick={() => selectDay(day)}
                  aria-label={format(day, 'dd/MM/yyyy', { locale: ptBR })}
                  aria-selected={isStart || isEnd}
                  className={cn(
                    'tabular flex h-8 w-full items-center justify-center rounded-md text-[13px] transition-colors',
                    !inMonth && 'text-muted-foreground/40',
                    inMonth && 'text-foreground',
                    !isDisabled && 'hover:bg-accent',
                    inRange && !isStart && !isEnd && 'bg-accent text-accent-foreground',
                    (isStart || isEnd) && 'bg-primary font-semibold text-primary-foreground',
                    isToday && !isStart && !isEnd && 'font-semibold text-primary',
                    isDisabled && 'cursor-not-allowed text-muted-foreground/30 line-through'
                  )}
                >
                  {day.getDate()}
                </button>
              );
            })}
          </div>

          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-[11px] text-muted-foreground">
              {open === 'start' ? 'Clique no dia inicial' : 'Clique no dia final'}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 px-2 text-xs"
              onClick={() => setOpen(null)}
            >
              Fechar
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
