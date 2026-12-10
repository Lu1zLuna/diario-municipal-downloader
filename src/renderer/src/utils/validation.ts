import { z } from 'zod';

export const downloadParamsSchema = z
  .object({
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida (YYYY-MM-DD)'),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida (YYYY-MM-DD)'),
    downloadFolder: z.string().min(1, 'Selecione uma pasta de destino'),
    namingConvention: z.string().min(1, 'Convenção de nomes é obrigatória'),
    downloadSimples: z.boolean(),
    downloadCertificada: z.boolean(),
    maxConcurrentDownloads: z.number().int().min(1).max(5),
    retryAttempts: z.number().int().min(1).max(10),
    retryBaseDelayMs: z.number().int().min(100).max(30000),
  })
  .refine(data => data.startDate <= data.endDate, {
    message: 'Data inicial deve ser anterior ou igual à data final',
    path: ['endDate'],
  })
  .refine(data => data.downloadSimples || data.downloadCertificada, {
    message: 'Selecione pelo menos um tipo de download (Simples ou Certificada)',
    path: ['downloadSimples'],
  });

export type DownloadParams = z.infer<typeof downloadParamsSchema>;

export function validateDownloadParams(params: unknown): {
  valid: boolean;
  errors?: Record<string, string>;
} {
  const result = downloadParamsSchema.safeParse(params);

  if (result.success) {
    return { valid: true };
  }

  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const path = issue.path.join('.');
    errors[path] = issue.message;
  }

  return { valid: false, errors };
}

export function validateDateRange(
  startDate: string,
  endDate: string
): { valid: boolean; error?: string } {
  if (startDate > endDate) {
    return { valid: false, error: 'Data inicial deve ser anterior à data final' };
  }

  const start = new Date(startDate);
  const end = new Date(endDate);
  const now = new Date();

  if (start > now) {
    return { valid: false, error: 'Data inicial não pode ser no futuro' };
  }

  // Limite razoável (ex: 10 anos atrás)
  const tenYearsAgo = new Date();
  tenYearsAgo.setFullYear(now.getFullYear() - 10);

  if (end < tenYearsAgo) {
    return { valid: false, error: 'Intervalo muito antigo (máx. 10 anos)' };
  }

  return { valid: true };
}
