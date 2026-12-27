import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import {
  View,
  SectionList,
  TextInput,
  StyleSheet,
  Pressable,
  Text,
  RefreshControl,
  Animated,
  ActionSheetIOS,
  Alert,
  Platform,
  Share,
  findNodeHandle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../context/AppContext';
import { NoteCard } from './NoteCard';
import { EmptyState } from './EmptyState';
import { Note } from '../types';
import { Icon } from './Icon';
import { IconButton } from './IconButton';
import { BrandGlow } from './BrandGlow';
import { haptic } from '../utils/haptics';
import { isHtmlContent, stripHtml, htmlToPlainText } from '../utils/htmlHelpers';
import { groupNotesByDate, NoteSection } from '../utils/dateHelpers';

const LARGE_TITLE_HEIGHT = 52;

interface Props {
  onOpenNote: (id: string) => void;
  onOpenSettings: () => void;
  /** iPad: the list sits beside the note. */
  sidebar?: boolean;
  selectedId?: string | null;
  onToggleSidebar?: () => void;
  onSearchFocusChange?: (focused: boolean) => void;
  /** Lets the open note save its last edits before it is deleted, so Undo restores them. */
  onBeforeDelete?: (id: string) => Promise<void>;
}

export function NotesList({
  onOpenNote,
  onOpenSettings,
  sidebar = false,
  selectedId = null,
  onToggleSidebar,
  onSearchFocusChange,
  onBeforeDelete,
}: Props) {
  const { state, colors, isDark, refreshStatusBar, createNote, loadNotes, deleteNote, restoreNote, togglePin } = useApp();
  const rootRef = useRef<React.ComponentRef<typeof View>>(null);
  const insets = useSafeAreaInsets();
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [undoNote, setUndoNote] = useState<Note | null>(null);

  const scrollY = useRef(new Animated.Value(0)).current;
  const toastAnim = useRef(new Animated.Value(0)).current;
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const pageBg = isDark ? colors.background : colors.secondaryBg;

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return state.notes;
    return state.notes.filter((n) => {
      if (n.title.toLowerCase().includes(q)) return true;
      const text = isHtmlContent(n.content) ? stripHtml(n.content) : n.content;
      return text.toLowerCase().includes(q);
    });
  }, [state.notes, searchQuery]);

  const sections = useMemo(() => groupNotesByDate(filteredNotes), [filteredNotes]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadNotes();
    setRefreshing(false);
  }, [loadNotes]);

  const handleCreate = useCallback(async () => {
    haptic.tap();
    const note = await createNote();
    onOpenNote(note.id);
  }, [createNote, onOpenNote]);

  // ----- Delete with undo -----
  const hideToast = useCallback(() => {
    Animated.timing(toastAnim, { toValue: 0, duration: 200, useNativeDriver: true }).start(() =>
      setUndoNote(null)
    );
  }, [toastAnim]);

  const handleDelete = useCallback(
    async (id: string) => {
      await onBeforeDelete?.(id);
      const removed = await deleteNote(id);
      if (!removed) return;
      setUndoNote(removed);
      toastAnim.setValue(0);
      Animated.spring(toastAnim, { toValue: 1, useNativeDriver: true, damping: 18, stiffness: 220 }).start();
      if (undoTimer.current) clearTimeout(undoTimer.current);
      undoTimer.current = setTimeout(hideToast, 4000);
    },
    [deleteNote, onBeforeDelete, toastAnim, hideToast]
  );

  const handleUndo = useCallback(async () => {
    if (!undoNote) return;
    haptic.success();
    if (undoTimer.current) clearTimeout(undoTimer.current);
    await restoreNote(undoNote);
    hideToast();
  }, [undoNote, restoreNote, hideToast]);

  useEffect(() => () => {
    if (undoTimer.current) clearTimeout(undoTimer.current);
  }, []);

  // ----- Long-press menu -----
  // iPad pop-ups need a view to point at
  const anchorTag = () => findNodeHandle(rootRef.current) ?? undefined;

  const handleShare = useCallback(async (note: Note) => {
    const body = htmlToPlainText(note.content);
    try {
      await Share.share(
        { message: note.title ? `${note.title}\n\n${body}` : body },
        { anchor: anchorTag() }
      );
    } catch {}
  }, []);

  const handleLongPress = useCallback(
    (note: Note) => {
      const pinLabel = note.pinned ? 'Unpin Note' : 'Pin Note';
      if (Platform.OS === 'ios') {
        ActionSheetIOS.showActionSheetWithOptions(
          {
            title: note.title || 'New Note',
            options: [pinLabel, 'Share Note', 'Delete Note', 'Cancel'],
            destructiveButtonIndex: 2,
            cancelButtonIndex: 3,
            tintColor: colors.accent,
            anchor: anchorTag(),
          },
          (i) => {
            refreshStatusBar();
            if (i === 0) togglePin(note.id);
            if (i === 1) handleShare(note);
            if (i === 2) handleDelete(note.id);
          }
        );
      } else {
        Alert.alert(note.title || 'New Note', undefined, [
          { text: pinLabel, onPress: () => togglePin(note.id) },
          { text: 'Share', onPress: () => handleShare(note) },
          { text: 'Delete', style: 'destructive', onPress: () => handleDelete(note.id) },
        ], { cancelable: true });
      }
    },
    [colors.accent, togglePin, handleShare, handleDelete]
  );

  const renderItem = useCallback(
    ({ item, index, section }: { item: Note; index: number; section: NoteSection }) => (
      <NoteCard
        note={item}
        colors={colors}
        isFirst={index === 0}
        isLast={index === section.data.length - 1}
        selected={sidebar && item.id === selectedId}
        onPress={() => onOpenNote(item.id)}
        onLongPress={() => handleLongPress(item)}
        onTogglePin={() => togglePin(item.id)}
        onDelete={() => handleDelete(item.id)}
      />
    ),
    [colors, sidebar, selectedId, onOpenNote, handleLongPress, togglePin, handleDelete]
  );

  const renderSectionHeader = useCallback(
    ({ section }: { section: NoteSection }) => (
      <View style={styles.sectionHeader}>
        {section.key === 'pinned' && <Icon name="pin" size={14} color={colors.accent} />}
        <Text style={[styles.sectionTitle, { color: colors.text }]}>{section.title}</Text>
      </View>
    ),
    [colors]
  );

  // Compact title fades in as the large title scrolls away
  const compactTitleOpacity = scrollY.interpolate({
    inputRange: [LARGE_TITLE_HEIGHT - 16, LARGE_TITLE_HEIGHT + 4],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });
  const largeTitleScale = scrollY.interpolate({
    inputRange: [-120, 0],
    outputRange: [1.12, 1],
    extrapolate: 'clamp',
  });

  const noteCount = filteredNotes.length;

  const listHeader = (
    <View>
      <Animated.Text
        style={[
          styles.largeTitle,
          { color: colors.text, transform: [{ scale: largeTitleScale }] },
        ]}
      >
        Notes
      </Animated.Text>
      <View style={styles.searchContainer}>
        <View style={[styles.searchField, { backgroundColor: colors.fill }]}>
          <Icon name="search" size={16} color={colors.textSecondary} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Search"
            placeholderTextColor={colors.textSecondary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            onFocus={() => onSearchFocusChange?.(true)}
            onBlur={() => onSearchFocusChange?.(false)}
            clearButtonMode="while-editing"
            returnKeyType="search"
            selectionColor={colors.accent}
            autoCorrect={false}
          />
        </View>
      </View>
    </View>
  );

  return (
    <View ref={rootRef} collapsable={false} style={[styles.container, { backgroundColor: pageBg, paddingLeft: insets.left, paddingRight: sidebar ? 0 : insets.right }]}>
      <BrandGlow isDark={isDark} />

      {/* Navigation bar (transparent so the glow shows through; the list starts below it) */}
      <View style={[styles.navBar, { paddingTop: Math.max(insets.top, 12) }]}>
        <View style={styles.navSide}>
          {sidebar && (
            <IconButton
              name="sidebar"
              color={colors.brandText}
              accessibilityLabel="Hide notes list"
              onPress={() => onToggleSidebar?.()}
            />
          )}
        </View>
        <Animated.Text style={[styles.compactTitle, { color: colors.text, opacity: compactTitleOpacity }]}>
          Notes
        </Animated.Text>
        <View style={[styles.navSide, styles.navRight]}>
          <IconButton
            name="settings"
            color={colors.brandText}
            accessibilityLabel="Settings"
            onPress={onOpenSettings}
          />
          {sidebar && (
            <IconButton
              name="compose"
              color={colors.brandText}
              accessibilityLabel="New note"
              hapticFeedback="none"
              onPress={handleCreate}
            />
          )}
        </View>
        <Animated.View
          style={[styles.navHairline, { backgroundColor: colors.separator, opacity: compactTitleOpacity }]}
        />
      </View>

      {state.notes.length === 0 ? (
        <>
          {listHeader}
          {sidebar ? (
            <Text style={[styles.sidebarEmpty, { color: colors.textSecondary }]}>No notes yet</Text>
          ) : (
            <EmptyState colors={colors} onCreate={handleCreate} />
          )}
        </>
      ) : (
        <Animated.SectionList
          sections={sections}
          keyExtractor={(item: Note) => item.id}
          renderItem={renderItem as any}
          renderSectionHeader={renderSectionHeader as any}
          stickySectionHeadersEnabled={false}
          ListHeaderComponent={listHeader}
          ListEmptyComponent={
            <View style={styles.noResults}>
              <Icon name="search" size={28} color={colors.textSecondary} />
              <Text style={[styles.noResultsTitle, { color: colors.text }]}>No results</Text>
              <Text style={[styles.noResultsText, { color: colors.textSecondary }]}>
                Nothing matches {'“'}{searchQuery}{'”'}.
              </Text>
            </View>
          }
          ListFooterComponent={
            noteCount > 0 ? (
              <Text style={[styles.footer, { color: colors.textSecondary }]}>
                {noteCount} {noteCount === 1 ? 'Note' : 'Notes'}
              </Text>
            ) : undefined
          }
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
            useNativeDriver: true,
          })}
          scrollEventThrottle={16}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />
          }
          contentContainerStyle={{ paddingBottom: insets.bottom + (sidebar ? 80 : 110) }}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
        />
      )}

      {/* Compose (the sidebar has it in the top bar instead) */}
      {!sidebar && (
        <Pressable
          onPress={handleCreate}
          accessibilityRole="button"
          accessibilityLabel="New note"
          style={({ pressed }) => [
            styles.composeButton,
            {
              backgroundColor: colors.brand,
              right: insets.right + 20,
              bottom: insets.bottom + 20,
              transform: [{ scale: pressed ? 0.94 : 1 }],
            },
          ]}
        >
          <Icon name="compose" size={24} color="#FFFFFF" weight="semibold" />
        </Pressable>
      )}

      {/* Undo toast */}
      {undoNote && (
        <Animated.View
          style={[
            styles.toast,
            {
              bottom: insets.bottom + (sidebar ? 20 : 92),
              backgroundColor: isDark ? '#2C2C2E' : '#1C1C1E',
              opacity: toastAnim,
              transform: [
                { translateY: toastAnim.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) },
              ],
            },
          ]}
        >
          <Icon name="trash" size={16} color="#FFFFFF" />
          <Text style={styles.toastText} numberOfLines={1}>
            Note deleted
          </Text>
          <Pressable onPress={handleUndo} hitSlop={10} accessibilityRole="button">
            <Text style={[styles.toastAction, { color: colors.accent }]}>Undo</Text>
          </Pressable>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    zIndex: 2,
  },
  navSide: {
    width: 88,
    height: 44,
    justifyContent: 'center',
  },
  navRight: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sidebarEmpty: {
    textAlign: 'center',
    fontSize: 15,
    paddingTop: 40,
  },
  compactTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 17,
    fontWeight: '600',
  },
  navHairline: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: StyleSheet.hairlineWidth,
  },
  largeTitle: {
    fontSize: 34,
    fontWeight: '700',
    letterSpacing: 0.35,
    paddingHorizontal: 20,
    height: LARGE_TITLE_HEIGHT,
    lineHeight: 44,
    transformOrigin: 'left',
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingBottom: 6,
  },
  searchField: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 38,
    borderRadius: 11,
    paddingHorizontal: 10,
    gap: 6,
  },
  searchInput: {
    flex: 1,
    height: 38,
    fontSize: 17,
    paddingVertical: 0,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 8,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  noResults: {
    alignItems: 'center',
    paddingTop: 70,
    paddingHorizontal: 40,
    gap: 6,
  },
  noResultsTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginTop: 6,
  },
  noResultsText: {
    fontSize: 15,
    textAlign: 'center',
  },
  footer: {
    textAlign: 'center',
    fontSize: 13,
    paddingTop: 24,
  },
  composeButton: {
    position: 'absolute',
    right: 20,
    width: 58,
    height: 58,
    borderRadius: 29,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#8A6A2E',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  toast: {
    position: 'absolute',
    left: 20,
    right: 20,
    height: 50,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 14,
    elevation: 8,
  },
  toastText: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '500',
  },
  toastAction: {
    fontSize: 16,
    fontWeight: '700',
  },
});
