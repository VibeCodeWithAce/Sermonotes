import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  FlatList,
  TextInput,
  StyleSheet,
  Pressable,
  Text,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useApp } from '../src/context/AppContext';
import { NoteCard } from '../src/components/NoteCard';
import { EmptyState } from '../src/components/EmptyState';
import { Note } from '../src/types';
import { Icon } from '../src/components/Icon';
import { IconButton } from '../src/components/IconButton';
import { haptic } from '../src/utils/haptics';
import { isHtmlContent, stripHtml } from '../src/utils/htmlHelpers';

export default function NotesListScreen() {
  const { state, colors, isDark, createNote, loadNotes } = useApp();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const filteredNotes = useMemo(() => {
    if (!searchQuery.trim()) return state.notes;
    const q = searchQuery.toLowerCase();
    return state.notes.filter((n) => {
      if (n.title.toLowerCase().includes(q)) return true;
      const text = isHtmlContent(n.content)
        ? stripHtml(n.content)
        : n.content;
      return text.toLowerCase().includes(q);
    });
  }, [state.notes, searchQuery]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadNotes();
    setRefreshing(false);
  }, [loadNotes]);

  const handleCreate = useCallback(async () => {
    haptic.tap();
    const note = await createNote();
    router.push(`/editor/${note.id}`);
  }, [createNote, router]);

  const renderItem = useCallback(
    ({ item }: { item: Note }) => (
      <NoteCard
        note={item}
        colors={colors}
        onPress={() => router.push(`/editor/${item.id}`)}
      />
    ),
    [colors, router]
  );

  if (!state.dbReady) {
    return <View style={[styles.container, { backgroundColor: colors.background }]} />;
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />

      <View style={[styles.header, { paddingTop: insets.top + 4 }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Notes</Text>
        <IconButton
          name="settings"
          color={colors.accent}
          accessibilityLabel="Settings"
          onPress={() => router.push('/settings')}
        />
      </View>

      <View style={styles.searchContainer}>
        <View style={[styles.searchField, { backgroundColor: colors.secondaryBg }]}>
          <Icon name="search" size={16} color={colors.textSecondary} />
          <TextInput
            style={[styles.searchInput, { color: colors.text }]}
            placeholder="Search"
            placeholderTextColor={colors.textSecondary}
            value={searchQuery}
            onChangeText={setSearchQuery}
            clearButtonMode="while-editing"
            returnKeyType="search"
            selectionColor={colors.accent}
            autoCorrect={false}
          />
        </View>
      </View>

      {filteredNotes.length === 0 && !searchQuery ? (
        <EmptyState colors={colors} onCreate={handleCreate} />
      ) : (
        <FlatList
          data={filteredNotes}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent} />
          }
          contentContainerStyle={[
            { paddingBottom: insets.bottom + 100 },
            filteredNotes.length === 0 && styles.emptyList,
          ]}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            searchQuery ? (
              <View style={styles.noResults}>
                <Text style={[styles.noResultsText, { color: colors.textSecondary }]}>
                  No notes match “{searchQuery}”
                </Text>
              </View>
            ) : null
          }
        />
      )}

      <Pressable
        onPress={handleCreate}
        accessibilityRole="button"
        accessibilityLabel="New note"
        style={({ pressed }) => [
          styles.composeButton,
          {
            backgroundColor: colors.accent,
            bottom: insets.bottom + 20,
            transform: [{ scale: pressed ? 0.94 : 1 }],
          },
        ]}
      >
        <Icon name="compose" size={24} color="#FFFFFF" weight="semibold" />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingLeft: 16,
    paddingRight: 6,
    paddingBottom: 4,
  },
  headerTitle: {
    fontSize: 34,
    fontWeight: '700',
    letterSpacing: 0.35,
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingBottom: 10,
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
  emptyList: {
    flexGrow: 1,
  },
  noResults: {
    paddingTop: 40,
    alignItems: 'center',
  },
  noResultsText: {
    fontSize: 16,
  },
  composeButton: {
    position: 'absolute',
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#8A6A2E',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
});
