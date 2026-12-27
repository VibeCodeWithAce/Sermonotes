import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, BackHandler, Easing, Keyboard, Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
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

interface Props {
  onOpenSettings: () => void;
  /** The note to start on. Defaults to the newest. */
  initialId?: string;
  /** Narrow window only: leave the note and go back to the list. */
  onExit: () => void;
}

/**
 * The open note, with the notes list beside it when there is room.
 *  - Wide and landscape (iPad, open iPhone Duo): the list sits beside the note.
 *  - Wide and upright: the list slides over the note.
 *  - Narrow (iPhone, closed iPhone Duo): just the note, with a back button.
 * All three share one tree, so rotating or folding the device mid-sentence
 * never reloads the note or loses the cursor.
 */
export function SplitNotes({ onOpenSettings, initialId, onExit }: Props) {
  const { state, colors, isDark, createNote } = useApp();
  const { isWide, canPinSidebar, hideListWhileTyping, sidebarWidth: listWidth } = useLayout();
  const insets = useSafeAreaInsets();
  const sidebarWidth = listWidth + insets.left;
  const editorRef = useRef<NoteEditorRef>(null);

  const [selectedId, setSelectedId] = useState<string | null>(initialId ?? null);
  const [pinnedOpen, setPinnedOpen] = useState(true); // landscape
  const [overlayOpen, setOverlayOpen] = useState(false); // portrait


  // On an iPhone Duo held sideways, give the note the whole width while typing.
  // Searching uses the keyboard too, but needs the list; and the list waits
  // for the verse card to close, so the page doesn't jump behind it.
  const [keyboardUp, setKeyboardUp] = useState(false);
  const [searching, setSearching] = useState(false);
  const [verseOpen, setVerseOpen] = useState(false);
  const steppedAside = canPinSidebar && hideListWhileTyping && ((keyboardUp && !searching) || verseOpen);
  const verseWhileTyping = useRef(false);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardUp(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardUp(false);
      setSearching(false);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  // Leaving the search field usually means the keyboard is on its way down.
  // Wait to see before moving the list, so it doesn't blink out and back.
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleSearchFocus = useCallback((focused: boolean) => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    if (focused) setSearching(true);
    else searchTimer.current = setTimeout(() => setSearching(false), 500);
  }, []);
  useEffect(
    () => () => {
      if (searchTimer.current) clearTimeout(searchTimer.current);
    },
    []
  );

  const handleVerseOpen = useCallback((open: boolean) => {
    // Only hold the list back if it was already out of the way
    setVerseOpen(open && verseWhileTyping.current);
  }, []);
  useEffect(() => {
    verseWhileTyping.current = keyboardUp && !searching;
  }, [keyboardUp, searching]);

  const listOpen = isWide && (canPinSidebar ? pinnedOpen && !steppedAside : overlayOpen);
  const leadingInset = canPinSidebar && listOpen ? sidebarWidth : 0;

  // Always have a note open when there is one: on launch, and after a delete.
  const selectedExists = state.notes.some((n) => n.id === selectedId);
  useEffect(() => {
    if (!isWide || selectedExists) return;
    setSelectedId(groupNotesByDate(state.notes)[0]?.data[0]?.id ?? null);
  }, [isWide, selectedExists, state.notes]);

  // Folded with nothing open: the list is the only useful screen.
  useEffect(() => {
    if (!isWide && !selectedId) onExit();
  }, [isWide, selectedId, onExit]);

  // Android's back button leaves the note, like the one on screen.
  useFocusEffect(
    useCallback(() => {
      if (isWide) return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        onExit();
        return true;
      });
      return () => sub.remove();
    }, [isWide, onExit])
  );

  // The slide-over never carries across a rotation.
  useEffect(() => setOverlayOpen(false), [canPinSidebar, isWide]);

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
    if (canPinSidebar && steppedAside) {
      // Asking for the list while typing: closing the keyboard brings it back
      setPinnedOpen(true);
      editorRef.current?.dismissKeyboard();
    } else if (canPinSidebar) {
      setPinnedOpen((o) => !o);
    } else {
      editorRef.current?.dismissKeyboard();
      setOverlayOpen((o) => !o);
    }
  }, [canPinSidebar, steppedAside]);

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
        {selectedId && (selectedExists || !isWide) ? (
          <NoteEditor
            key={selectedId}
            ref={editorRef}
            id={selectedId}
            onExit={isWide ? stay : onExit}
            split={isWide}
            listHidden={!listOpen}
            onShowList={toggleList}
            onNewNote={newNote}
            onVerseOpenChange={handleVerseOpen}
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

      {isWide && !canPinSidebar && (
        <Animated.View
          pointerEvents={listOpen ? 'auto' : 'none'}
          style={[StyleSheet.absoluteFill, styles.dim, { opacity: slide.interpolate({ inputRange: [0, 1], outputRange: [0, 0.4] }) }]}
        >
          <Pressable style={styles.root} onPress={toggleList} accessibilityLabel="Hide notes list" />
        </Animated.View>
      )}

      {isWide && (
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
          onSearchFocusChange={handleSearchFocus}
          onBeforeDelete={beforeDelete}
        />
      </Animated.View>
      )}
    </View>
  );
}

/** With the list on screen there is nowhere to go back to. */
const stay = () => {};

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
