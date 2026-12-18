import React from 'react';
import { StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

/**
 * A soft wash of the icon's red at the top of a screen, fading into the page.
 * Rendered behind everything (absolute, no touches). Uses the same height everywhere
 * so a copy inside a nav bar lines up pixel for pixel with the one behind the page.
 */
export const GLOW_HEIGHT = 300;

export function BrandGlow({ isDark }: { isDark: boolean }) {
  return (
    <LinearGradient
      pointerEvents="none"
      colors={
        isDark
          ? ['rgba(179,67,58,0.55)', 'rgba(122,36,32,0.25)', 'rgba(0,0,0,0)']
          : ['rgba(179,67,58,0.30)', 'rgba(179,67,58,0.11)', 'rgba(179,67,58,0)']
      }
      locations={[0, 0.5, 1]}
      style={styles.glow}
    />
  );
}

const styles = StyleSheet.create({
  glow: { position: 'absolute', top: 0, left: 0, right: 0, height: GLOW_HEIGHT },
});
