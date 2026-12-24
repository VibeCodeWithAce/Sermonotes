import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import { useLayout } from '../utils/useLayout';
import { groupNotesByDate } from '../utils/dateHelpers';
import { haptic } from '../utils/haptics';
import { BrandGlow } from './BrandGlow';
import { EmptyState } from './EmptyState';
import { IconButton } from './IconButton';
import { NoteEditor, NoteEditorRef } from './NoteEditor';
import { NotesList } from './NotesList';

/**
 * iPad layout: notes on the left, the open note on the right.
 * In landscape the list stays beside the note; in portrait it slides over it.
 * Both use the same tree, so rotating never reloads the note being written.
 */
export function SplitNotes({ onOpenSettings }: { onOpenSettings: () => void }) {
  const { state, colors, isDark, createNote } = useApp();
  const { canPinSidebar, sidebarWidth } = useLayout();
  const insets = useSafeAreaInsets();
  const editorRef = useRef<NoteEditorRef>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pinnedOpen, setPinnedOpen] = useState(true); // landscape
  const [overlayOpen, setOverlayOpen] = useState(false); // portrait

  const listOpen = canPinSidebar ? pinnedOpen : overlayOpen;
  const leadingInset = canPinSidebar && pinnedOpen ? sidebarWidth : 0;

  // Always have a note open when there is one: on launch, and after a delete.
  const selectedExists = state.notes.some((n) => n.id === selectedId);
  useEffect(() => {
    if (selectedExists) return;
    setSelectedId(groupNotesByDate(state.notes)[0]?.data[0]?.id ?? null);
  }, [selectedExists, state.notes]);

  // The slide-over never carries across a rotation.
  useEffect(() => setOverlayOpen(false), [canPinSidebar]);

  const slide = useRef(new Animated.Value(listOpen ? 1 : 0)).current;
  useEffect(() => {
    Animated.timing(slide, {
      toValue: listOpen ? 1 : 0,
      duration: 240,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [listOpen, slide]);

  const toggleList = useCallback(() => {
    if (canPinSidebar) {
      setPinnedOpen((o) => !o);
    } else {
      editorRef.current?.dismissKeyboard();
      setOverlayOpen((o) => !o);
    }
  }, [canPinSidebar]);

  const openNote = useCallback((id: string) => {
    setSelectedId(id);
    setOverlayOpen(false);
  }, []);

  const newNote = useCallback(async () => {
    haptic.tap();
    const note = await createNote();
    openNote(note.id);
  }, [createNote, openNote]);

  const beforeDelete = useCallback(
    async (id: string) => {
      if (id !== selectedId) return;
      await editorRef.current?.flush();
      // Let the saved text reach the list state that Undo restores from.
      await new Promise((r) => setTimeout(r, 50));
    },
    [selectedId]
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.detail, { left: leadingInset }]}>
        {selectedId && selectedExists ? (
          <NoteEditor
            key={selectedId}
            ref={editorRef}
            id={selectedId}
            onExit={() => {}}
            split
            listHidden={!listOpen}
            onShowList={toggleList}
            onNewNote={newNote}
            leadingInset={leadingInset}
          />
        ) : (
          <View style={styles.root}>
            <BrandGlow isDark={isDark} />
            <View style={[styles.emptyBar, { paddingTop: insets.top + 2 }]}>
              {!listOpen && (
                <IconButton
                  name="sidebar"
                  color={colors.brandText}
                  accessibilityLabel="Show notes list"
                  onPress={toggleList}
                />
              )}
            </View>
            {state.notes.length === 0 && (
              <View style={styles.empty}>
                <EmptyState colors={colors} onCreate={newNote} />
              </View>
            )}
          </View>
        )}
      </View>

      {!canPinSidebar && (
        <Animated.View
          pointerEvents={listOpen ? 'auto' : 'none'}
          style={[StyleSheet.absoluteFill, styles.dim, { opacity: slide.interpolate({ inputRange: [0, 1], outputRange: [0, 0.4] }) }]}
        >
          <Pressable style={styles.root} onPress={toggleList} accessibilityLabel="Hide notes list" />
        </Animated.View>
      )}

      <Animated.View
        pointerEvents={listOpen ? 'auto' : 'none'}
        accessibilityElementsHidden={!listOpen}
        importantForAccessibility={listOpen ? 'auto' : 'no-hide-descendants'}
        style={[
          styles.sidebar,
          {
            width: sidebarWidth,
            borderRightColor: colors.separator,
            transform: [
              { translateX: slide.interpolate({ inputRange: [0, 1], outputRange: [-sidebarWidth - 2, 0] }) },
            ],
          },
        ]}
      >
        <NotesList
          sidebar
          selectedId={selectedId}
          onOpenNote={openNote}
          onOpenSettings={onOpenSettings}
          onToggleSidebar={toggleList}
          onBeforeDelete={beforeDelete}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  detail: { position: 'absolute', top: 0, right: 0, bottom: 0 },
  dim: { backgroundColor: '#000' },
  sidebar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  emptyBar: { minHeight: 44, paddingLeft: 6, alignItems: 'flex-start' },
  empty: { flex: 1, alignSelf: 'center', maxWidth: 460 },
});
