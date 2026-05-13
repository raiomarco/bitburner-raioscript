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

O **`bun run lint`** (Biome) aplica **`style/noRestrictedImports`** (lista branca: só `lib/`, `scripts/`, `@ns`, `@react`, `react`, `react-dom`) e **`correctness/noNodejsModules`** em `src/` e `tests/`.

### 4. Alvo de compilação (TypeScript ↔ motor real)

Os scripts compilados pelo `tsc` rodam no **mesmo Chromium/V8 embutidos no cliente Bitburner** (Electron), não num Node isolado para o código sincronizado via RFA.

**Fonte de verdade:** no [`bitburner-src`](https://github.com/bitburner-official/bitburner-src) branch **`stable`** (pacote **3.0.x**, arquivo [`stable/package.json`](https://github.com/bitburner-official/bitburner-src/blob/stable/package.json)), `devDependency` típico **`electron` `^41.4.0`**. O ciclo **Electron 41** traz **Chromium 146.x** e **V8 ~14.6** conforme stack listada na release [**v41.0.0**](https://github.com/electron/electron/releases/tag/v41.0.0).

Isso garante APIs modernas bem além do patamar **ES2022** que antes era usado por cautela excessiva — por exemplo os métodos de array **imutáveis** do ES2023 (`Array.prototype.toSorted`, `toReversed`, etc.) já existiam no próprio cliente.

Neste repo, o **`compilerOptions.target`** do TypeScript está em **ES2024** (motor real suporta com folga); o **`module`** continua **ES2022** porque nem toda revisão do `tsc` expõe um valor **`module`** correspondente ao ano do `target` — o formato de emit continua sendo ESM com `import`/`export` adequado ao jogo.

O objetivo é tipagem e emissão alinhadas a um EcmaScript recente sem supor um V8 antigo, mantendo sintaxe estável nos módulos.

**Se** no futuro você precisar suportar um build de jogo claramente mais antigo (fork, snapshot legado), aí sim vale baixar o `target` ou evitar builtins de ES2023+ até confirmar versão empacotada.

### 5. Sem globais de Node

Não use `process`, `Buffer`, `__dirname`, `require`, etc. O `tsconfig` usa `"types": []` para não puxar `@types/node` por engano.

### 6. Sem `localStorage`, `sessionStorage`, `fetch` para URLs externas

Prefira APIs expostas em `ns` e o modelo de rede do jogo.

### 7. Loops infinitos, encerramento de scripts e React no tail

O cliente Bitburner monitora scripts que **não devolvem controle ao motor** por muito tempo. O alerta *“unresponsive … Did you forget a ns.sleep”* costuma aparecer quando há **loop síncrono** ou quando o `main` fica **horas** num único `await` sem oportunidade de encerramento limpo.

**Netscript (qualquer script):**

- Em `while (true)` / `for (;;)`, **cada iteração** deve fazer `await ns.sleep(ms)` ou `await ns.asleep(ms)` com `ms` razoável.
- Evite um único `await` de **muito longa duração** no `main` só para “segurar” o processo vivo — prefira um **heartbeat** (ex. dezenas de segundos) se o script só existe para manter UI ou timers.

**Painel `controlCenter` (React em `ns.printRaw` / tail):**

- Não usar **`useLayoutEffect`** para disparar trabalho assíncrono que chama **`setState`** após `await` (preferir **`useEffect`**), para não empilhar layout síncrono + atualizações assíncronas no scheduler do jogo.
- Loops async iniciados em `useEffect` devem verificar **cancelamento entre awaits** (orquestrador, `pull`, etc.) para não acumular trabalho quando o script está a morrer.
- Coleta pesada de dados (`collect` + muitas APIs `ns`) não deve **reentrar em paralelo** sem proteção (mutex ou “skip se ocupado”).

Detalhe de implementação atual: `src/scripts/controlCenter.ts` + `src/lib/controlCenter/controlCenterApp.ts`.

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

O Biome aplica **`noRestrictedImports`** com padrões estilo gitignore (negações `!lib/**`, `!@ns`, etc.) em `src/` e `tests/`, e **`noNodejsModules`** no mesmo escopo. Em **`scripts/**` ambas as regras ficam desligadas no override do `biome.json`.
