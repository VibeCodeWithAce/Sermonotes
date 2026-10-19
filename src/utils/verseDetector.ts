import { BIBLE_BOOKS } from '../constants/books';

/**
 * Normalize a raw matched reference to canonical form for API calls.
 * E.g., "Jn 3:16" → "John 3:16", "1 Cor 13:4-7" → "1 Corinthians 13:4-7"
 */
export function normalizeReference(raw: string): string {
  const trimmed = raw.trim();

  // Split into book part and chapter:verse part
  // Match optional number prefix, then book name, then chapter/verse
  const match = trimmed.match(
    /^(\d?\s*)?([a-zA-Z][a-zA-Z\s.]*?)\s*\.?\s+(\d{1,3}(?:\s*:\s*\d{1,3}(?:\s*[-\u2013]\s*\d{1,3})?)?)$/
  );
  if (!match) return trimmed;

  const prefix = (match[1] || '').trim();
  const bookPart = match[2].trim().replace(/\.$/, '');
  const cvPart = match[3].replace(/\s+/g, '').replace(/\u2013/g, '-');

  const searchBook = ((prefix ? prefix + ' ' : '') + bookPart).toLowerCase();

  for (const book of BIBLE_BOOKS) {
    if (book.name.toLowerCase() === searchBook) {
      return book.name + ' ' + cvPart;
    }
    for (const abbr of book.abbrevs) {
      if (abbr === searchBook) {
        return book.name + ' ' + cvPart;
      }
    }
  }

  // If no match found, capitalize first letter and return as-is
  return trimmed;
}
