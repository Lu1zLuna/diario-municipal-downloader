import { AlertCircle, Check, CheckCircle, Copy } from 'lucide-react';
import { useRef, useState } from 'react';
import type { NamingToken, ValidationResult } from '../../types';
import { cn } from '../../utils/cn';
import { Button } from '../ui/button';
import { Input } from '../ui/input';

interface NamingFieldProps {
  value: string;
  onChange: (value: string) => void;
  tokens: NamingToken[];
  validation: ValidationResult;
  disabled?: boolean;
}

export const DEFAULT_CONVENTION = 'Diario Oficial {day}_{month}_{year}{extra}.pdf';

const PRESETS = [
  { name: 'Diário Oficial', value: DEFAULT_CONVENTION },
  { name: 'Com ID', value: 'Diario Oficial {day}_{month}_{year}{extra}_{id}.pdf' },
  { name: 'Data BR', value: 'DO_MACEIO_{dateBr}_{id}.pdf' },
  { name: 'Simples', value: '{date}_{id}.pdf' },
];

export function NamingField({ value, onChange, tokens, validation, disabled }: NamingFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [copied, setCopied] = useState(false);

  const copyConvention = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Erro ao copiar convenção:', err);
    }
  };

  const insertToken = (token: string) => {
    const input = inputRef.current;
    const start = input?.selectionStart ?? value.length;
    const end = input?.selectionEnd ?? value.length;
    onChange(value.slice(0, start) + token + value.slice(end));

    requestAnimationFrame(() => {
      input?.focus();
      const cursor = start + token.length;
      input?.setSelectionRange(cursor, cursor);
    });
  };

  return (
    <div className="space-y-3">
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label htmlFor="naming-convention" className="text-xs font-medium text-muted-foreground">
            Nome do arquivo
          </label>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={copyConvention}
            disabled={disabled}
            aria-label={copied ? 'Copiado!' : 'Copiar convenção'}
            title={copied ? 'Copiado!' : 'Copiar convenção'}
          >
            {copied ? (
              <CheckCircle className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </Button>
        </div>
        <Input
          ref={inputRef}
          id="naming-convention"
          value={value}
          onChange={event => onChange(event.target.value)}
          spellCheck={false}
          autoComplete="off"
          disabled={disabled}
          error={!validation.valid}
          className="h-9 font-mono text-xs"
        />
      </div>

      <div
        className={cn(
          'rounded-lg border px-3 py-2',
          validation.valid ? 'border-border bg-muted/50' : 'border-destructive/40 bg-destructive/5'
        )}
      >
        <div className="flex items-center gap-1.5">
          {validation.valid ? (
            <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-destructive" />
          )}
          <span className="text-[11px] font-medium text-muted-foreground">
            {validation.valid ? 'Prévia' : 'Convenção inválida'}
          </span>
        </div>
        <p className="mt-1 break-all font-mono text-xs text-foreground">
          {validation.preview || '—'}
        </p>
        {!validation.valid && validation.error && (
          <p className="mt-1 text-[11px] leading-snug text-destructive">{validation.error}</p>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {PRESETS.map(preset => (
          <button
            key={preset.value}
            type="button"
            disabled={disabled}
            onClick={() => onChange(preset.value)}
            className={cn(
              'rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors',
              value === preset.value
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-border text-muted-foreground hover:border-primary/40 hover:bg-accent hover:text-accent-foreground',
              disabled && 'pointer-events-none opacity-50'
            )}
          >
            {preset.name}
          </button>
        ))}
      </div>

      <details className="group rounded-lg border border-border/70 bg-muted/30 px-3 py-2">
        <summary className="cursor-pointer select-none text-[11px] font-medium text-muted-foreground marker:content-none">
          Inserir variável no nome
        </summary>
        <div className="mt-2 flex flex-wrap gap-1">
          {tokens.map(token => (
            <button
              key={token.token}
              type="button"
              disabled={disabled}
              onClick={() => insertToken(token.token)}
              title={`${token.description} (ex.: ${token.example})`}
              className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[11px] text-foreground transition-colors hover:border-primary/40 hover:bg-accent disabled:pointer-events-none disabled:opacity-50"
            >
              {token.token}
            </button>
          ))}
        </div>
      </details>
    </div>
  );
}
