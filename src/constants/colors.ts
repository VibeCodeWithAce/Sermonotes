const light = {
  background: '#FAF9F6',
  surface: '#FFFFFF',
  textPrimary: '#1C1C1E',
  textSecondary: '#8E8E93',
  accent: '#C9A86C',
  verseCardBackground: '#FDF8F0',
  success: '#34C759',
  border: '#E5E5E7',
};

const dark = {
  background: '#1C1C1E',
  surface: '#2C2C2E',
  textPrimary: '#FFFFFF',
  textSecondary: '#8E8E93',
  accent: '#C9A86C',
  verseCardBackground: '#2C2C2E',
  success: '#34C759',
  border: '#3A3A3C',
};

export const Colors = { light, dark };

export type Theme = keyof typeof Colors;

export function getColors(theme: Theme) {
  return Colors[theme];
}
