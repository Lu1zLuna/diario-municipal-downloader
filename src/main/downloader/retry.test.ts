import { describe, expect, it, vi } from 'vitest';

vi.mock('../logger.js', () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

import { withRetry } from './retry.js';

describe('withRetry', () => {
  it('devolve o resultado na primeira tentativa', async () => {
    const operation = vi.fn().mockResolvedValue('ok');

    const result = await withRetry(operation, { attempts: 3, baseDelayMs: 1 });

    expect(result).toEqual({ success: true, data: 'ok', attempts: 1 });
    expect(operation).toHaveBeenCalledTimes(1);
  });

  it('repete erro de rede e devolve o sucesso', async () => {
    const operation = vi
      .fn()
      .mockRejectedValueOnce(new Error('read ECONNRESET'))
      .mockRejectedValueOnce(new Error('read ECONNRESET'))
      .mockResolvedValue('ok');
    const onRetry = vi.fn();

    const result = await withRetry(operation, { attempts: 3, baseDelayMs: 1, onRetry });

    expect(result.success).toBe(true);
    expect(result.data).toBe('ok');
    expect(operation).toHaveBeenCalledTimes(3);
    expect(onRetry).toHaveBeenCalledTimes(2);
    expect(onRetry.mock.calls[0][1]).toBe(1);
    expect(onRetry.mock.calls[1][1]).toBe(2);
  });

  it('desiste depois do número de tentativas', async () => {
    const operation = vi.fn().mockRejectedValue(new Error('read ETIMEDOUT'));

    const result = await withRetry(operation, { attempts: 3, baseDelayMs: 1 });

    expect(result.success).toBe(false);
    expect(result.error?.message).toBe('read ETIMEDOUT');
    expect(operation).toHaveBeenCalledTimes(3);
  });

  it('não repete erro permanente', async () => {
    const operation = vi.fn().mockRejectedValue(new Error('arquivo inválido'));

    const result = await withRetry(operation, { attempts: 5, baseDelayMs: 1 });

    expect(result.success).toBe(false);
    expect(operation).toHaveBeenCalledTimes(1);
  });

  it('repete HTTP 429', async () => {
    const operation = vi
      .fn()
      .mockRejectedValueOnce(new Error('status: 429'))
      .mockResolvedValue('ok');

    const result = await withRetry(operation, { attempts: 3, baseDelayMs: 1 });

    expect(result.success).toBe(true);
    expect(operation).toHaveBeenCalledTimes(2);
  });

  it('repete HTTP 5xx', async () => {
    const operation = vi
      .fn()
      .mockRejectedValueOnce(new Error('status: 503'))
      .mockResolvedValue('ok');

    const result = await withRetry(operation, { attempts: 3, baseDelayMs: 1 });

    expect(result.success).toBe(true);
    expect(operation).toHaveBeenCalledTimes(2);
  });

  it('aceita shouldRetry customizado', async () => {
    const operation = vi.fn().mockRejectedValue(new Error('read ECONNRESET'));
    const shouldRetry = vi.fn().mockReturnValue(false);

    const result = await withRetry(operation, { attempts: 5, baseDelayMs: 1, shouldRetry });

    expect(result.success).toBe(false);
    expect(operation).toHaveBeenCalledTimes(1);
    expect(shouldRetry).toHaveBeenCalledTimes(1);
  });

  it('trata erro que não é Error', async () => {
    const operation = vi.fn().mockRejectedValue('falha em texto');

    const result = await withRetry(operation, { attempts: 1, baseDelayMs: 1 });

    expect(result.success).toBe(false);
    expect(result.error?.message).toBe('falha em texto');
  });
});
