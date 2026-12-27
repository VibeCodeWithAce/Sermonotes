import React, { useCallback } from 'react';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { SplitNotes } from '../../src/components/SplitNotes';
import { useLayout } from '../../src/utils/useLayout';

/**
 * A note opened from the list on a narrow screen. If the window grows while it
 * is open (unfolding an iPhone Duo), the list appears beside the same note.
 */
export default function NoteEditorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { isWide } = useLayout();
  const goBack = useCallback(() => router.back(), [router]);

  return (
    <>
      <Stack.Screen options={{ gestureEnabled: !isWide }} />
      <SplitNotes key={id} initialId={id} onExit={goBack} onOpenSettings={() => router.push('/settings')} />
    </>
  );
}
