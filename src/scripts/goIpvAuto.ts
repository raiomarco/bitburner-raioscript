import type { NS } from "@ns";

type GoApi = {
  getGameState: () => {
    currentPlayer: "White" | "Black" | "None";
    whiteScore: number;
    blackScore: number;
    previousMove: [number, number] | null;
    komi: number;
    bonusCycles: number;
  };
  getBoardState: () => string[];
  getMoveHistory: () => string[][];
  analysis: {
    getValidMoves: (boardState?: string[] | boolean, priorBoardState?: string[], playAsWhite?: boolean) => boolean[][];
  };
  makeMove: (x: number, y: number, playAsWhite: boolean) => Promise<unknown>;
  passTurn: (playAsWhite: boolean) => Promise<unknown>;
};

function goApi(ns: NS): GoApi | null {
  if (!("go" in ns)) return null;
  const g = (ns as { go?: GoApi | undefined }).go;
  return g ?? null;
}

export async function main(ns: NS): Promise<void> {
  const args = ns.flags([
    ["help", false],
    ["loop", false],
    ["interval", 2000],
    ["max-moves", 8],
  ]) as { help: boolean; loop: boolean; interval: number; "max-moves": number };

  if (args.help) {
    ns.tprint(`Uso: run ${ns.getScriptName()} [--loop] [--interval 2000] [--max-moves 8]`);
    return;
  }

  const go = goApi(ns);
  if (!go) {
    ns.tprint("goIpv: sem ns.go (IPvGO)");
    return;
  }

  const interval = Math.max(200, Number(args.interval) || 2000);
  const maxMoves = Math.max(1, Math.min(64, Math.floor(Number(args["max-moves"]) || 8)));
  const doLoop = args.loop === true;

  const playWave = async (): Promise<number> => {
    let steps = 0;
    for (let s = 0; s < maxMoves; s++) {
      const gs = go.getGameState();
      if (gs.currentPlayer === "None") break;
      const playAsWhite = gs.currentPlayer === "White";
      const vm = go.analysis.getValidMoves();
      let moved = false;
      for (let x = 0; x < vm.length; x++) {
        const col = vm[x];
        if (!col) continue;
        for (let y = 0; y < col.length; y++) {
          if (col[y]) {
            await go.makeMove(x, y, playAsWhite);
            moved = true;
            steps++;
            break;
          }
        }
        if (moved) break;
      }
      if (!moved) {
        await go.passTurn(playAsWhite);
        steps++;
      }
    }
    return steps;
  };

  if (doLoop) {
    while (true) {
      const n = await playWave();
      if (n === 0) break;
      await ns.sleep(interval);
    }
    return;
  }

  const total = await playWave();
  ns.tprint(`goIpv: ${String(total)} passo(s)`);
}
