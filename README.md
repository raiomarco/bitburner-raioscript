# bitburner-raioscript

Repositório de **scripts TypeScript** para [Bitburner](https://store.steampowered.com/app/1814160/Bitburner/) 3.x. O código compila para ES modules em `dist/` e sincroniza com o jogo pela **Remote File API** (WebSocket). Isto **não** é um app Node: o que roda no jogo é o V8/Chromium embutido.

## Setup

1. Clone o repositório e instale dependências:

```bash
bun install
```

O `postinstall` executa `setup:types`: se `NetscriptDefinitions.d.ts` ainda não existir, baixa o arquivo do branch `stable` do repositório oficial (`bitburner-src`), sem sobrescrever uma cópia já presente (por exemplo a gerada pelo filesync).

2. Opcional — alinhar tipos à build exata do jogo: com o Bitburner aberto e a Remote API ligada, `bitburner-filesync` pode atualizar `NetscriptDefinitions.d.ts` (veja `filesync.json`).

## Conectar ao jogo

No Bitburner: **Options → Remote API →** habilite e use a **mesma porta** que em [`filesync.json`](filesync.json) (padrão `12525`). No editor, use `bun run sync` ou `bun run dev`.

## Workflow diário

```bash
bun run dev
```

Sobe três processos: `tsc --watch`, `bitburner-filesync` e um assistente que **achata** `dist/scripts/*.js` para `dist/*.js` após cada compilação, para manter caminhos como `run autoHack.js` e `lib/listServers.js` iguais ao save no `home`.

Para build pontual:

```bash
bun run build
```

## Estrutura

- [`src/lib/`](src/lib/) — helpers (imports no jogo: `lib/...`)
- [`src/scripts/`](src/scripts/) — entrypoints com `main(ns)` (saída achatada para a raiz de `dist/`)
- [`src/types/`](src/types/) — tipos extras do projeto (vazio por enquanto)
- [`tests/`](tests/) — testes `bun:test`
- [`docs/`](docs/) — restrições do runtime e notas de migração
- [`scripts/`](scripts/) — utilitários de repo (`setup:types`, `check-imports`, `sync-dist-layout`)

Convencões e footguns: [`AGENTS.md`](AGENTS.md), [`docs/bitburner-runtime-constraints.md`](docs/bitburner-runtime-constraints.md), [`docs/legacy-migration.md`](docs/legacy-migration.md).

## Scripts npm/bun

| Comando | Função |
|--------|--------|
| `bun run dev` | `tsc --watch` + filesync + achatamento contínuo de `dist/` |
| `bun run build` | `tsc` + achatamento de `dist/scripts/` → raiz de `dist/` |
| `bun run sync` | só filesync |
| `bun run typecheck` | `tsc --noEmit` |
| `bun run lint` / `fix` | Biome |
| `bun run check:imports` | valida imports em `src/` (sem `./`, pacotes npm, etc.) |
| `bun run test` | `bun test` (`--pass-with-no-tests` se não houver arquivos de teste) |
| `bun run setup:types` | baixa tipos do `stable` se o arquivo não existir |
| `bun run setup:types:force` | força novo download dos tipos |
| `bun run validate` | typecheck + lint + check:imports + test |

`dev` usa **concurrently** para paralelismo **multiplataforma** (evita `&` no shell).

## Legacy

Arquivos com `// LEGACY:` em [`src/scripts/`](src/scripts/) foram migrados em massa de JS; refino e testes adicionais ficam para depois.

## Tipos (Netscript)

- Arquivo na raiz, listado no `.gitignore`.
- `bun install` tenta obter uma cópia inicial; o jogo/filesync pode substituir pela versão exata.
- `bun run setup:types:force` após releases grandes do Bitburner.

## CLAUDE.md

No macOS/Linux, [`CLAUDE.md`](CLAUDE.md) é symlink para [`AGENTS.md`](AGENTS.md). No Windows, se symlink falhar, copie o conteúdo de `AGENTS.md` manualmente.
