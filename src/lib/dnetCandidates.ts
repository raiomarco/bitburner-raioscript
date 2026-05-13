export type DnetCandidateInput = {
  hint: string;
  passwordLength: number;
  passwordFormat: string;
  wordlistLines: string[];
};

export function normalizeWordlistLines(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const t = line.trim();
    if (t.length === 0) continue;
    if (seen.has(t)) continue;
    seen.add(t);
    out.push(t);
  }
  return out;
}

function parseBaseFromHint(hint: string): number | null {
  const m = /base\s*(\d+)/i.exec(hint);
  if (!m?.[1]) return null;
  const b = Math.floor(Number(m[1]));
  if (!Number.isFinite(b) || b < 2 || b > 36) return null;
  return b;
}

function digitsForBase(value: number, base: number, minLen: number): string {
  const chars = "0123456789abcdefghijklmnopqrstuvwxyz";
  if (value === 0) return "0".repeat(Math.max(1, minLen));
  let s = "";
  let v = value;
  while (v > 0) {
    s = chars[v % base] + s;
    v = Math.floor(v / base);
  }
  while (s.length < minLen) s = `0${s}`;
  return s.length > minLen ? s.slice(-minLen) : s;
}

export function expandFromPasswordFormat(fmtRaw: string, hint: string, pwdLen: number, maxOut: number): string[] {
  if (!Number.isFinite(pwdLen) || pwdLen <= 0 || pwdLen > 64 || maxOut <= 0) return [];
  const fmt = fmtRaw.toLowerCase();
  const h = hint.toLowerCase();
  const out: string[] = [];
  const push = (s: string): void => {
    if (s.length !== pwdLen) return;
    if (out.includes(s)) return;
    out.push(s);
  };
  const baseHint = parseBaseFromHint(hint);
  if (baseHint !== null && pwdLen <= 8) {
    const cap = Math.min(baseHint ** pwdLen, Math.max(maxOut * 8, 256));
    for (let i = 0; i < cap && out.length < maxOut; i++) {
      push(digitsForBase(i, baseHint, pwdLen));
    }
  }
  if (/hex|0x/.test(fmt) || /hex/.test(h) || /hexadecimal/.test(fmt)) {
    const cap = Math.min(16 ** Math.min(pwdLen, 6), maxOut * 16);
    for (let i = 0; i < cap && out.length < maxOut; i++) {
      push(i.toString(16).padStart(pwdLen, "0").slice(-pwdLen));
    }
  }
  if (/binary|\bbit\b/.test(fmt) || /binary/.test(h)) {
    const cap = Math.min(2 ** Math.min(pwdLen, 14), maxOut * 16);
    for (let i = 0; i < cap && out.length < maxOut; i++) {
      push(i.toString(2).padStart(pwdLen, "0").slice(-pwdLen));
    }
  }
  if (/digit|numeric|number|decimal|pin|número/.test(fmt) || /^\d+$/.test(hint.trim())) {
    if (pwdLen <= 6) {
      const hi = 10 ** pwdLen;
      for (let i = 0; i < hi && out.length < maxOut; i++) {
        push(String(i).padStart(pwdLen, "0"));
      }
    }
  }
  if (/alpha|alnum|word|mixed|letter|char/.test(fmt)) {
    const letters = "abcdefghijklmnopqrstuvwxyz";
    for (const w of letters) {
      if (out.length >= maxOut) break;
      push(w.repeat(pwdLen).slice(0, pwdLen));
    }
  }
  return out.slice(0, maxOut);
}

function expandHintWordlistNumeric(inp: DnetCandidateInput, maxOut: number): string[] {
  const pwdLen = Math.floor(inp.passwordLength);
  if (!Number.isFinite(pwdLen) || pwdLen <= 0 || pwdLen > 64 || maxOut <= 0) return [];
  const out: string[] = [];
  const push = (s: string): void => {
    if (s.length !== pwdLen) return;
    if (out.includes(s)) return;
    out.push(s);
  };
  const hintT = inp.hint.trim();
  if (hintT.length > 0) {
    push(hintT);
    if (hintT.length < pwdLen) {
      const pad = "0".repeat(pwdLen);
      push((hintT + pad).slice(0, pwdLen));
      push(`${hintT}1${pad}`.slice(0, pwdLen));
    }
  }
  for (const w of inp.wordlistLines) {
    push(w);
    if (out.length >= maxOut) return out.slice(0, maxOut);
  }
  if (pwdLen <= 4) {
    const hi = 10 ** pwdLen;
    for (let i = 0; i < hi; i++) {
      push(String(i).padStart(pwdLen, "0"));
      if (out.length >= maxOut) return out.slice(0, maxOut);
    }
  }
  return out.slice(0, maxOut);
}

export function expandDnetCandidates(inp: DnetCandidateInput, maxOut: number): string[] {
  const pwdLen = Math.floor(inp.passwordLength);
  if (!Number.isFinite(pwdLen) || pwdLen <= 0 || pwdLen > 64 || maxOut <= 0) return [];
  const fmtFirst = expandFromPasswordFormat(inp.passwordFormat, inp.hint, pwdLen, maxOut);
  const acc = new Set<string>();
  const order: string[] = [];
  const take = (arr: string[]): void => {
    for (const s of arr) {
      if (s.length !== pwdLen) continue;
      if (acc.has(s)) continue;
      acc.add(s);
      order.push(s);
      if (order.length >= maxOut) return;
    }
  };
  take(fmtFirst);
  take(expandHintWordlistNumeric(inp, maxOut - order.length));
  return order.slice(0, maxOut);
}
