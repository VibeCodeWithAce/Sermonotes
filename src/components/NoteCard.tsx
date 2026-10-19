import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Note, ThemeColors } from '../types';
import { formatRelativeDate } from '../utils/dateHelpers';
import { isHtmlContent, getHtmlPreview } from '../utils/htmlHelpers';

interface Props {
  note: Note;
  colors: ThemeColors;
  onPress: () => void;
}

export function NoteCard({ note, colors, onPress }: Props) {
  const title = note.title || 'New Note';
  const preview = getPreview(note.content, note.title);
  const dateStr = formatRelativeDate(note.updatedAt);

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.container,
        { backgroundColor: pressed ? colors.secondaryBg : colors.background },
      ]}
    >
      <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
        {title}
      </Text>
      {preview ? (
        <Text style={[styles.preview, { color: colors.textSecondary }]} numberOfLines={1}>
          {preview}
        </Text>
      ) : null}
      <Text style={[styles.date, { color: colors.textSecondary }]}>{dateStr}</Text>
      <View style={[styles.separator, { backgroundColor: colors.separator }]} />
    </Pressable>
  );
}

function getPreview(content: string, title: string): string {
  if (!content) return '';
  if (isHtmlContent(content)) {
    return getHtmlPreview(content, 80);
  }
  // Legacy plain text fallback
  const lines = content.split('\n');
  if (lines.length > 1) {
    return lines.slice(1).join(' ').trim().substring(0, 80);
  }
  return '';
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    marginBottom: 2,
  },
  preview: {
    fontSize: 15,
    marginBottom: 2,
  },
  date: {
    fontSize: 13,
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginTop: 12,
  },
});
