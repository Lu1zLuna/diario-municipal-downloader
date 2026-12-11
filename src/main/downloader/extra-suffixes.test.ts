import { describe, expect, it } from 'vitest';
import type { EdicaoDia } from '../scraper/types.js';
import { buildExtraSuffixes } from './extra-suffixes.js';

function edicao(date: string, edicaoId: string, numeroEdicao?: string): EdicaoDia {
  return {
    date,
    edicaoId,
    numeroEdicao,
    urls: { simples: `https://exemplo/${edicaoId}.pdf` },
  };
}

function suffixo(edicoes: EdicaoDia[], edicao: EdicaoDia): string | undefined {
  return buildExtraSuffixes(edicoes).get(`${edicao.date}|${edicao.edicaoId}`);
}

describe('buildExtraSuffixes', () => {
  it('deixa a única edição do dia sem sufixo', () => {
    const edicoes = [edicao('2026-11-13', '118732', '7526')];

    expect(suffixo(edicoes, edicoes[0])).toBe('');
  });

  it('ordena as extras pelo número, não pelo id', () => {
    const regular = edicao('2026-11-13', '118732', '7526');
    const extraA = edicao('2026-11-13', '999999', '7526a');
    const extraB = edicao('2026-11-13', '1', '7526b');
    const edicoes = [extraB, regular, extraA];

    const suffixes = buildExtraSuffixes(edicoes);

    expect(suffixes.get(`2026-11-13|${regular.edicaoId}`)).toBe('');
    expect(suffixes.get(`2026-11-13|${extraA.edicaoId}`)).toBe('_extraA');
    expect(suffixes.get(`2026-11-13|${extraB.edicaoId}`)).toBe('_extraB');
  });

  it('usa o id como fallback quando o número não vem', () => {
    const primeiro = edicao('2026-11-13', '2');
    const segundo = edicao('2026-11-13', '10');
    const edicoes = [segundo, primeiro];

    const suffixes = buildExtraSuffixes(edicoes);

    expect(suffixes.get('2026-11-13|2')).toBe('');
    expect(suffixes.get('2026-11-13|10')).toBe('_extraA');
  });

  it('reinicia a contagem em cada dia', () => {
    const dia13 = [edicao('2026-11-13', '1', '7526'), edicao('2026-11-13', '2', '7526a')];
    const dia16 = [edicao('2026-11-16', '3', '7527'), edicao('2026-11-16', '4', '7527a')];

    const suffixes = buildExtraSuffixes([...dia16, ...dia13]);

    expect(suffixes.get('2026-11-13|1')).toBe('');
    expect(suffixes.get('2026-11-13|2')).toBe('_extraA');
    expect(suffixes.get('2026-11-16|3')).toBe('');
    expect(suffixes.get('2026-11-16|4')).toBe('_extraA');
  });

  it('suporta mais de duas extras no mesmo dia', () => {
    const edicoes = [
      edicao('2026-11-13', '121629', '7526b'),
      edicao('2026-11-13', '118732', '7526'),
      edicao('2026-11-13', '121628', '7526a'),
      edicao('2026-11-13', '130000', '7526c'),
    ];

    const suffixes = buildExtraSuffixes(edicoes);

    expect(suffixes.get('2026-11-13|118732')).toBe('');
    expect(suffixes.get('2026-11-13|121628')).toBe('_extraA');
    expect(suffixes.get('2026-11-13|121629')).toBe('_extraB');
    expect(suffixes.get('2026-11-13|130000')).toBe('_extraC');
  });
});
