import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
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
  ActionSheetIOS,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useApp } from '../../src/context/AppContext';
import { EditorWebView, EditorWebViewRef, ActiveMarks } from '../../src/components/EditorWebView';
import { EditorToolbar } from '../../src/components/EditorToolbar';
import { VerseSheet } from '../../src/components/VerseSheet';
import { Icon } from '../../src/components/Icon';
import { IconButton } from '../../src/components/IconButton';
import { haptic } from '../../src/utils/haptics';
import { BrandGlow } from '../../src/components/BrandGlow';
import { formatRelativeDate } from '../../src/utils/dateHelpers';
import { isHtmlContent, plainTextToHtml, htmlToPlainText, stripHtml } from '../../src/utils/htmlHelpers';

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

const AUTOSAVE_DELAY = 1200;

function toInitialHtml(content: string): string {
  if (!content) return '';
  if (isHtmlContent(content)) return content;
  // Legacy: content was "title\nbody" plain text
  const idx = content.indexOf('\n');
  const body = idx === -1 ? '' : content.substring(idx + 1);
  return body ? plainTextToHtml(body) : '';
}

function isEmptyNote(title: string, html: string) {
  return !title.trim() && !stripHtml(html).trim();
}

export default function NoteEditorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state, colors, isDark, refreshStatusBar, updateNote, deleteNote, getDb } = useApp();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const note = state.notes.find((n) => n.id === id);

  const [initialHtml] = useState(() => toInitialHtml(note?.content ?? ''));
  const [initialTitle] = useState(() => note?.title ?? '');
  const [initialDateLabel] = useState(() =>
    note && (note.title || note.content) ? formatRelativeDate(note.updatedAt) : ''
  );
  const [isNewNote] = useState(() => !note?.title && !note?.content);

  const [activeMarks, setActiveMarks] = useState<ActiveMarks>(defaultMarks);
  const [verseSheetVisible, setVerseSheetVisible] = useState(false);
  const [tappedReference, setTappedReference] = useState('');
  const [menuVisible, setMenuVisible] = useState(false);

  const titleRef = useRef(initialTitle);
  const bodyHtmlRef = useRef(initialHtml);
  const tappedEndPosRef = useRef<number | null>(null);
  const dirtyRef = useRef(false);
  const deletedRef = useRef(false);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savedAnim = useRef(new Animated.Value(0)).current;
  const editorRef = useRef<EditorWebViewRef>(null);

  const flushSave = useCallback(async () => {
    if (!id || deletedRef.current || !dirtyRef.current) return;
    dirtyRef.current = false;
    await updateNote(id, bodyHtmlRef.current, titleRef.current.trim().substring(0, 100));
  }, [id, updateNote]);

  const showSaved = useCallback(() => {
    savedAnim.stopAnimation();
    Animated.sequence([
      Animated.timing(savedAnim, { toValue: 1, duration: 180, useNativeDriver: true }),
      Animated.delay(1200),
      Animated.timing(savedAnim, { toValue: 0, duration: 300, useNativeDriver: true }),
    ]).start();
  }, [savedAnim]);

  // Only save when something actually changed
  const scheduleSave = useCallback(() => {
    dirtyRef.current = true;
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    saveTimerRef.current = setTimeout(async () => {
      await flushSave();
      showSaved();
      editorRef.current?.setDateLabel(formatRelativeDate(new Date().toISOString()));
    }, AUTOSAVE_DELAY);
  }, [flushSave, showSaved]);

  const handleContentChange = useCallback(
    (html: string) => {
      bodyHtmlRef.current = html;
      scheduleSave();
    },
    [scheduleSave]
  );

  const handleTitleChange = useCallback(
    (title: string) => {
      titleRef.current = title;
      scheduleSave();
    },
    [scheduleSave]
  );

  // On leave: save pending edits, or discard a note that was never written in
  useEffect(() => {
    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      if (!id || deletedRef.current) return;
      if (isEmptyNote(titleRef.current, bodyHtmlRef.current)) {
        deleteNote(id);
      } else if (dirtyRef.current) {
        updateNote(id, bodyHtmlRef.current, titleRef.current.trim().substring(0, 100));
      }
    };
  }, [id, deleteNote, updateNote]);

  const handleDelete = useCallback(() => {
    haptic.warning();
    Alert.alert('Delete note?', 'This note will be permanently deleted.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          deletedRef.current = true;
          await deleteNote(id!);
          router.back();
        },
      },
    ]);
  }, [id, deleteNote, router]);

  const handleShare = useCallback(async () => {
    const body = htmlToPlainText(bodyHtmlRef.current);
    const title = titleRef.current.trim();
    try {
      await Share.share({ message: title ? `${title}\n\n${body}` : body });
    } catch {}
  }, []);

  const handleMenu = useCallback(() => {
    Keyboard.dismiss();
    editorRef.current?.blur();
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: ['Share Note', 'Delete Note', 'Cancel'],
          destructiveButtonIndex: 1,
          cancelButtonIndex: 2,
          tintColor: colors.accent,
        },
        (index) => {
          refreshStatusBar();
          if (index === 0) handleShare();
          if (index === 1) handleDelete();
        }
      );
    } else {
      setMenuVisible(true);
    }
  }, [handleDelete, handleShare, colors.accent]);

  const handleVerseTap = useCallback((reference: string, endPos: number | null) => {
    haptic.tap();
    setTappedReference(reference);
    tappedEndPosRef.current = endPos;
    editorRef.current?.blur();
    Keyboard.dismiss();

    // The keyboard always sits above the app on iOS, so wait for it to finish
    // closing before the verse sheet slides up
    if (!Keyboard.isVisible()) {
      setVerseSheetVisible(true);
      return;
    }
    let shown = false;
    const show = () => {
      if (shown) return;
      shown = true;
      sub.remove();
      clearTimeout(fallback);
      setVerseSheetVisible(true);
    };
    const sub = Keyboard.addListener('keyboardDidHide', show);
    const fallback = setTimeout(show, 700);
  }, []);

  const handleVerseInsert = useCallback(
    (reference: string, text: string, translation: string, verses: { verse: number; text: string; red?: [number, number][] }[]) => {
      haptic.success();
      setVerseSheetVisible(false);
      editorRef.current?.insertVerseText(reference, text, translation, tappedEndPosRef.current, verses);
    },
    []
  );

  const handleVerseClose = useCallback(() => {
    setVerseSheetVisible(false);
  }, []);

  const handleBack = useCallback(() => {
    flushSave();
    router.back();
  }, [flushSave, router]);

  if (!note && state.dbReady) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.textSecondary, textAlign: 'center', marginTop: 80 }}>
          This note no longer exists.
        </Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <BrandGlow isDark={isDark} />

      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 2 }]}>
        <Pressable
          onPress={handleBack}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Back to notes"
          style={({ pressed }) => [styles.backButton, { opacity: pressed ? 0.45 : 1 }]}
        >
          <Icon name="back" size={22} color={colors.brandText} weight="semibold" />
          <Text style={[styles.backLabel, { color: colors.brandText }]}>Notes</Text>
        </Pressable>

        <View style={styles.headerRight}>
          <Animated.View
            style={[styles.savedIndicator, { opacity: savedAnim }]}
            pointerEvents="none"
          >
            <Icon name="check" size={13} color={colors.textSecondary} weight="semibold" />
            <Text style={[styles.savedText, { color: colors.textSecondary }]}>Saved</Text>
          </Animated.View>
          <IconButton
            name="undo"
            color={colors.brandText}
            accessibilityLabel="Undo"
            onPress={() => editorRef.current?.undo()}
          />
          <IconButton
            name="more"
            color={colors.brandText}
            accessibilityLabel="More options"
            onPress={handleMenu}
          />
        </View>
      </View>

      {/* Title + body live together in the editor so they scroll as one page */}
      <EditorWebView
        ref={editorRef}
        initialContent={initialHtml}
        initialTitle={initialTitle}
        dateLabel={initialDateLabel}
        autoFocusTitle={isNewNote}
        colors={colors}
        fontSize={FONT_SIZE_MAP[state.settings.fontSize] ?? 17}
        onContentChange={handleContentChange}
        onTitleChange={handleTitleChange}
        onActiveMarksChange={setActiveMarks}
        onVerseTap={handleVerseTap}
      />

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
                android_ripple={{ color: colors.separator }}
                onPress={() => {
                  setMenuVisible(false);
                  handleShare();
                }}
              >
                <Icon name="share" size={20} color={colors.text} />
                <Text style={[styles.menuItemText, { color: colors.text }]}>Share note</Text>
              </Pressable>
              <View style={[styles.menuDivider, { backgroundColor: colors.separator }]} />
              <Pressable
                style={styles.menuItem}
                android_ripple={{ color: colors.separator }}
                onPress={() => {
                  setMenuVisible(false);
                  handleDelete();
                }}
              >
                <Icon name="trash" size={20} color={colors.danger} />
                <Text style={[styles.menuItemText, { color: colors.danger }]}>Delete note</Text>
              </Pressable>
            </View>
          </Pressable>
        </Modal>
      )}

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
    paddingLeft: 8,
    paddingRight: 6,
    paddingBottom: 2,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    paddingRight: 8,
    gap: 2,
  },
  backLabel: {
    fontSize: 17,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  savedIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginRight: 4,
  },
  savedText: {
    fontSize: 13,
  },
  menuOverlay: {
    flex: 1,
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
    paddingTop: 80,
    paddingRight: 12,
  },
  menuDropdown: {
    borderRadius: 14,
    minWidth: 200,
    elevation: 8,
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  menuItemText: {
    fontSize: 16,
  },
  menuDivider: {
    height: StyleSheet.hairlineWidth,
  },
});
