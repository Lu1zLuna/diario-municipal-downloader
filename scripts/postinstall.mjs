#!/usr/bin/env node
/**
 * Postinstall: instala o Chromium do Playwright apenas em ambiente de desenvolvimento.
 * No CI (ou com PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1) o download é pulado para não
 * gastar tempo/banda — o CI não executa testes E2E que precisem do navegador.
 */
import { execFileSync } from 'node:child_process';

const isCI = process.env.CI === 'true' || process.env.CI === '1';
const skip = process.env.PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD === '1';

if (isCI || skip) {
  console.log('[postinstall] CI detectado — pulando download do Chromium do Playwright.');
  process.exit(0);
}

try {
  console.log('[postinstall] Instalando Chromium do Playwright...');
  execFileSync('npx', ['playwright', 'install', 'chromium'], {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
} catch (error) {
  console.warn(
    '[postinstall] Falha ao instalar o Chromium do Playwright. ' +
      'Rode "pnpm playwright:install" manualmente. Detalhe:',
    error instanceof Error ? error.message : error
  );
}
