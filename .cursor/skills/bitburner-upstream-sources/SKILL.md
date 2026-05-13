---
name: bitburner-upstream-sources
description: >-
  Orienta conferência da implementação real do Bitburner (repo bitburner-official/bitburner-src): Netscript wrappers, custos Infinity, RAM cloud,
  comportamento quando a doc gerada ou os tipos locais ficam incompletos. Usar quando houver dúvida factual de API, discrepância jogo-vs-doc ou
  validação antes de recomendar comportamento aos scripts neste repositório.
metadata:
  origin: local
  doc: docs/bitburner-upstream-sources.md
---

# Bitburner — consultar código-fonte oficial

## Quando usar esta skill

- Pergunta do tipo «a API permite X?», «por que `getServerCost(3)`?», NUKE/portas/cloud, comportamento estranho observado **no save** versus **`NetscriptDefinitions.d.ts`**.
- Antes de afirmar mínimos/máximos de RAM ou regras que afetem scripts em **`src/scripts/`**.

## Fonte autoritativa

1. **`src/` TypeScript** do motor — sempre que possível ler o arquivo real (handlers em `src/NetscriptFunctions/`, domínios em `src/Server/` etc.).
2. **`markdown/bitburner.*.md`** no mesmo repo — assinaturas e texto gerado; pode omitir nuances (priorizar código se diferir).
3. Tipos **`NetscriptDefinitions.d.ts`** só localmente — ótimos para assinatura, não são prova única da semântica.

Repositório: **https://github.com/bitburner-official/bitburner-src** (branch típica **`dev`** para motor recente; **`stable`** alinhado aos tipos oficiais em muitos builds).

## Caminhos que costumam responder rápido

| Assunto | Ficheiros úteis no `bitburner-src` |
|---------|------------------------------------|
| `ns.cloud.*` | `src/NetscriptFunctions/Cloud.ts`, `src/Server/ServerPurchases.ts` |
| Loja / cidade / tiers UI | `src/Locations/` (metadata + `ui/`) |

## Como obter conteúdo

1. **MCP GitHub** (preferido neste ambiente Cursor — servidor típico `user-github`): ler o schema em `mcps/user-github/tools/` antes de invocar.
   - **`search_code`**: localizar símbolos e usos (ex.: `repo:bitburner-official/bitburner-src backdoorInstalled`, `repo:bitburner-official/bitburner-src path:src/Hacking.ts`).
   - **`get_file_contents`**: `owner` **`bitburner-official`**, `repo` **`bitburner-src`**, `path` ao ficheiro ou pasta, `ref` **`stable`** ou **`dev`**.
2. **GitHub web:** abrir arquivo no branch escolhido quando o MCP não estiver disponível.
3. **Raw:** `https://raw.githubusercontent.com/bitburner-official/bitburner-src/<ref>/PATH` como último recurso.

Índice de ferramentas MCP úteis para agentes neste repo: secção **«Ferramentas para agentes (MCP)»** em **`AGENTS.md`**.

## Neste repo (bitburner-raioscript)

- Referência textual completa mantida em **`docs/bitburner-upstream-sources.md`**.
- Regra Cursor opcional: **`.cursor/rules/bitburner-upstream-sources.mdc`**.
- Após alterar código sob **`src/`**: **`bun run validate`**.

## O que não fazer

- Não usar wiki de jogador como fonte primária para edge cases quando o `bitburner-src` existe.
- Não importar código do `bitburner-src` no TypeScript sincronizado ao jogo; só ler para decisão offline.
