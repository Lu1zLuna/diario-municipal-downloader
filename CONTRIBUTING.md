# Contribuindo

Obrigado pelo interesse em contribuir com o **Diário Oficial Maceió Downloader**! Este documento descreve como você pode ajudar.

## Código de Conduta

Ao participar deste projeto, você concorda em respeitar todos os contribuidores e manter um ambiente acolhedor e respeitoso.

## Como Contribuir

### 1. Relatar Problemas (Issues)

Antes de abrir uma issue, verifique se já existe uma semelhante. Ao relatar um bug, inclua:

- Versão do programa
- Versão do Windows
- Descrição clara do problema
- Passos para reproduzir
- Comportamento esperado vs. observado
- Logs relevantes (aba Logs do programa)
- Screenshots, se aplicável

### 2. Propor Melhorias

Sugestões de novas funcionalidades são bem-vindas. Abra uma issue descrevendo:

- O problema que a funcionalidade resolve
- Como ela deve funcionar
- Exemplos de uso
- Possíveis alternativas consideradas

### 3. Enviar Pull Requests

1. **Fork** o repositório
2. Crie uma branch a partir de `develop`:
   ```bash
   git checkout -b feature/sua-feature
   ```
3. Implemente suas mudanças
4. Adicione ou atualize testes, se aplicável
5. Atualize a documentação, se necessário
6. Commit usando [Conventional Commits](https://www.conventionalcommits.org/):
   ```bash
   git commit -m "feat: adicionar suporte a download paralelo"
   ```
7. Push para sua branch:
   ```bash
   git push origin feature/sua-feature
   ```
8. Abra um Pull Request para a branch `develop`

## Padrões de Código

### TypeScript

- Use tipagem estática em todos os arquivos
- Evite `any` sempre que possível
- Use interfaces para objetos e tipos para uniões
- Exporte tipos de `@shared/*` quando compartilhados entre main e renderer

### React

- Componentes funcionais com hooks
- Use `useCallback` e `useMemo` para otimização quando necessário
- Props tipadas com interfaces TypeScript
- Use `cn()` do `utils/cn.ts` para combinação de classes Tailwind

### CSS/Tailwind

- Use classes utilitárias do Tailwind
- Crie componentes shadcn/ui quando necessário
- Mantenha consistência com o design system definido em `globals.css`

### Commits

Use o formato: `<tipo>(<escopo>): <descrição>`

Tipos válidos:
- `feat`: nova funcionalidade
- `fix`: correção de bug
- `docs`: alterações na documentação
- `style`: formatação, ponto e vírgula, etc. (sem mudança de código)
- `refactor`: refatoração de código de produção
- `test`: adição ou correção de testes
- `chore`: tarefas de build, CI, dependências

Exemplos:
```
feat(scraper): adicionar detecção de partes múltiplas
fix(downloader): corrigir retry em erros 503
docs(readme): atualizar instruções de instalação
chore(deps): atualizar electron para v30
```

## Estrutura de Pastas para Contribuição

| Pasta | O que adicionar/modificar |
|-------|--------------------------|
| `src/main/scraper/` | Lógica de navegação e extração do site |
| `src/main/downloader/` | Lógica de download, retry, renomeação |
| `src/renderer/src/components/` | Componentes da interface |
| `src/renderer/src/hooks/` | Hooks customizados |
| `src/renderer/src/store/` | Estado global Zustand |
| `docs/` | Documentação do usuário e desenvolvedor |
| `.github/workflows/` | CI/CD |

## Testes

Antes de enviar um PR, execute:

```bash
# TypeScript check
pnpm typecheck

# Lint
pnpm lint

# Testes unitários
pnpm test

# Formatação
pnpm format --check
```

## Revisão de Código

Todos os PRs devem ser revisados por pelo menos um mantenedor antes do merge. Críticas construtivas são bem-vindas.

## Liberações (Releases)

As versões seguem [SemVer](https://semver.org/). Releases são criadas automaticamente quando uma tag é pushada para `main`.

## Perguntas?

Abra uma issue com a label `question` ou entre em contato através das issues do repositório.