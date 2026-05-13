# autoBatch.js / hgwRunner.js (HWGW)

## O que é

- **`autoBatch.js`** (na `home`): **rode uma vez** — prep do alvo (segurança mínima + dinheiro máximo), plano de threads, `scp` dos workers em `hub/` pela frota, depois **`exec` em `hub/hgwRunner.js`** e **termina** (equivalente ao papel do `autoHack.js` relativamente ao `basicHack.js`).
- **`hub/hgwRunner.js`**: **daemon** — argumentos: `target`, `espacoMs`, `H,G,WH,WG`, opcional **`reserve-home-gb`** (7º) alinhado ao `autoBatch`; loop que lança lotes HWGW via `additionalMsec` até ser morto.

## Comando

```txt
run autoBatch.js [--target HOST] [--steal 0.92] [--reserve-home-gb 44]
```

Sem `--target`, escolhe um candidato na rede (heurística: receita esperada ~`maxMoney * hackAnalyzeChance * hackAnalyze / getHackTime` com `maxMoney` como teto; `hackAnalyze` é a fração roubada por thread no motor; ignora pserv e hacknet).

Para **mudar de alvo** ou rejuntar a frota depois de comprar RAM, rode **`autoBatch.js` de novo**: ele mata runners/workers antigos do hub e sobe um `hgwRunner` novo.

## RAM

- **`autoBatch.js`** continua pesado só **durante** a corrida (~APIs de análise (`hackAnalyze*`, etc.)); quando o script acaba, essa RAM some.
- **`hub/hgwRunner.js`** fica pequeno (só `exec`, sleeps, alloc, tempos — sem `hackAnalyzeThreads`/`growthAnalyze`).
- **`hub/hgwPrep.js`** só aparece durante o prep; ao terminar são mortos.
- O loop HWGW **não aumenta RAM sem teto ao longo do tempo**: `espacoMs` limita o pipelining face à RAM disponível.

## Prep parece travado em `30.000`

O alvo pode começar bem acima do mínimo (ex.: 30 vs mínimo 10). Cada `weaken` leva o tempo do alvo. Vários prep em paralelo aceleram, mas pode levar **vários minutos**; o painel pode ainda mostrar `30.000` até mudar o arredondamento.

## Parar o farm

Matar **`hub/hgwRunner.js`** na máquina onde foi lançado (normalmente **`home`**). Opcional: `killall` em outros hosts só se sobrarem workers `hub/*` órfãos.
