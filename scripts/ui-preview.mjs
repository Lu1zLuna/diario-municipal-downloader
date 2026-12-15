// Pré-visualização do renderer no navegador, com a API do Electron simulada.
// Uso: node scripts/ui-preview.mjs  (requer o Vite em http://localhost:5173)
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const OUT = path.resolve('_preview');
await mkdir(OUT, { recursive: true });

const FOLDER = 'C:\\Users\\Luiz\\Downloads\\Diário Municipal de Maceió';

function mockScript({ mode, folder }) {
  const listeners = new Set();
  // Mesma regra do app: um dia aleatório do ano corrente, estável na sessão.
  const previewYear = new Date().getFullYear();
  const daysInYear =
    previewYear % 4 === 0 && (previewYear % 100 !== 0 || previewYear % 400 === 0) ? 366 : 365;
  const previewDate = new Date(Date.UTC(previewYear, 0, 1 + Math.floor(Math.random() * daysInYear)))
    .toISOString()
    .slice(0, 10);
  const [py, pm, pd] = previewDate.split('-');
  const previewBr = `${pd}-${pm}-${py}`;
  const names = [
    'Diario Oficial 01_12_2026.pdf',
    'Diario Oficial 02_12_2026.pdf',
    'Diario Oficial 03_12_2026.pdf',
    'Diario Oficial 04_12_2026.pdf',
    'Diario Oficial 05_12_2026.pdf',
    'Diario Oficial 06_12_2026_extraA.pdf',
    'Diario Oficial 07_12_2026.pdf',
    'Diario Oficial 08_12_2026.pdf',
    'Diario Oficial 09_12_2026.pdf',
    'Diario Oficial 10_12_2026.pdf',
    'Diario Oficial 11_12_2026.pdf',
    'Diario Oficial 12_12_2026.pdf',
  ];

  const emit = progress => listeners.forEach(callback => callback(progress));

  const item = (index, status, progress, extra = {}) => ({
    taskId: `task-${index}`,
    fileName: names[index],
    progress,
    downloadedBytes: status === 'completed' ? 1_800_000 + index * 90_000 : 420_000,
    totalBytes: status === 'completed' ? 1_800_000 + index * 90_000 : 2_600_000,
    speed: status === 'downloading' ? 740_000 + index * 30_000 : 0,
    status,
    ...extra,
  });

  const reportFor = params => {
    const files = names.map((fileName, index) => ({
      date: `2026-12-${String(index + 1).padStart(2, '0')}`,
      edicaoId: String(118740 + index),
      tipo: 'SIMPLES',
      fileName,
      status: index === 6 ? 'failed' : index === 8 ? 'skipped' : 'success',
      error: index === 6 ? 'Timeout ao conectar no servidor do SIGPub' : undefined,
    }));

    return {
      startDate: params.startDate,
      endDate: params.endDate,
      totalFound: files.length,
      totalDownloaded: files.filter(file => file.status === 'success').length,
      totalFailed: files.filter(file => file.status === 'failed').length,
      totalSkipped: files.filter(file => file.status === 'skipped').length,
      files,
      durationMs: 84_500,
    };
  };

  window.electronAPI = {
    config: {
      getAll: async () => ({
        downloadFolder: folder,
        namingConvention: 'Diario Oficial {day}_{month}_{year}{extra}.pdf',
        downloadCertificada: false,
        downloadSimples: true,
        maxConcurrentDownloads: 3,
        retryAttempts: 3,
        retryBaseDelayMs: 2000,
        theme: 'light',
        language: 'pt-BR',
        autoCheckUpdates: true,
      }),
      set: async () => undefined,
      setAll: async () => undefined,
      reset: async () => undefined,
    },
    naming: {
      getTokens: async () => [
        { token: '{day}', description: 'Dia (DD)', example: pd },
        { token: '{month}', description: 'Mês (MM)', example: pm },
        { token: '{year}', description: 'Ano (YYYY)', example: py },
        { token: '{extra}', description: 'Sufixo da edição extra do dia', example: '_extraA' },
        { token: '{date}', description: 'Data completa (YYYY-MM-DD)', example: previewDate },
        { token: '{dateBr}', description: 'Data brasileira (DD-MM-YYYY)', example: previewBr },
        { token: '{id}', description: 'ID da edição', example: '118748' },
        { token: '{tipo}', description: 'Tipo do PDF', example: 'SIMPLES' },
        { token: '{parte}', description: 'Número da parte', example: 'p1' },
        { token: '{municipio}', description: 'Nome do município', example: 'MACEIO' },
        { token: '{sequencial}', description: 'Sequencial do download', example: '0001' },
      ],
      validate: async value => ({
        valid: value.includes('{day}') && value.includes('{month}') && value.includes('{year}'),
        error:
          value.includes('{day}') && value.includes('{month}') && value.includes('{year}')
            ? undefined
            : 'A convenção precisa conter {date}, {dateBr} ou {day}+{month}+{year}',
        preview: `Diario Oficial ${pd}_${pm}_${py}.pdf`,
      }),
    },
    download: {
      onProgress: callback => {
        listeners.add(callback);
        return () => listeners.delete(callback);
      },
      start: async params => {
        const report = reportFor(params);

        if (mode === 'error') {
          await new Promise(resolve => setTimeout(resolve, 350));
          throw new Error(
            'Não foi possível conectar ao site do Diário Oficial (SIGPub). Verifique sua conexão e tente novamente.'
          );
        }

        if (mode === 'empty') {
          await new Promise(resolve => setTimeout(resolve, 300));
          return {
            success: true,
            report: {
              startDate: params.startDate,
              endDate: params.endDate,
              totalFound: 0,
              totalDownloaded: 0,
              totalFailed: 0,
              totalSkipped: 0,
              files: [],
              durationMs: 0,
            },
          };
        }

        if (mode === 'running') {
          emit(item(0, 'completed', 100));
          emit(item(1, 'skipped', 100));
          emit(item(2, 'downloading', 64));
          emit(item(3, 'downloading', 38));
          emit(item(4, 'pending', 0));
          emit(item(5, 'pending', 0));
          emit(item(6, 'failed', 0, { error: 'Timeout ao conectar no servidor do SIGPub' }));
          return new Promise(() => undefined);
        }

        // mode === 'done'
        emit(item(0, 'completed', 100));
        emit(item(1, 'completed', 100));
        emit(item(2, 'completed', 100));
        await new Promise(resolve => setTimeout(resolve, 450));
        emit(item(3, 'completed', 100));
        emit(item(4, 'completed', 100));
        emit(item(5, 'completed', 100));
        emit(item(6, 'failed', 0, { error: 'Timeout ao conectar no servidor do SIGPub' }));
        emit(item(7, 'completed', 100));
        emit(item(8, 'skipped', 100));
        emit(item(9, 'completed', 100));
        emit(item(10, 'completed', 100));
        emit(item(11, 'completed', 100));
        await new Promise(resolve => setTimeout(resolve, 350));
        return { success: true, report };
      },
      cancel: async () => ({ success: true }),
    },
    dialog: {
      selectFolder: async () => folder,
    },
    system: {
      openFolder: async () => undefined,
    },
    window: {
      setExpanded: async () => undefined,
    },
  };
}

const browser = await chromium.launch({ channel: 'msedge', headless: true });

async function shot(name, { mode = 'idle', prepare, waitFor } = {}) {
  const page = await browser.newPage({
    viewport: { width: 580, height: 800 },
    deviceScaleFactor: 2,
  });

  await page.addInitScript(mockScript, { mode, folder: FOLDER });
  await page.goto('http://localhost:5173', { waitUntil: 'networkidle' });
  await page.waitForSelector('text=Baixar edições');

  if (prepare) await prepare(page);
  if (waitFor) await page.waitForSelector(waitFor, { timeout: 10_000 });
  await page.waitForTimeout(250);

  await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: false });
  await page.close();
  console.log(`✓ ${name}.png`);
}

await shot('01-setup');

await shot('02-calendario', {
  prepare: async page => {
    await page.getByRole('button', { name: 'Escolher data de' }).click();
    await page.waitForTimeout(200);
  },
});

await shot('03-opcoes-avancadas', {
  prepare: async page => {
    await page.getByRole('button', { name: /Opções avançadas/ }).click();
    await page.waitForTimeout(200);
  },
});

await shot('04-baixando', {
  mode: 'running',
  prepare: async page => {
    await page.getByRole('button', { name: 'Baixar edições' }).click();
    await page.waitForTimeout(600);
  },
});

await shot('05-concluido', {
  mode: 'done',
  prepare: async page => {
    await page.getByRole('button', { name: 'Baixar edições' }).click();
    await page.waitForSelector('text=Download concluído', { timeout: 10_000 });
    await page.waitForTimeout(300);
  },
});

await shot('06-sem-edicoes', {
  mode: 'empty',
  prepare: async page => {
    await page.getByRole('button', { name: 'Baixar edições' }).click();
    await page.waitForSelector('text=Nenhuma edição encontrada', { timeout: 10_000 });
    await page.waitForTimeout(300);
  },
});

await shot('07-erro', {
  mode: 'error',
  prepare: async page => {
    await page.getByRole('button', { name: 'Baixar edições' }).click();
    await page.waitForSelector('text=Não foi possível concluir', { timeout: 10_000 });
    await page.waitForTimeout(300);
  },
});

await browser.close();
console.log(`\nImagens em ${OUT}`);
