# Painel de controle — roadmap full-auto (Singularity / BN)

O painel (`controlCenter.js`) concentra telemetria, toggles de daemons e atalhos. A automação **total** até destruir o BitNode e pular de BN é **opt-in** e maior que o escopo do painel sozinho. Plano em fases:

## Fase A (painel / telemetria)

- Métricas visuais (cloud, backdoor alinhado ao `autoBackdoor`, overview com HP / trabalho atual / skills).
- Flag **`--proc-panel`** para mostrar o top de processos (por defeito fica oculto). **`--no-proc-panel`** força ocultar mesmo se outro script passar `--proc-panel`.
- Secção **Trabalho do personagem**: parar ação, foco (vivo e preferência para o próximo `workForFaction`), ciclar facção/contrato da lista de facções do jogador, iniciar contrato, **auto facção** (orquestrador re-liga quando ocioso). CLI: `run controlCli.js work …`.
- `autoBackdoor.js` pode **pausar** facção/empresa/curso/programa/crime (grafting não), instalar backdoors e **retomar** a mesma ação.

## Fase B — Daemons Singularity seguros

- Novos daemons ou extensões (ex.: facções, compra de augs) com políticas explícitas: whitelist de facções, tectos de custo, e **nenhuma ação destrutiva** (instalar aug que force reset, soft reset, compra irreversível cara) sem flag explícita de confirmação.
- Estado persistido no mesmo padrão de `control_center_state.json` / orquestrador já usado pelo painel.

## Fase C — BitNode / conclusão de BN

- Encadeamento controlado de `destroyW0r1dD43m0n` (BN alvo, `callbackScript`, `bitNodeOptions`) só após guard rails (ex.: SF mínimos, dry-run, flag “perigosa”).
- Depende da Fase B estável para não automatizar augs/resets de forma surpresa.

## Uso do painel hoje

- `run controlCenter.js` — layout em duas colunas (larga): daemons + mundo à esquerda; trabalho + métricas + presets à direita. Processos só com `--proc-panel`.
- `run controlCenter.js --proc-panel` — inclui a tabela top processos na faixa superior (ao lado do overview quando a janela é larga).
