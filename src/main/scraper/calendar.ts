import { execFile } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import type { Browser, BrowserContext, Page } from 'playwright';
import { chromium } from 'playwright';
import { logger } from '../logger.js';
import type { EdicaoDia } from './types.js';

const BASE_URL = 'https://www.diariomunicipal.com.br/maceio';
const CALENDAR_PATH = '/materia/calendario';
const EXTRA_PATH = '/materia/calendario/extra';
const STORAGE_BASE = 'https://www-storage.voxtecnologia.com.br/?m=sigpub.publicacao&f=3493&i=';

/** Pausa entre dias consultados (cada dia gera 2 requisiÃ§Ãµes). */
const DELAY_BETWEEN_DATES_MS = 700;
/** Renova o token CSRF a cada N requisiÃ§Ãµes (ele expira sem aviso). */
const TOKEN_REFRESH_EVERY = 20;
/** Esperas em caso de 429 (o site bloqueia rajadas). */
const BACKOFF_MS = [30_000, 60_000, 120_000, 180_000];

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
  requestsSinceToken: number;
}

const state: CalendarState = {
  browser: null,
  context: null,
  page: null,
  token: null,
  requestsSinceToken: 0,
};

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * O Chromium do Playwright nÃ£o Ã© distribuÃ­do junto do app.
 * Na primeira execuÃ§Ã£o (ou apÃ³s update do Playwright) ele pode estar ausente:
 * nesse caso instalamos usando o prÃ³prio binÃ¡rio do Electron em modo Node.
 */
async function ensureChromiumInstalled(): Promise<void> {
  try {
    const executablePath = chromium.executablePath();
    if (executablePath && fs.existsSync(executablePath)) {
      return;
    }
  } catch {
    // executablePath() pode lanÃ§ar quando o browser nunca foi instalado
  }

  logger.info('Chromium do Playwright ausente â€” instalando (primeira execuÃ§Ã£o)...');

  // `playwright/cli` nÃ£o estÃ¡ nos "exports" do pacote; resolvemos pelo package.json.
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
              `NÃ£o foi possÃ­vel instalar o Chromium automaticamente. ` +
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

async function readToken(page: Page): Promise<string> {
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
  state.token = await readToken(state.page);
  state.requestsSinceToken = 0;
  logger.info('SessÃ£o do SIGPub iniciada (token CSRF obtido)');

  return state.context;
}

async function refreshToken(): Promise<void> {
  if (!state.context || !state.page) {
    await openContext();
    return;
  }

  await state.page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 30000 });
  state.token = await readToken(state.page);
  state.requestsSinceToken = 0;
  logger.info('Token CSRF renovado');
}

interface PostResult {
  status: number;
  json: CalendarResponse | null;
}

/**
 * O calendÃ¡rio do SIGPub Ã© um formulÃ¡rio POST protegido por CSRF. Ele responde
 * JSON tanto para o dia (`/materia/calendario`) quanto para as ediÃ§Ãµes extras
 * (`/materia/calendario/extra`). Token expirado devolve o mesmo JSON de erro de
 * "sem ediÃ§Ã£o", por isso renovamos o token periodicamente.
 */
async function postCalendar(
  calendarPath: string,
  date: string,
  day: string,
  month: string,
  year: string
): Promise<PostResult> {
  const context = await openContext();

  for (let attempt = 0; attempt <= BACKOFF_MS.length; attempt++) {
    if (state.requestsSinceToken >= TOKEN_REFRESH_EVERY) {
      await refreshToken();
    }

    const response = await context.request.post(BASE_URL + calendarPath, {
      form: {
        'calendar[day]': day,
        'calendar[month]': month,
        'calendar[year]': year,
        'calendar[_token]': state.token ?? '',
      },
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    });
    state.requestsSinceToken++;

    const status = response.status();
    const body = await response.text();

    if (status === 429) {
      const wait = BACKOFF_MS[Math.min(attempt, BACKOFF_MS.length - 1)];
      logger.warn(`Site limitou as requisiÃ§Ãµes (429) em ${date}; aguardando ${wait / 1000}s`);
      await sleep(wait);
      continue;
    }

    // Token invÃ¡lido/proteÃ§Ã£o: renova uma vez e tenta de novo.
    if (status >= 400 || body.trimStart().startsWith('<')) {
      await refreshToken();
      continue;
    }

    try {
      return { status, json: JSON.parse(body) as CalendarResponse };
    } catch {
      logger.warn(`Resposta inesperada do calendÃ¡rio para ${date}: ${body.slice(0, 120)}`);
      await refreshToken();
      continue;
    }
  }

  throw new Error(`NÃ£o foi possÃ­vel consultar ${date} (limite de requisiÃ§Ãµes persistente)`);
}

function toEdicoes(date: string, response: CalendarResponse | null): EdicaoDia[] {
  if (!response?.edicao || response.edicao.length === 0) {
    return [];
  }

  return response.edicao.map(edicao => ({
    date: edicao.data_circulacao || date,
    edicaoId: String(edicao.id),
    numeroEdicao: edicao.numero_edicao,
    urls: {
      simples: `${edicao.url_arquivo || STORAGE_BASE}${edicao.link_diario}.pdf`,
    },
  }));
}

async function fetchEdicoesDoDia(date: string): Promise<EdicaoDia[]> {
  const [year, month, day] = date.split('-');

  const main = await postCalendar(
    CALENDAR_PATH,
    date,
    String(Number(day)),
    String(Number(month)),
    year
  );
  const edicoes = toEdicoes(date, main.json);

  // EdiÃ§Ãµes extras do dia (publicadas alÃ©m da ediÃ§Ã£o regular).
  try {
    const extra = await postCalendar(
      EXTRA_PATH,
      date,
      String(Number(day)),
      String(Number(month)),
      year
    );
    const extras = toEdicoes(date, extra.json);

    const vistos = new Set(edicoes.map(edicao => `${edicao.date}|${edicao.edicaoId}`));
    for (const edicao of extras) {
      const chave = `${edicao.date}|${edicao.edicaoId}`;
      if (!vistos.has(chave)) {
        vistos.add(chave);
        edicoes.push(edicao);
      }
    }
  } catch (error) {
    logger.warn(`Falha ao consultar ediÃ§Ãµes extras de ${date}:`, error);
  }

  return edicoes;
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

export async function scrapeIntervalo(
  startDate: string,
  endDate: string,
  shouldCancel?: () => boolean
): Promise<EdicaoDia[]> {
  const dates = eachDate(startDate, endDate);
  const edicoes: EdicaoDia[] = [];

  logger.info(`Consultando ${dates.length} dias entre ${startDate} e ${endDate}`);

  for (const [index, date] of dates.entries()) {
    if (shouldCancel?.()) {
      logger.warn('Consulta ao calendário cancelada pelo usuário');
      break;
    }

    try {
      const doDia = await fetchEdicoesDoDia(date);
      edicoes.push(...doDia);

      if (doDia.length > 0) {
        logger.info(`${date}: ${doDia.length} ediÃ§Ã£o(Ãµes)`);
      }
    } catch (error) {
      logger.warn(`Falha ao consultar ${date}:`, error);
    }

    if (index < dates.length - 1) {
      await sleep(DELAY_BETWEEN_DATES_MS);
    }
  }

  logger.info(`Total de ediÃ§Ãµes encontradas: ${edicoes.length}`);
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
  state.requestsSinceToken = 0;
  logger.info('Navegador fechado');
}
