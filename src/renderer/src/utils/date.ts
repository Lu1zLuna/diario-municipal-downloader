import {
  addMonths,
  endOfMonth,
  format,
  isAfter,
  isBefore,
  isEqual,
  parseISO,
  startOfMonth,
} from 'date-fns';
import { ptBR } from 'date-fns/locale';

export function toISODate(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export function fromISODate(isoDate: string): Date {
  return parseISO(isoDate);
}

export function getMonthRange(date: Date): { start: Date; end: Date } {
  return {
    start: startOfMonth(date),
    end: endOfMonth(date),
  };
}

export function addMonthsToDate(date: Date, months: number): Date {
  return addMonths(date, months);
}

export function isDateInRange(date: Date, start: Date, end: Date): boolean {
  return (
    (isEqual(date, start) || isAfter(date, start)) && (isEqual(date, end) || isBefore(date, end))
  );
}

export function formatMonthYear(date: Date): string {
  return format(date, 'MMMM yyyy', { locale: ptBR });
}

export function formatShortDate(date: Date): string {
  return format(date, 'dd/MM/yyyy', { locale: ptBR });
}

export function getMonthsBetween(start: Date, end: Date): Date[] {
  const months: Date[] = [];
  let current = startOfMonth(start);
  const endMonth = startOfMonth(end);

  while (isBefore(current, endMonth) || isEqual(current, endMonth)) {
    months.push(current);
    current = addMonths(current, 1);
  }

  return months;
}

export function today(): string {
  return toISODate(new Date());
}

export function yesterday(): string {
  return toISODate(new Date(Date.now() - 86400000));
}

export function firstDayOfCurrentMonth(): string {
  return toISODate(startOfMonth(new Date()));
}

export function lastDayOfCurrentMonth(): string {
  return toISODate(endOfMonth(new Date()));
}
