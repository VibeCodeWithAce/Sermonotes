import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  TextInput,
  StyleSheet,
  Text,
  Pressable,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Animated,
  Modal,
  Share,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../src/context/AppContext';
import { EditorWebView, EditorWebViewRef, ActiveMarks } from '../../src/components/EditorWebView';
import { EditorToolbar } from '../../src/components/EditorToolbar';
import { VerseSheet } from '../../src/components/VerseSheet';
import { isHtmlContent, plainTextToHtml, htmlToPlainText } from '../../src/utils/htmlHelpers';

const FONT_SIZE_MAP: Record<string, number> = {
  small: 15,
  medium: 17,
  large: 20,
};

const defaultMarks: ActiveMarks = {
  bold: false,
  italic: false,
  underline: false,
  bulletList: false,
  orderedList: false,
};

export default function NoteEditorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, colors, updateNote, deleteNote, getDb } = useApp();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const note = state.notes.find((n) => n.id === id);

  // Parse initial content — handle legacy plain text and new HTML
  const getInitialHtml = useCallback((): string => {
    const content = note?.content ?? '';
    if (!content) return '';
    if (isHtmlContent(content)) return content;
    // Legacy: content was "title\nbody" plain text
    const idx = content.indexOf('\n');
    const body = idx === -1 ? '' : content.substring(idx + 1);
    return body ? plainTextToHtml(body) : '';
  }, [note?.content]);

  const [title, setTitle] = useState(note?.title ?? '');
  const [activeMarks, setActiveMarks] = useState<ActiveMarks>(defaultMarks);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [initialHtml] = useState(getInitialHtml);
  const [verseSheetVisible, setVerseSheetVisible] = useState(false);
  const [tappedReference, setTappedReference] = useState('');
  const [menuVisible, setMenuVisible] = useState(false);

  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const titleInputRef = useRef<TextInput>(null);
  const editorRef = useRef<EditorWebViewRef>(null);
  const titleRef = useRef(title);
  const bodyHtmlRef = useRef(initialHtml);
  const saveVersionRef = useRef(0);
  const [saveVersion, setSaveVersion] = useState(0);

  titleRef.current = title;

  const handleContentChange = useCallback((html: string) => {
    bodyHtmlRef.current = html;
    setSaveVersion((v) => v + 1);
  }, []);

  const handleActiveMarksChange = useCallback((marks: ActiveMarks) => {
    setActiveMarks(marks);
  }, []);

  // Autosave with 2s debounce
  useEffect(() => {
    if (!id) return;
    // Skip initial render
    if (saveVersion === 0 && title === (note?.title ?? '')) return;

    setSaveStatus('saving');
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);

    saveTimerRef.current = setTimeout(async () => {
      await updateNote(id, bodyHtmlRef.current, titleRef.current.trim().substring(0, 100));
      setSaveStatus('saved');
      Animated.sequence([
        Animated.timing(fadeAnim, { toValue: 1, duration: 200, useNativeDriver: true }),
        Animated.delay(1500),
        Animated.timing(fadeAnim, { toValue: 0, duration: 300, useNativeDriver: true }),
      ]).start(() => setSaveStatus('idle'));
    }, 2000);

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [title, saveVersion, id]);

  // Save on unmount
  useEffect(() => {
    return () => {
      if (id) {
        updateNote(id, bodyHtmlRef.current, titleRef.current.trim().substring(0, 100));
      }
    };
  }, [id]);

  // Focus title for new notes
  useEffect(() => {
    if (!note?.content && !note?.title) {
      setTimeout(() => titleInputRef.current?.focus(), 100);
    }
  }, []);

  const handleDelete = useCallback(() => {
    Alert.alert('Delete Note', 'Are you sure you want to delete this note?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteNote(id!);
          router.back();
        },
      },
    ]);
  }, [id, deleteNote, router]);

  const handleShare = useCallback(async () => {
    const body = htmlToPlainText(bodyHtmlRef.current);
    const shareText = titleRef.current
      ? titleRef.current + '\n\n' + body
      : body;
    try {
      await Share.share({ message: shareText });
    } catch (_) {}
  }, []);

  const handleMenu = useCallback(() => {
    if (Platform.OS === 'ios') {
      Alert.alert('Options', undefined, [
        { text: 'Share Note', onPress: handleShare },
        { text: 'Delete Note', style: 'destructive', onPress: handleDelete },
        { text: 'Cancel', style: 'cancel' },
      ]);
    } else {
      setMenuVisible(true);
    }
  }, [handleDelete, handleShare]);

  const handleVerseTap = useCallback((reference: string) => {
    setTappedReference(reference);
    // Blur the WebView editor to dismiss the keyboard
    editorRef.current?.blur();
    Keyboard.dismiss(); // Also dismiss any native keyboard (title input)
    setTimeout(() => {
      setVerseSheetVisible(true);
    }, 400);
  }, []);

  const handleVerseInsert = useCallback(
    (reference: string, text: string, translation: string) => {
      setVerseSheetVisible(false);
      setTimeout(() => {
        editorRef.current?.insertVerseText(reference, text, translation);
        editorRef.current?.focus();
      }, 400);
    },
    []
  );

  const handleVerseClose = useCallback(() => {
    setVerseSheetVisible(false);
    setTimeout(() => {
      editorRef.current?.focus();
    }, 400);
  }, []);

  if (!note && state.dbReady) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.textSecondary, textAlign: 'center', marginTop: 40 }}>
          Note not found.
        </Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <Text style={[styles.backButton, { color: colors.accent }]}>← Notes</Text>
        </Pressable>
        <View style={styles.headerRight}>
          <Animated.Text
            style={[styles.savedIndicator, { color: colors.textSecondary, opacity: fadeAnim }]}
          >
            Saved ✓
          </Animated.Text>
          <Pressable onPress={() => editorRef.current?.undo()} hitSlop={8} style={[styles.undoButton, { backgroundColor: colors.toolbar }]}>
            <Text style={[styles.undoArrow, { color: colors.text }]}>{'\u21A9\uFE0E'}</Text>
          </Pressable>
          <Pressable onPress={handleMenu} hitSlop={8}>
            <Text style={[styles.menuButton, { color: colors.textSecondary }]}>⋮</Text>
          </Pressable>
        </View>
      </View>

      {/* Title */}
      <TextInput
        ref={titleInputRef}
        style={[styles.titleInput, { color: colors.text }]}
        value={title}
        onChangeText={(text) => {
          // Intercept newlines — move focus to editor instead
          if (text.includes('\n')) {
            editorRef.current?.focus();
            return;
          }
          setTitle(text);
        }}
        placeholder="Title"
        placeholderTextColor={colors.textSecondary}
        multiline
        blurOnSubmit
        onSubmitEditing={() => editorRef.current?.focus()}
        autoCorrect
        autoCapitalize="sentences"
      />

      {/* TipTap Editor */}
      <EditorWebView
        ref={editorRef}
        initialContent={initialHtml}
        colors={colors}
        fontSize={FONT_SIZE_MAP[state.settings.fontSize] ?? 17}
        onContentChange={handleContentChange}
        onActiveMarksChange={handleActiveMarksChange}
        onVerseTap={handleVerseTap}
      />

      {/* Toolbar */}
      <EditorToolbar
        activeMarks={activeMarks}
        colors={colors}
        onToggleBold={() => editorRef.current?.toggleBold()}
        onToggleItalic={() => editorRef.current?.toggleItalic()}
        onToggleUnderline={() => editorRef.current?.toggleUnderline()}
        onToggleBulletList={() => editorRef.current?.toggleBulletList()}
        onToggleOrderedList={() => editorRef.current?.toggleOrderedList()}
      />

      {/* Android dropdown menu */}
      {Platform.OS === 'android' && (
        <Modal
          visible={menuVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setMenuVisible(false)}
        >
          <Pressable style={styles.menuOverlay} onPress={() => setMenuVisible(false)}>
            <View style={[styles.menuDropdown, { backgroundColor: colors.secondaryBg }]}>
              <Pressable
                style={styles.menuItem}
                onPress={() => {
                  setMenuVisible(false);
                  handleShare();
                }}
              >
                <Text style={[styles.menuItemText, { color: colors.text }]}>Share Note</Text>
              </Pressable>
              <View style={[styles.menuDivider, { backgroundColor: colors.separator }]} />
              <Pressable
                style={styles.menuItem}
                onPress={() => {
                  setMenuVisible(false);
                  handleDelete();
                }}
              >
                <Text style={[styles.menuItemText, { color: colors.danger }]}>Delete Note</Text>
              </Pressable>
            </View>
          </Pressable>
        </Modal>
      )}

      {/* Verse Sheet */}
      {getDb() && (
        <VerseSheet
          visible={verseSheetVisible}
          reference={tappedReference}
          defaultTranslation={state.settings.defaultTranslation}
          colors={colors}
          db={getDb()!}
          onInsert={handleVerseInsert}
          onClose={handleVerseClose}
        />
      )}
    </KeyboardAvoidingView>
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
    paddingBottom: 12,
  },
  backButton: {
    fontSize: 21,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  savedIndicator: {
    fontSize: 18,
  },
  undoButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  undoArrow: {
    fontSize: 20,
    marginTop: -1,
  },
  menuButton: {
    fontSize: 28,
    fontWeight: '700',
  },
  titleInput: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
    fontSize: 27,
    fontWeight: '700',
  },
  menuOverlay: {
    flex: 1,
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
    paddingTop: 80,
    paddingRight: 16,
  },
  menuDropdown: {
    borderRadius: 12,
    minWidth: 180,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    overflow: 'hidden',
  },
  menuItem: {
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  menuItemText: {
    fontSize: 16,
  },
  menuDivider: {
    height: StyleSheet.hairlineWidth,
  },
});
