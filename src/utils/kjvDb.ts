import * as SQLite from 'expo-sqlite';
import { importDatabaseFromAssetAsync } from 'expo-sqlite';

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

function parseReference(ref: string): {
  book: string;
  chapter: number;
  startVerse?: number;
  endVerse?: number;
} | null {
  const match = ref.match(/^(.+?)\s+(\d+)(?::(\d+)(?:\s*[-\u2013]\s*(\d+))?)?$/);
  if (!match) return null;
  return {
    book: match[1],
    chapter: parseInt(match[2], 10),
    startVerse: match[3] ? parseInt(match[3], 10) : undefined,
    endVerse: match[4]
      ? parseInt(match[4], 10)
      : match[3]
        ? parseInt(match[3], 10)
        : undefined,
  };
}

export async function lookupKjvVerse(reference: string): Promise<string | null> {

  const parsed = parseReference(reference);
  if (!parsed) return null;

  try {
    const db = await getKjvDb();
    const dbBook = toDbBookName(parsed.book);

    const bookRow = await db.getFirstAsync<{ id: number }>(
      'SELECT id FROM KJV_books WHERE name = ?',
      [dbBook]
    );
    if (!bookRow) return null;

    let rows: { text: string }[];
    if (parsed.startVerse != null) {
      rows = await db.getAllAsync<{ text: string }>(
        'SELECT text FROM KJV_verses WHERE book_id = ? AND chapter = ? AND verse >= ? AND verse <= ? ORDER BY verse',
        [bookRow.id, parsed.chapter, parsed.startVerse, parsed.endVerse!]
      );
    } else {
      rows = await db.getAllAsync<{ text: string }>(
        'SELECT text FROM KJV_verses WHERE book_id = ? AND chapter = ? ORDER BY verse',
        [bookRow.id, parsed.chapter]
      );
    }

    if (rows.length === 0) return null;
    return rows.map((r) => r.text.trim()).join(' ');
  } catch (err) {
    console.warn('KJV lookup failed', err);
    throw err;
  }
}
