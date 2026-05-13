import type {
  CompanyName,
  CrimeType,
  FactionName,
  FactionWorkType,
  NS,
  ProgramName,
  Task,
  UniversityClassType,
  UniversityLocationName,
} from "@ns";

export type FrozenWork =
  | { k: "FACTION"; faction: FactionName; workType: FactionWorkType; focus: boolean }
  | { k: "COMPANY"; company: CompanyName; focus: boolean }
  | { k: "CLASS"; university: UniversityLocationName; course: UniversityClassType; focus: boolean }
  | { k: "CREATE_PROGRAM"; program: ProgramName; focus: boolean }
  | { k: "CRIME"; crime: CrimeType; focus: boolean };

export function freezeCurrentWork(ns: NS, task: Task | null): FrozenWork | null {
  if (!task || !("singularity" in ns) || !ns.singularity) return null;
  const focus = ns.singularity.isFocused();
  switch (task.type) {
    case "FACTION":
      return {
        k: "FACTION",
        faction: task.factionName,
        workType: task.factionWorkType,
        focus,
      };
    case "COMPANY":
      return { k: "COMPANY", company: task.companyName, focus };
    case "CLASS":
      return {
        k: "CLASS",
        university: task.location as UniversityLocationName,
        course: task.classType as UniversityClassType,
        focus,
      };
    case "CREATE_PROGRAM":
      return { k: "CREATE_PROGRAM", program: task.programName, focus };
    case "CRIME":
      return { k: "CRIME", crime: task.crimeType, focus };
    default:
      return null;
  }
}

export function resumeFrozenWork(ns: NS, frozen: FrozenWork | null): boolean {
  if (!frozen || !("singularity" in ns) || !ns.singularity) return false;
  const sig = ns.singularity;
  switch (frozen.k) {
    case "FACTION":
      return sig.workForFaction(frozen.faction, frozen.workType, frozen.focus);
    case "COMPANY":
      return sig.workForCompany(frozen.company, frozen.focus);
    case "CLASS":
      return sig.universityCourse(frozen.university, frozen.course, frozen.focus);
    case "CREATE_PROGRAM":
      return sig.createProgram(frozen.program, frozen.focus);
    case "CRIME": {
      sig.commitCrime(frozen.crime, frozen.focus);
      return true;
    }
    default:
      return false;
  }
}
