import { execFile } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { Browser, BrowserContext, Page } from 'playwright';
import { chromium } from 'playwright';
import { logger } from '../logger.js';
import type { EdicaoDia } from './types.js';

const BASE_URL = 'https://www.diariomunicipal.com.br/maceio';
const CALENDAR_URL = `${BASE_URL}/materia/calendario`;
const STORAGE_BASE = 'https://www-storage.voxtecnologia.com.br/?m=sigpub.publicacao&f=3493&i=';

interface CalendarEdition {
  id: number;
  numero_edicao: string;
  link_diario: string;
  data_circulacao: string;
  url_arquivo: string;
}

interface CalendarResponse {
  edicao?: CalendarEdition[];
  url_arquivos?: string;
  error?: string;
}

interface CalendarState {
  browser: Browser | null;
  context: BrowserContext | null;
  page: Page | null;
  token: string | null;
}

const state: CalendarState = {
  browser: null,
  context: null,
  page: null,
  token: null,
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

/**
 * O calendário do SIGPub é um formulário POST protegido por CSRF:
 *   POST /maceio/materia/calendario  { calendar[day|month|year], calendar[_token] }
 * e responde JSON com as edições do dia. O token vem do input escondido da home.
 */
async function getToken(page: Page): Promise<string> {
  return page.$eval(
    'input[name="calendar[_token]"]',
    element => (element as HTMLInputElement).value
  );
}

async function openContext(): Promise<BrowserContext> {
  if (state.context) {
    return state.context;
  }

  await ensureChromiumInstalled();
  logger.info('Iniciando navegador Playwright...');

  state.browser = await chromium.launch({
    headless: true,
    args: ['--disable-blink-features=AutomationControlled', '--disable-dev-shm-usage'],
  });

  state.context = await state.browser.newContext({
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
    viewport: { width: 1280, height: 800 },
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
  });

  state.page = await state.context.newPage();
  await state.page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 30000 });
  state.token = await getToken(state.page);
  logger.info('Sessão do SIGPub iniciada (token CSRF obtido)');

  return state.context;
}

async function refreshToken(): Promise<void> {
  if (!state.context || !state.page) {
    await openContext();
    return;
  }

  await state.page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 30000 });
  state.token = await getToken(state.page);
  logger.info('Token CSRF renovado');
}

async function fetchEdicoesDoDia(date: string): Promise<EdicaoDia[]> {
  const context = await openContext();
  const [year, month, day] = date.split('-');

  const post = () =>
    context.request.post(CALENDAR_URL, {
      form: {
        'calendar[day]': String(Number(day)),
        'calendar[month]': String(Number(month)),
        'calendar[year]': String(Number(year)),
        'calendar[_token]': state.token ?? '',
      },
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    });

  let response = await post();
  let body = await response.text();

  // Token expirado: renova e tenta uma vez.
  if (response.status() >= 400 || body.trimStart().startsWith('<')) {
    await refreshToken();
    response = await post();
    body = await response.text();
  }

  let parsed: CalendarResponse;
  try {
    parsed = JSON.parse(body) as CalendarResponse;
  } catch {
    logger.warn(`Resposta inesperada do calendário para ${date}: ${body.slice(0, 120)}`);
    return [];
  }

  if (!parsed.edicao || parsed.edicao.length === 0) {
    return [];
  }

  return parsed.edicao.map(edicao => ({
    date: edicao.data_circulacao,
    edicaoId: String(edicao.id),
    urls: {
      simples: `${edicao.url_arquivo || STORAGE_BASE}${edicao.link_diario}.pdf`,
    },
  }));
}

function eachDate(startDate: string, endDate: string): string[] {
  const dates: string[] = [];
  const current = new Date(`${startDate}T12:00:00`);
  const last = new Date(`${endDate}T12:00:00`);

  while (current <= last) {
    const year = current.getFullYear();
    const month = String(current.getMonth() + 1).padStart(2, '0');
    const day = String(current.getDate()).padStart(2, '0');
    dates.push(`${year}-${month}-${day}`);
    current.setDate(current.getDate() + 1);
  }

  return dates;
}

export async function scrapeIntervalo(startDate: string, endDate: string): Promise<EdicaoDia[]> {
  const dates = eachDate(startDate, endDate);
  const edicoes: EdicaoDia[] = [];

  logger.info(`Consultando ${dates.length} dias entre ${startDate} e ${endDate}`);

  for (const [index, date] of dates.entries()) {
    try {
      const doDia = await fetchEdicoesDoDia(date);
      edicoes.push(...doDia);

      if (doDia.length > 0) {
        logger.info(`${date}: ${doDia.length} edição(ões)`);
      }
    } catch (error) {
      logger.warn(`Falha ao consultar ${date}:`, error);
    }

    if ((index + 1) % 20 === 0) {
      logger.info(`Progresso do scraping: ${index + 1}/${dates.length}`);
    }
  }

  logger.info(`Total de edições encontradas: ${edicoes.length}`);
  return edicoes;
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
  state.token = null;
  logger.info('Navegador fechado');
}
