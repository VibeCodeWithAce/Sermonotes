import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { NoteEditor } from '../../src/components/NoteEditor';

export default function NoteEditorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  return <NoteEditor key={id} id={id} onExit={() => router.back()} />;
}
