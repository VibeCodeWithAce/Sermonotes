export interface Note {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  /** 1 when pinned to the top of the list */
  pinned?: number;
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
  /** '1' once the welcome screen has been seen */
  onboarded?: string;
}

export type ThemeColors = {
  background: string;
  secondaryBg: string;
  text: string;
  textSecondary: string;
  separator: string;
  accent: string;
  /** Gold that stays readable as text on the background */
  accentText: string;
  accentLight: string;
  /** Raised surfaces: sheets, grouped list rows */
  elevated: string;
  /** Subtle control fills: segmented controls, chips */
  fill: string;
  danger: string;
  toolbar: string;
  /** The icon's red: compose button, nav buttons, top glow */
  brand: string;
  /** Red tuned for text and icons on this background */
  brandText: string;
  /** Tint over the open note's row in the iPad sidebar */
  selected: string;
};
