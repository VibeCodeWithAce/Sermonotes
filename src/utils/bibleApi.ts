import AsyncStorage from '@react-native-async-storage/async-storage';
import { Verse, Translation } from '../types';

const BASE_URL = 'https://bible-api.com';
const TIMEOUT_MS = 10000;
const CACHE_KEY = 'sermonotes_verse_cache_v1';

const TRANSLATION_MAP: Record<Translation, string> = {
  KJV: 'kjv',
  WEB: 'web',
  ASV: 'asv',
};

const memoryCache = new Map<string, Verse>();
let cacheHydrated = false;

function formatReference(reference: string): string {
  return reference.toLowerCase().replace(/\s+/g, '+');
}

function normalizeKey(reference: string, translation: Translation): string {
  return `${translation}:${reference.trim().toLowerCase()}`;
}

async function hydrateCache(): Promise<void> {
  if (cacheHydrated) return;
  cacheHydrated = true;

  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, Verse>;
    Object.entries(parsed).forEach(([key, value]) => {
      if (value?.reference && value?.text) {
        memoryCache.set(key, value);
      }
    });
  } catch {
    // ignore malformed cache
  }
}

async function persistCache(): Promise<void> {
  try {
    const entries = Array.from(memoryCache.entries()).slice(-100);
    const payload = Object.fromEntries(entries);
    await AsyncStorage.setItem(CACHE_KEY, JSON.stringify(payload));
  } catch {
    // ignore cache write failures
  }
}

async function fetchVerseNetwork(
  reference: string,
  translation: Translation,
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

export async function fetchVerse(
  reference: string,
  translation: Translation = 'KJV',
  raw?: string,
): Promise<Verse | null> {
  await hydrateCache();
  const key = normalizeKey(reference, translation);

  if (memoryCache.has(key)) {
    return memoryCache.get(key)!;
  }

  const firstTry = await fetchVerseNetwork(reference, translation, raw);
  const verse = firstTry ?? (await fetchVerseNetwork(reference, translation, raw));

  if (verse) {
    memoryCache.set(key, verse);
    await persistCache();
    return verse;
  }

  return memoryCache.get(key) ?? null;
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
