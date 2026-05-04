# Restrições do runtime Bitburner

Este repositório gera scripts que rodam no **V8/Chromium embutido no Bitburner**, não no Node.js. O sync com o jogo usa a **Remote File API** via `bitburner-filesync`: cada arquivo em `dist/` vira um arquivo correspondente no sistema de arquivos do jogo.

## Footguns (quebram no jogo)

### 1. Sem bundling

Cada `*.ts` em `src/` deve compilar para um `*.js` espelhado em `dist/`. Sem Vite/Webpack/esbuild/`bun build` para o código do jogo.

**Válido:** `tsc` com `rootDir`/`outDir` 1:1.  
**Inválido:** um único bundle `bundle.js` substituindo o grafo de entrypoints.

### 2. Sem dependências npm no código sincronizado

O runtime do jogo não resolve `node_modules`. Imports em `src/` devem ser apenas:

- Caminhos absolutos a partir da raiz de `src/`: `import { x } from "lib/foo"`;
- Tipos: `import type { NS } from "@ns"`;
- React (quando usado nos APIs do jogo): globais + tipos via `@react` / pacotes de tipo permitidos só no typecheck.

**Válido:** `import { listServers } from "lib/listServers"`.  
**Inválido:** `import lodash from "lodash"`.

### 3. Imports absolutos sem extensão

**Válido:** `from "lib/listServers"`.  
**Inválido:** `from "./lib/listServers"`, `from "../lib/x"`, `from "lib/x.ts"`.

O projeto roda `bun run check:imports` no `validate` para pegar `./` e `../`. O Biome inclui `noNodejsModules` em `src/` e `tests/`.

### 4. Alvo ES2022

Configurado no `tsconfig.json` para espelhar o engine do jogo.

### 5. Sem globais de Node

Não use `process`, `Buffer`, `__dirname`, `require`, etc. O `tsconfig` usa `"types": []` para não puxar `@types/node` por engano.

### 6. Sem `localStorage`, `sessionStorage`, `fetch` para URLs externas

Prefira APIs expostas em `ns` e o modelo de rede do jogo.

## Break 3.0.0 (resumo)

- Cracker/nuke **retornam boolean** em vez de lançar quando faltam exes/portas.
- Várias APIs de servidor passam a **lançar** se o host for não-hackeável (ex.: hacknet). Filtrar hosts antes de `getServerMaxMoney`, `getServerNumPortsRequired`, etc., ou centralizar isso em `lib/listServers` conforme documentado na migração.
- Funções de servidor comprado estão em **`ns.cloud.*`**.
- **Fuzzy matching** removido para enums (Crime, Bladeburner, etc.): usar `ns.enums` ou strings exatas.

Detalhes: [legacy-migration.md](./legacy-migration.md) e `APIBreakInfo` do jogo.

## Remote File API (alto nível)

1. O jogo expõe um servidor WebSocket na porta configurada (p.ex. `12525`).
2. `bitburner-filesync` observa `dist/` e envia/recebe arquivos.
3. `tsc` emite `dist/scripts/*.js` e `dist/lib/*.js`.
4. `scripts/sync-dist-layout.ts` copia `dist/scripts/*.js` para `dist/` e remove `dist/scripts/`, preservando `exec("autoHack.js")` e `lib/listServers.js` no layout do RFA. Em `bun run dev`, o mesmo passo roda em loop leve (watch).

## Tipos (`NetscriptDefinitions.d.ts`)

- Arquivo na raiz, **gitignored**.
- `bun install` roda `setup:types`, que baixa do `stable` do `bitburner-src` se o arquivo ainda não existir (não sobrescreve se já houver — ex.: gerado pelo filesync).
- `bun run setup:types:force` força novo download.

## Debug (Steam / Electron)

Para inspecionar a janela do jogo, use a flag de depuração remota do Chromium, por exemplo:

`--remote-debugging-port=9222`

depois conecte com DevTools/Chrome em `localhost:9222` (o caminho exato depende do launcher/Steam).

## Padrões recomendados

- Extrair **lógica pura** para `lib/` e cobrir com `bun:test`. **Não** mockar `ns` nos testes.
- Evitar polling apertado; preferir `ns.asleep` / `sleep` coerente com o jogo.

## Biome vs imports restritos

O Biome 2.x não expõe `noRestrictedImports` estável como no ESLint; **`check:imports`** complementa com validação de prefixos permitidos e bloqueio de relativos.
