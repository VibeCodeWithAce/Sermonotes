import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  Modal,
  Animated,
  ActivityIndicator,
  ScrollView,
  PanResponder,
  Platform,
  Share,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import * as SQLite from 'expo-sqlite';
import { ThemeColors } from '../types';
import { fetchVerse, versesToPlainText, VersePart } from '../utils/bibleApi';
import { normalizeReference } from '../utils/referenceParser';
import { Icon } from './Icon';
import { haptic } from '../utils/haptics';
import { useApp } from '../context/AppContext';
import { useLayout } from '../utils/useLayout';

type Translation = 'kjv' | 'web' | 'asv';

interface Props {
  visible: boolean;
  reference: string;
  defaultTranslation: Translation;
  colors: ThemeColors;
  db: SQLite.SQLiteDatabase;
  onInsert: (reference: string, text: string, translation: string, verses: VersePart[]) => void;
  onClose: () => void;
  /** iPad: width of the notes list, so the card centres over the note. */
  leadingInset?: number;
}

const TRANSLATIONS: Array<{ key: Translation; label: string }> = [
  { key: 'kjv', label: 'KJV' },
  { key: 'web', label: 'WEB' },
  { key: 'asv', label: 'ASV' },
];

const SERIF = Platform.select({ ios: 'Georgia', default: 'serif' });

function displayReference(ref: string) {
  return ref.replace(/,(?=\d)/g, ', ');
}

export function VerseSheet({
  visible,
  reference,
  defaultTranslation,
  colors,
  db,
  onInsert,
  onClose,
  leadingInset = 0,
}: Props) {
  // iPad shows a centred card; phones keep the bottom sheet.
  const { height, isWide: asCard } = useLayout();
  const insets = useSafeAreaInsets();
  const { refreshStatusBar } = useApp();
  const progress = useRef(new Animated.Value(0)).current; // 0 hidden, 1 shown
  const dragY = useRef(new Animated.Value(0)).current;

  const [mounted, setMounted] = useState(visible);
  const [translation, setTranslation] = useState<Translation>(defaultTranslation);
  const [verseText, setVerseText] = useState('');
  const [verses, setVerses] = useState<VersePart[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const normalized = useMemo(() => normalizeReference(reference), [reference]);
  const label = TRANSLATIONS.find((t) => t.key === translation)?.label ?? translation.toUpperCase();

  // Slide in / out
  useEffect(() => {
    if (visible) {
      setMounted(true);
      setTranslation(defaultTranslation);
      setCopied(false);
      dragY.setValue(0);
      progress.setValue(0);
      Animated.spring(progress, {
        toValue: 1,
        useNativeDriver: true,
        damping: 22,
        stiffness: 220,
        mass: 0.9,
      }).start();
    } else if (mounted) {
      Animated.timing(progress, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => {
        setMounted(false);
        setTimeout(refreshStatusBar, 50);
      });
    }
  }, [visible]);

  // Load the verse
  useEffect(() => {
    if (!visible || !normalized) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchVerse(normalized, translation, db)
      .then((result) => {
        if (cancelled) return;
        setVerseText(result.text);
        setVerses(result.verses);
        setLoading(false);
      })
      .catch((err: Error) => {
        if (cancelled) return;
        const offline = /network/i.test(err?.message ?? '');
        if (translation !== 'kjv' && offline) {
          setError(`${label} needs an internet connection. KJV works offline.`);
        } else if (translation === 'kjv') {
          setError(`Couldn't find ${displayReference(normalized)}. Check the chapter and verse.`);
        } else {
          setError(`Couldn't load ${label} right now. Try again or switch to KJV.`);
        }
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [visible, normalized, translation]);

  // Drag down to dismiss
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => !asCard && g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_, g) => dragY.setValue(Math.max(0, g.dy)),
        onPanResponderRelease: (_, g) => {
          if (g.dy > 110 || g.vy > 1.1) {
            onClose();
          } else {
            Animated.spring(dragY, { toValue: 0, useNativeDriver: true, damping: 20, stiffness: 250 }).start();
          }
        },
      }),
    [onClose, asCard]
  );

  const ready = !loading && !error && !!verseText;
  const showNumbers = verses.length > 1 && verses.every((v) => v.verse > 0);
  const hasRed = verses.some((v) => v.red && v.red.length);

  const handleCopy = async () => {
    if (!ready) return;
    await Clipboard.setStringAsync(`“${versesToPlainText(verses)}” — ${displayReference(normalized)} (${label})`);
    haptic.success();
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const handleShare = async () => {
    if (!ready) return;
    haptic.tap();
    try {
      await Share.share({
        message: `“${versesToPlainText(verses)}”\n— ${displayReference(normalized)} (${label})`,
      });
    } catch {}
  };

  const handleInsert = () => {
    if (ready) onInsert(normalized, verseText, translation, verses);
  };

  if (!mounted) return null;

  const translateY = Animated.add(
    progress.interpolate({ inputRange: [0, 1], outputRange: [asCard ? 24 : height * 0.6, 0] }),
    dragY
  );

  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      supportedOrientations={['portrait', 'portrait-upside-down', 'landscape-left', 'landscape-right']}
      onRequestClose={onClose}
      onDismiss={refreshStatusBar}
    >
      <View style={[styles.overlay, asCard && [styles.overlayCard, { paddingLeft: leadingInset, paddingRight: insets.right }]]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close">
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundColor: '#000',
                opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0, 0.35] }),
              },
            ]}
          />
        </Pressable>

        <Animated.View
          {...panResponder.panHandlers}
          style={[
            styles.sheet,
            {
              backgroundColor: colors.elevated,
              maxHeight: height * 0.7,
              paddingBottom: Math.max(insets.bottom, 16) + 8,
              transform: [{ translateY }],
            },
            asCard && [styles.card, { opacity: progress }],
          ]}
        >
          {!asCard && (
            <View style={styles.handleRow}>
              <View style={[styles.handle, { backgroundColor: colors.separator }]} />
            </View>
          )}

          {/* Header */}
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.eyebrow, { color: colors.accentText }]}>Scripture</Text>
              <Text style={[styles.title, { color: colors.text }]} numberOfLines={2}>
                {displayReference(normalized)}
              </Text>
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Close"
              style={({ pressed }) => [styles.closeButton, { backgroundColor: colors.fill, opacity: pressed ? 0.6 : 1 }]}
            >
              <Icon name="close" size={13} color={colors.textSecondary} weight="bold" />
            </Pressable>
          </View>

          {/* Translation segmented control */}
          <View style={[styles.segmented, { backgroundColor: colors.fill }]}>
            {TRANSLATIONS.map((t) => {
              const selected = translation === t.key;
              return (
                <Pressable
                  key={t.key}
                  onPress={() => {
                    if (!selected) haptic.selection();
                    setTranslation(t.key);
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  style={[
                    styles.segment,
                    selected && [styles.segmentSelected, { backgroundColor: colors.elevated === '#FFFFFF' ? '#FFFFFF' : '#636366' }],
                  ]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      { color: colors.text, fontWeight: selected ? '600' : '500' },
                    ]}
                  >
                    {t.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Verse */}
          <ScrollView
            style={{ maxHeight: height * (asCard ? 0.42 : 0.32) }}
            contentContainerStyle={styles.verseContent}
            showsVerticalScrollIndicator={false}
          >
            {loading ? (
              <View style={styles.stateBox}>
                <ActivityIndicator color={colors.accent} />
              </View>
            ) : error ? (
              <View style={styles.stateBox}>
                <Text style={[styles.errorText, { color: colors.textSecondary }]}>{error}</Text>
              </View>
            ) : (
              <View style={[styles.quote, { borderLeftColor: colors.accent, backgroundColor: colors.accentLight }]}>
                <Text style={[styles.verseText, { color: colors.text }]} selectable>
                  {showNumbers || hasRed
                    ? verses.map((v, i) => (
                        <Text key={`${v.verse}-${i}`}>
                          {showNumbers && (
                            <Text style={[styles.verseNum, { color: colors.accentText }]}>
                              {v.verse}
                              {'\u2009'}
                            </Text>
                          )}
                          {segments(v).map((seg, j) =>
                            seg.red ? (
                              <Text key={j} style={[styles.wordsOfJesus, { color: colors.brandText }]}>
                                {seg.text}
                              </Text>
                            ) : (
                              seg.text
                            )
                          )}
                          {i < verses.length - 1 ? ' ' : ''}
                        </Text>
                      ))
                    : verseText}
                </Text>
              </View>
            )}
          </ScrollView>

          {/* Actions */}
          <View style={styles.actions}>
            <Pressable
              onPress={handleCopy}
              disabled={!ready}
              accessibilityRole="button"
              accessibilityLabel={copied ? 'Copied' : 'Copy verse'}
              style={({ pressed }) => [
                styles.secondaryButton,
                { backgroundColor: colors.fill, opacity: !ready ? 0.4 : pressed ? 0.6 : 1 },
              ]}
            >
              <Icon name={copied ? 'check' : 'copy'} size={18} color={colors.text} />
              <Text style={[styles.secondaryText, { color: colors.text }]}>{copied ? 'Copied' : 'Copy'}</Text>
            </Pressable>
            <Pressable
              onPress={handleShare}
              disabled={!ready}
              accessibilityRole="button"
              accessibilityLabel="Share verse"
              style={({ pressed }) => [
                styles.iconOnlyButton,
                { backgroundColor: colors.fill, opacity: !ready ? 0.4 : pressed ? 0.6 : 1 },
              ]}
            >
              <Icon name="share" size={18} color={colors.text} />
            </Pressable>
            <Pressable
              onPress={handleInsert}
              disabled={!ready}
              accessibilityRole="button"
              accessibilityLabel="Insert verse into note"
              style={({ pressed }) => [
                styles.primaryButton,
                { backgroundColor: colors.accent, opacity: !ready ? 0.45 : pressed ? 0.85 : 1 },
              ]}
            >
              <Text style={styles.primaryText}>Insert verse</Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

/** Split a verse into plain and words-of-Jesus pieces. */
function segments(v: VersePart): { text: string; red: boolean }[] {
  if (!v.red || !v.red.length) return [{ text: v.text, red: false }];
  const out: { text: string; red: boolean }[] = [];
  let at = 0;
  for (const [a, b] of v.red) {
    if (a > at) out.push({ text: v.text.slice(at, a), red: false });
    out.push({ text: v.text.slice(a, b), red: true });
    at = b;
  }
  if (at < v.text.length) out.push({ text: v.text.slice(at), red: false });
  return out;
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  overlayCard: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    width: 540,
    maxWidth: '88%',
    borderRadius: 24,
    paddingTop: 22,
    paddingBottom: 22,
    paddingHorizontal: 24,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 40,
    shadowOffset: { width: 0, height: 18 },
    elevation: 16,
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
  },
  handleRow: {
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 10,
  },
  handle: {
    width: 36,
    height: 5,
    borderRadius: 3,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 14,
    gap: 12,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  title: {
    fontFamily: SERIF,
    fontSize: 24,
    fontWeight: '700',
  },
  closeButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  segmented: {
    flexDirection: 'row',
    borderRadius: 9,
    padding: 2,
    marginBottom: 16,
  },
  segment: {
    flex: 1,
    height: 30,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentSelected: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 2,
  },
  segmentText: {
    fontSize: 13,
  },
  verseContent: {
    paddingBottom: 4,
  },
  stateBox: {
    minHeight: 96,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  quote: {
    borderLeftWidth: 3,
    borderTopRightRadius: 12,
    borderBottomRightRadius: 12,
    paddingVertical: 14,
    paddingLeft: 16,
    paddingRight: 14,
  },
  wordsOfJesus: { fontStyle: 'italic' },
  verseText: {
    fontFamily: SERIF,
    fontSize: 18,
    lineHeight: 28,
  },
  verseNum: {
    fontFamily: Platform.select({ ios: 'System', default: 'sans-serif' }),
    fontSize: 11,
    fontWeight: '700',
  },
  errorText: {
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'center',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 18,
  },
  secondaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 50,
    paddingHorizontal: 16,
    borderRadius: 14,
  },
  secondaryText: {
    fontSize: 16,
    fontWeight: '600',
  },
  iconOnlyButton: {
    width: 50,
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButton: {
    flex: 1,
    height: 50,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '600',
  },
});
