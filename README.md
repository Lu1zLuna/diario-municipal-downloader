# Diário Municipal Downloader

[![CI](https://github.com/Lu1zLuna/diario-municipal-downloader/actions/workflows/ci.yml/badge.svg)](https://github.com/Lu1zLuna/diario-municipal-downloader/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/Lu1zLuna/diario-municipal-downloader)](https://github.com/Lu1zLuna/diario-municipal-downloader/releases)

Para facilitar o controle e armazenamentp das edições do Diário Oficial, criei um aplicativo desktop para Windows que baixa, em lote, as edições do **Diário Oficial de Maceió** dentro de um intervalo de datas e as armazena em um destino escolhido. O programa consulta a API JSON do calendário da plataforma SIGPub, inclui as **edições extraordinárias** do dia, renomeia os PDFs por uma convenção configurável e mostra progresso e relatório ao final.

## Funcionalidades

- ✅ Selecionar período de datas (inicial e final) via calendário visual
- ✅ Selecionar pasta de destino via diálogo nativo do Windows
- ✅ Consulta dia a dia pela API JSON do SIGPub, sem depender de seletores CSS
- ✅ Detecção de quais dias possuem edição publicada
- ✅ Download automático das edições extraordinárias (`_extraA`, `_extraB`...)
- ✅ Renomeação automática com convenção personalizável
- ✅ Download paralelo com controle de concorrência (3 por padrão)
- ✅ Retry automático com backoff exponencial
- ✅ Backoff e renovação de token CSRF quando o site responde 429
- ✅ Progresso em tempo real, logs e relatório final em abas
- ✅ Cancelamento que interrompe a consulta e os downloads em andamento
- ✅ Pular arquivos já existentes
- ✅ Instalador Windows (NSIS) e versão portátil
- ✅ Atualizações automáticas via GitHub Releases

> A edição **certificada** (PDF assinado) ainda não é baixada por esta versão — o programa sempre baixa a edição simples.

## Stack Tecnológica

| Camada | Tecnologia |
|--------|-----------|
| Framework Desktop | Electron 30 |
| Runtime | Node.js 20+ |
| Linguagem | TypeScript 5 |
| UI | React 18 + Vite 5 |
| Estilização | Tailwind CSS 3 + Radix UI (shadcn) |
| Automação de Navegador | Playwright 1.65 (só para obter cookies e CSRF) |
| Persistência | electron-store 8.2 |
| Concorrência | p-limit 3.1 |
| Validação | Zod 3 |
| Datas | date-fns 3 |
| Logs | electron-log 5 |
| Auto-atualização | electron-updater 6 |
| Testes | Vitest 2 |

## Instalação

### Baixar a versão mais recente

Acesse a [página de Releases](https://github.com/Lu1zLuna/diario-municipal-downloader/releases) e baixe um dos arquivos:

- `Diario-Municipal-Downloader-Setup-<versão>.exe` — instalador completo
- `Diario-Municipal-Downloader-Portable-<versão>.exe` — versão portátil, não precisa instalar

### Instalação

1. Baixe o instalador `.exe`
2. Execute como administrador (recomendado para criar os atalhos)
3. Siga o assistente de instalação
4. Abra o programa pelo menu Iniciar ou pela área de trabalho

## Como Usar

### 1. Configurar o período

Na janela principal, escolha a **data inicial** e a **data final**. O calendário permite navegar mês a mês e a data final não pode ser anterior à inicial.

### 2. Escolher a pasta de destino

Clique em **Selecionar Pasta** e escolha onde os PDFs serão salvos.

### 3. Ajustar a convenção de nomes (opcional)

O padrão reproduz o nome usado pelo site:

```
Diario Oficial 13_11_2026.pdf
Diario Oficial 13_11_2026_extraA.pdf   (segunda edição do dia)
```

Tokens disponíveis:

| Token | Descrição | Exemplo |
|-------|-----------|---------|
| `{day}` | Dia (DD) | `13` |
| `{month}` | Mês (MM) | `11` |
| `{year}` | Ano (YYYY) | `2026` |
| `{extra}` | Sufixo da edição extra do dia | `_extraA` |
| `{date}` | Data completa (YYYY-MM-DD) | `2026-11-13` |
| `{dateBr}` | Data brasileira (DD-MM-YYYY) | `13-11-2026` |
| `{id}` | ID da edição | `118748` |
| `{tipo}` | Tipo (SIMPLES/CERTIFICADA) | `SIMPLES` |
| `{parte}` | Parte da edição | `p1` |
| `{municipio}` | Município | `MACEIO` |
| `{sequencial}` | Número sequencial | `0001` |

A prévia abaixo do campo mostra o nome gerado em tempo real.

### 4. Iniciar o download

Clique em **Iniciar Download**. O programa:

1. Abre a home do SIGPub e obtém o token CSRF;
2. Consulta a API do calendário dia a dia (edição regular + extraordinárias);
3. Baixa os PDFs em paralelo (até 3 simultâneos);
4. Renomeia conforme a convenção;
5. Exibe progresso e logs no painel.

### 5. Acompanhar e cancelar

O botão **Downloads** no cabeçalho expande a janela e mostra as abas **Progresso**, **Logs** e **Relatório**. Durante a execução, **Cancelar** interrompe a consulta ao calendário e os downloads em andamento.

### 6. Relatório final

Ao concluir, o relatório mostra:

- total de edições encontradas;
- downloads com sucesso, falhas e arquivos pulados;
- tempo total decorrido;
- lista detalhada de cada arquivo.

## Desenvolvimento

### Pré-requisitos

- Node.js 20 ou superior
- pnpm 9 ou superior

### Instalar dependências

```bash
pnpm install
```

O `postinstall` baixa o Chromium usado pelo Playwright em ambiente de desenvolvimento.

### Desenvolvimento (modo watch)

```bash
pnpm dev
```

Isso inicia o processo principal do Electron (recompilando no change) e o servidor Vite do renderer com HMR.

### Testes

```bash
# Suíte unitária (Vitest): nomes, retry, extras, datas e validação
pnpm test

# Modo watch
pnpm test:watch
```

Os testes ficam ao lado do código (`src/**/*.test.ts`) e o `typecheck` cobre também o `tsconfig.test.json`.

### Lint e formatação

```bash
pnpm lint
pnpm lint:fix
pnpm format
pnpm format:check
pnpm typecheck
```

Para rodar tudo antes de enviar:

```bash
pnpm lint && pnpm typecheck && pnpm format:check && pnpm test && pnpm build
```

### Build para produção

```bash
# Compilar TypeScript e assets (dist/)
pnpm build

# Empacotar sem instalador (release/win-unpacked)
pnpm pack:dir

# Gerar instalador NSIS + portátil (release/)
pnpm dist:win
```

O `electron-builder` grava em `release/`; `dist/` é do compilador e não deve ser usado como saída do empacotamento. A geração do instalador Windows é feita no Windows ou no CI (`windows-latest`).

### Checks executados no CI

Todo push/PR em `main` ou `develop` roda:

| Job | O que faz |
| --- | --- |
| `quality` | `pnpm lint`, `pnpm typecheck`, `pnpm format:check` |
| `test` | `pnpm test` |
| `build` | `pnpm build` em Ubuntu e Windows |

### Release

Ao empurrar uma tag `v*`, o workflow `.github/workflows/release.yml` compila no Windows, gera o instalador e o portátil e publica a release com os anexos. Também é possível disparar manualmente pelo `workflow_dispatch`.

## Estrutura do Projeto

```
diario-municipal-downloader/
├── .github/
│   ├── workflows/          # CI e release
│   └── dependabot.yml
├── docs/                   # Documentação de desenvolvimento
├── resources/              # Ícones, licença e header do instalador
├── scripts/                # Scripts auxiliares (postinstall)
├── src/
│   ├── main/               # Processo principal (Node.js)
│   │   ├── index.ts        # Entry point do Electron
│   │   ├── ipc-handlers.ts # Handlers IPC
│   │   ├── logger.ts       # Log de arquivo
│   │   ├── config/         # Persistência (electron-store)
│   │   ├── scraper/        # API do calendário, datas e tipos
│   │   └── downloader/     # Download, retry, nomes e sufixos de extras
│   ├── preload/            # Bridge segura (contextBridge)
│   ├── shared/             # Contratos compartilhados
│   └── renderer/           # Interface React
│       └── src/
│           ├── components/ # Componentes de UI
│           ├── hooks/      # Hooks (config, download, IPC)
│           └── utils/      # Datas, validação e formatação
├── package.json
├── tsconfig*.json
├── vite.config.ts
├── vitest.config.ts
└── README.md
```

## Segurança

- **Context Isolation**: ativado — o renderer não tem acesso direto ao Node.js
- **Node Integration**: desativado no renderer
- **Preload Script**: apenas APIs expostas via `contextBridge`
- **Validação de input**: parâmetros validados com Zod no processo principal
- **CSP**: Content Security Policy restritiva no `index.html`

## Contribuindo

1. Faça um fork do repositório
2. Crie uma branch: `git checkout -b feature/sua-feature`
3. Commit suas mudanças: `git commit -m 'feat: adicionar nova funcionalidade'`
4. Push para a branch: `git push origin feature/sua-feature`
5. Abra um Pull Request

### Convenção de commits

Usamos [Conventional Commits](https://www.conventionalcommits.org/):

- `feat:` nova funcionalidade
- `fix:` correção de bug
- `docs:` documentação
- `style:` formatação
- `refactor:` refatoração de código
- `test:` adição de testes
- `chore:` tarefas de build, CI e dependências

## Licença

MIT License. Veja o arquivo [LICENSE](LICENSE) para mais detalhes.

## Suporte

Se encontrar problemas, abra uma [issue](https://github.com/Lu1zLuna/diario-municipal-downloader/issues) informando:

- versão do programa;
- versão do Windows;
- descrição do problema e passos para reproduzir;
- logs relevantes (aba **Logs**).

---

Desenvolvido com ❤️ para facilitar o acesso ao Diário Municipal.
