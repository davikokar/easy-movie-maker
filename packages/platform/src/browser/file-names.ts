const MAX_BASE_LENGTH = 100;

const trimDashes = (text: string): string => text.replace(/^-+|-+$/g, '');

/** A store-name base from user text: lower-case ASCII letters, digits, `_` and `-`; `fallback` when none are left. */
export function baseNameFrom(suggested: string, extension: string, fallback: string): string {
  let text = suggested.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().trim();
  if (text.endsWith(`.${extension}`)) text = text.slice(0, -(extension.length + 1));
  const base = trimDashes(trimDashes(text.replace(/[^a-z0-9_]+/g, '-')).slice(0, MAX_BASE_LENGTH));
  return base === '' ? fallback : base;
}

/** `base.extension`, or `base-2.extension`, `base-3.extension`, ... for the first name not in `taken`. */
export function unusedName(base: string, extension: string, taken: ReadonlySet<string>): string {
  let name = `${base}.${extension}`;
  for (let number = 2; taken.has(name); number += 1) name = `${base}-${number}.${extension}`;
  return name;
}
