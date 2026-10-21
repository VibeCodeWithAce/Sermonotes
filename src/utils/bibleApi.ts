import * as SQLite from 'expo-sqlite';
import { lookupKjvVerse, VersePart } from './kjvDb';

export type { VersePart };

export interface VerseResult {
  reference: string;
  /** All verses joined, without numbers */
  text: string;
  /** Each verse with its number */
  verses: VersePart[];
  translation: string;
}

function joinText(verses: VersePart[]) {
  return verses.map((v) => v.text).join(' ');
}

let cacheColumnChecked = false;
async function ensureCacheColumns(db: SQLite.SQLiteDatabase) {
  if (cacheColumnChecked) return;
  const cols = await db.getAllAsync<{ name: string }>('PRAGMA table_info(cached_verses)');
  if (!cols.some((c) => c.name === 'versesJson')) {
    await db.execAsync('ALTER TABLE cached_verses ADD COLUMN versesJson TEXT');
  }
  cacheColumnChecked = true;
}

export async function fetchVerse(
  reference: string,
  translation: 'kjv' | 'web' | 'asv',
  db: SQLite.SQLiteDatabase
): Promise<VerseResult> {
  // KJV: bundled offline database
  if (translation === 'kjv') {
    const verses = await lookupKjvVerse(reference);
    if (verses && verses.length) {
      return { reference, text: joinText(verses), verses, translation };
    }
    throw new Error('Verse not found in KJV database');
  }

  await ensureCacheColumns(db);

  // WEB/ASV: check the on-device cache first
  const cached = await db.getFirstAsync<{ text: string; versesJson: string | null }>(
    'SELECT text, versesJson FROM cached_verses WHERE reference = ? AND translation = ?',
    [reference, translation]
  );
  if (cached) {
    let verses: VersePart[] = [];
    try {
      verses = cached.versesJson ? JSON.parse(cached.versesJson) : [];
    } catch {}
    if (!verses.length) verses = [{ verse: 0, text: cached.text }];
    return { reference, text: cached.text, verses, translation };
  }

  const url = `https://bible-api.com/${encodeURIComponent(reference)}?translation=${translation}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch verse: ${response.status}`);
  }
  const data = await response.json();
  const clean = (t: string) => (t || '').replace(/\s+/g, ' ').trim();
  let verses: VersePart[] = Array.isArray(data.verses)
    ? data.verses.map((v: any) => ({ verse: Number(v.verse), text: clean(v.text) })).filter((v: VersePart) => v.text)
    : [];
  if (!verses.length && data.text) verses = [{ verse: 0, text: clean(data.text) }];
  if (!verses.length) throw new Error('Verse not found');

  const text = joinText(verses);
  await db.runAsync(
    'INSERT OR REPLACE INTO cached_verses (reference, translation, text, fetchedAt, versesJson) VALUES (?, ?, ?, ?, ?)',
    [reference, translation, text, new Date().toISOString(), JSON.stringify(verses)]
  );

  return { reference, text, verses, translation };
}

const SUPERSCRIPT: Record<string, string> = {
  '0': '\u2070', '1': '\u00B9', '2': '\u00B2', '3': '\u00B3', '4': '\u2074',
  '5': '\u2075', '6': '\u2076', '7': '\u2077', '8': '\u2078', '9': '\u2079',
};

export function toSuperscript(n: number | string) {
  return String(n).split('').map((d) => SUPERSCRIPT[d] ?? d).join('');
}

/** Plain text with small verse numbers when there's more than one verse. */
export function versesToPlainText(verses: VersePart[]): string {
  if (verses.length <= 1 || verses.some((v) => !v.verse)) return joinText(verses);
  return verses.map((v) => `${toSuperscript(v.verse)}${v.text}`).join(' ');
}
