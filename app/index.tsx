import React from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { useApp } from '../src/context/AppContext';
import { useLayout } from '../src/utils/useLayout';
import { NotesList } from '../src/components/NotesList';
import { SplitNotes } from '../src/components/SplitNotes';
import { Welcome } from '../src/components/Welcome';

export default function HomeScreen() {
  const { state, colors, isDark, updateSetting } = useApp();
  const { isWide } = useLayout();
  const router = useRouter();

  if (!state.dbReady) {
    return <View style={{ flex: 1, backgroundColor: isDark ? colors.background : colors.secondaryBg }} />;
  }

  if (state.settings.onboarded !== '1') {
    return <Welcome colors={colors} onDone={() => updateSetting('onboarded', '1')} />;
  }

  const openSettings = () => router.push('/settings');

  if (isWide) return <SplitNotes onOpenSettings={openSettings} />;

  return <NotesList onOpenNote={(id) => router.push(`/editor/${id}`)} onOpenSettings={openSettings} />;
}
