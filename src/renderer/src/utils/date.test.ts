import { describe, expect, it } from 'vitest';
import {
  addMonthsToDate,
  firstDayOfCurrentMonth,
  fromISODate,
  getMonthRange,
  getMonthsBetween,
  isDateInRange,
  lastDayOfCurrentMonth,
  maskDateInput,
  parseDateInput,
  toISODate,
  today,
} from './date.js';

describe('toISODate / fromISODate', () => {
  it('formata uma data local como YYYY-MM-DD', () => {
    expect(toISODate(new Date(2026, 10, 13))).toBe('2026-11-13');
  });

  it('faz o caminho de ida e volta', () => {
    const date = fromISODate('2026-11-13');

    expect(date.getFullYear()).toBe(2026);
    expect(date.getMonth()).toBe(10);
    expect(date.getDate()).toBe(13);
    expect(toISODate(date)).toBe('2026-11-13');
  });
});

describe('maskDateInput / parseDateInput', () => {
  it('formata a digitação como dd/MM/yyyy', () => {
    expect(maskDateInput('1')).toBe('1');
    expect(maskDateInput('13')).toBe('13');
    expect(maskDateInput('131')).toBe('13/1');
    expect(maskDateInput('1311')).toBe('13/11');
    expect(maskDateInput('13112')).toBe('13/11/2');
    expect(maskDateInput('13112026')).toBe('13/11/2026');
  });

  it('ignora separadores e limita a oito dígitos', () => {
    expect(maskDateInput('13-11-2026')).toBe('13/11/2026');
    expect(maskDateInput('131120269999')).toBe('13/11/2026');
  });

  it('converte uma data brasileira válida', () => {
    expect(parseDateInput('13/11/2026')).toBe('2026-11-13');
  });

  it('aceita 29 de fevereiro em ano bissexto', () => {
    expect(parseDateInput('29/02/2024')).toBe('2024-02-29');
  });

  it('recusa datas inexistentes e formatos incompletos', () => {
    expect(parseDateInput('29/02/2025')).toBeNull();
    expect(parseDateInput('31/04/2026')).toBeNull();
    expect(parseDateInput('13/13/2026')).toBeNull();
    expect(parseDateInput('13/11')).toBeNull();
    expect(parseDateInput('')).toBeNull();
  });
});

describe('getMonthRange', () => {
  it('devolve o primeiro e o último dia do mês', () => {
    const range = getMonthRange(new Date(2026, 1, 15));

    expect(toISODate(range.start)).toBe('2026-02-01');
    expect(toISODate(range.end)).toBe('2026-02-28');
  });

  it('respeita fevereiro bissexto', () => {
    const range = getMonthRange(new Date(2024, 1, 10));

    expect(toISODate(range.end)).toBe('2024-02-29');
  });
});

describe('addMonthsToDate', () => {
  it('atravessa a virada do ano', () => {
    expect(toISODate(addMonthsToDate(new Date(2026, 11, 15), 1))).toBe('2027-01-15');
  });

  it('limita o dia ao último do mês de destino', () => {
    expect(toISODate(addMonthsToDate(new Date(2026, 0, 31), 1))).toBe('2026-02-28');
  });
});

describe('isDateInRange', () => {
  const start = new Date(2026, 10, 1);
  const end = new Date(2026, 10, 30);

  it('inclui os limites', () => {
    expect(isDateInRange(start, start, end)).toBe(true);
    expect(isDateInRange(end, start, end)).toBe(true);
  });

  it('aceita datas internas', () => {
    expect(isDateInRange(new Date(2026, 10, 13), start, end)).toBe(true);
  });

  it('recusa datas fora do intervalo', () => {
    expect(isDateInRange(new Date(2026, 9, 31), start, end)).toBe(false);
    expect(isDateInRange(new Date(2026, 11, 1), start, end)).toBe(false);
  });
});

describe('getMonthsBetween', () => {
  it('inclui o mês inicial e o final', () => {
    const months = getMonthsBetween(new Date(2025, 10, 15), new Date(2026, 1, 10));

    expect(months.map(toISODate)).toEqual(['2025-11-01', '2025-12-01', '2026-01-01', '2026-02-01']);
  });

  it('devolve um único mês quando início e fim caem no mesmo mês', () => {
    expect(getMonthsBetween(new Date(2026, 10, 2), new Date(2026, 10, 28))).toHaveLength(1);
  });
});

describe('atalhos de data', () => {
  it('today e os limites do mês seguem o formato ISO', () => {
    const iso = /^\d{4}-\d{2}-\d{2}$/;

    expect(today()).toMatch(iso);
    expect(firstDayOfCurrentMonth()).toMatch(/^\d{4}-\d{2}-01$/);
    expect(lastDayOfCurrentMonth()).toMatch(iso);
  });
});
