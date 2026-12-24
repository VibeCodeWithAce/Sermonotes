import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Image,
  Animated,
  Easing,
  Platform,
  ScrollView,
  AccessibilityInfo,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemeColors } from '../types';
import { useLayout } from '../utils/useLayout';
import { haptic } from '../utils/haptics';

const SERIF = Platform.select({ ios: 'Georgia', default: 'serif' });

// The welcome screen is always dark with the icon's red at the top, whatever the theme.
const GOLD = '#D4A853';
const C = {
  text: '#FFFFFF',
  muted: '#9A9AA0',
  noteBg: '#1C1C1E',
  noteBody: '#E5E5EA',
  noteMeta: '#8E8E93',
  verseBg: '#2A2418',
  verseText: '#F2EBDD',
  refBg: 'rgba(212,168,83,0.18)',
  refPressed: 'rgba(212,168,83,0.38)',
};

const LEAD = 'Pastor opened with ';
const REF = 'John 3:16';
const TAIL = ' and spoke about grace';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface Props {
  colors: ThemeColors;
  onDone: () => void;
}

/** A sample note that types a reference, "taps" it, and shows the verse appear. */
function DemoNote() {
  const [refChars, setRefChars] = useState(0);
  const [tailChars, setTailChars] = useState(0);
  const [highlight, setHighlight] = useState<'none' | 'on' | 'pressed'>('none');
  const [cursorOn, setCursorOn] = useState(true);

  const enter = useRef(new Animated.Value(0)).current;
  const verse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let cancelled = false;
    const blink = setInterval(() => setCursorOn((c) => !c), 530);

    const showFinal = () => {
      setRefChars(REF.length);
      setTailChars(TAIL.length);
      setHighlight('on');
      enter.setValue(1);
      verse.setValue(1);
    };

    (async () => {
      const reduceMotion = await AccessibilityInfo.isReduceMotionEnabled().catch(() => false);
      if (cancelled) return;
      if (reduceMotion) return showFinal();

      Animated.timing(enter, {
        toValue: 1,
        duration: 600,
        delay: 250,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
      await wait(1100);

      // Type the reference.
      for (let i = 1; i <= REF.length && !cancelled; i++) {
        setRefChars(i);
        await wait(75);
      }
      if (cancelled) return;
      await wait(250);
      setHighlight('on'); // detected
      await wait(700);

      // "Tap" it.
      setHighlight('pressed');
      await wait(180);
      if (cancelled) return;
      setHighlight('on');
      Animated.spring(verse, { toValue: 1, useNativeDriver: true, damping: 18, stiffness: 160 }).start();
      await wait(650);

      // Finish the sentence.
      for (let i = 1; i <= TAIL.length && !cancelled; i++) {
        setTailChars(i);
        await wait(45);
      }
    })();

    return () => {
      cancelled = true;
      clearInterval(blink);
    };
  }, []);

  const refStyle =
    highlight === 'none'
      ? { color: C.noteBody }
      : { color: GOLD, fontWeight: '600' as const, backgroundColor: highlight === 'pressed' ? C.refPressed : C.refBg };

  return (
    <Animated.View
      style={[
        styles.note,
        {
          opacity: enter,
          transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }],
        },
      ]}
      accessible
      accessibilityLabel="Example note. Typing John 3:16 highlights it, and tapping it brings the verse into your note."
    >
      <Text style={styles.noteMeta}>SUNDAY SERVICE · 14:06</Text>
      <Text style={styles.noteTitle}>God so loved</Text>
      <Text style={styles.noteBody}>
        {LEAD}
        <Text style={refStyle}>{REF.slice(0, refChars)}</Text>
        {TAIL.slice(0, tailChars)}
        <Text style={{ color: cursorOn ? GOLD : 'transparent', fontWeight: '300' }}>|</Text>
      </Text>

      <Animated.View
        style={[
          styles.verse,
          {
            opacity: verse,
            transform: [
              { translateY: verse.interpolate({ inputRange: [0, 1], outputRange: [-8, 0] }) },
              { scale: verse.interpolate({ inputRange: [0, 1], outputRange: [0.97, 1] }) },
            ],
          },
        ]}
      >
        <Text style={styles.verseText}>For God so loved the world, that he gave his only begotten Son…</Text>
        <Text style={styles.verseRef}>JOHN 3:16 · KJV</Text>
      </Animated.View>
    </Animated.View>
  );
}

export function Welcome({ onDone }: Props) {
  const insets = useSafeAreaInsets();
  const { isWide } = useLayout();
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fade, { toValue: 1, duration: 500, useNativeDriver: true }).start();
  }, []);

  return (
    <View style={styles.container}>
      <StatusBar style="light" />
      <LinearGradient
        colors={['#B3433A', '#7A2420', '#000000']}
        locations={[0, 0.34, 0.54]}
        style={StyleSheet.absoluteFill}
      />

      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 28 }, isWide && styles.contentWide]}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <Animated.View style={[styles.brand, { opacity: fade }]}>
          <Image source={require('../../assets/app-icon.png')} style={[styles.appIcon, isWide && styles.appIconWide]} />
          <Text style={[styles.title, isWide && styles.titleWide]} accessibilityRole="header">
            Scriptures
          </Text>
          <Text style={[styles.tagline, isWide && styles.taglineWide]}>Where your notes meet the Word.</Text>
        </Animated.View>

        <DemoNote />

        <Text style={[styles.caption, styles.captionStrong]}>Type a verse, tap it, and it's in your note.</Text>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + (isWide ? 40 : 16) }, isWide && styles.footerWide]}>
        <Pressable
          onPress={() => {
            haptic.success();
            onDone();
          }}
          accessibilityRole="button"
          style={({ pressed }) => [styles.button, { opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }]}
        >
          <Text style={styles.buttonText}>Get started</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  content: { paddingHorizontal: 24, paddingBottom: 24 },

  // iPad: the same column, centred on the bigger screen
  contentWide: { flexGrow: 1, justifyContent: 'center', width: '100%', maxWidth: 588, alignSelf: 'center' },
  appIconWide: { width: 112, height: 112, borderRadius: 26 },
  titleWide: { fontSize: 50 },
  taglineWide: { fontSize: 20, marginTop: 6 },
  footerWide: { width: '100%', maxWidth: 448, alignSelf: 'center' },

  brand: { alignItems: 'center' },
  appIcon: {
    width: 76,
    height: 76,
    borderRadius: 18,
  },
  title: { fontFamily: SERIF, fontSize: 34, fontWeight: '600', color: C.text, marginTop: 14 },
  tagline: { fontFamily: SERIF, fontStyle: 'italic', fontSize: 15.5, color: 'rgba(255,255,255,0.78)', marginTop: 3 },

  note: {
    marginTop: 30,
    backgroundColor: C.noteBg,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 18,
    shadowColor: '#000',
    shadowOpacity: 0.55,
    shadowRadius: 25,
    shadowOffset: { width: 0, height: 20 },
    elevation: 12,
  },
  noteMeta: { fontSize: 11, color: C.noteMeta, letterSpacing: 0.5 },
  noteTitle: { fontSize: 19, fontWeight: '700', color: C.text, marginTop: 3, marginBottom: 9 },
  noteBody: { fontSize: 15, lineHeight: 23, color: C.noteBody },

  verse: {
    marginTop: 12,
    backgroundColor: C.verseBg,
    borderLeftWidth: 3,
    borderLeftColor: GOLD,
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  verseText: { fontFamily: SERIF, fontSize: 14.5, lineHeight: 21, color: C.verseText },
  verseRef: { fontSize: 11, fontWeight: '600', color: GOLD, letterSpacing: 0.4, marginTop: 5 },

  caption: { textAlign: 'center', color: C.muted, fontSize: 15.5, lineHeight: 23, marginTop: 26, paddingHorizontal: 12 },
  captionStrong: { color: C.text, fontWeight: '600' },

  footer: { paddingHorizontal: 24, paddingTop: 8 },
  button: { height: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: GOLD },
  buttonText: { color: '#1A1408', fontSize: 17, fontWeight: '600' },
});
