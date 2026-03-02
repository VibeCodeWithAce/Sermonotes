export type Theme = 'light' | 'dark' | 'system';

export type Translation = 'KJV' | 'WEB' | 'ASV';

export type Note = {
  id: string;
  title: string;
  content: string;
  plainText: string;
  verses: string[];
  createdAt: string;
  updatedAt: string;
};

export type Verse = {
  reference: string;
  translation: string;
  text: string;
  raw?: string; // Original text user typed (e.g., "Matt 7:7")
};

export type DetectedVerse = {
  raw: string;
  book: string;
  chapter: number;
  verseStart: number;
  verseEnd: number | null;
  fullReference: string;
};
