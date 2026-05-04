// LEGACY: migrated from JS on 2026-05-04. Pending refactor.
import type { NS } from "@ns";

export async function main(ns: NS): Promise<void> {
  // How much RAM each purchased server will have. In this case, it'll
  // be 8GB.
  const ram = ns.args[0] as number;
  const perServerCost = ns.cloud.getServerCost(ram);
  const totalCost = perServerCost * ns.cloud.getServerLimit();
  ns.tprint(`Cost per Server: ${perServerCost}`);
  ns.tprint(`Total cost: ${totalCost}`);
  // Iterator we'll use for our loop
  let i = 0;
  // Continuously try to purchase servers until we've reached the maximum
  // amount of servers
  while (i < ns.cloud.getServerLimit()) {
    const serverId = i < 10 ? `0${i}` : i;
    const serverHostname = `pserv-${serverId}`;
    if (ns.serverExists(serverHostname)) {
      ++i;
      continue;
    }
    // Check if we have enough money to purchase a server
    if (ns.getServerMoneyAvailable("home") > ns.cloud.getServerCost(ram)) {
      // If we have enough money, then:
      //  1. Purchase the server
      //  2. Copy our hacking script onto the newly-purchased server
      //  3. Run our hacking script on the newly-purchased server with 3 threads
      //  4. Increment our iterator to indicate that we've bought a new server
      ns.cloud.purchaseServer(serverHostname, ram);
      ns.exec("autoHack.js", "home", 1);
      ++i;
    } else {
      ns.print(`Server Cost: ${ns.cloud.getServerCost(ram)}`);
      ns.print(`Server Remaining Cost ${ns.cloud.getServerCost(ram) - ns.getServerMoneyAvailable("home")}`);
      ns.print(`Remaining: ${ns.cloud.getServerLimit() - i}`);
      ns.print(`Total Remaining Cost: ${totalCost - perServerCost * i}`);
    }
    //Make the script wait for a second before looping again.
    //Removing this line will cause an infinite loop and crash the game.
    await ns.sleep(1000);
  }
}
