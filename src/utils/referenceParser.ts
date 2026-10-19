import { BIBLE_BOOKS, BookEntry } from '../constants/books';

/**
 * Bible reference parsing shared by the editor (bundled into the WebView)
 * and the app. Finds references like "John 3:16", "1st Cor 13:4-7",
 * "First John 1:9", "Jn3:16", "Rom 8:28, 31", "Ps 23" and normalises them
 * to a canonical form such as "1 Corinthians 13:4-7".
 */

export interface FoundReference {
  /** Index of the match in the scanned text */
  index: number;
  /** Length of the matched text */
  length: number;
  /** The text exactly as written */
  raw: string;
  /** Canonical form, e.g. "1 Corinthians 13:4-7" */
  reference: string;
}

interface Alias {
  book: BookEntry;
  /** Letters-only length of the abbreviation (without number prefix) */
  letters: number;
  isFullName: boolean;
}

const NUMBER_FORMS: Record<string, string[]> = {
  '1': ['1', '1st', 'first', 'i'],
  '2': ['2', '2nd', 'second', 'ii'],
  '3': ['3', '3rd', 'third', 'iii'],
};

const EXTRA_ALIASES: Record<string, string[]> = {
  'Song of Solomon': ['song of songs', 'canticles'],
  Revelation: ['revelations'],
  Psalms: ['psalm'],
  Philippians: ['phili'],
};

function clean(alias: string): string {
  return alias.toLowerCase().replace(/\./g, '').replace(/\s+/g, ' ').trim();
}

function buildAliases(): Map<string, Alias> {
  const map = new Map<string, Alias>();

  const add = (raw: string, book: BookEntry, isFullName: boolean) => {
    const key = clean(raw);
    if (!key || map.has(key)) return;
    const letters = key.replace(/^(\d|1st|2nd|3rd|first|second|third|i{1,3})\s*/, '').replace(/[^a-z]/g, '').length;
    map.set(key, { book, letters, isFullName });
  };

  for (const book of BIBLE_BOOKS) {
    const names = [book.name, ...book.abbrevs, ...(EXTRA_ALIASES[book.name] ?? [])];
    names.forEach((name, i) => {
      const isFullName = i === 0 || (EXTRA_ALIASES[book.name] ?? []).includes(name);
      const numbered = clean(name).match(/^([123])\s*(.+)$/);
      if (numbered) {
        const [, num, rest] = numbered;
        for (const form of NUMBER_FORMS[num]) {
          add(`${form} ${rest}`, book, isFullName);
          if (/^\d/.test(form)) add(`${form}${rest}`, book, isFullName);
        }
      } else {
        add(name, book, isFullName);
      }
    });
  }
  return map;
}

const ALIASES = buildAliases();

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const BOOK_PATTERN = Array.from(ALIASES.keys())
  .sort((a, b) => b.length - a.length)
  .map((a) => escapeRegex(a).replace(/ /g, '\\s+'))
  .join('|');

// book . (space?) chapter [: verse [- verse] [, verse[-verse]]*]
const REFERENCE_REGEX = new RegExp(
  '(' + BOOK_PATTERN + ')\\.?(\\s*)(\\d{1,3})' +
    '(?:\\s*:\\s*(\\d{1,3})(?:\\s*[-\\u2013\\u2014]\\s*(\\d{1,3}))?' +
    '((?:\\s*,\\s*\\d{1,3}(?:\\s*[-\\u2013\\u2014]\\s*\\d{1,3})?)*))?' +
    '(?!\\d)',
  'gi'
);

function lookupAlias(bookText: string): Alias | undefined {
  return ALIASES.get(clean(bookText));
}

function buildCanonical(
  book: BookEntry,
  chapter: number,
  verse?: number,
  endVerse?: number,
  extra?: string
): string {
  // Single-chapter books: "Jude 3" means verse 3
  if (verse == null && book.chapters === 1) {
    return `${book.name} 1:${chapter}`;
  }
  let ref = `${book.name} ${chapter}`;
  if (verse != null) {
    ref += `:${verse}`;
    if (endVerse != null && endVerse > verse) ref += `-${endVerse}`;
    if (extra) {
      ref += extra.replace(/\s+/g, '').replace(/[–—]/g, '-');
    }
  }
  return ref;
}

/** Find every Bible reference in a piece of text. */
export function findReferences(text: string): FoundReference[] {
  const results: FoundReference[] = [];
  REFERENCE_REGEX.lastIndex = 0;
  let m: RegExpExecArray | null;

  while ((m = REFERENCE_REGEX.exec(text)) !== null) {
    const [raw, bookText, space, chapterText, verseText, endText, extra] = m;

    // Must start a word: "Jn" inside "Jnr 3" doesn't count
    if (m.index > 0 && /[A-Za-z0-9]/.test(text.charAt(m.index - 1))) {
      REFERENCE_REGEX.lastIndex = m.index + 1;
      continue;
    }

    const alias = lookupAlias(bookText);
    if (!alias) continue;

    const chapter = parseInt(chapterText, 10);
    const verse = verseText ? parseInt(verseText, 10) : undefined;
    const endVerse = endText ? parseInt(endText, 10) : undefined;

    const singleChapter = alias.book.chapters === 1;
    if (!singleChapter && (chapter < 1 || chapter > alias.book.chapters)) continue;
    if (verse === 0) continue;

    if (verse == null) {
      // Chapter-only references are easy to confuse with normal words
      // ("mark 2 items", "my job 4 days"), so require them to be capitalised,
      // written with a space, and not a 1–2 letter abbreviation (except Ps).
      const startsUpper = /[A-Z0-9]/.test(raw.charAt(0));
      const shortAbbrev = alias.letters <= 2 && clean(bookText) !== 'ps';
      if (!startsUpper || !space || shortAbbrev) continue;
    }

    results.push({
      index: m.index,
      length: raw.length,
      raw,
      reference: buildCanonical(alias.book, chapter, verse, endVerse, extra),
    });
  }
  return results;
}

/** Normalise a single reference ("1st cor 13:4" → "1 Corinthians 13:4"). */
export function normalizeReference(raw: string): string {
  const trimmed = raw.trim();
  const found = findReferences(trimmed);
  if (found.length > 0 && found[0].index === 0) return found[0].reference;

  // Lenient fallback (e.g. lowercase chapter-only): try the book + numbers directly
  const m = trimmed.match(/^(.+?)\.?\s*(\d{1,3})(?::(.+))?$/);
  if (m) {
    const alias = lookupAlias(m[1]);
    if (alias) {
      return alias.book.name + ' ' + m[2] + (m[3] ? ':' + m[3].replace(/\s+/g, '') : '');
    }
  }
  return trimmed;
}

export interface ParsedReference {
  book: string;
  chapter: number;
  /** Verse ranges; empty means the whole chapter */
  ranges: Array<[number, number]>;
}

/** Split a canonical reference into book, chapter and verse ranges. */
export function parseCanonicalReference(ref: string): ParsedReference | null {
  const m = ref.trim().match(/^(.+?)\s+(\d+)(?::([\d,\-–\s]+))?$/);
  if (!m) return null;
  const ranges: Array<[number, number]> = [];
  if (m[3]) {
    for (const part of m[3].split(',')) {
      const [a, b] = part.split(/[-–]/).map((x) => parseInt(x.trim(), 10));
      if (!isNaN(a)) ranges.push([a, !isNaN(b) && b >= a ? b : a]);
    }
  }
  return { book: m[1], chapter: parseInt(m[2], 10), ranges };
}
