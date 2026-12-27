import React from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Alert, Linking, Platform, Image } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLayout } from '../src/utils/useLayout';
import { useApp } from '../src/context/AppContext';
import { ThemeColors } from '../src/types';
import { Icon, IconName } from '../src/components/Icon';
import { BrandGlow } from '../src/components/BrandGlow';
import { haptic } from '../src/utils/haptics';

// iPhone apps can't turn on Do Not Disturb themselves, but iOS Focus can turn
// it on whenever a chosen app is open (Settings → Focus → Do Not Disturb →
// Add Schedule → App). This screen shows people how, with small drawings of
// the iPhone Settings screens they'll tap through.

const GOLD = '#D4A853';
const FOCUS_PURPLE = '#5E5CE6';
const ICON_RED = '#B3433A';

/* ------------------------------------------------------------------ */
/* Small drawings of iPhone Settings (always drawn in dark, like a     */
/* phone screen). Highlighted items get a gold ring.                   */
/* ------------------------------------------------------------------ */

function Tile({ color, icon }: { color: string; icon?: IconName }) {
  return (
    <View style={[mini.tile, { backgroundColor: color }]}>
      {icon && <Icon name={icon} size={11} color="#fff" />}
    </View>
  );
}

function Row({
  label,
  tile,
  ring,
  dim,
  last,
  chevron = true,
}: {
  label: string;
  tile: React.ReactNode;
  ring?: boolean;
  dim?: boolean;
  last?: boolean;
  chevron?: boolean;
}) {
  return (
    <View style={[mini.row, !last && !ring && mini.rowLine, ring && mini.ring]}>
      {tile}
      <Text style={[mini.rowLabel, dim && { color: '#8E8E93' }, ring && { fontWeight: '600' }]} numberOfLines={2}>
        {label}
      </Text>
      {chevron && <Icon name="chevronRight" size={9} color="#5A5A5E" weight="bold" />}
    </View>
  );
}

function SettingsDrawing() {
  return (
    <View style={mini.screen} accessible accessibilityLabel="Settings, then Focus, then Do Not Disturb">
      <View style={mini.col}>
        <Text style={mini.colTitle}>Settings</Text>
        <View style={mini.group}>
          <Row label="General" tile={<Tile color="#8E8E93" />} />
          <Row label="Focus" tile={<Tile color={FOCUS_PURPLE} icon="moon" />} ring />
          <Row label="Screen Time" tile={<Tile color="#34C759" />} last />
        </View>
      </View>
      <View style={mini.col}>
        <Text style={mini.colTitle}>Focus</Text>
        <View style={mini.group}>
          <Row label="Do Not Disturb" tile={<Tile color={FOCUS_PURPLE} icon="moon" />} ring />
          <Row label="Personal" tile={<Tile color="#0A84FF" />} />
          <Row label="Sleep" tile={<Tile color="#30B0C7" />} last />
        </View>
      </View>
    </View>
  );
}

function ScheduleDrawing() {
  return (
    <View style={mini.screen} accessible accessibilityLabel="Add Schedule, then App, then Scriptures">
      <View style={mini.col}>
        <Text style={mini.colCaption}>SET A SCHEDULE</Text>
        <View style={[mini.addSchedule, mini.ring]}>
          <Icon name="plus" size={10} color="#5AB0FF" weight="bold" />
          <Text style={mini.addScheduleText}>Add Schedule</Text>
        </View>
        <View style={mini.choiceRow}>
          <View style={mini.choice}>
            <Text style={mini.choiceText}>Time</Text>
          </View>
          <View style={mini.choice}>
            <Text style={mini.choiceText}>Location</Text>
          </View>
          <View style={[mini.choice, mini.ring]}>
            <Text style={[mini.choiceText, { color: '#fff', fontWeight: '700' }]}>App</Text>
          </View>
        </View>
      </View>
      <View style={mini.col}>
        <Text style={mini.colCaption}>CHOOSE APP</Text>
        <View style={mini.group}>
          <Row label="Photos" tile={<Tile color="#3A3A3C" />} dim chevron={false} />
          <Row label="Scriptures" tile={<Tile color={ICON_RED} />} ring chevron={false} />
          <Row label="Safari" tile={<Tile color="#3A3A3C" />} dim chevron={false} last />
        </View>
      </View>
    </View>
  );
}

/* ------------------------------------------------------------------ */

function Pill({ children, colors }: { children: React.ReactNode; colors: ThemeColors }) {
  return <View style={[styles.pill, { backgroundColor: colors.fill }]}>{children}</View>;
}

function TapPath({ items, colors }: { items: React.ReactNode[]; colors: ThemeColors }) {
  return (
    <View style={styles.path} accessibilityRole="text">
      {items.map((it, i) => (
        <View key={i} style={styles.pathItem}>
          <Pill colors={colors}>{it}</Pill>
          {i < items.length - 1 && <Icon name="chevronRight" size={11} color={colors.textSecondary} weight="semibold" />}
        </View>
      ))}
    </View>
  );
}

export default function ChurchModeScreen() {
  const { colors, isDark } = useApp();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const pageBg = isDark ? colors.background : colors.secondaryBg;
  const cardBg = isDark ? colors.secondaryBg : colors.background;
  const isIOS = Platform.OS === 'ios';
  const isPad = Platform.OS === 'ios' && Platform.isPad;
  const { width, isWide } = useLayout();
  const room = width - insets.left - insets.right;
  const side = isWide ? (room - Math.min(room, 640)) / 2 : 0; // iPad: centred column

  const pillText = (t: string) => <Text style={[styles.pillText, { color: colors.text }]}>{t}</Text>;

  const openSettings = async () => {
    haptic.selection();
    try {
      await Linking.openSettings();
    } catch {
      Alert.alert("Couldn't open Settings", 'Open the Settings app from your Home Screen, then tap Focus.');
    }
  };

  const B = ({ children }: { children: React.ReactNode }) => (
    <Text style={{ fontWeight: '600', color: colors.text }}>{children}</Text>
  );

  return (
    <View style={[styles.container, { backgroundColor: pageBg }]}>
      <BrandGlow isDark={isDark} />
      <View style={[styles.nav, { paddingTop: Math.max(insets.top, 12), marginLeft: side + insets.left }]}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Back to settings"
          style={({ pressed }) => [styles.backButton, { opacity: pressed ? 0.45 : 1 }]}
        >
          <Icon name="back" size={22} color={colors.brandText} weight="semibold" />
          <Text style={[styles.backLabel, { color: colors.brandText }]}>Settings</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 32, paddingLeft: side + insets.left, paddingRight: side + insets.right }} showsVerticalScrollIndicator={false}>
        <Text style={[styles.largeTitle, { color: colors.text }]} accessibilityRole="header">
          Church Mode
        </Text>

        {/* Banner: Scriptures → moon */}
        <View
          style={[
            styles.hero,
            { backgroundColor: isDark ? '#1D1312' : '#FFFFFF', borderColor: isDark ? '#2A1C1A' : colors.separator + '55' },
          ]}
        >
          <View style={styles.heroIcons} importantForAccessibility="no-hide-descendants">
            <Image source={require('../assets/app-icon.png')} style={styles.heroAppIcon} />
            <Icon name="arrowRight" size={16} color={colors.accentText} weight="semibold" />
            <View style={styles.heroMoon}>
              <Icon name="moon" size={22} color="#fff" />
            </View>
          </View>
          <Text style={[styles.heroText, { color: colors.text }]}>
            {isIOS ? `Your ${isPad ? 'iPad' : 'phone'} goes quiet whenever Scriptures is open. ` : 'Keep your phone quiet during the service. '}
            <Text style={{ color: colors.textSecondary }}>{isIOS ? 'About 30 seconds to set up.' : 'Two quick steps.'}</Text>
          </Text>
        </View>

        {isIOS ? (
          <>
            <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>Two quick steps in {isPad ? 'iPad' : 'iPhone'} Settings</Text>
            <View style={[styles.card, { backgroundColor: cardBg }]}>
              <View style={[styles.step, { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator }]}>
                <View style={styles.stepHead}>
                  <View style={styles.stepNum}>
                    <Text style={styles.stepNumText}>1</Text>
                  </View>
                  <Text style={[styles.stepTitle, { color: colors.text }]}>Open Do Not Disturb</Text>
                </View>
                <SettingsDrawing />
                <TapPath
                  colors={colors}
                  items={[
                    pillText('Settings'),
                    <View style={styles.pillInner}>
                      <Icon name="moon" size={12} color={FOCUS_PURPLE} />
                      {pillText('Focus')}
                    </View>,
                    pillText('Do Not Disturb'),
                  ]}
                />
              </View>

              <View style={styles.step}>
                <View style={styles.stepHead}>
                  <View style={styles.stepNum}>
                    <Text style={styles.stepNumText}>2</Text>
                  </View>
                  <Text style={[styles.stepTitle, { color: colors.text }]}>Add Scriptures</Text>
                </View>
                <ScheduleDrawing />
                <TapPath
                  colors={colors}
                  items={[
                    <View style={styles.pillInner}>
                      <Icon name="plus" size={12} color={colors.text} weight="bold" />
                      {pillText('Add Schedule')}
                    </View>,
                    pillText('App'),
                    <View style={styles.pillInner}>
                      <View style={styles.pillAppDot} />
                      {pillText('Scriptures')}
                    </View>,
                  ]}
                />
              </View>
            </View>

            <Pressable
              onPress={openSettings}
              accessibilityRole="button"
              accessibilityHint="Opens the Settings app on the Scriptures page"
              style={({ pressed }) => [styles.button, { opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }]}
            >
              <Text style={styles.buttonText}>Open Settings</Text>
            </Pressable>
            <Text style={[styles.buttonHint, { color: colors.textSecondary }]}>
              Opens Settings on the Scriptures page. Tap <B>‹ Settings</B> at the top-left, then Focus.
            </Text>

            <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>Good to know</Text>
            <View style={[styles.card, styles.tips, { backgroundColor: cardBg }]}>
              <Tip icon="book" colors={colors} line>
                <B>On while you write.</B> Do Not Disturb stays on while Scriptures is open and turns off when you leave it.
              </Tip>
              <Tip icon="person" colors={colors} line>
                <B>Priority people only.</B> On the same Do Not Disturb screen, tap <B>People</B> and add family so they can still
                reach you.
              </Tip>
              <Tip icon="location" colors={colors}>
                <B>Want it on for the whole service?</B> In step 2, choose <B>Location</B> and pick your church instead.
              </Tip>
            </View>
          </>
        ) : (
          <>
            <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>Two quick steps</Text>
            <View style={[styles.card, styles.tips, { backgroundColor: cardBg }]}>
              <Tip icon="moon" colors={colors} line>
                <B>Before the service,</B> swipe down from the top of the screen and tap <B>Do Not Disturb</B>.
              </Tip>
              <Tip icon="person" colors={colors}>
                <B>Choose who can still reach you</B> in Settings → Notifications → Do Not Disturb.
              </Tip>
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

function Tip({
  icon,
  colors,
  line,
  children,
}: {
  icon: IconName;
  colors: ThemeColors;
  line?: boolean;
  children: React.ReactNode;
}) {
  return (
    <View style={[styles.tip, line && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator }]}>
      <Icon name={icon} size={20} color={colors.accentText} />
      <Text style={[styles.tipText, { color: colors.textSecondary }]}>{children}</Text>
    </View>
  );
}

const mini = StyleSheet.create({
  screen: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: '#0E0E10',
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#2C2C2E',
    padding: 12,
    marginVertical: 12,
  },
  col: { flex: 1 },
  colTitle: { color: '#fff', fontSize: 15, fontWeight: '700', marginBottom: 8, marginLeft: 2 },
  colCaption: { color: '#8E8E93', fontSize: 10, fontWeight: '600', letterSpacing: 0.3, marginBottom: 8, marginLeft: 2 },
  group: { backgroundColor: '#1C1C1E', borderRadius: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 8, paddingVertical: 7 },
  rowLine: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#38383A' },
  rowLabel: { flex: 1, color: '#fff', fontSize: 12 },
  tile: { width: 18, height: 18, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  ring: {
    borderWidth: 2,
    borderColor: GOLD,
    borderRadius: 9,
    backgroundColor: '#2A2A2D',
    shadowColor: GOLD,
    shadowOpacity: 0.5,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 0 },
  },
  addSchedule: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 9, paddingVertical: 8 },
  addScheduleText: { color: '#5AB0FF', fontSize: 12, fontWeight: '600' },
  choiceRow: { flexDirection: 'row', gap: 4, marginTop: 10 },
  choice: { flex: 1, backgroundColor: '#1C1C1E', borderRadius: 8, paddingVertical: 6, alignItems: 'center' },
  choiceText: { color: '#8E8E93', fontSize: 10 },
});

const styles = StyleSheet.create({
  container: { flex: 1 },
  nav: { paddingLeft: 8 },
  backButton: { flexDirection: 'row', alignItems: 'center', height: 44, alignSelf: 'flex-start', gap: 2, paddingRight: 12 },
  backLabel: { fontSize: 17 },
  largeTitle: { fontSize: 34, fontWeight: '700', letterSpacing: 0.37, paddingHorizontal: 20, paddingTop: 2, paddingBottom: 8 },

  hero: {
    marginHorizontal: 16,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  heroIcons: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heroAppIcon: { width: 42, height: 42, borderRadius: 10 },
  heroMoon: { width: 42, height: 42, borderRadius: 21, backgroundColor: FOCUS_PURPLE, alignItems: 'center', justifyContent: 'center' },
  heroText: { flex: 1, fontSize: 15, lineHeight: 21 },

  sectionHeader: {
    fontSize: 13,
    paddingHorizontal: 36,
    paddingTop: 24,
    paddingBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  card: { marginHorizontal: 16, borderRadius: 14, overflow: 'hidden' },
  step: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 16 },
  stepHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepNum: { width: 26, height: 26, borderRadius: 13, backgroundColor: GOLD, alignItems: 'center', justifyContent: 'center' },
  stepNumText: { color: '#1A1408', fontSize: 14, fontWeight: '700' },
  stepTitle: { fontSize: 17, fontWeight: '600' },

  path: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', rowGap: 8 },
  pathItem: { flexDirection: 'row', alignItems: 'center', gap: 3, marginRight: 3 },
  pill: { borderRadius: 10, paddingHorizontal: 11, paddingVertical: 7 },
  pillInner: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  pillText: { fontSize: 14, fontWeight: '500' },
  pillAppDot: { width: 13, height: 13, borderRadius: 4, backgroundColor: ICON_RED },

  button: {
    marginHorizontal: 16,
    marginTop: 16,
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: GOLD,
  },
  buttonText: { color: '#1A1408', fontSize: 17, fontWeight: '600' },
  buttonHint: { fontSize: 13, lineHeight: 18, textAlign: 'center', paddingHorizontal: 32, paddingTop: 8 },

  tips: { paddingHorizontal: 16 },
  tip: { flexDirection: 'row', gap: 12, paddingVertical: 12 },
  tipText: { flex: 1, fontSize: 15, lineHeight: 21 },
});
