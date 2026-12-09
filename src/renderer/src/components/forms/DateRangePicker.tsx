'use client';

import * as React from 'react';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { cn } from '../../utils/cn';
import { toISODate, fromISODate } from '../../utils/date';

interface DateRangePickerProps {
  startDate: string;
  endDate: string;
  onChange: (start: string, end: string) => void;
  disabled?: boolean;
  minDate?: string;
  maxDate?: string;
}

export function DateRangePicker({
  startDate,
  endDate,
  onChange,
  disabled,
  minDate,
  maxDate,
}: DateRangePickerProps) {
  const [open, setOpen] = React.useState(false);
  const [focusedInput, setFocusedInput] = React.useState<'start' | 'end'>('start');
  const [previewStart, setPreviewStart] = React.useState(startDate);
  const [previewEnd, setPreviewEnd] = React.useState(endDate);
  const [currentMonth, setCurrentMonth] = React.useState(() => fromISODate(startDate || new Date().toISOString().split('T')[0]));

  const today = toISODate(new Date());
  const min = minDate || '2009-01-01';
  const max = maxDate || today;

  const handleDayClick = (day: Date) => {
    const iso = toISODate(day);
    
    if (focusedInput === 'start') {
      if (iso > previewEnd) {
        setPreviewStart(iso);
        setPreviewEnd(iso);
      } else {
        setPreviewStart(iso);
      }
      setFocusedInput('end');
    } else {
      if (iso < previewStart) {
        setPreviewEnd(iso);
        setPreviewStart(iso);
      } else {
        setPreviewEnd(iso);
      }
      setFocusedInput('start');
      setOpen(false);
      onChange(previewStart, previewEnd);
    }
  };

  const handleInputChange = (field: 'start' | 'end', value: string) => {
    if (field === 'start') {
      setPreviewStart(value);
      if (value > previewEnd) setPreviewEnd(value);
    } else {
      setPreviewEnd(value);
      if (value < previewStart) setPreviewStart(value);
    }
  };

  const handleBlur = () => {
    onChange(previewStart, previewEnd);
  };

  const daysInMonth = React.useMemo(() => {
    const start = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);
    const end = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0);
    const days: Date[] = [];
    const firstDay = start.getDay();
    
    // Dias do mês anterior
    const prevMonthEnd = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 0);
    for (let i = firstDay - 1; i >= 0; i--) {
      days.push(new Date(prevMonthEnd.getFullYear(), prevMonthEnd.getMonth(), prevMonthEnd.getDate() - i));
    }
    
    // Dias do mês atual
    for (let i = 1; i <= end.getDate(); i++) {
      days.push(new Date(currentMonth.getFullYear(), currentMonth.getMonth(), i));
    }
    
    // Dias do próximo mês para completar a grade
    const lastDay = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0).getDay();
    for (let i = 1; i <= 6 - lastDay; i++) {
      days.push(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, i));
    }
    
    return days;
  }, [currentMonth]);

  const isInRange = (date: Date) => {
    const iso = toISODate(date);
    return iso >= previewStart && iso <= previewEnd;
  };

  const isStart = (date: Date) => toISODate(date) === previewStart;
  const isEnd = (date: Date) => toISODate(date) === previewEnd;
  const isDisabled = (date: Date) => {
    const iso = toISODate(date);
    return iso < min || iso > max;
  };

  return (
    <div className="relative">
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label htmlFor="start-date" className="mb-1 block">
            Data Inicial
          </Label>
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              id="start-date"
              type="text"
              placeholder="DD/MM/AAAA"
              value={format(fromISODate(previewStart), 'dd/MM/yyyy', { locale: ptBR })}
              onClick={() => { setFocusedInput('start'); setOpen(true); }}
              onFocus={() => { setFocusedInput('start'); setOpen(true); }}
              onChange={(e) => handleInputChange('start', toISODate(parseISO(e.target.value))) || '')}
              onBlur={handleBlur}
              disabled={disabled}
              className="pl-10"
              readOnly
            />
          </div>
        </div>
        <div>
          <Label htmlFor="end-date" className="mb-1 block">
            Data Final
          </Label>
          <div className="relative">
            <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              id="end-date"
              type="text"
              placeholder="DD/MM/AAAA"
              value={format(fromISODate(previewEnd), 'dd/MM/yyyy', { locale: ptBR })}
              onClick={() => { setFocusedInput('end'); setOpen(true); }}
              onFocus={() => { setFocusedInput('end'); setOpen(true); }}
              onChange={(e) => handleInputChange('end', toISODate(parseISO(e.target.value))) || '')}
              onBlur={handleBlur}
              disabled={disabled}
              className="pl-10"
              readOnly
            />
          </div>
        </div>
      </div>

      {open && (
        <div className="absolute z-50 mt-1 w-full max-w-xs rounded-md border bg-popover p-4 shadow-lg animate-slide-in">
          <div className="flex items-center justify-between mb-3">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setCurrentMonth(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))}
              disabled={toISODate(new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1)) <= min}
              aria-label="Mês anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="font-medium capitalize">
              {format(currentMonth, 'MMMM yyyy', { locale: ptBR })}
            </span>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setCurrentMonth(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))}
              disabled={toISODate(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0)) >= max}
              aria-label="Próximo mês"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <div className="grid grid-cols-7 gap-0.5 text-center text-xs font-medium text-muted-foreground mb-1">
            {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map(d => <div key={d}>{d}</div>)}
          </div>

          <div className="grid grid-cols-7 gap-0.5">
            {daysInMonth.map((day, i) => {
              const inCurrentMonth = day.getMonth() === currentMonth.getMonth();
              const inRange = isInRange(day);
              const start = isStart(day);
              const end = isEnd(day);
              const disabled = isDisabled(day);

              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => !disabled && handleDayClick(day)}
                  disabled={disabled}
                  className={cn(
                    'relative h-9 w-9 rounded-full text-sm font-medium transition-all',
                    disabled && 'text-muted-foreground/50 cursor-not-allowed',
                    inCurrentMonth && 'text-foreground',
                    !inCurrentMonth && 'text-muted-foreground/50',
                    inRange && 'bg-primary/10 text-primary',
                    start && 'rounded-l-full',
                    end && 'rounded-r-full',
                    (start || end) && 'bg-primary text-primary-foreground',
                    (focusedInput === 'start' && previewStart === toISODate(day)) ||
                    (focusedInput === 'end' && previewEnd === toISODate(day))
                      ? 'ring-2 ring-primary ring-offset-2'
                      : ''
                  )}
                  aria-label={format(day, 'dd/MM/yyyy', { locale: ptBR })}
                  aria-selected={start || end}
                  aria-disabled={disabled}
                >
                  {day.getDate()}
                </button>
              );
            })}
          </div>

          <div className="mt-3 flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setOpen(false)}>
              Cancelar
            </Button>
            <Button size="sm" onClick={() => { onChange(previewStart, previewEnd); setOpen(false); }}>
              Confirmar
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}