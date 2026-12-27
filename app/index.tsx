import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { useIsFocused, useRouter } from 'expo-router';
import { useApp } from '../src/context/AppContext';
import { useLayout } from '../src/utils/useLayout';
import { NotesList } from '../src/components/NotesList';
import { SplitNotes } from '../src/components/SplitNotes';
import { Welcome } from '../src/components/Welcome';

export default function HomeScreen() {
  const { state, colors, isDark, updateSetting } = useApp();
  const { isWide } = useLayout();
  const router = useRouter();
  const focused = useIsFocused();

  // Wide windows show the list and a note together. Once open, that stays when
  // the window narrows (folding an iPhone Duo), so the note is not closed on
  // someone mid-sentence; its back button returns to the list.
  // Never switch while another screen is on top: that screen may be editing a
  // note, and the same note must not be open twice.
  const [split, setSplit] = useState(isWide);
  useEffect(() => {
    if (isWide && focused) setSplit(true);
  }, [isWide, focused]);
  const closeNote = useCallback(() => setSplit(false), []);

  if (!state.dbReady) {
    return <View style={{ flex: 1, backgroundColor: isDark ? colors.background : colors.secondaryBg }} />;
  }

  if (state.settings.onboarded !== '1') {
    return <Welcome colors={colors} onDone={() => updateSetting('onboarded', '1')} />;
  }

  const openSettings = () => router.push('/settings');

  if (split) return <SplitNotes onExit={closeNote} onOpenSettings={openSettings} />;

  return <NotesList onOpenNote={(id) => router.push(`/editor/${id}`)} onOpenSettings={openSettings} />;
}
