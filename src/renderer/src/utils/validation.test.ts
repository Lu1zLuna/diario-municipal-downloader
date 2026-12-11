import { describe, expect, it } from 'vitest';
import { validateDateRange, validateDownloadParams } from './validation.js';

const params = {
  startDate: '2026-11-01',
  endDate: '2026-11-13',
  downloadFolder: 'C:\\Diarios',
  namingConvention: 'Diario Oficial {day}_{month}_{year}{extra}.pdf',
  downloadSimples: true,
  downloadCertificada: false,
  maxConcurrentDownloads: 3,
  retryAttempts: 3,
  retryBaseDelayMs: 2000,
};

function isoDaysFromNow(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

describe('validateDownloadParams', () => {
  it('aceita parâmetros válidos', () => {
    expect(validateDownloadParams(params)).toEqual({ valid: true });
  });

  it('recusa data em formato inválido', () => {
    const result = validateDownloadParams({ ...params, startDate: '01/11/2026' });

    expect(result.valid).toBe(false);
    expect(result.errors?.startDate).toContain('Data inválida');
  });

  it('recusa data inicial depois da final', () => {
    const result = validateDownloadParams({ ...params, startDate: '2026-11-20' });

    expect(result.valid).toBe(false);
    expect(result.errors?.endDate).toBe('Data inicial deve ser anterior ou igual à data final');
  });

  it('recusa pasta vazia', () => {
    const result = validateDownloadParams({ ...params, downloadFolder: '' });

    expect(result.valid).toBe(false);
    expect(result.errors?.downloadFolder).toBe('Selecione uma pasta de destino');
  });

  it('recusa convenção vazia', () => {
    const result = validateDownloadParams({ ...params, namingConvention: '' });

    expect(result.valid).toBe(false);
    expect(result.errors?.namingConvention).toBe('Convenção de nomes é obrigatória');
  });

  it('recusa quando nenhum tipo de download é selecionado', () => {
    const result = validateDownloadParams({
      ...params,
      downloadSimples: false,
      downloadCertificada: false,
    });

    expect(result.valid).toBe(false);
    expect(result.errors?.downloadSimples).toContain('pelo menos um tipo');
  });

  it('recusa concorrência fora de 1–5', () => {
    expect(validateDownloadParams({ ...params, maxConcurrentDownloads: 0 }).valid).toBe(false);
    expect(validateDownloadParams({ ...params, maxConcurrentDownloads: 6 }).valid).toBe(false);
  });

  it('recusa tentativas fora de 1–10', () => {
    expect(validateDownloadParams({ ...params, retryAttempts: 0 }).valid).toBe(false);
    expect(validateDownloadParams({ ...params, retryAttempts: 11 }).valid).toBe(false);
  });

  it('recusa atraso base fora de 100–30000 ms', () => {
    expect(validateDownloadParams({ ...params, retryBaseDelayMs: 99 }).valid).toBe(false);
    expect(validateDownloadParams({ ...params, retryBaseDelayMs: 30_001 }).valid).toBe(false);
  });
});

describe('validateDateRange', () => {
  it('aceita um intervalo passado', () => {
    expect(validateDateRange('2026-11-01', '2026-11-13')).toEqual({ valid: true });
  });

  it('aceita o dia de hoje', () => {
    const hoje = isoDaysFromNow(0);

    expect(validateDateRange(hoje, hoje)).toEqual({ valid: true });
  });

  it('recusa data inicial depois da final', () => {
    const result = validateDateRange('2026-11-20', '2026-11-13');

    expect(result.valid).toBe(false);
    expect(result.error).toBe('Data inicial deve ser anterior à data final');
  });

  it('recusa data inicial no futuro', () => {
    const result = validateDateRange(isoDaysFromNow(3), isoDaysFromNow(4));

    expect(result.valid).toBe(false);
    expect(result.error).toBe('Data inicial não pode ser no futuro');
  });

  it('recusa intervalo com mais de 10 anos', () => {
    const antiga = isoDaysFromNow(-11 * 365);

    const result = validateDateRange(antiga, antiga);

    expect(result.valid).toBe(false);
    expect(result.error).toBe('Intervalo muito antigo (máx. 10 anos)');
  });
});
