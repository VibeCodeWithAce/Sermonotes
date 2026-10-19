export interface Note {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

export interface CachedVerse {
  reference: string;
  translation: string;
  text: string;
  fetchedAt: string;
}

export interface Settings {
  theme: 'light' | 'dark' | 'system';
  defaultTranslation: 'kjv' | 'web' | 'asv';
  fontSize: 'small' | 'medium' | 'large';
}

export type ThemeColors = {
  background: string;
  secondaryBg: string;
  text: string;
  textSecondary: string;
  separator: string;
  accent: string;
  accentLight: string;
  danger: string;
  toolbar: string;
};
