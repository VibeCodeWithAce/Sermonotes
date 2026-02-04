import React, { useRef, useState } from 'react';
import {
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Translation, Verse } from '../types';
import { useTheme } from '../context/ThemeContext';

const TRANSLATIONS: { value: Translation; label: string }[] = [
  { value: 'KJV', label: 'KJV' },
  { value: 'WEB', label: 'WEB' },
  { value: 'ASV', label: 'ASV' },
];

type VerseCardProps = {
  verse: Verse;
  onRemove?: () => void;
  onTranslationChange?: (newTranslation: Translation) => void;
  onInsert?: () => void;
};

export function VerseCard({ verse, onRemove, onTranslationChange, onInsert }: VerseCardProps) {
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(true);
  const [pickerVisible, setPickerVisible] = useState(false);
  const animValue = useRef(new Animated.Value(1)).current;

  const toggle = () => {
    Animated.timing(animValue, {
      toValue: expanded ? 0 : 1,
      duration: 250,
      useNativeDriver: false,
    }).start();
    setExpanded((prev) => !prev);
  };

  const bodyHeight = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 200],
  });

  const bodyOpacity = animValue.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 1],
  });

  const handleTranslationSelect = (t: Translation) => {
    setPickerVisible(false);
    if (t !== verse.translation && onTranslationChange) {
      onTranslationChange(t);
    }
  };

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.verseCardBackground,
          borderLeftColor: colors.accent,
        },
      ]}
    >
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.bookIcon}>📖</Text>
        <Text style={[styles.reference, { color: colors.accent }]}>
          {verse.reference}
        </Text>

        {/* Translation badge / picker trigger */}
        <Pressable
          onPress={() => onTranslationChange && setPickerVisible(true)}
          style={[styles.badge, { backgroundColor: colors.border }]}
        >
          <Text style={[styles.badgeText, { color: colors.textSecondary }]}>
            {verse.translation} {onTranslationChange ? '▼' : ''}
          </Text>
        </Pressable>

        <View style={styles.headerRight}>
          {onRemove && (
            <Pressable onPress={onRemove} hitSlop={8} style={styles.removeBtn}>
              <Text style={[styles.removeText, { color: colors.textSecondary }]}>
                ✕
              </Text>
            </Pressable>
          )}
          <Pressable onPress={toggle} hitSlop={8}>
            <Text style={[styles.chevron, { color: colors.textSecondary }]}>
              {expanded ? '▾' : '▸'}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Body */}
      <Animated.View
        style={[styles.body, { maxHeight: bodyHeight, opacity: bodyOpacity }]}
      >
        <Text style={[styles.verseText, { color: colors.textPrimary }]}>
          {verse.text}
        </Text>

        {/* Footer: Insert button */}
        {onInsert && (
          <Pressable
            onPress={onInsert}
            style={[styles.insertBtn, { borderColor: colors.accent }]}
          >
            <Text style={[styles.insertBtnText, { color: colors.accent }]}>
              Insert in Note
            </Text>
          </Pressable>
        )}
      </Animated.View>

      {/* Translation picker modal */}
      <Modal
        visible={pickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerVisible(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setPickerVisible(false)}
        >
          <View style={[styles.modalContent, { backgroundColor: colors.background }]}>
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>
              Select Translation
            </Text>
            {TRANSLATIONS.map((t) => (
              <Pressable
                key={t.value}
                style={[
                  styles.modalOption,
                  { borderBottomColor: colors.border },
                ]}
                onPress={() => handleTranslationSelect(t.value)}
              >
                <Text style={[styles.modalOptionText, { color: colors.textPrimary }]}>
                  {t.label}
                </Text>
                {verse.translation === t.value && (
                  <Text style={[styles.modalCheck, { color: colors.accent }]}>✓</Text>
                )}
              </Pressable>
            ))}
            <Pressable
              style={styles.modalCancel}
              onPress={() => setPickerVisible(false)}
            >
              <Text style={[styles.modalCancelText, { color: colors.textSecondary }]}>
                Cancel
              </Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderLeftWidth: 3,
    borderTopRightRadius: 12,
    borderBottomRightRadius: 12,
    borderTopLeftRadius: 0,
    borderBottomLeftRadius: 0,
    padding: 16,
    marginVertical: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bookIcon: {
    fontSize: 14,
    marginRight: 6,
  },
  reference: {
    fontSize: 15,
    fontWeight: '600',
  },
  badge: {
    marginLeft: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '500',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 'auto',
    gap: 12,
  },
  removeBtn: {
    padding: 2,
  },
  removeText: {
    fontSize: 16,
    fontWeight: '600',
  },
  chevron: {
    fontSize: 18,
  },
  body: {
    marginTop: 10,
    overflow: 'hidden',
  },
  verseText: {
    fontSize: 14,
    fontStyle: 'italic',
    lineHeight: 22,
  },
  insertBtn: {
    marginTop: 12,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  insertBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: 260,
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 20,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
    textAlign: 'center',
  },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modalOptionText: {
    fontSize: 16,
  },
  modalCheck: {
    fontSize: 18,
    fontWeight: '600',
  },
  modalCancel: {
    marginTop: 12,
    alignItems: 'center',
  },
  modalCancelText: {
    fontSize: 15,
  },
});
