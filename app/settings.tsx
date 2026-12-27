import React, { useCallback, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  Alert,
  Platform,
  Linking,
  PanResponder,
  LayoutChangeEvent,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../src/context/AppContext';
import { Settings, ThemeColors } from '../src/types';
import { Icon, IconName } from '../src/components/Icon';
import { haptic } from '../src/utils/haptics';
import { lightColors, darkColors } from '../src/constants/colors';
import { useLayout } from '../src/utils/useLayout';
import { BrandGlow } from '../src/components/BrandGlow';
import { PRIVACY_URL, SUPPORT_URL, SUPPORT_EMAIL } from '../src/constants/links';

const SERIF = Platform.select({ ios: 'Georgia', default: 'serif' });
const APP_VERSION = '1.1.0';
const THUMB = 22;

// Must match FONT_SIZE_MAP in app/editor/[id].tsx so the preview is honest.
const FONT_SIZES: { value: Settings['fontSize']; label: string; px: number }[] = [
  { value: 'small', label: 'Small', px: 15 },
  { value: 'medium', label: 'Medium', px: 17 },
  { value: 'large', label: 'Large', px: 20 },
];

const TRANSLATIONS: { value: Settings['defaultTranslation']; label: string }[] = [
  { value: 'kjv', label: 'KJV' },
  { value: 'web', label: 'WEB' },
  { value: 'asv', label: 'ASV' },
];

async function openLink(url: string, isEmail = false) {
  haptic.selection();
  try {
    await Linking.openURL(url);
  } catch {
    Alert.alert(
      isEmail ? 'No email app found' : "Couldn't open the page",
      isEmail ? `Email us at ${SUPPORT_EMAIL}` : 'Check your internet connection and try again.'
    );
  }
}

/* ------------------------------------------------------------------ */
/* Theme picker: three miniature note screens                          */
/* ------------------------------------------------------------------ */

function MiniNote({ palette }: { palette: ThemeColors }) {
  const line = palette.text;
  return (
    <View style={[StyleSheet.absoluteFill, styles.miniInner]}>
      <View style={[styles.miniLine, { backgroundColor: line, width: '55%', opacity: 0.85 }]} />
      <View style={[styles.miniLine, { backgroundColor: line, width: '85%', opacity: 0.35 }]} />
      <View style={[styles.miniCard, { backgroundColor: palette.fill, borderLeftColor: palette.accent }]} />
      <View style={[styles.miniLine, { backgroundColor: line, width: '70%', opacity: 0.35 }]} />
      <View style={[styles.miniLine, { backgroundColor: line, width: '40%', opacity: 0.35 }]} />
    </View>
  );
}

function ThemeOption({
  label,
  value,
  selected,
  colors,
  onPress,
}: {
  label: string;
  value: Settings['theme'];
  selected: boolean;
  colors: ThemeColors;
  onPress: () => void;
}) {
  const lightBg = '#F4EFE6';
  const darkBg = '#1C1C1E';
  const lightPalette = { ...lightColors, fill: '#E7DCC6' };
  const darkPalette = { ...darkColors, text: '#D8D8DC', fill: '#2C2C2E' };

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      accessibilityLabel={`${label} theme`}
      style={({ pressed }) => [styles.themeOption, { opacity: pressed ? 0.7 : 1 }]}
    >
      <View
        style={[
          styles.themePreview,
          { borderColor: selected ? colors.accent : colors.separator + '66' },
        ]}
      >
        {value === 'light' && (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: lightBg }]}>
            <MiniNote palette={lightPalette} />
          </View>
        )}
        {value === 'dark' && (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: darkBg }]}>
            <MiniNote palette={darkPalette} />
          </View>
        )}
        {value === 'system' && (
          <>
            <View style={[StyleSheet.absoluteFill, { backgroundColor: lightBg, right: '50%' }]}>
              <View style={{ width: '200%', height: '100%' }}>
                <MiniNote palette={lightPalette} />
              </View>
            </View>
            <View style={[StyleSheet.absoluteFill, { backgroundColor: darkBg, left: '50%', overflow: 'hidden' }]}>
              <View style={{ width: '200%', height: '100%', marginLeft: '-100%' }}>
                <MiniNote palette={darkPalette} />
              </View>
            </View>
          </>
        )}
      </View>
      <Text style={[styles.themeLabel, { color: colors.text }]}>{label}</Text>
      <View
        style={[
          styles.radio,
          selected
            ? { backgroundColor: colors.accent, borderColor: colors.accent }
            : { borderColor: colors.textSecondary },
        ]}
      >
        {selected && <Icon name="check" size={12} color="#000" weight="bold" />}
      </View>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/* Text size: 3-stop slider with a live verse preview                  */
/* ------------------------------------------------------------------ */

function SizeSlider({
  index,
  colors,
  onChange,
  onDragging,
}: {
  index: number;
  colors: ThemeColors;
  onChange: (i: number) => void;
  onDragging: (dragging: boolean) => void;
}) {
  const [width, setWidth] = useState(0);
  const [dragX, setDragX] = useState<number | null>(null);
  const widthRef = useRef(0);
  const indexRef = useRef(index);
  indexRef.current = index;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const onDraggingRef = useRef(onDragging);
  onDraggingRef.current = onDragging;

  const trackLeft = useRef<number | null>(null);
  const stops = FONT_SIZES.length - 1;
  const snap = (x: number) => Math.round((Math.min(Math.max(x, 0), widthRef.current) / widthRef.current) * stops);

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        // Children ignore touches, so locationX is relative to the track itself.
        const x = e.nativeEvent.locationX;
        trackLeft.current = e.nativeEvent.pageX - x;
        onDraggingRef.current(true);
        setDragX(x);
        const i = snap(x);
        if (i !== indexRef.current) onChangeRef.current(i);
      },
      onPanResponderMove: (e) => {
        // Follow the finger relative to the track, whichever child received the touch.
        const left = trackLeft.current;
        const fx =
          left != null
            ? Math.min(Math.max(e.nativeEvent.pageX - left, 0), widthRef.current)
            : e.nativeEvent.locationX;
        setDragX(fx);
        const i = snap(fx);
        if (i !== indexRef.current) onChangeRef.current(i);
      },
      onPanResponderRelease: () => {
        setDragX(null);
        onDraggingRef.current(false);
      },
      onPanResponderTerminate: () => {
        setDragX(null);
        onDraggingRef.current(false);
      },
    })
  ).current;

  const onLayout = (e: LayoutChangeEvent) => {
    widthRef.current = e.nativeEvent.layout.width;
    setWidth(e.nativeEvent.layout.width);
  };

  const thumbX = dragX ?? (index / stops) * width;

  return (
    <View style={styles.sliderRow}>
      <Pressable hitSlop={10} onPress={() => index > 0 && onChange(index - 1)} accessibilityLabel="Smaller text">
        <Text style={[styles.sliderA, { color: colors.text, fontSize: 13 }]}>A</Text>
      </Pressable>
      <View
        style={styles.sliderHit}
        onLayout={onLayout}
        {...pan.panHandlers}
        accessibilityRole="adjustable"
        accessibilityLabel="Text size"
        accessibilityValue={{ text: FONT_SIZES[index].label }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'increment' && index < stops) onChange(index + 1);
          if (e.nativeEvent.actionName === 'decrement' && index > 0) onChange(index - 1);
        }}
      >
        <View pointerEvents="none" style={[styles.sliderTrack, { backgroundColor: colors.fill }]}>
          <View style={[styles.sliderFill, { width: thumbX, backgroundColor: colors.accent }]} />
        </View>
        {FONT_SIZES.map((_, i) => (
          <View
            key={i}
            pointerEvents="none"
            style={[
              styles.sliderTick,
              { left: (i / stops) * width - 1, backgroundColor: i / stops <= thumbX / (width || 1) ? colors.accent : colors.textSecondary + '88' },
            ]}
          />
        ))}
        <View pointerEvents="none" style={[styles.sliderThumb, { left: thumbX - THUMB / 2 }]} />
      </View>
      <Pressable hitSlop={10} onPress={() => index < stops && onChange(index + 1)} accessibilityLabel="Larger text">
        <Text style={[styles.sliderA, { color: colors.text, fontSize: 21 }]}>A</Text>
      </Pressable>
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Segmented control (translation)                                     */
/* ------------------------------------------------------------------ */

function Segmented<T extends string>({
  options,
  value,
  onChange,
  colors,
  isDark,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  colors: ThemeColors;
  isDark: boolean;
}) {
  return (
    <View style={[styles.segment, { backgroundColor: colors.fill }]} accessibilityRole="radiogroup">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => !on && onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            style={[
              styles.segmentItem,
              on && [styles.segmentOn, { backgroundColor: isDark ? '#636366' : '#FFFFFF' }],
            ]}
          >
            <Text style={[styles.segmentText, { color: colors.text, fontWeight: on ? '600' : '500' }]}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/* Link rows                                                           */
/* ------------------------------------------------------------------ */

function LinkRow({
  icon,
  label,
  trailing,
  colors,
  onPress,
  last,
}: {
  icon: IconName;
  label: string;
  trailing: 'chevronRight' | 'external';
  colors: ThemeColors;
  onPress: () => void;
  last?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={trailing === 'external' ? 'link' : 'button'}
      style={({ pressed }) => [styles.linkRow, pressed && { backgroundColor: colors.fill }]}
    >
      <Icon name={icon} size={20} color={colors.accent} />
      <View
        style={[
          styles.linkBody,
          !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator },
        ]}
      >
        <Text style={[styles.linkLabel, { color: colors.text }]} numberOfLines={1}>
          {label}
        </Text>
        <Icon name={trailing} size={13} color={colors.textSecondary} weight="semibold" />
      </View>
    </Pressable>
  );
}

/* ------------------------------------------------------------------ */
/* Screen                                                              */
/* ------------------------------------------------------------------ */

export default function SettingsScreen() {
  const { state, colors, isDark, updateSetting, deleteAllNotes } = useApp();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, isWide, twoColumns } = useLayout();
  const { settings } = state;

  // iPad: a centred page, in two columns when there is room
  const room = width - insets.left - insets.right;
  const pageWidth = isWide ? Math.min(room, twoColumns ? 1080 : 680) : room;
  const side = (room - pageWidth) / 2;
  const left = side + insets.left;
  const right = side + insets.right;

  // iOS grouped style: page is the darker/greyer layer, cards sit on top.
  const pageBg = isDark ? colors.background : colors.secondaryBg;
  const cardBg = isDark ? colors.secondaryBg : colors.background;

  const sizeIndex = Math.max(0, FONT_SIZES.findIndex((f) => f.value === settings.fontSize));

  const setTheme = useCallback(
    (v: Settings['theme']) => {
      if (v === settings.theme) return;
      haptic.selection();
      updateSetting('theme', v);
    },
    [settings.theme, updateSetting]
  );

  const setSize = useCallback(
    (i: number) => {
      haptic.selection();
      updateSetting('fontSize', FONT_SIZES[i].value);
    },
    [updateSetting]
  );

  const setTranslation = useCallback(
    (v: Settings['defaultTranslation']) => {
      haptic.selection();
      updateSetting('defaultTranslation', v);
    },
    [updateSetting]
  );

  const handleDeleteAll = useCallback(() => {
    haptic.warning();
    Alert.alert('Delete all notes?', "Every note will be permanently deleted. This can't be undone.", [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete All', style: 'destructive', onPress: deleteAllNotes },
    ]);
  }, [deleteAllNotes]);

  const [scrollEnabled, setScrollEnabled] = useState(true);

  return (
    <View style={[styles.container, { backgroundColor: pageBg }]}>
      <BrandGlow isDark={isDark} />
      <View style={[styles.nav, { paddingTop: Math.max(insets.top, 12), marginLeft: left }]}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Back to notes"
          style={({ pressed }) => [styles.backButton, { opacity: pressed ? 0.45 : 1 }]}
        >
          <Icon name="back" size={22} color={colors.brandText} weight="semibold" />
          <Text style={[styles.backLabel, { color: colors.brandText }]}>Notes</Text>
        </Pressable>
      </View>

      <ScrollView
        scrollEnabled={scrollEnabled}
        contentContainerStyle={{ paddingBottom: insets.bottom + 28, paddingLeft: left, paddingRight: right }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.largeTitle, { color: colors.text }]} accessibilityRole="header">
          Settings
        </Text>

        <View style={twoColumns && styles.columns}>
        <View style={twoColumns && styles.column}>
        {/* Appearance */}
        <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>Appearance</Text>
        <View style={styles.themeRow} accessibilityRole="radiogroup">
          <ThemeOption label="Light" value="light" selected={settings.theme === 'light'} colors={colors} onPress={() => setTheme('light')} />
          <ThemeOption label="Dark" value="dark" selected={settings.theme === 'dark'} colors={colors} onPress={() => setTheme('dark')} />
          <ThemeOption label="Automatic" value="system" selected={settings.theme === 'system'} colors={colors} onPress={() => setTheme('system')} />
        </View>

        {/* Text size */}
        <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>Text Size</Text>
        <View style={[styles.card, styles.cardPad, { backgroundColor: cardBg }]}>
          <View style={[styles.preview, { borderLeftColor: colors.accent }]}>
            <Text
              style={[
                styles.previewText,
                { color: colors.text, fontSize: FONT_SIZES[sizeIndex].px, lineHeight: FONT_SIZES[sizeIndex].px * 1.45 },
              ]}
            >
              In the beginning was the Word, and the Word was with God.
            </Text>
            <Text style={[styles.previewRef, { color: colors.accentText }]}>JOHN 1:1 · KJV</Text>
          </View>
          <SizeSlider index={sizeIndex} colors={colors} onChange={setSize} onDragging={(d) => setScrollEnabled(!d)} />
        </View>

        </View>

        <View style={twoColumns && styles.column}>
        {/* Bible translation */}
        <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>Bible Translation</Text>
        <View style={[styles.card, styles.cardPad, { backgroundColor: cardBg }]}>
          <View style={styles.blockLabelRow}>
            <Text style={[styles.blockLabel, { color: colors.text }]}>Default translation</Text>
            <Text style={[styles.blockHint, { color: colors.textSecondary }]}>
              {settings.defaultTranslation === 'kjv' ? 'Works offline' : 'Needs internet'}
            </Text>
          </View>
          <Segmented
            options={TRANSLATIONS}
            value={settings.defaultTranslation}
            onChange={setTranslation}
            colors={colors}
            isDark={isDark}
          />
        </View>

        {/* Church Mode */}
        <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>During Service</Text>
        <View style={[styles.card, { backgroundColor: cardBg }]}>
          <LinkRow
            icon="churchMode"
            label="Church Mode"
            trailing="chevronRight"
            colors={colors}
            last
            onPress={() => {
              haptic.selection();
              router.push('/church-mode');
            }}
          />
        </View>
        <Text style={[styles.sectionFooter, { color: colors.textSecondary }]}>
          Silence notifications automatically while you take notes.
        </Text>

        {/* Support */}
        <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>Support</Text>
        <View style={[styles.card, { backgroundColor: cardBg }]}>
          <LinkRow icon="help" label="Help & Support" trailing="external" colors={colors} onPress={() => openLink(SUPPORT_URL)} />
          <LinkRow
            icon="mail"
            label="Contact Us"
            trailing="chevronRight"
            colors={colors}
            onPress={() => openLink(`mailto:${SUPPORT_EMAIL}?subject=Scriptures%20app`, true)}
          />
          <LinkRow icon="privacy" label="Privacy Policy" trailing="external" colors={colors} onPress={() => openLink(PRIVACY_URL)} />
          <LinkRow
            icon="sparkles"
            label="Show Welcome Screen"
            trailing="chevronRight"
            colors={colors}
            last
            onPress={async () => {
              haptic.selection();
              await updateSetting('onboarded', '0');
              router.dismissTo('/');
            }}
          />
        </View>

        {/* Danger + version */}
        <Pressable
          onPress={handleDeleteAll}
          accessibilityRole="button"
          hitSlop={8}
          style={({ pressed }) => [styles.deleteButton, { opacity: pressed ? 0.5 : 1 }]}
        >
          <Text style={[styles.deleteText, { color: colors.danger }]}>Delete All Notes</Text>
        </Pressable>
        <Text style={[styles.version, { color: colors.textSecondary }]}>Scriptures {APP_VERSION}</Text>
        </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  columns: { flexDirection: 'row', alignItems: 'flex-start' },
  column: { flex: 1 },
  nav: { paddingLeft: 8, paddingBottom: 0 },
  backButton: { flexDirection: 'row', alignItems: 'center', height: 44, alignSelf: 'flex-start', gap: 2, paddingRight: 12 },
  backLabel: { fontSize: 17 },
  largeTitle: { fontSize: 34, fontWeight: '700', letterSpacing: 0.37, paddingHorizontal: 20, paddingTop: 2, paddingBottom: 4 },

  sectionHeader: {
    fontSize: 13,
    paddingHorizontal: 36,
    paddingTop: 22,
    paddingBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  card: { marginHorizontal: 16, borderRadius: 14, overflow: 'hidden' },
  sectionFooter: { fontSize: 13, lineHeight: 18, paddingHorizontal: 36, paddingTop: 7 },
  cardPad: { paddingHorizontal: 16, paddingVertical: 14 },

  // Theme
  themeRow: { flexDirection: 'row', gap: 12, paddingHorizontal: 20 },
  themeOption: { flex: 1, alignItems: 'center' },
  themePreview: {
    width: '100%',
    height: 96,
    borderRadius: 12,
    borderWidth: 2,
    overflow: 'hidden',
  },
  miniInner: { paddingHorizontal: 9, paddingVertical: 10 },
  miniLine: { height: 5, borderRadius: 3, marginBottom: 6 },
  miniCard: { height: 19, borderRadius: 5, borderLeftWidth: 3, marginTop: 3, marginBottom: 8 },
  themeLabel: { fontSize: 13, marginTop: 8, marginBottom: 7 },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Text size
  preview: { borderLeftWidth: 3, paddingLeft: 12 },
  previewText: { fontFamily: SERIF },
  previewRef: { fontSize: 12, fontWeight: '600', letterSpacing: 0.6, marginTop: 6 },
  sliderRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 16 },
  sliderA: { fontWeight: '500' },
  // Inset by half the knob so it never overlaps the A labels at either end.
  sliderHit: { flex: 1, height: 36, justifyContent: 'center', marginHorizontal: THUMB / 2 },
  sliderTrack: { height: 4, borderRadius: 2, overflow: 'hidden' },
  sliderFill: { position: 'absolute', left: 0, top: 0, bottom: 0, borderRadius: 2 },
  sliderTick: { position: 'absolute', top: 15, width: 2, height: 6, borderRadius: 1 },
  sliderThumb: {
    position: 'absolute',
    top: (36 - THUMB) / 2,
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },

  // Translation
  blockLabelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 10 },
  blockLabel: { fontSize: 15 },
  blockHint: { fontSize: 13 },
  segment: { flexDirection: 'row', borderRadius: 9, padding: 2 },
  segmentItem: { flex: 1, alignItems: 'center', paddingVertical: 7, borderRadius: 7 },
  segmentOn: {
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  segmentText: { fontSize: 13 },

  // Links
  linkRow: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16, gap: 14, minHeight: 48 },
  linkBody: { flex: 1, flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', paddingRight: 16, gap: 8 },
  linkLabel: { flex: 1, fontSize: 17 },

  // Footer
  deleteButton: { alignSelf: 'center', marginTop: 26, paddingVertical: 6, paddingHorizontal: 12 },
  deleteText: { fontSize: 16 },
  version: { textAlign: 'center', fontSize: 12, marginTop: 6 },
});
