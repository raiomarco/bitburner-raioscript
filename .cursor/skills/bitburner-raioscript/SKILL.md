---
name: bitburner-raioscript
description: >-
  Repositório de scripts TypeScript para Bitburner 3.x (runtime do jogo, não Node): imports permitidos,
  comandos de validação, sync dist, e quando cruzar com a skill bitburner-upstream-sources. Usar ao editar
  src/, tests/, ou ao explicar toolchain do projeto.
metadata:
  origin: local
  doc: AGENTS.md
---

# bitburner-raioscript — contexto do projeto

## Quando usar

- Qualquer alteração sob `src/` ou política de imports / lint / `validate`.
- Dúvida se algo “pode ir para o jogo” vs só tooling em `scripts/`.

## Runtime do código do jogo (`src/`)

- Sem `node:`, sem pacotes npm importados no código que sincroniza ao jogo (`lib/...`, `scripts/...`, `@ns`, `react` / `react-dom` como globais do jogo onde aplicável).
- Imports **absolutos** a partir da raiz virtual de `src/` (`lib/foo`, `scripts/bar`), **sem** `./` nem `../`.
- Conferir também **`docs/bitburner-runtime-constraints.md`**.

### Anti-travamento (Netscript + `controlCenter`)

- Loops infinitos: **`await ns.sleep` / `asleep` em toda iteração**; **não** prender o `main` num único sleep de horas — o jogo precisa de yield para matar o script e evitar *unresponsive*.
- React no tail: trabalho async → **`setState`** usar **`useEffect`**, não **`useLayoutEffect`**; loops com flag de **cancelamento entre awaits**; evitar **reentrância** em `pull`/coleta pesada.
- Regra espelhada em **`.cursor/rules/bitburner-runtime.mdc`** (sempre aplicada) e footgun **§7** em **`docs/bitburner-runtime-constraints.md`**.

## Ferramentas

- **Lint + format:** Biome (`bun run lint` / `fix`). Em `src/` e `tests/`: **`noNodejsModules`** e **`style/noRestrictedImports`** (lista branca de specifiers para o código que vai ao jogo). **`scripts/**`** tem override que desliga essas regras.
- **Tipo:** `bun run typecheck`.
- **Tudo:** `bun run validate` (typecheck + lint + test).

## Semântica da API Bitburner

- Preferir a skill **`bitburner-upstream-sources`** e o MCP GitHub em `bitburner-official/bitburner-src` (ver `AGENTS.md`).

## Skills genéricas opcionais (catálogo skills.sh)

Não há pacote “Bitburner” no índice público; para **Bun**, **Biome** ou **TypeScript** genérico: `npx skills find <tema>` em [skills.sh](https://skills.sh/). Exemplos úteis para este stack: `bun.sh/bun`, `biomejs/biome` (ex. skill `biome-developer`).

## Oxlint vs Biome (decisão do repo)

- **Manter Biome por padrão neste repo:** um único tool para format + lint, já configurado, **`noNodejsModules`** e **`noRestrictedImports`** alinhados ao runtime.
- **Oxlint** acelera lint em monorepos muito grandes, mas **não substitui formatador**; a lista branca de imports já está no Biome.
- Integrar a mesma política só com Oxlint costuma empurrar para **ESLint-compat** ou plugins — mais peças, pouco ganho aqui.
