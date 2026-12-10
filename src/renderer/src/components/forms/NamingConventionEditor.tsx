'use client';

import { AlertCircle, CheckCircle, Copy, Info } from 'lucide-react';
import * as React from 'react';
import type { NamingToken, ValidationResult } from '../../types';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';

interface NamingConventionEditorProps {
  value: string;
  onChange: (value: string) => void;
  tokens: NamingToken[];
  validation?: ValidationResult;
  disabled?: boolean;
}

const DEFAULT_CONVENTION = 'DO_MACEIO_{date}_EDICAO_{id}_{tipo}.pdf';

const PRESETS = [
  { name: 'Padrão', value: 'DO_MACEIO_{date}_EDICAO_{id}_{tipo}.pdf' },
  { name: 'Com sequência', value: 'DO_MACEIO_{date}_EDICAO_{id}_{tipo}_{sequencial}.pdf' },
  { name: 'Data BR', value: 'DO_MACEIO_{dateBr}_EDICAO_{id}_{tipo}.pdf' },
  { name: 'Simples', value: '{date}_{id}_{tipo}.pdf' },
];

export function NamingConventionEditor({
  value,
  onChange,
  tokens,
  validation,
  disabled,
}: NamingConventionEditorProps) {
  const [showTokens, setShowTokens] = React.useState(false);
  const [copied, setCopied] = React.useState(false);
  const [preview, setPreview] = React.useState('');

  React.useEffect(() => {
    // Atualizar preview quando valor ou validação mudar
    if (validation?.preview) {
      setPreview(validation.preview);
    }
  }, [validation]);

  const handleTokenClick = (token: string) => {
    const cursorPos = (document.activeElement as HTMLInputElement)?.selectionStart || value.length;
    const newValue = value.slice(0, cursorPos) + token + value.slice(cursorPos);
    onChange(newValue);

    // Focar novamente no input
    setTimeout(() => {
      const input = document.getElementById('naming-convention-input') as HTMLInputElement | null;
      if (input) {
        input.focus();
        input.setSelectionRange(cursorPos + token.length, cursorPos + token.length);
      }
    }, 0);
  };

  const handlePresetClick = (presetValue: string) => {
    onChange(presetValue);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Erro ao copiar:', err);
    }
  };

  const isValid = validation?.valid ?? true;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label htmlFor="naming-convention">Convenção de Nomes</Label>
        <Button
          variant="ghost"
          size="sm"
          onClick={handleCopy}
          disabled={disabled}
          aria-label={copied ? 'Copiado!' : 'Copiar convenção'}
        >
          {copied ? (
            <CheckCircle className="h-4 w-4 text-green-500" />
          ) : (
            <Copy className="h-4 w-4" />
          )}
        </Button>
      </div>

      <div className="relative">
        <Input
          id="naming-convention-input"
          type="text"
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder={DEFAULT_CONVENTION}
          disabled={disabled}
          error={!isValid}
          className="font-mono text-sm"
        />
        {!isValid && validation?.error && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1 text-red-500">
            <AlertCircle className="h-4 w-4" />
            <span className="text-xs">{validation.error}</span>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        {PRESETS.map(preset => (
          <Button
            key={preset.value}
            type="button"
            variant={value === preset.value ? 'default' : 'outline'}
            size="sm"
            onClick={() => handlePresetClick(preset.value)}
            disabled={disabled}
            className="whitespace-nowrap"
          >
            {preset.name}
          </Button>
        ))}
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setShowTokens(!showTokens)}
          disabled={disabled}
        >
          <Info className="h-4 w-4 mr-1" /> Tokens
        </Button>
      </div>

      {showTokens && (
        <div className="space-y-2 p-3 bg-muted/50 rounded-md border animate-slide-in">
          <p className="text-xs text-muted-foreground">
            Clique em um token para inserir na posição do cursor:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {tokens.map(token => (
              <Button
                key={token.token}
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleTokenClick(token.token)}
                disabled={disabled}
                className="whitespace-nowrap text-xs px-2 py-1"
                title={`${token.description} (ex: ${token.example})`}
              >
                {token.token}
              </Button>
            ))}
          </div>
        </div>
      )}

      {preview && (
        <div className="p-3 bg-muted/50 rounded-md border">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-medium text-muted-foreground">Pré-visualização:</span>
            <span className="text-xs text-muted-foreground">
              Exemplo para 08/12/2026, edição 118748, tipo SIMPLES
            </span>
          </div>
          <code className="font-mono text-sm text-foreground break-all">{preview}</code>
        </div>
      )}
    </div>
  );
}
