import React, { useRef } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import ReanimatedSwipeable, {
  SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';
import { Note, ThemeColors } from '../types';
import { formatListDate } from '../utils/dateHelpers';
import { isHtmlContent, getHtmlPreview } from '../utils/htmlHelpers';
import { Icon } from './Icon';
import { haptic } from '../utils/haptics';

interface Props {
  note: Note;
  colors: ThemeColors;
  isFirst: boolean;
  isLast: boolean;
  selected?: boolean;
  onPress: () => void;
  onLongPress: () => void;
  onTogglePin: () => void;
  onDelete: () => void;
}

const ACTION_WIDTH = 76;

export function NoteCard({ note, colors, isFirst, isLast, selected, onPress, onLongPress, onTogglePin, onDelete }: Props) {
  const swipeRef = useRef<SwipeableMethods>(null);
  const title = note.title?.trim() || 'New Note';
  const preview = getPreview(note.content) || 'No additional text';
  const dateStr = formatListDate(note.updatedAt);

  const radius = {
    borderTopLeftRadius: isFirst ? 12 : 0,
    borderTopRightRadius: isFirst ? 12 : 0,
    borderBottomLeftRadius: isLast ? 12 : 0,
    borderBottomRightRadius: isLast ? 12 : 0,
  };

  const renderRightActions = () => (
    <View style={styles.actions}>
      <Pressable
        onPress={() => {
          haptic.selection();
          swipeRef.current?.close();
          onTogglePin();
        }}
        accessibilityRole="button"
        accessibilityLabel={note.pinned ? 'Unpin note' : 'Pin note'}
        style={[styles.action, { backgroundColor: '#F2A93B' }]}
      >
        <Icon name={note.pinned ? 'unpin' : 'pin'} size={20} color="#FFFFFF" />
      </Pressable>
      <Pressable
        onPress={() => {
          haptic.warning();
          onDelete();
        }}
        accessibilityRole="button"
        accessibilityLabel="Delete note"
        style={[styles.action, { backgroundColor: colors.danger }]}
      >
        <Icon name="trash" size={20} color="#FFFFFF" />
      </Pressable>
    </View>
  );

  return (
    <View style={[styles.clip, radius, { backgroundColor: colors.elevated }]}>
      <ReanimatedSwipeable
        ref={swipeRef}
        friction={1.6}
        rightThreshold={40}
        overshootRight={false}
        renderRightActions={renderRightActions}
        onSwipeableWillOpen={() => haptic.selection()}
      >
        <Pressable
          onPress={onPress}
          onLongPress={() => {
            haptic.tap();
            onLongPress();
          }}
          delayLongPress={350}
          accessibilityRole="button"
          accessibilityLabel={`${title}, ${dateStr}`}
          accessibilityState={{ selected: !!selected }}
          // The row must stay opaque: colors.fill is translucent, and the pin/delete
          // actions sit behind the row, so a translucent pressed state showed them through.
          style={[styles.row, { backgroundColor: colors.elevated }]}
        >
          {({ pressed }) => (
          <>
          {selected && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.selected }]} />}
          {pressed && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.fill }]} />}
          <View style={styles.titleRow}>
            {note.pinned ? <Icon name="pin" size={12} color={colors.accent} style={styles.pinIcon} /> : null}
            <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>
              {title}
            </Text>
          </View>
          <Text style={styles.metaLine} numberOfLines={1}>
            <Text style={{ color: colors.text }}>{dateStr}</Text>
            <Text style={{ color: colors.textSecondary }}>{'   '}{preview}</Text>
          </Text>
          </>
          )}
        </Pressable>
      </ReanimatedSwipeable>
      {!isLast && (
        <View style={[styles.separator, { backgroundColor: colors.separator }]} />
      )}
    </View>
  );
}

function getPreview(content: string): string {
  if (!content) return '';
  if (isHtmlContent(content)) return getHtmlPreview(content, 100);
  const lines = content.split('\n');
  return lines.length > 1 ? lines.slice(1).join(' ').trim().substring(0, 100) : '';
}

const styles = StyleSheet.create({
  clip: {
    marginHorizontal: 16,
    overflow: 'hidden',
  },
  row: {
    paddingHorizontal: 16,
    paddingVertical: 11,
    minHeight: 64,
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 3,
  },
  pinIcon: {
    marginRight: 5,
  },
  title: {
    flex: 1,
    fontSize: 17,
    fontWeight: '600',
  },
  metaLine: {
    fontSize: 15,
  },
  separator: {
    position: 'absolute',
    left: 16,
    right: 0,
    bottom: 0,
    height: StyleSheet.hairlineWidth,
  },
  actions: {
    flexDirection: 'row',
  },
  action: {
    width: ACTION_WIDTH,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
