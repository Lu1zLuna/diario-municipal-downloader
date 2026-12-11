import { describe, expect, it } from 'vitest';
import { eachDate } from './dates.js';

describe('eachDate', () => {
  it('devolve um único dia quando início e fim coincidem', () => {
    expect(eachDate('2026-11-13', '2026-11-13')).toEqual(['2026-11-13']);
  });

  it('inclui o dia final', () => {
    expect(eachDate('2026-11-13', '2026-11-16')).toEqual([
      '2026-11-13',
      '2026-11-14',
      '2026-11-15',
      '2026-11-16',
    ]);
  });

  it('atravessa a virada do mês', () => {
    expect(eachDate('2026-11-29', '2026-12-02')).toEqual([
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
    ]);
  });

  it('atravessa a virada do ano', () => {
    expect(eachDate('2025-12-31', '2026-01-01')).toEqual(['2025-12-31', '2026-01-01']);
  });

  it('inclui 29 de fevereiro em ano bissexto', () => {
    expect(eachDate('2024-02-28', '2024-03-01')).toEqual([
      '2024-02-28',
      '2024-02-29',
      '2024-03-01',
    ]);
  });

  it('pula 29 de fevereiro em ano comum', () => {
    expect(eachDate('2026-02-28', '2026-03-01')).toEqual(['2026-02-28', '2026-03-01']);
  });

  it('devolve lista vazia quando o início é depois do fim', () => {
    expect(eachDate('2026-11-16', '2026-11-13')).toEqual([]);
  });
});
