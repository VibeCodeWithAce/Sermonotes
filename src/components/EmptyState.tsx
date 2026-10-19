import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { ThemeColors } from '../types';

interface Props {
  colors: ThemeColors;
}

export function EmptyState({ colors }: Props) {
  return (
    <View style={styles.container}>
      <Text style={[styles.icon, { color: colors.textSecondary }]}>📝</Text>
      <Text style={[styles.title, { color: colors.textSecondary }]}>No Notes</Text>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        Tap the compose button to create your first note
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
    paddingBottom: 100,
  },
  icon: {
    fontSize: 48,
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 20,
  },
});
