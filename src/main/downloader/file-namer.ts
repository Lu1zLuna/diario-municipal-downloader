import * as path from 'node:path';
import { logger } from '../logger.js';

interface NamingTokens {
  date: string;           // YYYY-MM-DD
  dateBr: string;         // DD-MM-YYYY
  year: string;           // YYYY
  month: string;          // MM
  day: string;            // DD
  id: string;             // ID da edição
  tipo: string;           // 'simples' | 'certificada'
  parte: string;          // Número da parte (vazio se não houver)
  municipio: string;      // 'MACEIO'
  sequencial: string;     // Número sequencial do download
}

const DEFAULT_CONVENTION = 'DO_MACEIO_{date}_EDICAO_{id}_{tipo}.pdf';

function sanitizeFileName(name: string): string {
  // Remover caracteres inválidos no Windows
  return name
    .replace(/[<>:"/\\|?*]/g, '_')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseTokens(
  convention: string,
  tokens: NamingTokens
): string {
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
  date: string,           // YYYY-MM-DD
  edicaoId: string,
  tipo: 'simples' | 'certificada',
  parte?: number,
  sequencial?: number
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
    parte: parte ? `p${parte}` : '',
    municipio: 'MACEIO',
    sequencial: sequencial ? String(sequencial).padStart(4, '0') : '',
  };
  
  return parseTokens(convention, tokens);
}

export function resolveOutputPath(
  downloadFolder: string,
  convention: string,
  date: string,
  edicaoId: string,
  tipo: 'simples' | 'certificada',
  parte?: number,
  sequencial?: number
): string {
  const fileName = generateFileName(convention, date, edicaoId, tipo, parte, sequencial);
  return path.join(downloadFolder, fileName);
}

export function validateConvention(convention: string): { valid: boolean; error?: string; preview: string } {
  const testTokens: NamingTokens = {
    date: '2026-12-08',
    dateBr: '08-12-2026',
    year: '2026',
    month: '12',
    day: '08',
    id: '118748',
    tipo: 'SIMPLES',
    parte: 'p1',
    municipio: 'MACEIO',
    sequencial: '0001',
  };
  
  try {
    const preview = parseTokens(convention, testTokens);
    
    // Verificar se tem pelo menos data e ID
    const hasDate = convention.includes('{date}') || convention.includes('{year}');
    const hasId = convention.includes('{id}');
    
    if (!hasDate) {
      return { valid: false, error: 'Convenção deve conter pelo menos {date} ou {year}/{month}/{day}', preview };
    }
    if (!hasId) {
      return { valid: false, error: 'Convenção deve conter {id} para identificar a edição', preview };
    }
    
    return { valid: true, preview };
  } catch (error) {
    return { valid: false, error: `Erro ao validar: ${error}`, preview: '' };
  }
}

export function getAvailableTokens(): Array<{ token: string; description: string; example: string }> {
  return [
    { token: '{date}', description: 'Data completa (YYYY-MM-DD)', example: '2026-12-08' },
    { token: '{dateBr}', description: 'Data formato brasileiro (DD-MM-YYYY)', example: '08-12-2026' },
    { token: '{year}', description: 'Ano (YYYY)', example: '2026' },
    { token: '{month}', description: 'Mês (MM)', example: '12' },
    { token: '{day}', description: 'Dia (DD)', example: '08' },
    { token: '{id}', description: 'ID da edição', example: '118748' },
    { token: '{tipo}', description: 'Tipo do PDF (SIMPLES/CERTIFICADA)', example: 'SIMPLES' },
    { token: '{parte}', description: 'Número da parte (p1, p2...)', example: 'p1' },
    { token: '{municipio}', description: 'Nome do município', example: 'MACEIO' },
    { token: '{sequencial}', description: 'Número sequencial do download', example: '0001' },
  ];
}