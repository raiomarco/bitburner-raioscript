# Migração legacy (JS → TS) — Bitburner 3.0.0

Data da migração em massa: **2026-05-04**. Princípio: **minimal-touch** (conversão sintática + breaks documentados + tipos óbvios).

## Arquivos migrados

| Origem (legacy) | Destino |
|-----------------|---------|
| `legacy-import/lib/listServers.js` | `src/lib/listServers.ts` |
| `legacy-import/autoHack.js` | `src/scripts/autoHack.ts` |
| `legacy-import/autoMix.js` | `src/scripts/autoMix.ts` |
| `legacy-import/autoShare.js` | `src/scripts/autoShare.ts` |
| `legacy-import/autoUnlock.js` | `src/scripts/autoUnlock.ts` |
| `legacy-import/basicHack.js` | `src/scripts/basicHack.ts` |
| `legacy-import/checkKarma.js` | `src/scripts/checkKarma.ts` |
| `legacy-import/deploy.js` | `src/scripts/deploy.ts` |
| `legacy-import/findServer.js` | `src/scripts/findServer.ts` |
| `legacy-import/openedServers.js` | `src/scripts/openedServers.ts` |
| `legacy-import/purchaseServers.js` | `src/scripts/purchaseServers.ts` |
| `legacy-import/share.js` | `src/scripts/share.ts` |
| `legacy-import/startup.js` | `src/scripts/startup.ts` |
| `legacy-import/template.js` | `src/scripts/template.ts` |
| `legacy-import/upgradeServers.js` | `src/scripts/upgradeServers.ts` |

Nomes de arquivos de saída em `dist/` permanecem alinhados aos scripts referenciados no jogo (`*.js`), com **achatamento** pós-`tsc` (`scripts/sync-dist-layout.ts`): entradas em `src/scripts/` compilam para `dist/scripts/` e são copiadas para a raiz de `dist/`; `src/lib/` continua em `dist/lib/`.

## Auditoria: APIs principais × breaks

Legenda: **B1** = cloud (`ns.cloud.*`), **B2** = crackers/nuke retornam boolean, **B3** = throw em hosts não-hackeáveis nas APIs listadas no `APIBreakInfo`, **B4** = fuzzy matching removido.

| Arquivo | APIs `ns.*` (principais) | Breaks aplicáveis | O que foi feito |
|---------|--------------------------|-------------------|-----------------|
| `listServers.ts` | `scan` | **B3** indireto | DFS continua percorrendo a árvore; **não** adiciona à lista hosts `home`, `hacknet-server-*`, `hacknet-node-*` para evitar chamadas subsequentes que lançam. |
| `autoHack.ts` | `flags`, `hasRootAccess`, `getServerMaxMoney`, `getServerRequiredHackingLevel`, `getHackingLevel`, `getServerMaxRam`, `scriptKill`, `exec`, `tprint` | **B3** | Passa a usar `listServers` com filtro B3 + import `lib/listServers`; imports `./lib` → `lib/listServers`. |
| `autoMix.ts` | idem + `exec` extra | **B3** | Idem. |
| `autoShare.ts` | idem | **B3** | Idem. |
| `autoUnlock.ts` | `fileExists`, `hasRootAccess`, `getServerNumPortsRequired`, `brutessh`, `ftpcrack`, `relaysmtp`, `httpworm`, `sqlinject`, `nuke`, `tprint`, `flags` | **B2**, **B3** | Removida duplicação do scan; usa `listServers` filtrado (**B3**). **B2:** sem `try/catch` no legacy — nenhuma alteração forçada (retorno boolean não muda fluxo atual). |
| `basicHack.ts` | `flags`, `getServerSecurityLevel`, `getServerMinSecurityLevel`, `weaken`, `getServerMoneyAvailable`, `getServerMaxMoney`, `grow`, `hack` | **B3** | Host vem de argumento; **não** refatorado; alvo inválido pode lançar. |
| `checkKarma.ts` | `flags`, `heart.break`, `tprint` | *(fora dos 4 breaks)* | Sem mudança de API; tipagem via `NetscriptDefinitions.d.ts`. |
| `deploy.ts` | `flags`, `serverExists`, `ls`, `getHostname`, `getServerMaxRam`, `getServerUsedRam`, `getScriptRam`, `scp`, `exec`, `tprint` | — | Tipagem de flags; guarda se `host`/`script` ausentes após checagem de arity. |
| `findServer.ts` | `flags`, `scan`, `sleep`, `tprint` | — | `recursiveScan`: `==` trocado por `===` (Biome); loop de rota com índice numérico. `autocomplete`: tipo estrutural `{ servers: string[] }` porque `AutocompleteData` não é exportado pelo `.d.ts` oficial. |
| `openedServers.ts` | `flags`, `hasRootAccess`, `getServerUsedRam`, `getServerMaxRam`, `getServerMaxMoney`, `getServerRequiredHackingLevel`, `getHackingLevel`, `tprint` | **B3** | Duplicação removida; usa `listServers` filtrado; mantém `.concat(["home"])`. |
| `purchaseServers.ts` | `args`, `cloud.*`, `serverExists`, `getServerMoneyAvailable`, `exec`, `print`, `sleep`, `tprint` | **B1** já ok no JS | Já estava em `ns.cloud.*`; preservados comentários do original. |
| `share.ts` | `flags`, `share` | — | Removido apenas comentário `eslint-disable`. |
| `startup.ts` | `flags`, `exec`, `sleep` | — | — |
| `template.ts` | `tprint` | — | — |
| `upgradeServers.ts` | `args`, `cloud.*`, `getServerMoneyAvailable`, `getServerMaxRam`, `exec`, `print`, `sleep` | **B1** ok | Idem `purchaseServers`. |

## APIs relevantes não cobertas pelos “quatro breaks”

- **`ns.heart.break()`** (`checkKarma.ts`): continuam válidas no `NetscriptDefinitions` do branch `stable`; sincronize com o jogo via filesync para combinar com a build exata.

## O que não foi refatorado (de propósito)

- Lógica/algoritmos e mensagens dos scripts legacy.
- `basicHack` sem validação extra do hostname.
- `autoUnlock` sem checagem pós-`nuke` antes do `tprint` (“sucesso”).
- Sem extração de novos helpers além do uso canônico de `lib/listServers`.

## TODOs futuros (opcional)

- Tipar `autocomplete` de `findServer` se `AutocompleteData` passar a ser exportável ou se um tipo local mais rico for desejado.
- Revisar filtros B3 se o jogo expuser flag/API estável melhor que prefixos hacknet.
- Refatorar scripts `// LEGACY:` com testes de lógica pura onde fizer sentido.
