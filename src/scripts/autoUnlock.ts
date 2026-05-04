// LEGACY: migrated from JS on 2026-05-04. Pending refactor.
import type { NS } from "@ns";

import { listServers } from "lib/listServers";

export async function main(ns: NS): Promise<void> {
  const args = ns.flags([["help", false]]) as { help: boolean };
  if (args.help) {
    ns.tprint("This script auto unlock the serves.");
    ns.tprint(`Usage: run ${ns.getScriptName()}`);
    ns.tprint("Example:");
    ns.tprint(`> run ${ns.getScriptName()}`);
    return;
  }
  const programs = {
    ssh: false,
    ftp: false,
    smtp: false,
    http: false,
    sql: false,
  };
  let openPorts = 0;
  if (ns.fileExists("BruteSSH.exe", "home")) {
    programs.ssh = true;
    openPorts++;
  }
  if (ns.fileExists("FTPCrack.exe", "home")) {
    programs.ftp = true;
    openPorts++;
  }
  if (ns.fileExists("relaySMTP.exe", "home")) {
    programs.smtp = true;
    openPorts++;
  }
  if (ns.fileExists("HTTPWorm.exe", "home")) {
    programs.http = true;
    openPorts++;
  }
  if (ns.fileExists("SQLInject.exe", "home")) {
    programs.sql = true;
    openPorts++;
  }
  const servers = listServers(ns).filter((s) => !ns.hasRootAccess(s) && ns.getServerNumPortsRequired(s) <= openPorts);
  for (const server of servers) {
    if (programs.ssh) {
      ns.brutessh(server);
    }
    if (programs.ftp) {
      ns.ftpcrack(server);
    }
    if (programs.smtp) {
      ns.relaysmtp(server);
    }
    if (programs.http) {
      ns.httpworm(server);
    }
    if (programs.sql) {
      ns.sqlinject(server);
    }
    ns.nuke(server);
    ns.tprint(`[${server}] Hack concluido com sucesso!`);
  }
}
