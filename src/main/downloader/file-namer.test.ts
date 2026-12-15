import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CONVENTION,
  PREVIEW_DATE,
  generateFileName,
  getAvailableTokens,
  resolveOutputPath,
  validateConvention,
} from './file-namer.js';

const [previewYear, previewMonth, previewDay] = PREVIEW_DATE.split('-');
const previewBr = `${previewDay}-${previewMonth}-${previewYear}`;

describe('generateFileName', () => {
  it('usa a convenção padrão do site', () => {
    expect(generateFileName(DEFAULT_CONVENTION, '2026-11-13', '118748', 'simples')).toBe(
      'Diario Oficial 13_11_2026.pdf'
    );
  });

  it('adiciona o sufixo da edição extra', () => {
    expect(
      generateFileName(DEFAULT_CONVENTION, '2026-11-13', '121628', 'simples', {
        extra: '_extraA',
      })
    ).toBe('Diario Oficial 13_11_2026_extraA.pdf');
  });

  it('resolve os tokens de data, id, tipo e parte', () => {
    expect(
      generateFileName(
        'DO_{date}_{dateBr}_{year}_{month}_{day}_{id}_{tipo}_{parte}',
        '2026-11-13',
        '118748',
        'certificada',
        { parte: 2 }
      )
    ).toBe('DO_2026-11-13_13-11-2026_2026_11_13_118748_CERTIFICADA_p2.pdf');
  });

  it('resolve município e sequencial com zero à esquerda', () => {
    expect(
      generateFileName('{municipio}_{sequencial}_{date}', '2026-11-13', '1', 'simples', {
        sequencial: 7,
      })
    ).toBe('MACEIO_0007_2026-11-13.pdf');
  });

  it('acrescenta .pdf quando a convenção não tem extensão', () => {
    expect(generateFileName('{date}', '2026-11-13', '1', 'simples')).toBe('2026-11-13.pdf');
  });

  it('não duplica a extensão quando já existe .PDF', () => {
    expect(generateFileName('{date}.PDF', '2026-11-13', '1', 'simples')).toBe('2026-11-13.PDF');
  });

  it('remove placeholders desconhecidos', () => {
    expect(generateFileName('relatorio-{foo}', '2026-11-13', '1', 'simples')).toBe(
      'relatorio-.pdf'
    );
  });

  it('sanitiza caracteres inválidos no Windows', () => {
    expect(generateFileName('{date} teste:ruim*.pdf', '2026-11-13', '1', 'simples')).toBe(
      '2026-11-13 teste_ruim_.pdf'
    );
  });

  it('colapsa espaços em branco', () => {
    expect(generateFileName('{date}   com   espaços', '2026-11-13', '1', 'simples')).toBe(
      '2026-11-13 com espaços.pdf'
    );
  });
});

describe('resolveOutputPath', () => {
  it('junta a pasta de destino com o nome gerado', () => {
    const result = resolveOutputPath(
      '/downloads',
      DEFAULT_CONVENTION,
      '2026-11-13',
      '1',
      'simples'
    );

    expect(result).toBe(path.join('/downloads', 'Diario Oficial 13_11_2026.pdf'));
  });
});

describe('validateConvention', () => {
  it('aceita a convenção padrão', () => {
    const result = validateConvention(DEFAULT_CONVENTION);

    expect(result.valid).toBe(true);
    expect(result.preview).toBe(`Diario Oficial ${previewDay}_${previewMonth}_${previewYear}.pdf`);
  });

  it('aceita {date} isolado', () => {
    expect(validateConvention('{date}')).toEqual({
      valid: true,
      preview: `${PREVIEW_DATE}.pdf`,
    });
  });

  it('aceita {day} + {month} + {year}', () => {
    const result = validateConvention('{day}_{month}_{year}');

    expect(result.valid).toBe(true);
    expect(result.preview).toBe(`${previewDay}_${previewMonth}_${previewYear}.pdf`);
  });

  it('usa um dia válido do ano corrente como exemplo da prévia', () => {
    expect(PREVIEW_DATE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(PREVIEW_DATE.startsWith(`${new Date().getFullYear()}-`)).toBe(true);
    expect(validateConvention('{dateBr}').preview).toBe(`${previewBr}.pdf`);
  });

  it('recusa convenção sem data', () => {
    const result = validateConvention('Diario Oficial');

    expect(result.valid).toBe(false);
    expect(result.error).toContain('{date}');
    expect(result.preview).toBe('Diario Oficial.pdf');
  });

  it('recusa apenas o ano', () => {
    const result = validateConvention('{year}');

    expect(result.valid).toBe(false);
    expect(result.error).toContain('{day}+{month}+{year}');
  });
});

describe('getAvailableTokens', () => {
  it('lista os tokens documentados', () => {
    const tokens = getAvailableTokens().map(token => token.token);

    expect(tokens).toEqual([
      '{day}',
      '{month}',
      '{year}',
      '{extra}',
      '{date}',
      '{dateBr}',
      '{id}',
      '{tipo}',
      '{parte}',
      '{municipio}',
      '{sequencial}',
    ]);
  });

  it('usa a data da prévia como exemplo dos tokens de data', () => {
    const byToken = new Map(getAvailableTokens().map(token => [token.token, token.example]));

    expect(byToken.get('{date}')).toBe(PREVIEW_DATE);
    expect(byToken.get('{dateBr}')).toBe(previewBr);
    expect(byToken.get('{year}')).toBe(previewYear);
    expect(byToken.get('{month}')).toBe(previewMonth);
    expect(byToken.get('{day}')).toBe(previewDay);
  });
});
