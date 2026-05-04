# AGENTS.md — bitburner-raioscript

## Project overview

Repositório de **scripts TypeScript para Bitburner 3.x**. O código compilado em `dist/` é sincronizado ao jogo via **Remote File API** (`bitburner-filesync`). Isto **não** é uma aplicação Node: evite APIs e pacotes de Node no código sob `src/`. Vários arquivos em `src/scripts/` foram **migrados de JS** (marcados `// LEGACY:`) e devem mudar só o mínimo necessário.

## Build and test commands

- `bun install` — dependências e `postinstall` (`setup:types` se `NetscriptDefinitions.d.ts` ausente).
- `bun run dev` — `tsc --watch`, `bitburner-filesync` e watcher de `sync-dist-layout` (achata `dist/scripts/` → raiz de `dist/`) em paralelo (`concurrently`).
- `bun run build` — `tsc` e `sync-dist-layout` uma vez.
- `bun run build:watch` — só `tsc --watch`.
- `bun run sync` — só filesync.
- `bun run typecheck` / `bun run typecheck:watch`.
- `bun run lint` / `bun run fix` — Biome.
- `bun run check:imports` — valida imports permitidos em `src/`.
- `bun run test` / `bun run test:watch` — `bun test` com `--pass-with-no-tests` quando ainda não há arquivos `*.test.ts`.
- `bun run setup:types` / `bun run setup:types:force` — baixa tipos do branch `stable` do fonte oficial.
- `bun run validate` — typecheck + lint + check:imports + test.

## Code standards

TypeScript **strict** (`tsconfig.json`). **Exports nomeados.** Imports **absolutos** a partir da raiz virtual `src/` (`lib/...`, `scripts/...`), **sem** `./`/`../` e **sem** extensão de arquivo. Tipos de Netscript: `import type { NS } from "@ns"`.

## Bitburner runtime constraints

Sem bundling no código do jogo; sem dependências npm importadas em `src/`; alvo ES2022; sem globais típicas de Node; sem storage/`fetch` externos para URLs. Quebras 3.0.0 (cloud, throw em hosts não-hackeáveis, boolean em crackers, enums exatos) estão resumidas em [`docs/bitburner-runtime-constraints.md`](docs/bitburner-runtime-constraints.md).

## Legacy policy

Migração e auditoria de APIs: [`docs/legacy-migration.md`](docs/legacy-migration.md).

## What not to do

- Não bundlar `src/` para um único arquivo de jogo.
- Não importar pacotes npm nem `node:*` em `src/` ou `tests/` (scripts em `scripts/` usam Bun com exceções de lint).
- Não editar `dist/` ou tratar `NetscriptDefinitions.d.ts` como fonte versionada (está no `.gitignore`).
- Não mockar `ns` em testes; extraia lógica pura.

## Programmatic checks before finishing

`bun run validate` deve passar após existir `NetscriptDefinitions.d.ts` (via `bun install`, `setup:types` ou filesync conectado ao jogo).
