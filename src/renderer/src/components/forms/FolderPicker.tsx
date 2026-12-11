'use client';

import { ExternalLink, FolderOpen } from 'lucide-react';
import { cn } from '../../utils/cn';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';

interface FolderPickerProps {
  value: string;
  onChange: (path: string) => void;
  label?: string;
  placeholder?: string;
  disabled?: boolean;
  error?: boolean;
}

export function FolderPicker({
  value,
  onChange,
  label = 'Pasta de Destino',
  placeholder = 'Selecione uma pasta...',
  disabled,
  error,
}: FolderPickerProps) {
  const handleSelectFolder = async () => {
    if (!window.electronAPI) return;

    try {
      const folderPath = await window.electronAPI.dialog.selectFolder();
      if (folderPath) {
        onChange(folderPath);
      }
    } catch (err) {
      console.error('Erro ao selecionar pasta:', err);
    }
  };

  const handleOpenFolder = async () => {
    if (!value || !window.electronAPI) return;
    try {
      await window.electronAPI.system.openFolder(value);
    } catch (err) {
      console.error('Erro ao abrir pasta:', err);
    }
  };

  return (
    <div className="space-y-1">
      <Label htmlFor="download-folder">{label}</Label>
      <div className="relative">
        <Input
          id="download-folder"
          type="text"
          placeholder={placeholder}
          value={value}
          onChange={e => onChange(e.target.value)}
          disabled={disabled}
          error={error}
          className={cn('h-10', value ? 'pr-[4.75rem]' : 'pr-12')}
          readOnly
        />
        <div className="absolute inset-y-0 right-1.5 flex items-center gap-1">
          <Button
            variant="outline"
            size="icon"
            onClick={handleSelectFolder}
            disabled={disabled}
            aria-label="Selecionar pasta"
            title="Selecionar pasta"
            className="h-7 w-7"
          >
            <FolderOpen className="h-3.5 w-3.5" />
          </Button>
          {value && (
            <Button
              variant="ghost"
              size="icon"
              onClick={handleOpenFolder}
              aria-label="Abrir pasta no Explorer"
              title="Abrir pasta no Explorer"
              className="h-7 w-7 text-muted-foreground hover:text-foreground"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </Button>
          )}
        </div>
      </div>
      {value && (
        <p className="text-xs text-muted-foreground font-mono truncate max-w-[300px]">{value}</p>
      )}
    </div>
  );
}
