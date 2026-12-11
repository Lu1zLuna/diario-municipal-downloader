# Guia de Desenvolvimento

Este documento é destinado a desenvolvedores que querem contribuir com o projeto ou entender sua arquitetura interna.

## Visão Geral da Arquitetura

O programa segue o padrão de arquitetura do Electron com separação clara entre processos:

```
┌─────────────────────────────────────────────────────────────────┐
│                    PROCESSO PRINCIPAL (Main)                    │
│  (Node.js)                                                      │
│  ┌─────────────┐  ┌─────────────┐  ┌──────────────────────┐   │
│  │  Electron   │  │   Playwright│  │   Downloader + Retry │   │
│  │  App + IPC  │  │   Scraper   │  │   File Namer         │   │
│  └─────────────┘  └─────────────┘  └──────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
                              ▲
                              │ IPC (contextBridge)
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                 PROCESSO DE RENDERIZAÇÃO (Renderer)             │
│  (React + Vite)                                                 │
│  ┌─────────────┐  ┌─────────────┐  ┌──────────────────────┐   │
│  │   UI        │  │  Hooks e    │  │   Custom Hooks       │   │
│  │  Components │  │  estado     │  │   (useDownload, etc) │   │
│  │             │  │  local      │  │                      │   │
│  └─────────────┘  └─────────────┘  └──────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

## Comunicação entre Processos

A comunicação usa **IPC (Inter-Process Communication)** através do `ipcMain` e `ipcRenderer`, com segurança garantida pelo `contextBridge` no preload script.

### Canais IPC Disponíveis

| Canal | Direção | Descrição |
|-------|---------|-----------|
| `config:get` | Renderer → Main | Obter uma configuração específica |
| `config:getAll` | Renderer → Main | Obter todas as configurações |
| `config:set` | Renderer → Main | Definir uma configuração |
| `config:setAll` | Renderer → Main | Definir múltiplas configurações |
| `config:reset` | Renderer → Main | Resetar para padrões |
| `naming:getTokens` | Renderer → Main | Listar tokens disponíveis para nomenclatura |
| `naming:validate` | Renderer → Main | Validar convenção de nomes |
| `dialog:selectFolder` | Renderer → Main | Abrir diálogo de seleção de pasta |
| `download:start` | Renderer → Main | Iniciar processo de download |
| `download:cancel` | Renderer → Main | Cancelar download em andamento |
| `download:progress` | Main → Renderer | Evento de progresso (streaming) |
| `system:openFolder` | Renderer → Main | Abrir pasta no Explorer |
| `system:showItemInFolder` | Renderer → Main | Selecionar arquivo no Explorer |
| `system:openExternal` | Renderer → Main | Abrir URL no navegador |
| `app:getVersion` | Renderer → Main | Obter versão do aplicativo |
| `app:quit` | Renderer → Main | Encerrar aplicativo |
| `updater:check` | Renderer → Main | Verificar atualizações |
| `updater:install` | Renderer → Main | Instalar atualização |
| `update-available` | Main → Renderer | Evento: atualização disponível |
| `update-downloaded` | Main → Renderer | Evento: atualização baixada |

## Fluxo de Download Detalhado

```mermaid
sequenceDiagram
    participant U as Usuário
    participant UI as React UI
    participant IPC as IPC Bridge
    participant Main as Main Process
    participant PW as Playwright
    participant Site as diariomunicipal.com.br (SIGPub)
    participant FS as Sistema de Arquivos

    U->>UI: Preenche formulário + "Iniciar"
    UI->>IPC: download:start(params)
    IPC->>Main: Validar parâmetros (Zod)
    Main->>PW: launch({headless: true}) e goto(home)
    PW-->>Main: token CSRF (calendar[_token])
    loop Para cada dia do intervalo
        Main->>Site: POST /materia/calendario
        Main->>Site: POST /materia/calendario/extra
        Site-->>Main: JSON com id, numero_edicao e link_diario
    end
    Main->>Main: Agrupar extras do dia (_extraA, _extraB…)
    par Download paralelo (máx. N simultâneos)
        Main->>Site: GET pdfUrl
        Site-->>Main: stream PDF
        Main->>FS: writeFile(renomeado)
        Main->>UI: download:progress({task, progress})
    end
    Main->>UI: download:complete(report)
    UI->>U: Exibe relatório final
```

## Principais Módulos

### Main Process

#### `src/main/index.ts`
Entry point do Electron. Cria a janela principal, configura auto-updater e trata eventos de ciclo de vida da aplicação.

#### `src/main/ipc-handlers.ts`
Define todos os handlers IPC. Cada handler:
1. Recebe parâmetros do renderer
2. Valida com Zod (quando aplicável)
3. Executa a operação
4. Retorno resultado ou erro

#### `src/main/scraper/calendar.ts`
Responsável pela API JSON do SIGPub usando Playwright apenas para obter cookies e o token CSRF. Funções principais:
- `openContext()` - Inicia o Chromium headless e lê o `calendar[_token]` da home
- `postCalendar()` - Faz o POST do dia (regular ou extra) com backoff em 429 e renovação de token
- `scrapeIntervalo(startDate, endDate, shouldCancel)` - Consulta dia a dia, incluindo as extras
- `closeBrowser()` - Encerra o navegador ao sair do app

Os dias do intervalo são calculados por `src/main/scraper/dates.ts`, testável sem Electron.

#### `src/main/downloader/index.ts`
Gerencia downloads com:
- Controle de concorrência via `p-limit`
- Retry com backoff exponencial
- Detecção de arquivos já existentes
- Cancelamento (aborta requisições em voo e falha a fila)
- Geração de nomes de arquivo conforme convenção
- Emissão de eventos de progresso

#### `src/main/downloader/file-namer.ts`
Implementa o sistema de tokens para nomenclatura de arquivos. Suporta placeholders como `{date}`, `{id}`, `{tipo}`, etc.

#### `src/main/downloader/retry.ts`
Utilitário de retry genérico com:
- Número configurável de tentativas
- Backoff exponencial
- Filtro de quais erros devem ser retryed
- Callbacks para notificação de tentativa

#### `src/main/config/store.ts`
Wrapper sobre `electron-store` com validação de schema para persistência de configurações.

#### `src/shared/types.ts`
Contratos compartilhados entre main, preload e renderer (`Config`, `DownloadProgress`,
`DownloadReport`, `NamingToken`, ...). Não contém código de runtime.

#### `src/main/logger.ts`
Configuração do `electron-log` com rotação de arquivos (máx 5MB por arquivo, 7 arquivos).

### Renderer Process

#### `src/renderer/src/App.tsx`
Componente raiz da aplicação. Gerencia o estado do formulário, orquestra o download e renderiza as abas de progresso e logs.

#### `src/renderer/src/hooks/useDownload.ts`
Hook que gerencia o ciclo de vida do download, assina eventos de progresso via IPC e expõe métodos `startDownload`, `cancelDownload`, etc.

#### `src/renderer/src/hooks/useConfig.ts`
Hook para carregar e atualizar configurações persistidas.

#### `src/renderer/src/components/`
- `ui/` - Componentes base (shadcn/ui): Button, Input, Card, Progress, etc.
- `forms/` - Formulários: DateRangePicker, FolderPicker, NamingConventionEditor
- `download/` - DownloadList, LogViewer

### Preload Script

#### `src/preload/index.ts`
Expõe a API `electronAPI` via `contextBridge.exposeInMainWorld`. Apenas métodos whitelistados são acessíveis do renderer.

## Padrões de Segurança

1. **Context Isolation**: Ativado - o renderer não pode acessar `require` ou módulos Node diretamente
2. **Node Integration**: Desativado no renderer
3. **Preload**: Apenas a API exposta é acessível via `window.electronAPI`
4. **Validação**: Todos os inputs do renderer são validados no main process com Zod antes de serem processados
5. **CSP**: Content Security Policy restritiva no `index.html`

## Adicionando Novos Tokens de Nomenclatura

1. Adicione o token à interface `NamingTokens` em `src/main/downloader/file-namer.ts`
2. Adicione o parsing no método `generateFileName`
3. Adicione a documentação em `getAvailableTokens()`
4. Atualize o `ARCHITECTURE.md` se necessário

## Adicionando Novos Canais IPC

1. Adicione o handler em `src/main/ipc-handlers.ts`
2. Adicione o método correspondente em `src/preload/index.ts`
3. Adicione a tipagem na interface `ElectronAPI` no preload
4. Use o método via `window.electronAPI` no renderer

## Testes

### Testes Unitários (Vitest)

Ficam ao lado do código (`src/**/*.test.ts`). Hoje cobrem nomes de arquivo, retry,
ordenação das extras, datas e validação de formulário.

```bash
pnpm test
```

O `typecheck` roda também o `tsconfig.test.json`.

### Testes E2E (Playwright)

Localizados em `tests/e2e/`. Testam a aplicação empacotada.

```bash
pnpm test:e2e
```

## Build e Empacotamento

### Desenvolvimento

```bash
# Iniciar em modo desenvolvimento (com HMR)
pnpm dev
```

### Produção

```bash
# Compilar todo o TypeScript + renderer (saída em dist/)
pnpm build

# Empacotar o app sem instalador (saída em release/win-unpacked)
pnpm pack:dir

# Gerar instalador Windows (NSIS) + portátil (saída em release/)
pnpm dist:win
```

> O electron-builder usa `release/` como saída. Nunca use `dist` como `output`:
> `dist/` contém os arquivos compilados e seria apagado antes do empacotamento.

### Variáveis de Ambiente para Build

| Variável | Descrição | Padrão |
|----------|-----------|--------|
| `CSC_IDENTITY_AUTO_DISCOVERY` | Assinatura de código Windows | `false` |
| `GH_TOKEN` | Token do GitHub para releases | - |

## Solução de Problemas Comuns

### O calendário não carrega
O scraper depende do endpoint `POST /materia/calendario` e do token CSRF. Se o site mudar o nome do token ou o formato do JSON, os logs mostram a resposta inesperada e o código precisa ser ajustado em `calendar.ts`. Em dias com 429, o backoff pode levar alguns minutos.

### Download falha com erro de rede
O sistema de retry tenta até 3 vezes com backoff exponencial. Se falhar persistentemente, verifique a conexão de internet.

### Arquivo já existe
O programa detecta arquivos existentes e os pula automaticamente, logando o evento.

### Auto-updater não funciona
Verifique se o `publish` está configurado no `package.json` com owner e repo corretos do GitHub.

## Contribuição

Consulte `CONTRIBUTING.md` para diretrizes de contribuição, convenções de commits e processo de revisão.