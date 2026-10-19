import * as SQLite from 'expo-sqlite';
import { lookupKjvVerse } from './kjvDb';

export interface VerseResult {
  reference: string;
  text: string;
  translation: string;
}

export async function fetchVerse(
  reference: string,
  translation: 'kjv' | 'web' | 'asv',
  db: SQLite.SQLiteDatabase
): Promise<VerseResult> {
  // KJV: use bundled offline database
  if (translation === 'kjv') {
    const text = await lookupKjvVerse(reference);
    if (text) {
      return { reference, text, translation };
    }
    throw new Error('Verse not found in KJV database');
  }

  // WEB/ASV: check cache first
  const cached = await db.getFirstAsync<{ text: string }>(
    'SELECT text FROM cached_verses WHERE reference = ? AND translation = ?',
    [reference, translation]
  );
  if (cached) {
    return { reference, text: cached.text, translation };
  }

  // Fetch from API
  const encoded = encodeURIComponent(reference);
  const url = `https://bible-api.com/${encoded}?translation=${translation}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch verse: ${response.status}`);
  }
  const data = await response.json();
  const text = (data.text || '').trim().replace(/\n/g, ' ');

  if (!text) {
    throw new Error('Verse not found');
  }

  // Cache result
  await db.runAsync(
    'INSERT OR REPLACE INTO cached_verses (reference, translation, text, fetchedAt) VALUES (?, ?, ?, ?)',
    [reference, translation, text, new Date().toISOString()]
  );

  return { reference, text, translation };
}
