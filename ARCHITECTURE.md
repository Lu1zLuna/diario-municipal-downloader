# Arquitetura do Programa - Diário Municipal Downloader

> **Nota:** este documento registra a concepção original do projeto. A implementação evoluiu para a API JSON do SIGPub (consulta dia a dia, sem navegar mês a mês), o zustand foi removido e a edição certificada ainda não é baixada. Para o estado atual, consulte o [README](README.md) e o [guia de desenvolvimento](docs/development.md).


## 1. Visão Geral

Aplicação desktop para Windows que baixa edições do Diário Municipal (Maceió e outros municípios que usam a plataforma SIGPub - https://www.diariomunicipal.com.br/) em um intervalo de datas, renomeando os arquivos segundo convenção definida.

## 2. Requisitos Funcionais

| ID | Requisito | Prioridade |
|----|-----------|------------|
| RF01 | Selecionar data inicial e data final via calendário visual | Alta |
| RF02 | Selecionar pasta de destino via dialog nativo do Windows | Alta |
| RF03 | Navegar automaticamente pelo calendário do site (mês a mês) | Alta |
| RF04 | Detectar quais dias possuem edição publicada | Alta |
| RF05 | Baixar PDFs (edição simples e/ou certificada) | Alta |
| RF06 | Renomear arquivos conforme convenção: `DO_{MUNICIPIO}_YYYY-MM-DD_EDICAO_{id}.pdf` | Alta |
| RF07 | Exibir progresso em tempo real (barra + logs) | Alta |
| RF08 | Retry automático em falhas de rede | Média |
| RF09 | Relatório final (sucessos, falhas, arquivos pulados) | Média |
| RF10 | Configurar convenção de nomes via interface | Baixa |

## 3. Requisitos Não-Funcionais

| ID | Requisito | Especificação |
|----|-----------|---------------|
| RNF01 | Plataforma alvo | Windows 10/11 (x64) |
| RNF02 | Instalação | Instalador `.exe` (NSIS) ou portable |
| RNF03 | Performance | Download paralelo (máx. 3 simultâneos) |
| RNF04 | Resiliência | Retry exponencial (3 tentativas, backoff 2s/4s/8s) |
| RNF05 | Logs | Arquivo de log rotativo (últimos 7 dias) |
| RNF06 | Acessibilidade | Suporte a leitores de tela (ARIA) |
| RNF07 | Atualizações | Verificação automática de nova versão (GitHub Releases) |

## 4. Stack Tecnológica

### Core (Processo Principal - Main Process)
| Tecnologia | Versão | Justificativa |
|------------|--------|---------------|
| **Electron** | 30.x LTS | Framework desktop maduro, acesso nativo ao FS, dialogs, auto-updater |
| **Node.js** | 20.x LTS | Runtime JavaScript estável, suporte longo |
| **Playwright** | 1.48+ | Automação de navegador headless robusta, suporte a Chromium/Firefox/WebKit |
| **electron-updater** | 6.x | Atualizações automáticas via GitHub Releases |
| **electron-log** | 5.x | Logging estruturado com rotação de arquivos |

### Renderer (Interface - UI Process)
| Tecnologia | Versão | Justificativa |
|------------|--------|---------------|
| **React** | 18.x | Componentes reutilizáveis, ecossistema maduro |
| **TypeScript** | 5.x | Tipagem estática, manutenibilidade |
| **Vite** | 5.x | Build rápido, HMR, otimizado para Electron |
| **Tailwind CSS** | 3.x | Estilização utilitária, dark mode nativo, responsivo |
| **Radix UI / shadcn-ui** | Latest | Componentes acessíveis, não opinativos |
| **React Hook Form** | 7.x | Formulários performáticos, validação |
| **Zod** | 3.x | Validação de schema type-safe |
| **date-fns** | 3.x | Manipulação de datas imutável, leve |
| **zustand** | 4.x | Estado global simples, sem boilerplate |

### Utilitários Compartilhados
| Tecnologia | Uso |
|------------|-----|
| **electron-store** | Persistência de configurações (pasta destino, convenção de nomes, tema) |
| **p-limit** | Controle de concorrência de downloads |
| **axios** | HTTP client para downloads diretos (quando URL conhecida) |

## 5. Arquitetura do Sistema

```
┌─────────────────────────────────────────────────────────────────┐
│                        ELECTRON APP                              │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────────┐     IPC (contextBridge)     ┌──────────┐  │
│  │  RENDERER PROCESS │ ◄─────────────────────────► │  MAIN    │  │
│  │  (React + Vite)   │                            │  PROCESS │  │
│  │                   │   download-progress        │  (Node)  │  │
│  │  - UI Components  │   download-complete        │          │  │
│  │  - Forms/State    │   log-message              │  - Playwright    │
│  │  - Progress Bar   │   select-folder            │  - File System   │
│  │                   │   save-config              │  - Auto Updater  │
│  └──────────────────┘                            └──────────┘  │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### 5.1 Separação de Responsabilidades

**Main Process (Node.js + Playwright):**
- Inicialização do Playwright (browser context persistente)
- Navegação pelo calendário do site
- Extração de URLs de download
- Download dos arquivos (streams + retry)
- Escrita no sistema de arquivos
- Diálogos nativos (seleção de pasta, alertas)
- Auto-updater
- Logging para arquivo

**Renderer Process (React):**
- Interface do usuário
- Validação de formulário (datas, pasta)
- Exibição de progresso (lista de downloads, barra, logs)
- Comunicação via `contextBridge` (preload script)

**Preload Script:**
- Exponha APIs seguras via `contextBridge`
- `ipcRenderer.invoke` para chamadas síncronas/assíncronas
- Event listeners para progresso em tempo real

## 6. Fluxo de Dados

### 6.1 Fluxo Principal de Download

```mermaid
sequenceDiagram
    participant User
    participant Renderer
    participant Main
    participant Playwright
    participant Site
    participant FS

    User->>Renderer: Preenche datas + pasta + clica "Iniciar"
    Renderer->>Main: ipcInvoke('start-download', {start, end, folder, options})
    Main->>Playwright: launch({headless: true})
    loop Para cada mês no intervalo
        Main->>Playwright: goto(calendário mês/ano)
        Main->>Playwright: waitForSelector('.calendario-dia[data-has-edicao]')
        Main->>Playwright: evaluate(extrairDiasComEdicao)
        Playwright-->>Main: [{date, edicaoId, urls}]
    end
    Main->>Main: Filtrar por intervalo [start, end]
    par Download paralelo (max 3)
        Main->>Site: GET pdfUrl (com retry)
        Site-->>Main: stream PDF
        Main->>FS: writeFile(renamedPath)
        Main->>Renderer: emit('download-progress', {current, total, file})
    end
    Main->>Renderer: emit('download-complete', {report})
    Renderer->>User: Exibe relatório final
```

### 6.2 Convenção de Nomes

```
Padrão: Diario Oficial {day}_{month}_{year}{extra}.pdf

Exemplos:
- Diario Oficial 13_11_2026.pdf
- Diario Oficial 13_11_2026_extraA.pdf (segunda edição do dia)
- Diario Oficial 13_11_2026_extraB.pdf (terceira edição do dia)
- DO_MACEIO_2026-11-13_EDICAO_118748_CERTIFICADA.pdf (com {tipo} na convenção)
```

Configurável via UI (tokens disponíveis: `{day}`, `{month}`, `{year}`, `{extra}`, `{date}`, `{dateBr}`, `{id}`, `{tipo}`, `{parte}`, `{municipio}`, `{sequencial}`).

## 7. Estrutura de Pastas

```
diario-municipal-downloader/
├── .github/
│   ├── workflows/
│   │   ├── ci.yml              # CI: lint, test, typecheck
│   │   └── release.yml         # CD: build + publish release
│   └── dependabot.yml
├── docs/
│   ├── architecture.md         # Este arquivo
│   ├── development.md          # Guia de desenvolvimento
│   └── user-guide.md           # Manual do usuário
├── resources/
│   ├── icon.ico                # Ícone Windows (256x256)
│   ├── icon.png                # Ícone macOS/Linux (512x512)
│   └── installer-header.bmp    # Header NSIS (150x57)
├── src/
│   ├── main/                   # Main Process (TypeScript)
│   │   ├── index.ts            # Entry point
│   │   ├── ipc-handlers.ts     # Handlers IPC
│   │   ├── scraper/
│   │   │   ├── index.ts        # Orquestrador
│   │   │   ├── calendar.ts     # Navegação calendário
│   │   │   ├── extractor.ts    # Extração URLs
│   │   │   └── types.ts        # Tipos compartilhados
│   │   ├── downloader/
│   │   │   ├── index.ts        # Gerenciador downloads
│   │   │   ├── file-namer.ts   # Convenção de nomes
│   │   │   └── retry.ts        # Lógica retry
│   │   ├── config/
│   │   │   └── store.ts        # electron-store wrapper
│   │   ├── updater.ts          # Auto-updater config
│   │   └── logger.ts           # electron-log config
│   ├── preload/
│   │   └── index.ts            # contextBridge API
│   ├── shared/
│   │   └── types.ts            # Contratos compartilhados (main/preload/renderer)
│   └── renderer/               # React App (Vite)
│       ├── index.html
│       ├── src/
│       │   ├── main.tsx        # Entry React
│       │   ├── App.tsx
│       │   ├── components/
│       │   │   ├── ui/         # Componentes base (Button, Input, Card, Progress)
│       │   │   ├── forms/      # DateRangePicker, FolderPicker
│       │   │   ├── download/   # DownloadList, ProgressBar, LogViewer
│       │   │   └── layout/     # Header, Footer, Sidebar
│       │   ├── hooks/
│       │   │   ├── useDownload.ts
│       │   │   ├── useConfig.ts
│       │   │   └── useIpc.ts
│       │   ├── store/
│       │   │   └── index.ts    # zustand store
│       │   ├── types/
│       │   │   └── index.ts    # Tipos compartilhados (ipc, config)
│       │   ├── utils/
│       │   │   ├── date.ts
│       │   │   ├── format.ts
│       │   │   └── validation.ts
│       │   └── styles/
│       │       └── globals.css # Tailwind imports
│       └── vite.config.ts
├── tests/
│   ├── main/                   # Testes unitários main process
│   ├── renderer/               # Testes componentes React
│   └── e2e/                    # Testes Playwright (app completo)
├── scripts/
│   └── postinstall.mjs         # Instala Chromium do Playwright (pulado no CI)
├── .eslintrc.json
├── .prettierrc
├── tsconfig.json               # Base config
├── tsconfig.main.json          # Main process config
├── tsconfig.renderer.json      # Renderer config
├── package.json
├── pnpm-lock.yaml
└── README.md
```

## 8. Configuração de Build (electron-builder)

A configuração fica no campo `build` do `package.json` (fonte única de verdade).

```json
{
  "appId": "com.luizluna.diario-municipal-downloader",
  "productName": "Diário Municipal Downloader",
  "directories": {
    "output": "release",
    "buildResources": "resources"
  },
  "files": [
    "dist/main/**/*",
    "dist/renderer/**/*",
    "dist/preload/**/*",
    "package.json"
  ],
  "win": {
    "target": [
      { "target": "nsis", "arch": ["x64"] },
      { "target": "portable", "arch": ["x64"] }
    ],
    "icon": "resources/icon.ico",
    "artifactName": "${productName}-Setup-${version}.${ext}"
  },
  "nsis": {
    "oneClick": false,
    "perMachine": true,
    "allowToChangeInstallationDirectory": true,
    "shortcutName": "Diário Municipal Downloader"
  },
  "publish": {
    "provider": "github",
    "owner": "Lu1zLuna",
    "repo": "diario-municipal-downloader"
  }
}
```

> **`output` NÃO pode ser `dist`**: é onde o TypeScript/Vite emitem os arquivos da aplicação.
> O electron-builder limpa o diretório de saída antes de empacotar — com `output: dist`
> ele apagaria `dist/main/index.js` e o asar sairia vazio. Por isso `output: "release"`.

Saídas do build:

| Comando | Saída |
| --- | --- |
| `pnpm build` | `dist/` (main, preload, renderer) |
| `pnpm pack:dir` | `release/win-unpacked/` (app sem instalador) |
| `pnpm dist:win` | `release/*.exe` (instalador NSIS + portátil) |

## 9. Segurança (Electron Security Checklist)

| Medida | Implementação |
|--------|---------------|
| Context Isolation | `contextIsolation: true` (padrão Electron 20+) |
| Node Integration | `nodeIntegration: false` no renderer |
| Preload Script | `contextBridge.exposeInMainWorld` com API tipada |
| CSP | `Content-Security-Policy` no `index.html` |
| Permissions | `webPreferences: { sandbox: true }` onde possível |
| External Navigation | Bloquear `will-navigate` e `new-window` |
| IPC Validation | Validar todos os inputs no main process (Zod) |

## 10. Tratamento de Erros e Edge Cases

| Cenário | Estratégia |
|---------|------------|
| Site indisponível | Timeout 30s, retry 3x, erro amigável na UI |
| Data sem edição | Pular silenciosamente, log informativo |
| PDF corrompido | Verificar `Content-Type` + magic bytes, retry |
| Pasta sem permissão | Dialog nativo para nova seleção |
| Nome duplicado | Sufixo `_1`, `_2` ou pular (configurável) |
| Conexão perdida no meio | Retomar downloads pendentes ao reiniciar |
| Atualização do site quebrar seletores | Logs detalhados + issue template no GitHub |

## 11. Testes

| Camada | Ferramenta | Cobertura Alvo |
|--------|------------|----------------|
| Unit (main) | Vitest | 80%+ (file-namer, retry, extractor) |
| Unit (renderer) | Vitest + React Testing Library | 70%+ (hooks, utils, components) |
| Integration | Playwright (teste do app empacotado) | Fluxos críticos: download completo |
| E2E Smoke | Script CI | Build + launch + fechar |

## 12. CI/CD Pipeline (GitHub Actions)

```yaml
# .github/workflows/ci.yml
jobs:
  quality:                      # ubuntu-latest
    steps: [checkout, pnpm setup, install --frozen-lockfile, lint, typecheck, format:check]

  test:                         # ubuntu-latest
    steps: [checkout, pnpm setup, install --frozen-lockfile, test]

  build:                        # matriz: ubuntu-latest + windows-latest
    needs: [quality, test]
    steps: [checkout, pnpm setup, install --frozen-lockfile, build, upload dist/]
```

```yaml
# .github/workflows/release.yml  (dispara em release published ou workflow_dispatch)
jobs:
  build-and-release:            # windows-latest
    steps: [checkout, install, build, dist:win, upload *.exe para a release]
```

Regras que mantêm o CI estável:

- `pnpm-lock.yaml` **precisa** estar commitado (o CI usa `--frozen-lockfile`).
- O `postinstall` pula o download do Chromium quando `CI=true`.
- Nenhum job roda testes E2E, então o CI não depende de navegador.

## 13. Versionamento e Release

- **SemVer**: `MAJOR.MINOR.PATCH`
- **Branches**: `main` (produção), `develop` (integração)
- **Conventional Commits**: `feat:`, `fix:`, `docs:`, `chore:`, `refactor:`
- **Changelog**: Gerado automaticamente via `auto-changelog` ou `release-it`

## 14. Métricas e Telemetria (Opcional/Futuro)

- Opt-in para telemetria anônima (versão Node, Electron, OS, duração downloads, taxa erro)
- Respeitar `Do Not Track` e LGPD

## 15. Próximos Passos

1. [ ] Inicializar repositório Git + GitHub
2. [ ] Configurar `pnpm` + workspaces (monorepo opcional)
3. [ ] Scaffold Electron + Vite + React + TypeScript
4. [ ] Implementar `scraper/calendar.ts` (navegação mês a mês)
5. [ ] Implementar `downloader/` com retry + concorrência
6. [ ] UI: Formulário datas + pasta + botão iniciar
7. [ ] UI: Lista de progresso + logs
8. [ ] Configurar electron-builder + NSIS
9. [ ] CI/CD GitHub Actions
10. [ ] Primeira release (v0.1.0-beta)

---

*Documento vivo - atualizar conforme decisões de arquitetura evoluem.*