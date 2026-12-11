import type { ActionCall } from './types';

const KEY_SYNONYMS: Readonly<Record<string, 'to' | 'at' | 'target'>> = {
  to: 'to',
  dest: 'to',
  destination: 'to',
  place: 'to',
  location: 'to',
  куда: 'to',
  место: 'to',
  at: 'at',
  when: 'at',
  time: 'at',
  когда: 'at',
  время: 'at',
  target: 'target',
  who: 'target',
  on: 'target',
  цель: 'target',
  кого: 'target',
};

function stripQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'")) ||
    (trimmed.startsWith('«') && trimmed.endsWith('»'))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

function splitArgs(argsStr: string): string[] {
  const parts: string[] = [];
  let current = '';
  let quote: string | null = null;

  for (let i = 0; i < argsStr.length; i++) {
    const ch = argsStr[i]!;
    if (quote) {
      if (ch === quote) {
        quote = null;
      }
      current += ch;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
      continue;
    }
    if (ch === ',') {
      if (current.trim()) parts.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }

  if (current.trim()) parts.push(current.trim());
  return parts;
}

/**
 * Tolerant function-call parser grounded in corpus 19_РАЗБОР_CHASM_ДЕЙСТВИЯ.md §2 [О].
 * Supports: travel(to="Таверна", at="вечером"), meet(who='Мария', when="через час"), travel("Причал").
 */
export function parseActionCall(raw: string): ActionCall | null {
  const trimmed = raw.trim();
  const match = /^([a-zA-Z_][a-zA-Z0-9_]*)\s*\((.*)\)$/.exec(trimmed);
  if (!match) return null;

  const name = match[1]!.toLowerCase();
  const argsBody = match[2]!.trim();

  let to: string | undefined;
  let at: string | undefined;
  let target: string | undefined;

  if (argsBody) {
    const tokens = splitArgs(argsBody);
    for (const token of tokens) {
      const eqIdx = token.indexOf('=');
      if (eqIdx > 0) {
        const rawKey = token.slice(0, eqIdx).trim().toLowerCase();
        const rawVal = stripQuotes(token.slice(eqIdx + 1));
        const mapped = KEY_SYNONYMS[rawKey];
        if (!rawVal || !mapped) continue;
        if (mapped === 'to') to = rawVal;
        else if (mapped === 'at') at = rawVal;
        else target = rawVal;
      } else {
        const positional = stripQuotes(token);
        if (!positional) continue;
        if ((name === 'travel' || name === 'move' || name === 'go') && !to) {
          to = positional;
        } else if (!target) {
          target = positional;
        }
      }
    }
  }

  return {
    name,
    ...(to ? { to } : {}),
    ...(at ? { at } : {}),
    ...(target ? { target } : {}),
    raw: trimmed,
  };
}
