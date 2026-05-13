import type { FactionName, NS } from "@ns";

const PREFERRED_INVITE_FIRST: readonly string[] = [
  "CyberSec",
  "Tian Di Hui",
  "Netburners",
  "NiteSec",
  "The Black Hand",
  "BitRunners",
  "Slum Snakes",
  "Speakers for the Dead",
  "The Dark Army",
  "The Syndicate",
  "Tetrads",
  "Silhouette",
  "Sector-12",
  "Chongqing",
  "New Tokyo",
  "Ishima",
  "Aevum",
  "Volhaven",
  "ECorp",
  "MegaCorp",
  "Bachman & Associates",
  "Blade Industries",
  "NWO",
  "Clarke Incorporated",
  "OmniTek Incorporated",
  "Four Sigma",
  "KuaiGong International",
  "Fulcrum Secret Technologies",
  "Bladeburners",
  "Church of the Machine God",
  "Shadows of Anarchy",
  "Illuminati",
  "Daedalus",
  "The Covenant",
];

function invitePreferenceRank(name: string): number {
  const i = PREFERRED_INVITE_FIRST.indexOf(name);
  return i >= 0 ? i : 1000;
}

function countUnownedAugs(ns: NS, faction: FactionName): number {
  if (!("singularity" in ns) || !ns.singularity) return 0;
  const sig = ns.singularity;
  try {
    const owned = new Set(sig.getOwnedAugmentations(true));
    const augs = sig.getAugmentationsFromFaction(faction);
    let n = 0;
    for (const a of augs) {
      if (!owned.has(a)) n++;
    }
    return n;
  } catch {
    return 0;
  }
}

export function acceptFactionInvitesByPolicy(ns: NS): number {
  if (!("singularity" in ns) || !ns.singularity) return 0;
  const sig = ns.singularity;
  let invited: FactionName[];
  try {
    invited = sig.checkFactionInvitations();
  } catch {
    return 0;
  }
  if (!Array.isArray(invited) || invited.length === 0) return 0;

  type Row = { f: FactionName; unowned: number; pref: number };
  const rows: Row[] = [];
  for (const f of invited) {
    rows.push({
      f,
      unowned: countUnownedAugs(ns, f),
      pref: invitePreferenceRank(f),
    });
  }
  rows.sort((a, b) => {
    if (b.unowned !== a.unowned) return b.unowned - a.unowned;
    if (a.pref !== b.pref) return a.pref - b.pref;
    return String(a.f).localeCompare(String(b.f));
  });

  let n = 0;
  for (const { f } of rows) {
    try {
      if (sig.joinFaction(f)) n++;
    } catch {}
  }
  return n;
}
