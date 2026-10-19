import React, { useState, useCallback, useMemo } from 'react';
import Feather from '@expo/vector-icons/Feather';
import {
  View,
  FlatList,
  TextInput,
  StyleSheet,
  Pressable,
  Text,
  Alert,
  RefreshControl,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useApp } from '../src/context/AppContext';
import { NoteCard } from '../src/components/NoteCard';
import { EmptyState } from '../src/components/EmptyState';
import { Note } from '../src/types';
import { isHtmlContent, stripHtml } from '../src/utils/htmlHelpers';

export default function NotesListScreen() {
  const { state, colors, createNote, deleteNote, loadNotes } = useApp();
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
      <StatusBar style={colors.background === '#000000' ? 'light' : 'dark'} />

      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Text style={[styles.headerTitle, { color: colors.text }]}>Notes</Text>
        <Pressable onPress={() => router.push('/settings')} hitSlop={8}>
          <Feather name="settings" size={24} color={colors.textSecondary} />
        </Pressable>
      </View>

      <View style={styles.searchContainer}>
        <TextInput
          style={[
            styles.searchInput,
            { backgroundColor: colors.secondaryBg, color: colors.text },
          ]}
          placeholder="Search"
          placeholderTextColor={colors.textSecondary}
          value={searchQuery}
          onChangeText={setSearchQuery}
          clearButtonMode="while-editing"
          returnKeyType="search"
        />
      </View>

      {filteredNotes.length === 0 && !searchQuery ? (
        <EmptyState colors={colors} />
      ) : (
        <FlatList
          data={filteredNotes}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          contentContainerStyle={filteredNotes.length === 0 ? styles.emptyList : undefined}
          ListEmptyComponent={
            searchQuery ? (
              <View style={styles.noResults}>
                <Text style={[styles.noResultsText, { color: colors.textSecondary }]}>
                  No results for "{searchQuery}"
                </Text>
              </View>
            ) : null
          }
        />
      )}

      <Pressable
        onPress={handleCreate}
        style={[styles.composeButton, { backgroundColor: colors.accent, bottom: insets.bottom + 20 }]}
      >
        <Feather name="edit" size={24} color="#FFFFFF" />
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
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  headerTitle: {
    fontSize: 34,
    fontWeight: '700',
  },
  headerButton: {
    fontSize: 24,
  },
  searchContainer: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  searchInput: {
    height: 36,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 16,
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
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 5,
  },
  composeIcon: {
    fontSize: 24,
  },
});
