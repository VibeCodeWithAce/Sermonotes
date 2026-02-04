import { DetectedVerse } from '../types';

const BOOK_ABBREVIATIONS: Record<string, string> = {
  // Old Testament
  'gen': 'Genesis',
  'ge': 'Genesis',
  'genesis': 'Genesis',
  'ex': 'Exodus',
  'exod': 'Exodus',
  'exodus': 'Exodus',
  'lev': 'Leviticus',
  'leviticus': 'Leviticus',
  'num': 'Numbers',
  'numbers': 'Numbers',
  'deut': 'Deuteronomy',
  'dt': 'Deuteronomy',
  'deuteronomy': 'Deuteronomy',
  'josh': 'Joshua',
  'joshua': 'Joshua',
  'judg': 'Judges',
  'judges': 'Judges',
  'ruth': 'Ruth',
  '1 sam': '1 Samuel',
  '1 samuel': '1 Samuel',
  '2 sam': '2 Samuel',
  '2 samuel': '2 Samuel',
  '1 kings': '1 Kings',
  '1 kgs': '1 Kings',
  '2 kings': '2 Kings',
  '2 kgs': '2 Kings',
  '1 chron': '1 Chronicles',
  '1 chr': '1 Chronicles',
  '1 chronicles': '1 Chronicles',
  '2 chron': '2 Chronicles',
  '2 chr': '2 Chronicles',
  '2 chronicles': '2 Chronicles',
  'ezra': 'Ezra',
  'neh': 'Nehemiah',
  'nehemiah': 'Nehemiah',
  'esth': 'Esther',
  'esther': 'Esther',
  'job': 'Job',
  'ps': 'Psalms',
  'psalm': 'Psalms',
  'psalms': 'Psalms',
  'prov': 'Proverbs',
  'pr': 'Proverbs',
  'proverbs': 'Proverbs',
  'eccl': 'Ecclesiastes',
  'eccles': 'Ecclesiastes',
  'ecclesiastes': 'Ecclesiastes',
  'song': 'Song of Solomon',
  'song of solomon': 'Song of Solomon',
  'sos': 'Song of Solomon',
  'isa': 'Isaiah',
  'isaiah': 'Isaiah',
  'jer': 'Jeremiah',
  'jeremiah': 'Jeremiah',
  'lam': 'Lamentations',
  'lamentations': 'Lamentations',
  'ezek': 'Ezekiel',
  'ezekiel': 'Ezekiel',
  'dan': 'Daniel',
  'daniel': 'Daniel',
  'hos': 'Hosea',
  'hosea': 'Hosea',
  'joel': 'Joel',
  'amos': 'Amos',
  'obad': 'Obadiah',
  'obadiah': 'Obadiah',
  'jonah': 'Jonah',
  'mic': 'Micah',
  'micah': 'Micah',
  'nah': 'Nahum',
  'nahum': 'Nahum',
  'hab': 'Habakkuk',
  'habakkuk': 'Habakkuk',
  'zeph': 'Zephaniah',
  'zephaniah': 'Zephaniah',
  'hag': 'Haggai',
  'haggai': 'Haggai',
  'zech': 'Zechariah',
  'zechariah': 'Zechariah',
  'mal': 'Malachi',
  'malachi': 'Malachi',

  // New Testament
  'matt': 'Matthew',
  'mt': 'Matthew',
  'matthew': 'Matthew',
  'mk': 'Mark',
  'mark': 'Mark',
  'lk': 'Luke',
  'luke': 'Luke',
  'jn': 'John',
  'john': 'John',
  'acts': 'Acts',
  'rom': 'Romans',
  'romans': 'Romans',
  '1 cor': '1 Corinthians',
  '1 co': '1 Corinthians',
  '1 corinthians': '1 Corinthians',
  '2 cor': '2 Corinthians',
  '2 co': '2 Corinthians',
  '2 corinthians': '2 Corinthians',
  'gal': 'Galatians',
  'galatians': 'Galatians',
  'eph': 'Ephesians',
  'ephesians': 'Ephesians',
  'phil': 'Philippians',
  'philippians': 'Philippians',
  'col': 'Colossians',
  'colossians': 'Colossians',
  '1 thess': '1 Thessalonians',
  '1 th': '1 Thessalonians',
  '1 thessalonians': '1 Thessalonians',
  '2 thess': '2 Thessalonians',
  '2 th': '2 Thessalonians',
  '2 thessalonians': '2 Thessalonians',
  '1 tim': '1 Timothy',
  '1 timothy': '1 Timothy',
  '2 tim': '2 Timothy',
  '2 timothy': '2 Timothy',
  'tit': 'Titus',
  'titus': 'Titus',
  'philem': 'Philemon',
  'philemon': 'Philemon',
  'heb': 'Hebrews',
  'hebrews': 'Hebrews',
  'jas': 'James',
  'james': 'James',
  '1 pet': '1 Peter',
  '1 pe': '1 Peter',
  '1 peter': '1 Peter',
  '2 pet': '2 Peter',
  '2 pe': '2 Peter',
  '2 peter': '2 Peter',
  '1 jn': '1 John',
  '1 john': '1 John',
  '2 jn': '2 John',
  '2 john': '2 John',
  '3 jn': '3 John',
  '3 john': '3 John',
  'jude': 'Jude',
  'rev': 'Revelation',
  'revelation': 'Revelation',
};

// Build regex pattern from all abbreviation keys, longest first to avoid partial matches
const bookPatterns = Object.keys(BOOK_ABBREVIATIONS)
  .sort((a, b) => b.length - a.length)
  .map((key) => key.replace(/\s/g, '\\s+'))
  .join('|');

const VERSE_REGEX = new RegExp(
  `\\b(${bookPatterns})\\.?\\s+(\\d+):(\\d+)(?:\\s*-\\s*(\\d+))?\\b`,
  'gi',
);

export function detectVerses(text: string): DetectedVerse[] {
  const results: DetectedVerse[] = [];
  let match: RegExpExecArray | null;

  // Reset regex state
  VERSE_REGEX.lastIndex = 0;

  while ((match = VERSE_REGEX.exec(text)) !== null) {
    const raw = match[0];
    const bookRaw = match[1];
    const chapter = parseInt(match[2], 10);
    const verseStart = parseInt(match[3], 10);
    const verseEnd = match[4] ? parseInt(match[4], 10) : null;

    const book = getFullBookName(bookRaw);
    if (!book) continue;

    const fullReference = verseEnd
      ? `${book} ${chapter}:${verseStart}-${verseEnd}`
      : `${book} ${chapter}:${verseStart}`;

    results.push({
      raw,
      book,
      chapter,
      verseStart,
      verseEnd,
      fullReference,
    });
  }

  return results;
}

export function getFullBookName(abbreviation: string): string | null {
  const normalized = abbreviation.trim().toLowerCase().replace(/\.\s*$/, '');
  return BOOK_ABBREVIATIONS[normalized] ?? null;
}
