import { Verse, Translation } from '../types';

const BASE_URL = 'https://bible-api.com';
const TIMEOUT_MS = 10000;

const TRANSLATION_MAP: Record<Translation, string> = {
  KJV: 'kjv',
  WEB: 'web',
  ASV: 'asv',
};

function formatReference(reference: string): string {
  return reference.toLowerCase().replace(/\s+/g, '+');
}

export async function fetchVerse(
  reference: string,
  translation: Translation = 'KJV',
  raw?: string,
): Promise<Verse | null> {
  const formatted = formatReference(reference);
  const translationParam = TRANSLATION_MAP[translation];
  const url = `${BASE_URL}/${formatted}?translation=${translationParam}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(url, { signal: controller.signal });

    if (!response.ok) {
      return null;
    }

    const data = await response.json();

    if (data.error) {
      return null;
    }

    return {
      reference: data.reference ?? reference,
      translation,
      text: data.text?.trim() ?? '',
      raw,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchMultipleVerses(
  references: string[],
  translation: Translation = 'KJV',
): Promise<Verse[]> {
  const results = await Promise.all(
    references.map((ref) => fetchVerse(ref, translation)),
  );

  return results.filter((v): v is Verse => v !== null);
}
