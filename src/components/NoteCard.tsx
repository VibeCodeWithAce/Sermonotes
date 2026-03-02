import React, { useRef } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Swipeable from 'react-native-gesture-handler/Swipeable';
import { Note } from '../types';
import { useTheme } from '../context/ThemeContext';

type NoteCardProps = {
  note: Note;
  onPress: () => void;
  onDelete?: () => void;
};

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();

  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round(
    (startOfToday.getTime() - startOfDate.getTime()) / (1000 * 60 * 60 * 24),
  );

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) {
    return date.toLocaleDateString('en-US', { weekday: 'long' });
  }
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function CardContent({ note, onPress, colors, actualTheme }: {
  note: Note;
  onPress: () => void;
  colors: any;
  actualTheme: 'light' | 'dark';
}) {
  const previewText = note.plainText || note.content.replace(/<[^>]*>/g, ' ').trim();
  const preview = previewText.length > 80
    ? previewText.slice(0, 80) + '…'
    : previewText;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: colors.verseCardBackground,
          opacity: pressed ? 0.8 : 1,
        },
        actualTheme === 'light' && styles.shadow,
      ]}
    >
      <Text
        style={[styles.title, { color: colors.textPrimary }]}
        numberOfLines={1}
      >
        {note.title || 'Untitled Note'}
      </Text>

      {preview.length > 0 && (
        <Text
          style={[styles.preview, { color: colors.textSecondary }]}
          numberOfLines={2}
        >
          {preview}
        </Text>
      )}

      <View style={styles.bottomRow}>
        <Text style={[styles.date, { color: colors.textSecondary }]}>
          {formatDate(note.updatedAt)}
        </Text>
        {note.verses.length > 0 && (
          <View style={[styles.verseBadge, { backgroundColor: colors.border }]}>
            <Text style={[styles.verseBadgeText, { color: colors.textSecondary }]}>
              {note.verses.length} {note.verses.length === 1 ? 'verse' : 'verses'}
            </Text>
          </View>
        )}
      </View>
    </Pressable>
  );
}

export function NoteCard({ note, onPress, onDelete }: NoteCardProps) {
  const { colors, actualTheme } = useTheme();
  const swipeableRef = useRef<Swipeable>(null);

  if (!onDelete) {
    return (
      <CardContent
        note={note}
        onPress={onPress}
        colors={colors}
        actualTheme={actualTheme}
      />
    );
  }

  const renderRightActions = (
    _progress: Animated.AnimatedInterpolation<number>,
    dragX: Animated.AnimatedInterpolation<number>,
  ) => {
    const scale = dragX.interpolate({
      inputRange: [-100, 0],
      outputRange: [1, 0.5],
      extrapolate: 'clamp',
    });

    return (
      <Pressable
        onPress={() => {
          swipeableRef.current?.close();
          onDelete();
        }}
        style={styles.deleteAction}
      >
        <Animated.Text style={[styles.deleteText, { transform: [{ scale }] }]}>
          Delete
        </Animated.Text>
      </Pressable>
    );
  };

  return (
    <Swipeable
      ref={swipeableRef}
      renderRightActions={renderRightActions}
      overshootRight={false}
      rightThreshold={80}
    >
      <CardContent
        note={note}
        onPress={onPress}
        colors={colors}
        actualTheme={actualTheme}
      />
    </Swipeable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  shadow: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  title: {
    fontSize: 18,
    fontWeight: '500',
  },
  preview: {
    fontSize: 14,
    marginTop: 6,
    lineHeight: 20,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
  },
  date: {
    fontSize: 12,
  },
  verseBadge: {
    marginLeft: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  verseBadgeText: {
    fontSize: 11,
    fontWeight: '500',
  },
  deleteAction: {
    backgroundColor: '#FF3B30',
    justifyContent: 'center',
    alignItems: 'center',
    width: 90,
    borderRadius: 12,
    marginBottom: 12,
    marginLeft: 8,
  },
  deleteText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
});
