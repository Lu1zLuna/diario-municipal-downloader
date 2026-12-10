/**
 * Reexporta os contratos compartilhados para o renderer.
 * Importe sempre de `@/types` no código da interface.
 */
export type {
  Config,
  DownloadFileReport,
  DownloadParams,
  DownloadProgress,
  DownloadReport,
  DownloadStatus,
  EdicaoDia,
  NamingToken,
  ValidationResult,
} from '@shared/types';

export interface AppVersion {
  version: string;
}

export interface UpdateInfo {
  version: string;
  releaseNotes?: string;
  releaseDate?: string;
}
