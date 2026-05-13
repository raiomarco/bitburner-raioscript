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

## Scripts úteis no jogo

- **`gameSnapshot.js`** (`src/scripts/gameSnapshot.ts`) — rodar **uma vez** (`run gameSnapshot.js`); imprime estado do save (player, skills, RAM home, TOR, cloud, hacknet singularity onde existir, hosts com root) para **copiar/colar** num chat com agente ou documentação.
- **`autoBatch.js`** (`src/scripts/autoBatch.ts`) — **uma execução**: prep + planejamento → sobe **`hub/hgwRunner.js`** (daemon HWGW); ver **`docs/autoBatch.md`**.
- **`controlCenter.js`** (`src/scripts/controlCenter.ts`) — painel no tail; botões por defeito; **`--no-interactive`** / **`controlCli.js`**; ver **`--help`**.
- **`dnetAuto.js`** — onda de autenticação darknet (dica + `dnet_wordlist.txt` + estado `dnet_auto_state.json`); **`goIpvAuto.js`** — IPvGO (`ns.go`); **`bladeAuto.js`**, **`gangAuto.js`**, **`corpAuto.js`**, **`sleeveAuto.js`** — um passo por exec quando a API existir; chips no painel (`pserv`, `dnet#`, `go`, …).

## Code standards

TypeScript **strict** (`tsconfig.json`). **Exports nomeados.** Imports **absolutos** a partir da raiz virtual `src/` (`lib/...`, `scripts/...`), **sem** `./`/`../` e **sem** extensão de arquivo. Tipos de Netscript: `import type { NS } from "@ns"`.

## Bitburner runtime constraints

Sem bundling no código do jogo; sem dependências npm importadas em `src/`; **`tsconfig`: `target` ES2024**, **`module` ES2022** — alinhados ao Electron/Chromium oficial do Bitburner 3.0.x (detalhe em `[docs/bitburner-runtime-constraints.md](docs/bitburner-runtime-constraints.md)`); sem globais típicas de Node; sem storage/`fetch` externos para URLs. Quebras 3.0.0 (cloud, throw em hosts não-hackeáveis, boolean em crackers, enums exatos) estão resumidas em `[docs/bitburner-runtime-constraints.md](docs/bitburner-runtime-constraints.md)`.

**Anti-travamento (loops / `controlCenter`):** todo loop infinito precisa de **`await ns.sleep` / `ns.asleep`** frequente; evitar **um único `await` de horas** no `main`; com React no tail, trabalho async que faz **`setState`** → preferir **`useEffect`** (não **`useLayoutEffect`**), cancelamento **entre** awaits em loops do painel e evitar **coleta reentrante**. Checklist na regra **`.cursor/rules/bitburner-runtime.mdc`** e no doc **§7** de `[docs/bitburner-runtime-constraints.md](docs/bitburner-runtime-constraints.md)`.

## Referência upstream (motor do jogo)

Para **semântica fina da API Netscript** (quando volta `Infinity`, validações de RAM cloud, comportamento diferente entre doc e código), usar o código TypeScript oficial em **`bitburner-official/bitburner-src`** como fonte sobre o markdown gerado. Detalhe: **`[docs/bitburner-upstream-sources.md](docs/bitburner-upstream-sources.md)`**. Skill Cursor (projeto): **`.cursor/skills/bitburner-upstream-sources/SKILL.md`** (índice em **`.cursor/skills/README.md`**). Regra opcional: **`.cursor/rules/bitburner-upstream-sources.mdc`**.

## Legacy policy

Migração e auditoria de APIs: `[docs/legacy-migration.md](docs/legacy-migration.md)`.

## What not to do

- Não bundlar `src/` para um único arquivo de jogo.
- Não importar pacotes npm nem `node:`* em `src/` ou `tests/` (scripts em `scripts/` usam Bun com exceções de lint).
- Não editar `dist/` ou tratar `NetscriptDefinitions.d.ts` como fonte versionada (está no `.gitignore`).
- Não mockar `ns` em testes; extraia lógica pura.

## Programmatic checks before finishing

`bun run validate` deve passar após existir `NetscriptDefinitions.d.ts` (via `bun install`, `setup:types` ou filesync conectado ao jogo).