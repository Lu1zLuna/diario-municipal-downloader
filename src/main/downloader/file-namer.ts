import * as path from 'node:path';

export interface NamingToken {
  token: string;
  description: string;
  example: string;
}

export interface NamingOptions {
  /** Sufixo da edição extra do dia: '' na primeira, '_extraA', '_extraB'... */
  extra?: string;
  /** Número da parte, quando a edição é publicada em partes. */
  parte?: number;
  /** Número sequencial do download. */
  sequencial?: number;
}

interface NamingTokens {
  date: string; // YYYY-MM-DD
  dateBr: string; // DD-MM-YYYY
  year: string; // YYYY
  month: string; // MM
  day: string; // DD
  id: string; // ID da edição
  tipo: string; // 'SIMPLES' | 'CERTIFICADA'
  extra: string; // '', '_extraA', '_extraB'...
  parte: string; // 'p1', 'p2'...
  municipio: string; // 'MACEIO'
  sequencial: string; // '0001'
}

/**
 * Convenção padrão: o mesmo nome que o site usa nos PDFs.
 * Diario Oficial 13_11_2026.pdf / Diario Oficial 13_11_2026_extraA.pdf
 */
export const DEFAULT_CONVENTION = 'Diario Oficial {day}_{month}_{year}{extra}.pdf';

function pickPreviewDate(): string {
  const year = new Date().getFullYear();
  const daysInYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 366 : 365;
  const dayOfYear = Math.floor(Math.random() * daysInYear);
  return new Date(Date.UTC(year, 0, 1 + dayOfYear)).toISOString().slice(0, 10);
}

/** Dia aleatório do ano corrente usado como exemplo na prévia; estável durante a sessão. */
export const PREVIEW_DATE = pickPreviewDate();

function previewTokens(date: string): NamingTokens {
  const [year, month, day] = date.split('-');
  return {
    date,
    dateBr: `${day}-${month}-${year}`,
    year,
    month,
    day,
    id: '118748',
    tipo: 'SIMPLES',
    extra: '',
    parte: 'p1',
    municipio: 'MACEIO',
    sequencial: '0001',
  };
}

function sanitizeFileName(name: string): string {
  // Remover caracteres inválidos no Windows
  return name
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseTokens(convention: string, tokens: NamingTokens): string {
  let result = convention;

  for (const [key, value] of Object.entries(tokens)) {
    const placeholder = `{${key}}`;
    result = result.replaceAll(placeholder, value);
  }

  // Remover placeholders não preenchidos
  result = result.replace(/\{[^}]+\}/g, '');

  // Garantir extensão .pdf
  if (!result.toLowerCase().endsWith('.pdf')) {
    result += '.pdf';
  }

  return sanitizeFileName(result);
}

export function generateFileName(
  convention: string,
  date: string, // YYYY-MM-DD
  edicaoId: string,
  tipo: 'simples' | 'certificada',
  options: NamingOptions = {}
): string {
  const [year, month, day] = date.split('-');
  const dateBr = `${day}-${month}-${year}`;

  const tokens: NamingTokens = {
    date,
    dateBr,
    year,
    month,
    day,
    id: edicaoId,
    tipo: tipo === 'simples' ? 'SIMPLES' : 'CERTIFICADA',
    extra: options.extra ?? '',
    parte: options.parte ? `p${options.parte}` : '',
    municipio: 'MACEIO',
    sequencial: options.sequencial ? String(options.sequencial).padStart(4, '0') : '',
  };

  return parseTokens(convention, tokens);
}

export function resolveOutputPath(
  downloadFolder: string,
  convention: string,
  date: string,
  edicaoId: string,
  tipo: 'simples' | 'certificada',
  options: NamingOptions = {}
): string {
  const fileName = generateFileName(convention, date, edicaoId, tipo, options);
  return path.join(downloadFolder, fileName);
}

export function validateConvention(convention: string): {
  valid: boolean;
  error?: string;
  preview: string;
} {
  const testTokens = previewTokens(PREVIEW_DATE);

  try {
    const preview = parseTokens(convention, testTokens);

    const hasFullDate = convention.includes('{date}') || convention.includes('{dateBr}');
    const hasParts =
      convention.includes('{day}') &&
      convention.includes('{month}') &&
      convention.includes('{year}');

    if (!hasFullDate && !hasParts) {
      return {
        valid: false,
        error: 'A convenção precisa conter {date}, {dateBr} ou {day}+{month}+{year}',
        preview,
      };
    }

    return { valid: true, preview };
  } catch (error) {
    return { valid: false, error: `Erro ao validar: ${error}`, preview: '' };
  }
}

export function getAvailableTokens(): NamingToken[] {
  const [year, month, day] = PREVIEW_DATE.split('-');
  const dateBr = `${day}-${month}-${year}`;

  return [
    { token: '{day}', description: 'Dia (DD)', example: day },
    { token: '{month}', description: 'Mês (MM)', example: month },
    { token: '{year}', description: 'Ano (YYYY)', example: year },
    { token: '{extra}', description: 'Sufixo da edição extra do dia', example: '_extraA' },
    { token: '{date}', description: 'Data completa (YYYY-MM-DD)', example: PREVIEW_DATE },
    { token: '{dateBr}', description: 'Data brasileira (DD-MM-YYYY)', example: dateBr },
    { token: '{id}', description: 'ID da edição', example: '118748' },
    { token: '{tipo}', description: 'Tipo do PDF (SIMPLES/CERTIFICADA)', example: 'SIMPLES' },
    { token: '{parte}', description: 'Número da parte (p1, p2...)', example: 'p1' },
    { token: '{municipio}', description: 'Nome do município', example: 'MACEIO' },
    { token: '{sequencial}', description: 'Número sequencial do download', example: '0001' },
  ];
}
