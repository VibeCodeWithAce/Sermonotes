import React, { useRef, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, Image, Animated, Platform, ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ThemeColors } from '../types';
import { Icon, IconName } from './Icon';
import { haptic } from '../utils/haptics';

const SERIF = Platform.select({ ios: 'Georgia', default: 'serif' });

interface Props {
  colors: ThemeColors;
  onDone: () => void;
}

function Step({
  icon,
  title,
  children,
  colors,
  delay,
}: {
  icon: IconName;
  title: string;
  children: React.ReactNode;
  colors: ThemeColors;
  delay: number;
}) {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(anim, { toValue: 1, duration: 450, delay, useNativeDriver: true }).start();
  }, []);
  return (
    <Animated.View
      style={[
        styles.step,
        {
          opacity: anim,
          transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }],
        },
      ]}
    >
      <View style={[styles.stepIcon, { backgroundColor: colors.accentLight }]}>
        <Icon name={icon} size={20} color={colors.accent} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.stepTitle, { color: colors.text }]}>{title}</Text>
        <View>{children}</View>
      </View>
    </Animated.View>
  );
}

export function Welcome({ colors, onDone }: Props) {
  const insets = useSafeAreaInsets();
  const body = { color: colors.textSecondary, fontSize: 15, lineHeight: 21 };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 48 }]}
        showsVerticalScrollIndicator={false}
      >
        <Image source={require('../../assets/app-icon.png')} style={styles.appIcon} />
        <Text style={[styles.title, { color: colors.text }]}>Scriptures</Text>
        <Text style={[styles.tagline, { color: colors.textSecondary }]}>Where your notes meet the Word.</Text>

        <View style={styles.steps}>
          <Step icon="compose" title="Write as you listen" colors={colors} delay={150}>
            <Text style={body}>Capture the sermon in a clean, distraction-free notebook.</Text>
          </Step>

          <Step icon="book" title="Type any verse" colors={colors} delay={300}>
            <Text style={body}>
              References like{' '}
              <Text style={[styles.ref, { color: colors.accentText, backgroundColor: colors.accentLight }]}>
                {' '}John 3:16{' '}
              </Text>{' '}
              light up as you write.
            </Text>
          </Step>

          <Step icon="insert" title="Tap to bring it in" colors={colors} delay={450}>
            <Text style={body}>Tap a highlighted reference to read it and insert the verse into your note.</Text>
            <View style={[styles.card, { backgroundColor: colors.accentLight, borderLeftColor: colors.accent }]}>
              <Text style={[styles.cardText, { color: colors.text }]}>
                For God so loved the world, that he gave his only begotten Son…
              </Text>
              <Text style={[styles.cardRef, { color: colors.accentText }]}>John 3:16 · KJV</Text>
            </View>
          </Step>
        </View>

        <Text style={[styles.offline, { color: colors.textSecondary }]}>
          The King James Version works offline, so you're ready even without signal.
        </Text>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
        <Pressable
          onPress={() => {
            haptic.success();
            onDone();
          }}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.button,
            { backgroundColor: colors.accent, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <Text style={styles.buttonText}>Get started</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 28, paddingBottom: 24, alignItems: 'center' },
  appIcon: { width: 84, height: 84, borderRadius: 19, marginBottom: 18 },
  title: { fontFamily: SERIF, fontSize: 34, fontWeight: '700', letterSpacing: 0.2 },
  tagline: { fontSize: 16, marginTop: 6, fontStyle: 'italic' },
  steps: { alignSelf: 'stretch', marginTop: 40, gap: 26 },
  step: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  stepIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  stepTitle: { fontSize: 17, fontWeight: '600', marginBottom: 3 },
  ref: { fontWeight: '600', borderRadius: 4, overflow: 'hidden' },
  card: {
    marginTop: 10,
    borderLeftWidth: 3,
    borderTopRightRadius: 10,
    borderBottomRightRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  cardText: { fontFamily: SERIF, fontSize: 15, lineHeight: 22 },
  cardRef: { fontSize: 12, fontWeight: '600', marginTop: 5 },
  offline: { fontSize: 13, textAlign: 'center', marginTop: 32, lineHeight: 18, paddingHorizontal: 12 },
  footer: { paddingHorizontal: 24, paddingTop: 8 },
  button: { height: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: '#FFFFFF', fontSize: 17, fontWeight: '600' },
});
