'use client';

import * as React from 'react';
import { FolderOpen, ExternalLink } from 'lucide-react';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { cn } from '../../utils/cn';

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
  const [hovered, setHovered] = React.useState(false);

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
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          error={error}
          className="pr-24"
          readOnly
        />
        <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
          <Button
            variant="outline"
            size="icon"
            onClick={handleSelectFolder}
            disabled={disabled}
            aria-label="Selecionar pasta"
            className="h-8 w-8"
          >
            <FolderOpen className="h-4 w-4" />
          </Button>
          {value && (
            <Button
              variant="ghost"
              size="icon"
              onClick={handleOpenFolder}
              aria-label="Abrir pasta no Explorer"
              className="h-8 w-8 opacity-0 transition-opacity group-hover:opacity-100"
            >
              <ExternalLink className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
      {value && (
        <p className="text-xs text-muted-foreground font-mono truncate max-w-[300px]">
          {value}
        </p>
      )}
    </div>
  );
}