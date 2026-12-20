import { RED_LETTER } from '../constants/redLetter';
import * as SQLite from 'expo-sqlite';
import { importDatabaseFromAssetAsync } from 'expo-sqlite';
import { parseCanonicalReference } from './referenceParser';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const KJV_ASSET_ID = require('../../assets/kjv.db');

const KJV_DB_NAME = 'kjv.db';

let kjvDb: SQLite.SQLiteDatabase | null = null;
let opening: Promise<SQLite.SQLiteDatabase> | null = null;

async function hasTables(db: SQLite.SQLiteDatabase): Promise<boolean> {
  const row = await db.getFirstAsync<{ n: number }>(
    "SELECT COUNT(*) AS n FROM sqlite_master WHERE type='table' AND name='KJV_verses'"
  );
  return (row?.n ?? 0) > 0;
}

async function openKjvDb(): Promise<SQLite.SQLiteDatabase> {
  // Copies the bundled database only the first time (skips if it already exists)
  await importDatabaseFromAssetAsync(KJV_DB_NAME, { assetId: KJV_ASSET_ID });
  let db = await SQLite.openDatabaseAsync(KJV_DB_NAME);

  if (!(await hasTables(db))) {
    // A previous install left an empty file behind; replace it once
    await db.closeAsync();
    await importDatabaseFromAssetAsync(KJV_DB_NAME, {
      assetId: KJV_ASSET_ID,
      forceOverwrite: true,
    });
    db = await SQLite.openDatabaseAsync(KJV_DB_NAME);
    if (!(await hasTables(db))) {
      throw new Error('KJV database is missing its tables');
    }
  }
  return db;
}

async function getKjvDb(): Promise<SQLite.SQLiteDatabase> {
  if (kjvDb) return kjvDb;
  if (!opening) {
    opening = openKjvDb()
      .then((db) => {
        kjvDb = db;
        return db;
      })
      .finally(() => {
        opening = null;
      });
  }
  return opening;
}

/** Open the offline Bible ahead of time so the first lookup doesn't wait. */
export function warmUpKjvDb() {
  getKjvDb().catch((err) => console.warn('KJV database warm-up failed', err));
}

/**
 * Map our canonical book names (e.g. "1 Samuel") to the scrollmapper DB names
 * (e.g. "I Samuel"). Most names match exactly — only numbered books and
 * Revelation differ.
 */
function toDbBookName(canonical: string): string {
  if (canonical === 'Revelation') return 'Revelation of John';
  return canonical
    .replace(/^3 /, 'III ')
    .replace(/^2 /, 'II ')
    .replace(/^1 /, 'I ');
}

export interface VersePart {
  verse: number;
  text: string;
  /** Words of Jesus: [start, end) character ranges within `text` (KJV only). */
  red?: [number, number][];
}

function redFor(bookId: number, chapter: number, verse: number, text: string): [number, number][] | undefined {
  const r = RED_LETTER[`${bookId}:${chapter}:${verse}`];
  if (!r) return undefined;
  if (r === 1) return [[0, text.length]];
  const [a, b] = r;
  return a < b && b <= text.length ? [[a, b]] : undefined;
}

export async function lookupKjvVerse(reference: string): Promise<VersePart[] | null> {
  const parsed = parseCanonicalReference(reference);
  if (!parsed) return null;

  try {
    const db = await getKjvDb();
    const bookRow = await db.getFirstAsync<{ id: number }>(
      'SELECT id FROM KJV_books WHERE name = ?',
      [toDbBookName(parsed.book)]
    );
    if (!bookRow) return null;

    let rows: VersePart[] = [];
    if (parsed.ranges.length === 0) {
      rows = await db.getAllAsync<VersePart>(
        'SELECT verse, text FROM KJV_verses WHERE book_id = ? AND chapter = ? ORDER BY verse',
        [bookRow.id, parsed.chapter]
      );
    } else {
      for (const [start, end] of parsed.ranges) {
        const part = await db.getAllAsync<VersePart>(
          'SELECT verse, text FROM KJV_verses WHERE book_id = ? AND chapter = ? AND verse >= ? AND verse <= ? ORDER BY verse',
          [bookRow.id, parsed.chapter, start, end]
        );
        rows = rows.concat(part);
      }
    }

    if (rows.length === 0) return null;
    return rows.map((r) => {
      const text = r.text.trim();
      const red = redFor(bookRow.id, parsed.chapter, r.verse, text);
      return red ? { verse: r.verse, text, red } : { verse: r.verse, text };
    });
  } catch (err) {
    console.warn('KJV lookup failed', err);
    throw err;
  }
}
