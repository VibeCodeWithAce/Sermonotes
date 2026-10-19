import * as SQLite from 'expo-sqlite';
import { importDatabaseFromAssetAsync } from 'expo-sqlite';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const KJV_ASSET_ID = require('../../assets/kjv.db');

const KJV_DB_NAME = 'kjv.db';

let kjvDb: SQLite.SQLiteDatabase | null = null;

async function getKjvDb(): Promise<SQLite.SQLiteDatabase> {
  if (kjvDb) return kjvDb;

  try {
    // Import asset DB — forceOverwrite to fix stale empty file from prior bug
    console.log('[KJV] Importing asset database (forceOverwrite)...');
    await importDatabaseFromAssetAsync(KJV_DB_NAME, {
      assetId: KJV_ASSET_ID,
      forceOverwrite: true,
    });
    console.log('[KJV] Import complete');

    kjvDb = await SQLite.openDatabaseAsync(KJV_DB_NAME);
    console.log('[KJV] Database opened');

    // Verify tables exist
    const tables = await kjvDb.getAllAsync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type='table'"
    );
    console.log('[KJV] Tables:', tables.map((t) => t.name));

    if (tables.length === 0) {
      throw new Error('KJV database has no tables after import');
    }
  } catch (err) {
    console.error('[KJV] Failed to open database:', err);
    kjvDb = null;
    throw err;
  }

  return kjvDb;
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
  console.log('[KJV] lookupKjvVerse called with:', reference);

  const parsed = parseReference(reference);
  console.log('[KJV] Parsed reference:', JSON.stringify(parsed));
  if (!parsed) return null;

  try {
    const db = await getKjvDb();
    const dbBook = toDbBookName(parsed.book);
    console.log('[KJV] Mapped book name:', parsed.book, '->', dbBook);

    const bookRow = await db.getFirstAsync<{ id: number }>(
      'SELECT id FROM KJV_books WHERE name = ?',
      [dbBook]
    );
    console.log('[KJV] Book lookup result:', JSON.stringify(bookRow));
    if (!bookRow) return null;

    let rows: { text: string }[];
    if (parsed.startVerse != null) {
      console.log('[KJV] Query: book_id=%d chapter=%d verse %d-%d', bookRow.id, parsed.chapter, parsed.startVerse, parsed.endVerse);
      rows = await db.getAllAsync<{ text: string }>(
        'SELECT text FROM KJV_verses WHERE book_id = ? AND chapter = ? AND verse >= ? AND verse <= ? ORDER BY verse',
        [bookRow.id, parsed.chapter, parsed.startVerse, parsed.endVerse!]
      );
    } else {
      console.log('[KJV] Query: book_id=%d chapter=%d (all verses)', bookRow.id, parsed.chapter);
      rows = await db.getAllAsync<{ text: string }>(
        'SELECT text FROM KJV_verses WHERE book_id = ? AND chapter = ? ORDER BY verse',
        [bookRow.id, parsed.chapter]
      );
    }

    console.log('[KJV] Rows returned:', rows.length);
    if (rows.length > 0) {
      console.log('[KJV] First row preview:', rows[0].text.substring(0, 80));
    }

    if (rows.length === 0) return null;
    return rows.map((r) => r.text.trim()).join(' ');
  } catch (err) {
    console.error('[KJV] Query error:', err);
    throw err;
  }
}
