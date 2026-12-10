# Diário Municipal Downloader

Aplicação desktop para Windows que baixa edições do Diário Municipal (Maceió e outros municípios que usam a plataforma SIGPub) em um intervalo de datas, com renomeação automática segundo convenção personalizável.

## Screenshots

---

## Funcionalidades

- ✅ Selecionar período de datas (inicial e final) via calendário visual
- ✅ Selecionar pasta de destino via diálogo nativo do Windows
- ✅ Navegação automática pelo calendário do site (mês a mês)
- ✅ Detecção de quais dias possuem edição publicada
- ✅ Download de edição simples e/ou certificada
- ✅ Renomeação automática com convenção personalizável
- ✅ Download paralelo com controle de concorrência
- ✅ Retry automático com backoff exponencial
- ✅ Progresso em tempo real e logs detalhados
- ✅ Relatório final com sucessos, falhas e arquivos pulados
- ✅ Pular arquivos já existentes
- ✅ Atualizações automáticas via GitHub Releases
- ✅ Instalador Windows (.exe) e versão portátil

## Stack Tecnológica

| Camada | Tecnologia | Versão |
|--------|-----------|--------|
| Framework Desktop | Electron | 30.x LTS |
| Runtime | Node.js | 20.x LTS |
| Linguagem | TypeScript | 5.x |
| UI | React | 18.x |
| Build Tool | Vite | 5.x |
| Estilização | Tailwind CSS | 3.x |
| Componentes UI | Radix UI / shadcn-ui | Latest |
| Automação de Navegador | Playwright | 1.48+ |
| Estado Global | Zustand | 4.x |
| Formulários | React Hook Form | 7.x |
| Validação | Zod | 3.x |
| Datas | date-fns | 3.x |
| HTTP Client | Axios | 1.x |
| Persistência | electron-store | 10.x |
| Logging | electron-log | 5.x |
| Auto-atualização | electron-updater | 6.x |

## Instalação

### Baixar a versão mais recente

Acesse a [Página de Releases](https://github.com/Lu1zLuna/diario-municipal-downloader/releases) e baixe:
- `Diário Municipal Downloader Setup x64.exe` - Instalador completo
- `Diário Municipal Downloader Portable x64.zip` - Versão portátil (não requer instalação)

### Instalação

1. Baixe o instalador `.exe`
2. Execute como administrador (recomendado para criar atalhos)
3. Siga o assistente de instalação
4. Execute o programa pelo menu Iniciar ou área de trabalho

## Como Usar

### 1. Configurar o Período

No painel esquerdo, selecione:
- **Data Inicial**: Primeiro dia do período
- **Data Final**: Último dia do período

O calendário permite navegar mês a mês. A data final não pode ser anterior à inicial.

### 2. Escolher a Pasta de Destino

Clique em "Selecionar Pasta" e escolha onde os PDFs serão salvos. Você pode usar a pasta padrão ou criar uma nova.

### 3. Configurar os Tipos de Download

Marque as opções desejadas:
- **Edição Simples**: PDF padrão do diário oficial
- **Versão Certificada**: PDF assinado digitalmente (requer software de leitura)

### 4. Configurar a Convenção de Nomes

Os arquivos são renomeados automaticamente com o mesmo padrão que o site usa. Exemplo padrão:
```
Diario Oficial 13_11_2026.pdf
Diario Oficial 13_11_2026_extraA.pdf   (segunda edição do mesmo dia)
```

Tokens disponíveis:
| Token | Descrição | Exemplo |
|-------|-----------|---------|
| `{day}` | Dia (DD) | `13` |
| `{month}` | Mês (MM) | `11` |
| `{year}` | Ano | `2026` |
| `{extra}` | Sufixo da edição extra do dia | `_extraA` |
| `{date}` | Data completa (YYYY-MM-DD) | `2026-11-13` |
| `{dateBr}` | Data brasileira (DD-MM-YYYY) | `13-11-2026` |
| `{id}` | ID da edição | `118748` |
| `{tipo}` | Tipo (SIMPLES/CERTIFICADA) | `SIMPLES` |
| `{parte}` | Parte da edição | `p1` |
| `{municipio}` | Município | `MACEIO` |
| `{sequencial}` | Número sequencial | `0001` |

### 5. Iniciar o Download

Clique em **Iniciar Download**. O programa:
1. Navega pelo calendário do site mês a mês
2. Identifica quais dias possuem edição
3. Baixa os PDFs em paralelo (até 3 simultâneos)
4. Renomeia conforme a convenção
5. Exibe progresso em tempo real

### 6. Acompanhar o Progresso

Na aba "Progresso", você vê:
- Lista de arquivos com status (aguardando, baixando, concluído, falhou, pulado)
- Barra de progresso individual
- Velocidade de download

Na aba "Logs", você vê mensagens detalhadas de cada operação.

### 7. Relatório Final

Ao concluir, aparece um relatório com:
- Total de edições encontradas
- Downloads com sucesso, falhas e pulados
- Tempo total decorrido
- Lista detalhada de cada arquivo

## Desenvolvimento

### Pré-requisitos

- Node.js 20.x ou superior
- pnpm 9.x ou superior

### Instalar dependências

```bash
pnpm install
```

### Desenvolvimento (modo watch)

```bash
pnpm dev
```

Isso inicia:
- O processo principal do Electron (recompila no change)
- O servidor Vite para o renderer (HMR)

### Build para produção

```bash
# Compilar TypeScript e gerar assets (dist/)
pnpm build

# Empacotar o app sem instalador (release/win-unpacked)
pnpm pack:dir

# Gerar instalador Windows (.exe) + portátil
pnpm dist:win
```

### Testes

```bash
# Testes unitários (Vitest)
pnpm test

# Testes E2E (Playwright)
pnpm test:e2e
```

### Lint e Formatação

```bash
# Lint
pnpm lint

# Corrigir automaticamente
pnpm lint:fix

# Formatar código
pnpm format

# Verificar formatação (usado no CI)
pnpm format:check

# TypeScript check
pnpm typecheck
```

### Checks executados no CI

Todo push/PR em `main` ou `develop` roda:

| Job | O que faz |
| --- | --- |
| `quality` | `pnpm lint`, `pnpm typecheck`, `pnpm format:check` |
| `test` | `pnpm test` |
| `build` | `pnpm build` em Ubuntu e Windows |

Para rodar tudo localmente antes de enviar:

```bash
pnpm lint && pnpm typecheck && pnpm format:check && pnpm test && pnpm build
```

## Estrutura do Projeto

```
diario-municipal-downloader/
├── .github/
│   ├── workflows/          # CI/CD (GitHub Actions)
│   └── dependabot.yml
├── docs/                   # Documentação
├── resources/              # Ícones, licença, header do instalador
├── scripts/                # Scripts auxiliares (postinstall)
├── src/
│   ├── main/               # Processo principal (Node.js)
│   │   ├── index.ts        # Entry point Electron
│   │   ├── logger.ts       # Log de arquivo
│   │   ├── config/store.ts # Configurações persistidas
│   │   ├── scraper/        # Scraping do site
│   │   ├── downloader/     # Download + renomeação
│   │   └── ipc-handlers.ts # Comunicação IPC
│   ├── preload/            # Bridge segura (contextBridge)
│   ├── shared/             # Tipos compartilhados entre processos
│   └── renderer/           # Interface (React + Vite)
│       ├── src/
│       │   ├── components/ # UI components
│       │   ├── hooks/      # Custom hooks
│       │   ├── store/      # Zustand state
│       │   ├── types/      # Reexporta tipos compartilhados
│       │   └── utils/      # Utilitários
├── package.json
├── tsconfig*.json
├── vite.config.ts
├── tailwind.config.ts
└── README.md
```

## Segurança

- **Context Isolation**: Ativado - o renderer não tem acesso direto ao Node.js
- **Node Integration**: Desativado no renderer
- **Preload Script**: Apenas APIs expostas via `contextBridge`
- **Validação de Input**: Todos os parâmetros validados com Zod no main process
- **CSP**: Content Security Policy restritiva no index.html

## Contribuindo

1. Faça um fork do repositório
2. Crie uma branch: `git checkout -b feature/sua-feature`
3. Commit suas mudanças: `git commit -m 'feat: adicionar nova funcionalidade'`
4. Push para a branch: `git push origin feature/sua-feature`
5. Abra um Pull Request

### Convenção de Commits

Usamos [Conventional Commits](https://www.conventionalcommits.org/):

- `feat:` nova funcionalidade
- `fix:` correção de bug
- `docs:` documentação
- `style:` formatação, ponto e vírgula, etc.
- `refactor:` refatoração de código
- `test:` adição de testes
- `chore:` tarefas de build, CI, dependências

## Licença

MIT License. Veja o arquivo [LICENSE](LICENSE) para mais detalhes.

## Suporte

Se encontrar problemas, abra uma [issue](https://github.com/Lu1zLuna/diario-municipal-downloader/issues) no GitHub relatando:
- Versão do programa
- Versão do Windows
- Descrição do problema
- Passos para reproduzir
- Logs relevantes (disponíveis na aba Logs)

---

Desenvolvido com ❤️ para facilitar o acesso ao Diário Municipal.