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
import { maskDateInput, parseDateInput, toISODate, today } from '../../utils/date';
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
  const [drafts, setDrafts] = useState(() => ({
    start: display(startDate),
    end: display(endDate),
  }));
  const [focusedField, setFocusedField] = useState<'start' | 'end' | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<'start' | 'end', string>>>({});

  const days = daysBetween(startDate, endDate);
  const fieldError = fieldErrors.start || fieldErrors.end;

  // Mantém os campos sincronizados com o calendário sem atrapalhar quem digita.
  useEffect(() => {
    setDrafts(current => ({
      start: focusedField === 'start' ? current.start : display(startDate),
      end: focusedField === 'end' ? current.end : display(endDate),
    }));
  }, [startDate, endDate, focusedField]);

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
    setDrafts(current => ({
      ...current,
      [field]: display(field === 'start' ? startDate : endDate),
    }));
    setFieldErrors(current => ({ ...current, [field]: undefined }));
    setMonth(startOfMonth(parseISO(field === 'start' ? startDate : endDate)));
    setAnchor(field === 'end' ? startDate : null);
    setOpen(field);
  };

  const applyTypedDate = (field: 'start' | 'end', iso: string) => {
    let nextStart: string;
    let nextEnd: string;

    if (field === 'start') {
      nextStart = iso <= endDate ? iso : endDate;
      nextEnd = iso <= endDate ? endDate : iso;
    } else {
      nextStart = iso <= startDate ? iso : startDate;
      nextEnd = iso <= startDate ? startDate : iso;
    }

    onChange(nextStart, nextEnd);

    // Reflete o intervalo aplicado, mesmo quando o campo digitado foi reordenado.
    setDrafts({ start: display(nextStart), end: display(nextEnd) });

    if (open === field) setMonth(startOfMonth(parseISO(iso)));
  };

  const setFieldError = (field: 'start' | 'end', message?: string) => {
    setFieldErrors(current => ({ ...current, [field]: message }));
  };

  const handleDateChange = (field: 'start' | 'end', raw: string) => {
    const masked = maskDateInput(raw);
    setDrafts(current => ({ ...current, [field]: masked }));

    if (masked.replace(/\D/g, '').length < 8) {
      setFieldError(field);
      return;
    }

    const iso = parseDateInput(masked);

    if (!iso) {
      setFieldError(field, 'Data inválida');
      return;
    }

    if (iso < min || iso > max) {
      setFieldError(field, `Data deve estar entre ${display(min)} e ${display(max)}`);
      return;
    }

    setFieldError(field);
    applyTypedDate(field, iso);
  };

  const handleDateBlur = (field: 'start' | 'end') => {
    setFocusedField(current => (current === field ? null : current));
    setFieldError(field);
    setDrafts(current => ({
      ...current,
      [field]: display(field === 'start' ? startDate : endDate),
    }));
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
            { field: 'start', label: 'De' },
            { field: 'end', label: 'Até' },
          ] as const
        ).map(({ field, label }) => (
          <div
            key={field}
            className={cn(
              'relative flex h-[58px] flex-col justify-center rounded-lg border bg-background px-3 pr-10 transition-colors focus-within:ring-1 focus-within:ring-ring',
              open === field && 'border-primary bg-accent/50',
              fieldErrors[field] && 'border-destructive',
              disabled && 'opacity-60'
            )}
          >
            <label
              htmlFor={`${field}-date`}
              className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground"
            >
              {label}
            </label>
            <input
              id={`${field}-date`}
              type="text"
              value={drafts[field]}
              onChange={event => handleDateChange(field, event.target.value)}
              onFocus={event => {
                setFocusedField(field);
                event.currentTarget.select();
              }}
              onBlur={() => handleDateBlur(field)}
              onKeyDown={event => {
                if (event.key === 'Enter') event.currentTarget.blur();
              }}
              placeholder="dd/mm/aaaa"
              inputMode="numeric"
              autoComplete="off"
              spellCheck={false}
              disabled={disabled}
              aria-invalid={!!fieldErrors[field]}
              className="tabular w-full bg-transparent text-sm font-medium text-foreground outline-none placeholder:text-muted-foreground/50 disabled:cursor-not-allowed"
            />
            <button
              type="button"
              disabled={disabled}
              onClick={() => openCalendar(field)}
              aria-label={`Escolher data ${label.toLowerCase()}`}
              aria-expanded={open === field}
              title={`Abrir calendário (${label})`}
              className={cn(
                'absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground/60 transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none',
                open === field && 'text-primary'
              )}
            >
              <CalendarDays className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>

      <p className={cn('text-xs', fieldError ? 'text-destructive' : 'text-muted-foreground')}>
        {fieldError || (days === 1 ? '1 dia no período' : `${days} dias no período`)}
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
