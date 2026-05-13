import { describe, expect, test } from "bun:test";

import { expandDnetCandidates, expandFromPasswordFormat, normalizeWordlistLines } from "../src/lib/dnetCandidates.ts";

describe("dnetCandidates", () => {
  test("expandFromPasswordFormat hex", () => {
    const r = expandFromPasswordFormat("hex", "", 2, 300);
    expect(r).toContain("ff");
    expect(r.length).toBeLessThanOrEqual(300);
  });

  test("expandFromPasswordFormat base from hint", () => {
    const r = expandFromPasswordFormat("", "base 2", 3, 10);
    expect(r).toContain("111");
  });

  test("expandDnetCandidates uses digit format", () => {
    const r = expandDnetCandidates({ hint: "", passwordLength: 2, passwordFormat: "numeric", wordlistLines: [] }, 30);
    expect(r.length).toBe(30);
    expect(r[0]).toMatch(/^\d{2}$/);
  });

  test("normalizeWordlistLines dedupes and trims", () => {
    expect(normalizeWordlistLines("a\na\n b\n")).toEqual(["a", "b"]);
  });
});
