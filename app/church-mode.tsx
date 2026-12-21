import React from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Alert, Linking, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../src/context/AppContext';
import { ThemeColors } from '../src/types';
import { Icon } from '../src/components/Icon';
import { BrandGlow } from '../src/components/BrandGlow';
import { haptic } from '../src/utils/haptics';

// iPhone apps can't turn on Do Not Disturb themselves. The supported way is a
// personal automation in Apple's Shortcuts app, so this screen walks people
// through setting one up once.

type Step = { title: string; body: React.ReactNode };

function B({ children, colors }: { children: React.ReactNode; colors: ThemeColors }) {
  return <Text style={{ fontWeight: '600', color: colors.text }}>{children}</Text>;
}

export default function ChurchModeScreen() {
  const { colors, isDark } = useApp();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const pageBg = isDark ? colors.background : colors.secondaryBg;
  const cardBg = isDark ? colors.secondaryBg : colors.background;
  const isIOS = Platform.OS === 'ios';

  const iosSteps: Step[] = [
    {
      title: 'Start a new automation',
      body: (
        <>
          Open the <B colors={colors}>Shortcuts</B> app, tap <B colors={colors}>Automation</B> at the bottom, then tap{' '}
          <B colors={colors}>+</B>.
        </>
      ),
    },
    {
      title: 'Pick Scriptures',
      body: (
        <>
          Choose <B colors={colors}>App</B>, tap <B colors={colors}>Choose</B>, select <B colors={colors}>Scriptures</B> and tap Done.
          Leave <B colors={colors}>Is Opened</B> ticked, choose <B colors={colors}>Run Immediately</B>, then tap Next.
        </>
      ),
    },
    {
      title: 'Add “Set Focus”',
      body: (
        <>
          Tap <B colors={colors}>New Blank Automation</B>, then <B colors={colors}>Add Action</B>. Search for{' '}
          <B colors={colors}>Set Focus</B> and tap it.
        </>
      ),
    },
    {
      title: 'Turn on Do Not Disturb',
      body: (
        <>
          Make the action read <B colors={colors}>Turn Do Not Disturb On</B>, then tap Done. That's it: opening Scriptures now
          silences your phone.
        </>
      ),
    },
  ];

  const androidSteps: Step[] = [
    {
      title: 'Before the service',
      body: (
        <>
          Swipe down from the top of the screen and tap <B colors={colors}>Do Not Disturb</B>.
        </>
      ),
    },
    {
      title: 'Choose who can still reach you',
      body: (
        <>
          In <B colors={colors}>Settings → Notifications → Do Not Disturb</B>, pick the people and apps that may still come through.
        </>
      ),
    },
  ];

  const steps = isIOS ? iosSteps : androidSteps;

  const openShortcuts = async () => {
    haptic.selection();
    try {
      await Linking.openURL('shortcuts://');
    } catch {
      Alert.alert("Couldn't open Shortcuts", 'Shortcuts is a free Apple app. You can download it again from the App Store.');
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: pageBg }]}>
      <BrandGlow isDark={isDark} />
      <View style={[styles.nav, { paddingTop: insets.top }]}>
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

      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 32 }} showsVerticalScrollIndicator={false}>
        <Text style={[styles.largeTitle, { color: colors.text }]} accessibilityRole="header">
          Church Mode
        </Text>
        <Text style={[styles.intro, { color: colors.textSecondary }]}>
          {isIOS
            ? 'Silence your phone automatically every time you open Scriptures, so nothing interrupts the sermon. iPhone needs a quick one-time setup in the Shortcuts app. It takes about two minutes.'
            : 'Keep your phone quiet during the service so nothing interrupts the sermon.'}
        </Text>

        <View style={[styles.card, { backgroundColor: cardBg }]}>
          {steps.map((s, i) => (
            <View
              key={s.title}
              style={[
                styles.step,
                i < steps.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.separator },
              ]}
            >
              <View style={[styles.stepNum, { backgroundColor: colors.accent }]}>
                <Text style={styles.stepNumText}>{i + 1}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.stepTitle, { color: colors.text }]}>{s.title}</Text>
                <Text style={[styles.stepBody, { color: colors.textSecondary }]}>{s.body}</Text>
              </View>
            </View>
          ))}
        </View>

        {isIOS && (
          <Pressable
            onPress={openShortcuts}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: colors.accent, opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] },
            ]}
          >
            <Text style={styles.buttonText}>Open Shortcuts</Text>
          </Pressable>
        )}

        <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>Good to know</Text>
        <View style={[styles.card, styles.tips, { backgroundColor: cardBg }]}>
          <View style={styles.tip}>
            <Icon name="person" size={20} color={colors.accentText} />
            <Text style={[styles.tipText, { color: colors.textSecondary }]}>
              <B colors={colors}>Priority people only.</B>{' '}
              {isIOS
                ? 'To let family or work still reach you, go to Settings → Focus → Do Not Disturb → People and add them. Everyone else waits until after the service.'
                : 'Add family under People in Do Not Disturb so they can still call you.'}
            </Text>
          </View>
          {isIOS && (
            <View style={styles.tip}>
              <Icon name="churchMode" size={20} color={colors.accentText} />
              <Text style={[styles.tipText, { color: colors.textSecondary }]}>
                <B colors={colors}>Turning it off.</B> Swipe down from the top-right corner and tap Do Not Disturb. Or make a second
                automation the same way with <B colors={colors}>Is Closed</B> and <B colors={colors}>Turn Do Not Disturb Off</B>.
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  nav: { paddingLeft: 8 },
  backButton: { flexDirection: 'row', alignItems: 'center', height: 44, alignSelf: 'flex-start', gap: 2, paddingRight: 12 },
  backLabel: { fontSize: 17 },
  largeTitle: { fontSize: 34, fontWeight: '700', letterSpacing: 0.37, paddingHorizontal: 20, paddingTop: 2, paddingBottom: 6 },
  intro: { fontSize: 16, lineHeight: 22, paddingHorizontal: 20, paddingBottom: 18 },
  sectionHeader: {
    fontSize: 13,
    paddingHorizontal: 36,
    paddingTop: 26,
    paddingBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  card: { marginHorizontal: 16, borderRadius: 14, overflow: 'hidden' },
  step: { flexDirection: 'row', gap: 14, paddingHorizontal: 16, paddingVertical: 14 },
  stepNum: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  stepNumText: { color: '#1A1408', fontSize: 14, fontWeight: '700' },
  stepTitle: { fontSize: 16, fontWeight: '600', marginBottom: 3 },
  stepBody: { fontSize: 15, lineHeight: 21 },
  button: { marginHorizontal: 16, marginTop: 16, height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#1A1408', fontSize: 17, fontWeight: '600' },
  tips: { paddingHorizontal: 16, paddingVertical: 6 },
  tip: { flexDirection: 'row', gap: 12, paddingVertical: 10 },
  tipText: { flex: 1, fontSize: 15, lineHeight: 21 },
});
