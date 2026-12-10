import { execFile } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { Browser, BrowserContext, Page } from 'playwright';
import { chromium } from 'playwright';
import { logger } from '../logger.js';
import type { EdicaoDia, MesEdicoes } from './types.js';

const BASE_URL = 'https://www.diariomunicipal.com.br/maceio';

interface CalendarState {
  browser: Browser | null;
  context: BrowserContext | null;
  page: Page | null;
}

const state: CalendarState = {
  browser: null,
  context: null,
  page: null,
};

/**
 * O Chromium do Playwright não é distribuído junto do app.
 * Na primeira execução (ou após update do Playwright) ele pode estar ausente:
 * nesse caso instalamos usando o próprio binário do Electron em modo Node.
 */
async function ensureChromiumInstalled(): Promise<void> {
  try {
    const executablePath = chromium.executablePath();
    if (executablePath && fs.existsSync(executablePath)) {
      return;
    }
  } catch {
    // executablePath() pode lançar quando o browser nunca foi instalado
  }

  logger.info('Chromium do Playwright ausente — instalando (primeira execução)...');

  // `playwright/cli` não está nos "exports" do pacote; resolvemos pelo package.json.
  const cliPath = path.join(path.dirname(require.resolve('playwright/package.json')), 'cli.js');

  await new Promise<void>((resolve, reject) => {
    const child = execFile(
      process.execPath,
      [cliPath, 'install', 'chromium'],
      {
        env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
        timeout: 10 * 60 * 1000,
      },
      error => {
        if (error) {
          reject(
            new Error(
              `Não foi possível instalar o Chromium automaticamente. ` +
                `Rode "pnpm playwright:install" manualmente. Detalhe: ${error.message}`
            )
          );
        } else {
          resolve();
        }
      }
    );
    child.stdout?.on('data', (data: Buffer) => logger.info(String(data).trim()));
    child.stderr?.on('data', (data: Buffer) => logger.warn(String(data).trim()));
  });

  logger.info('Chromium instalado com sucesso');
}

export async function initializeBrowser(): Promise<Page> {
  if (state.page && !state.page.isClosed()) {
    return state.page;
  }

  await ensureChromiumInstalled();

  logger.info('Iniciando navegador Playwright...');

  state.browser = await chromium.launch({
    headless: true,
    args: [
      '--disable-blink-features=AutomationControlled',
      '--disable-dev-shm-usage',
      '--no-sandbox',
      '--disable-setuid-sandbox',
    ],
  });

  state.context = await state.browser.newContext({
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
    viewport: { width: 1366, height: 768 },
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
  });

  state.page = await state.context.newPage();

  // Bloquear recursos desnecessários para performance
  await state.page.route('**/*', route => {
    const resourceType = route.request().resourceType();
    if (['image', 'font', 'media', 'stylesheet'].includes(resourceType)) {
      route.abort();
    } else {
      route.continue();
    }
  });

  // Navegar para página inicial para estabelecer cookies/sessão
  await state.page.goto(BASE_URL, { waitUntil: 'networkidle', timeout: 30000 });
  logger.info('Navegador inicializado e página carregada');

  return state.page;
}

export async function closeBrowser(): Promise<void> {
  if (state.page && !state.page.isClosed()) {
    await state.page.close();
  }
  if (state.context) {
    await state.context.close();
  }
  if (state.browser) {
    await state.browser.close();
  }
  state.page = null;
  state.context = null;
  state.browser = null;
  logger.info('Navegador fechado');
}

async function waitForCalendarLoaded(page: Page): Promise<void> {
  // Aguardar o calendário ser renderizado via JavaScript
  try {
    await page.waitForSelector('.calendario-mes, .calendario-container, [class*="calendario"]', {
      timeout: 15000,
      state: 'attached',
    });
    // Aguardar um pouco mais para garantir que os dados AJAX carregaram
    await page.waitForTimeout(2000);
  } catch {
    logger.warn('Seletor de calendário não encontrado, tentando abordagem alternativa');
  }
}

async function navigateToMonth(page: Page, ano: number, mes: number): Promise<void> {
  const mesStr = mes.toString().padStart(2, '0');
  const url = `${BASE_URL}/calendario/${ano}/${mesStr}`;

  logger.info(`Navegando para ${mesStr}/${ano}...`);

  await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
  await waitForCalendarLoaded(page);
}

async function extractDiasComEdicao(page: Page, ano: number, mes: number): Promise<EdicaoDia[]> {
  const dias: EdicaoDia[] = [];

  try {
    // Tentar extrair via JavaScript no contexto da página
    const dados = await page.evaluate(
      anoMes => {
        const { ano, mes } = anoMes;
        const resultados: EdicaoDia[] = [];

        // Procurar por elementos do calendário - seletores comuns no SIGPub
        const seletores = [
          '.calendario-dia[data-edicao]',
          '.dia-com-edicao',
          '[data-date][data-edicao-id]',
          '.calendar-day.has-edition',
          'td[data-edicao-id]',
          'a[href*="/edicao/"]',
        ];

        let elementos: Element[] = [];

        for (const sel of seletores) {
          elementos = Array.from(document.querySelectorAll(sel));
          if (elementos.length > 0) break;
        }

        // Fallback: buscar todos os links que parecem edições
        if (elementos.length === 0) {
          elementos = Array.from(
            document.querySelectorAll('a[href*="edicao"], a[href*="download"]')
          );
        }

        for (const el of elementos) {
          try {
            // Tentar extrair data do elemento ou atributos
            const dataAttr = el.getAttribute('data-date') || el.getAttribute('data-dia');
            const edicaoIdAttr = el.getAttribute('data-edicao-id') || el.getAttribute('data-id');
            const href = el.getAttribute('href') || '';

            let dateStr = '';
            let edicaoId = '';

            if (dataAttr) {
              // Formato pode ser YYYY-MM-DD ou DD/MM/YYYY
              if (dataAttr.includes('-')) {
                dateStr = dataAttr;
              } else if (dataAttr.includes('/')) {
                const [d, m, y] = dataAttr.split('/');
                dateStr = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
              }
            }

            if (edicaoIdAttr) {
              edicaoId = edicaoIdAttr;
            } else if (href) {
              // Extrair ID da URL: /edicao/118748 ou /download/118748
              const match = href.match(/(?:edicao|download)\/(\d+)/);
              if (match) edicaoId = match[1];
            }

            // Se não tem data mas tem href com data
            if (!dateStr && href) {
              const dateMatch = href.match(/(\d{4}-\d{2}-\d{2})/);
              if (dateMatch) dateStr = dateMatch[1];
            }

            if (dateStr && edicaoId) {
              // Validar se a data corresponde ao mês/ano atual
              const [y, m] = dateStr.split('-').map(Number);
              if (y === ano && m === mes) {
                resultados.push({
                  date: dateStr,
                  edicaoId,
                  urls: {},
                  partes: [],
                });
              }
            }
          } catch (e) {
            // Ignorar erros individuais
          }
        }

        return resultados;
      },
      { ano, mes }
    );

    // Deduplicar por date + edicaoId
    const unicos = new Map<string, EdicaoDia>();
    for (const d of dados) {
      const key = `${d.date}-${d.edicaoId}`;
      if (!unicos.has(key)) {
        unicos.set(key, d);
      }
    }

    return Array.from(unicos.values());
  } catch (error) {
    logger.error(`Erro ao extrair dias do mês ${mes}/${ano}:`, error);
    return [];
  }
}

async function extractDownloadUrls(
  page: Page,
  edicaoId: string
): Promise<{ simples?: string; certificada?: string }> {
  try {
    // Navegar para página da edição para pegar links de download
    const edicaoUrl = `${BASE_URL}/edicao/${edicaoId}`;
    await page.goto(edicaoUrl, { waitUntil: 'networkidle', timeout: 20000 });

    const urls = await page.evaluate(() => {
      const result: { simples?: string; certificada?: string } = {};

      // Procurar botões/links de download
      const botoes = document.querySelectorAll(
        'a[href*="download"], button[data-download], a[href*=".pdf"]'
      );

      for (const btn of botoes) {
        const href = btn.getAttribute('href') || btn.getAttribute('data-url') || '';
        const texto = btn.textContent?.toLowerCase() || '';

        if (href.includes('.pdf') || href.includes('download')) {
          if (texto.includes('certificada') || texto.includes('certificado')) {
            result.certificada = href;
          } else if (texto.includes('simples') || texto.includes('edição') || !result.simples) {
            result.simples = href;
          }
        }
      }

      return result;
    });

    return urls;
  } catch (error) {
    logger.warn(`Erro ao extrair URLs da edição ${edicaoId}:`, error);
    return {};
  }
}

export async function scrapeMes(ano: number, mes: number): Promise<MesEdicoes> {
  const page = await initializeBrowser();
  await navigateToMonth(page, ano, mes);

  const dias = await extractDiasComEdicao(page, ano, mes);

  // Para cada dia, extrair URLs de download se necessário
  for (const dia of dias) {
    const urls = await extractDownloadUrls(page, dia.edicaoId);
    dia.urls = urls;
  }

  logger.info(`Mês ${mes}/${ano}: ${dias.length} edições encontradas`);

  return { ano, mes, dias };
}

export async function scrapeIntervalo(startDate: string, endDate: string): Promise<EdicaoDia[]> {
  const [startYear, startMonth] = startDate.split('-').map(Number);
  const [endYear, endMonth] = endDate.split('-').map(Number);

  const todasEdicoes: EdicaoDia[] = [];

  for (let ano = startYear; ano <= endYear; ano++) {
    const mesInicio = ano === startYear ? startMonth : 1;
    const mesFim = ano === endYear ? endMonth : 12;

    for (let mes = mesInicio; mes <= mesFim; mes++) {
      const mesEdicoes = await scrapeMes(ano, mes);

      // Filtrar pelo intervalo exato de datas
      for (const dia of mesEdicoes.dias) {
        if (dia.date >= startDate && dia.date <= endDate) {
          todasEdicoes.push(dia);
        }
      }
    }
  }

  return todasEdicoes;
}
