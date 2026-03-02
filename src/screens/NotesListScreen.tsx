import React, { useCallback, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  ActivityIndicator,
  Alert,
  Animated,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '../context/ThemeContext';
import { useNotesContext } from '../context/NotesContext';
import { NoteCard } from '../components/NoteCard';
import { Note } from '../types';

type Section = {
  title: string;
  data: Note[];
};

function groupNotesByDate(notes: Note[]): Section[] {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfYesterday = new Date(startOfToday.getTime() - 86400000);
  const startOfWeek = new Date(startOfToday.getTime() - startOfToday.getDay() * 86400000);

  const groups: Record<string, Note[]> = {
    Today: [],
    Yesterday: [],
    'This Week': [],
    Earlier: [],
  };

  notes.forEach((note) => {
    const date = new Date(note.updatedAt);
    if (date >= startOfToday) {
      groups['Today'].push(note);
    } else if (date >= startOfYesterday) {
      groups['Yesterday'].push(note);
    } else if (date >= startOfWeek) {
      groups['This Week'].push(note);
    } else {
      groups['Earlier'].push(note);
    }
  });

  return Object.entries(groups)
    .filter(([, data]) => data.length > 0)
    .map(([title, data]) => ({ title, data }));
}

export function NotesListScreen() {
  const navigation = useNavigation<any>();
  const { colors } = useTheme();
  const { notes, loading, loadNotes, deleteNote, searchNotes } = useNotesContext();

  useFocusEffect(
    useCallback(() => {
      loadNotes();
    }, [loadNotes]),
  );

  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Note[] | null>(null);
  const fabScale = useRef(new Animated.Value(1)).current;

  const displayedNotes = searchResults ?? notes;

  const sections = useMemo(() => groupNotesByDate(displayedNotes), [displayedNotes]);

  // Flatten sections into a list with headers for FlatList
  const flatData = useMemo(() => {
    const items: { type: 'header' | 'note'; title?: string; note?: Note; key: string }[] = [];
    sections.forEach((section) => {
      items.push({ type: 'header', title: section.title, key: `header-${section.title}` });
      section.data.forEach((note) => {
        items.push({ type: 'note', note, key: note.id });
      });
    });
    return items;
  }, [sections]);

  const handleSearch = useCallback(
    async (text: string) => {
      setQuery(text);
      if (!text.trim()) {
        setSearchResults(null);
        return;
      }
      const results = await searchNotes(text);
      setSearchResults(results);
    },
    [searchNotes],
  );

  const handleClearSearch = () => {
    setQuery('');
    setSearchResults(null);
  };

  const handleNewNote = () => {
    navigation.navigate('NoteEditor', { noteId: null });
  };

  const handleOpenNote = (noteId: string) => {
    navigation.navigate('NoteEditor', { noteId });
  };

  const handleDeleteNote = (noteId: string) => {
    Alert.alert('Delete Note', 'Are you sure you want to delete this note?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => deleteNote(noteId),
      },
    ]);
  };

  const handleFabPressIn = () => {
    Animated.spring(fabScale, {
      toValue: 0.9,
      useNativeDriver: true,
    }).start();
  };

  const handleFabPressOut = () => {
    Animated.spring(fabScale, {
      toValue: 1,
      friction: 3,
      useNativeDriver: true,
    }).start();
  };

  const renderItem = ({ item }: { item: (typeof flatData)[number] }) => {
    if (item.type === 'header') {
      return (
        <Text style={[styles.sectionHeader, { color: colors.textSecondary }]}>
          {item.title}
        </Text>
      );
    }
    if (item.note) {
      return (
        <NoteCard
          note={item.note}
          onPress={() => handleOpenNote(item.note!.id)}
          onDelete={() => handleDeleteNote(item.note!.id)}
        />
      );
    }
    return null;
  };

  const renderEmpty = () => {
    if (loading) return null;
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyIcon}>📝</Text>
        <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
          No notes yet
        </Text>
        <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
          Tap + to create your first sermon note
        </Text>
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>Sermonotes</Text>
        <Pressable
          onPress={() => navigation.navigate('Settings')}
          hitSlop={12}
        >
          <Text style={[styles.gearIcon, { color: colors.textSecondary }]}>⚙</Text>
        </Pressable>
      </View>

      {/* Search Bar */}
      <View style={[styles.searchContainer, { backgroundColor: colors.verseCardBackground }]}>
        <Text style={[styles.searchIcon, { color: colors.textSecondary }]}>🔍</Text>
        <TextInput
          style={[styles.searchInput, { color: colors.textPrimary }]}
          placeholder="Search notes..."
          placeholderTextColor={colors.textSecondary}
          value={query}
          onChangeText={handleSearch}
          returnKeyType="search"
        />
        {query.length > 0 && (
          <Pressable onPress={handleClearSearch} hitSlop={8}>
            <Text style={[styles.clearBtn, { color: colors.textSecondary }]}>✕</Text>
          </Pressable>
        )}
      </View>

      {/* Loading */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      ) : (
        <FlatList
          data={flatData}
          renderItem={renderItem}
          keyExtractor={(item) => item.key}
          contentContainerStyle={[
            styles.listContent,
            flatData.length === 0 && styles.listEmpty,
          ]}
          ListEmptyComponent={renderEmpty}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* FAB */}
      <Animated.View style={[styles.fabWrapper, { transform: [{ scale: fabScale }] }]}>
        <Pressable
          onPress={handleNewNote}
          onPressIn={handleFabPressIn}
          onPressOut={handleFabPressOut}
          style={[styles.fab, { backgroundColor: colors.accent }]}
        >
          <Text style={styles.fabIcon}>+</Text>
        </Pressable>
      </Animated.View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: '600',
  },
  gearIcon: {
    fontSize: 22,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 16,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  searchIcon: {
    fontSize: 14,
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    padding: 0,
  },
  clearBtn: {
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 100,
  },
  listEmpty: {
    flex: 1,
  },
  sectionHeader: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginTop: 16,
    marginBottom: 8,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingBottom: 80,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '500',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 14,
  },
  fabWrapper: {
    position: 'absolute',
    bottom: 24,
    right: 24,
  },
  fab: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  fabIcon: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '400',
    marginTop: -2,
  },
});
