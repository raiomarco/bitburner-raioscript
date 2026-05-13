# Fonte oficial do Bitburner (docs + código)

Quando uma dúvida for **semântica de API** (“o que volta `Infinity`?”, compra cloud, NUKE, enums, comportamento divergente entre doc gerada e o jogo), o material mais confiável é o **repositório de implementação oficial**, não wiki de terceiros.

Skill Cursor do repositório para agentes: **`.cursor/skills/bitburner-upstream-sources/SKILL.md`**.

## Repositório

- **Organization/org:** [`bitburner-official/bitburner-src`](https://github.com/bitburner-official/bitburner-src)
- **Branches usuais:**
  - `dev` — mais próximo das mudanças recentes da engine.
  - `stable` — alinhado ao que tipicamente aparece nos tipos públicos/`NetscriptDefinitions` quando via `setup:types`.

## Hierarquia de confiança

1. **`src/` TypeScript** — comportamento **real**: validações (`Infinity`, `Math.round`), `NetscriptFunctions/*`, servidores (`src/Server/`), lugares específicos das APIs.
2. **`markdown/bitburner.*.md`** — documentação **gerada a partir das assinaturas**; pode resumir errado omitindo casos (ex.: exemplo “2, 4, 8…” sem mencionar que `1` é potência de 2 válida no custo de cloud quando o texto não lista `1`).
3. **`NetscriptDefinitions.d.ts` local** — boa para **assinaturas e tipagem**, menos para nuance runtime (custos especiais, arredondamento, logs do worker).

Use o código em `src/` para **resolver contradições** texto vs comportamento observado no jogo.

## Onde clicar primeiro (referência rápida)

| Tema provável | Onde olhar no `bitburner-src` |
|---------------|-------------------------------|
| `ns.cloud.*` | `src/NetscriptFunctions/Cloud.ts` + `src/Server/ServerPurchases.ts` |
| Custos NUKE/portas/crackers genéricos | `src/` (buscar por símbolo) + `markdown/` pelo nome da função |
| Lojas / cidade / tiers | `src/Locations/` (ex.: dados em `LocationsMetadata`, UI em `ui/`) |

## Como consultar (humano ou agent)

1. **MCP GitHub** (Cursor, servidor típico `user-github`) — preferido para agentes; parâmetros exatos nos schemas locais `mcps/user-github/tools/` quando existirem.
   - **`search_code`**: ex. `repo:bitburner-official/bitburner-src netscriptCanHack`, `repo:bitburner-official/bitburner-src path:src/Hacking.ts`.
   - **`get_file_contents`**: `owner` `bitburner-official`, `repo` `bitburner-src`, `path` alvo, `ref` `stable` ou `dev`.
2. Interface web GitHub no branch `dev` ou `stable`, busca no repositório.
3. **`curl`** ou URL **raw** como último recurso:  
   `https://raw.githubusercontent.com/bitburner-official/bitburner-src/dev/src/Server/ServerPurchases.ts`

Outros MCPs úteis no Cursor (Context7, browser, etc.): ver **`AGENTS.md`** → «Ferramentas para agentes (MCP)».

## Ligado ao repositório de scripts (`bitburner-raioscript`)

- **`bun run setup:types`** puxa definições oficiais; para **decisões de código** sob `src/scripts/`, vale cruzar com `bitburner-src` quando os tipos/texto da doc não forem suficientes.
- Resumo das restrições de runtime do nosso lado: [`bitburner-runtime-constraints.md`](bitburner-runtime-constraints.md).
