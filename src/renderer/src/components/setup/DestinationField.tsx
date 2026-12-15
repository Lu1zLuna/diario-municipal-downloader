import { ExternalLink, FolderOpen, FolderPlus } from 'lucide-react';
import { Button } from '../ui/button';

interface DestinationFieldProps {
  value: string;
  onChange: (path: string) => void;
  disabled?: boolean;
}

function folderName(path: string): string {
  const parts = path.split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] || path;
}

export function DestinationField({ value, onChange, disabled }: DestinationFieldProps) {
  const selectFolder = async () => {
    if (!window.electronAPI) return;
    try {
      const folderPath = await window.electronAPI.dialog.selectFolder();
      if (folderPath) onChange(folderPath);
    } catch (err) {
      console.error('Erro ao selecionar pasta:', err);
    }
  };

  const openFolder = async () => {
    if (!value || !window.electronAPI) return;
    try {
      await window.electronAPI.system.openFolder(value);
    } catch (err) {
      console.error('Erro ao abrir pasta:', err);
    }
  };

  if (!value) {
    return (
      <button
        type="button"
        onClick={selectFolder}
        disabled={disabled}
        className="group flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-input bg-card px-4 py-6 text-center transition-colors hover:border-primary/50 hover:bg-accent/40 disabled:pointer-events-none disabled:opacity-60"
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-full bg-secondary text-muted-foreground transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
          <FolderPlus className="h-5 w-5" />
        </span>
        <span className="mt-1 text-sm font-medium">Escolher pasta de destino</span>
        <span className="text-xs text-muted-foreground">Os PDFs serão salvos nesta pasta</span>
      </button>
    );
  }

  return (
    <div className="surface flex items-center gap-3 p-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground">
        <FolderOpen className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{folderName(value)}</p>
        <p className="truncate text-xs text-muted-foreground" title={value}>
          {value}
        </p>
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-8 px-2 text-xs"
          onClick={openFolder}
          disabled={disabled}
          title="Abrir pasta no Explorer"
        >
          <ExternalLink className="mr-1 h-3.5 w-3.5" />
          Abrir
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 px-2.5 text-xs"
          onClick={selectFolder}
          disabled={disabled}
        >
          Alterar
        </Button>
      </div>
    </div>
  );
}
