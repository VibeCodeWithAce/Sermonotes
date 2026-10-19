import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Modal,
  Animated,
  Dimensions,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { ThemeColors } from '../types';
import { fetchVerse } from '../utils/bibleApi';
import { normalizeReference } from '../utils/verseDetector';
import * as SQLite from 'expo-sqlite';

interface Props {
  visible: boolean;
  reference: string;
  defaultTranslation: 'kjv' | 'web' | 'asv';
  colors: ThemeColors;
  db: SQLite.SQLiteDatabase;
  onInsert: (reference: string, text: string, translation: string) => void;
  onClose: () => void;
}

const TRANSLATIONS: Array<{ key: 'kjv' | 'web' | 'asv'; label: string }> = [
  { key: 'kjv', label: 'KJV' },
  { key: 'web', label: 'WEB' },
  { key: 'asv', label: 'ASV' },
];

const SCREEN_HEIGHT = Dimensions.get('window').height;

export function VerseSheet({
  visible,
  reference,
  defaultTranslation,
  colors,
  db,
  onInsert,
  onClose,
}: Props) {
  const slideAnim = useRef(new Animated.Value(0)).current;
  const [selectedTranslation, setSelectedTranslation] = useState(defaultTranslation);
  const [verseText, setVerseText] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const normalized = normalizeReference(reference);

  useEffect(() => {
    if (visible) {
      setSelectedTranslation(defaultTranslation);
      slideAnim.setValue(0);
      Animated.spring(slideAnim, {
        toValue: 1,
        useNativeDriver: true,
        damping: 20,
        stiffness: 150,
      }).start();
    }
  }, [visible]);

  useEffect(() => {
    if (!visible || !normalized) return;
    setLoading(true);
    setError(null);
    fetchVerse(normalized, selectedTranslation, db)
      .then((result) => {
        setVerseText(result.text);
        setLoading(false);
      })
      .catch((err: Error) => {
        if (selectedTranslation !== 'kjv' && err.message?.includes('Network request failed')) {
          setError('No internet connection. Switch to KJV for offline access.');
        } else {
          setError('Could not load verse. Check your connection.');
        }
        setLoading(false);
      });
  }, [visible, normalized, selectedTranslation]);

  const handleInsert = () => {
    if (verseText) {
      onInsert(reference, verseText, selectedTranslation);
    }
  };

  const translateY = slideAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [SCREEN_HEIGHT * 0.5, 0],
  });

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        {/* Backdrop */}
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose}>
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundColor: '#000',
                opacity: slideAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, 0.4],
                }),
              },
            ]}
          />
        </Pressable>

        {/* Sheet */}
        <Animated.View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.secondaryBg,
              transform: [{ translateY }],
            },
          ]}
        >
          {/* Handle */}
          <View style={styles.handleRow}>
            <View style={[styles.handle, { backgroundColor: colors.separator }]} />
          </View>

          {/* Reference title */}
          <Text style={[styles.title, { color: colors.text }]}>{normalized}</Text>

          {/* Translation picker pills */}
          <View style={styles.pillRow}>
            {TRANSLATIONS.map((t) => (
              <Pressable
                key={t.key}
                onPress={() => setSelectedTranslation(t.key)}
                style={[
                  styles.pill,
                  {
                    backgroundColor:
                      selectedTranslation === t.key ? colors.accent : colors.separator,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.pillText,
                    {
                      color: selectedTranslation === t.key ? '#FFFFFF' : colors.textSecondary,
                      fontWeight: selectedTranslation === t.key ? '600' : '400',
                    },
                  ]}
                >
                  {t.label}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Verse text */}
          <ScrollView style={styles.verseScroll} contentContainerStyle={styles.verseContent}>
            {loading ? (
              <ActivityIndicator color={colors.accent} style={{ marginTop: 24 }} />
            ) : error ? (
              <Text style={[styles.errorText, { color: colors.danger }]}>{error}</Text>
            ) : (
              <Text style={[styles.verseText, { color: colors.text }]}>{verseText}</Text>
            )}
          </ScrollView>

          {/* Action buttons */}
          <View style={styles.buttonRow}>
            <Pressable
              onPress={onClose}
              style={[styles.cancelButton, { borderColor: colors.separator }]}
            >
              <Text style={[styles.cancelText, { color: colors.textSecondary }]}>Cancel</Text>
            </Pressable>
            <Pressable
              onPress={handleInsert}
              style={[
                styles.insertButton,
                { backgroundColor: colors.accent, opacity: loading || error ? 0.5 : 1 },
              ]}
              disabled={loading || !!error}
            >
              <Text style={styles.insertText}>Insert Verse</Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 40,
    maxHeight: SCREEN_HEIGHT * 0.55,
  },
  handleRow: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 4,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 2,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12,
  },
  pillRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
    paddingBottom: 16,
  },
  pill: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 20,
  },
  pillText: {
    fontSize: 14,
  },
  verseScroll: {
    maxHeight: 180,
    marginHorizontal: 20,
  },
  verseContent: {
    paddingBottom: 8,
  },
  verseText: {
    fontSize: 16,
    lineHeight: 24,
  },
  errorText: {
    fontSize: 15,
    textAlign: 'center',
    marginTop: 16,
  },
  buttonRow: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingTop: 16,
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelText: {
    fontSize: 16,
    fontWeight: '600',
  },
  insertButton: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  insertText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
