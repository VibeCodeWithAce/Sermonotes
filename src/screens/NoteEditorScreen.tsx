import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Keyboard,
  KeyboardEvent,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  RichText,
  useEditorBridge,
  useEditorContent,
  TenTapStartKit,
  PlaceholderBridge,
} from '@10play/tentap-editor';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import { useTheme } from '../context/ThemeContext';
import { useNotesContext } from '../context/NotesContext';
import { detectVerses } from '../utils/verseDetector';
import { fetchVerse } from '../utils/bibleApi';
import { Translation, DetectedVerse } from '../types';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Colors
const DARK_GRAY = '#2C2C2E';
const GOLD = '#C9A86C';
const WHITE = '#FFFFFF';
const RECENT_VERSES_KEY = 'sermonotes_recent_verses';

type EditorRouteParams = {
  NoteEditor: { noteId: string | null };
};

// Inner editor component - only rendered after content is loaded
function NoteEditor({
  noteId,
  initialTitle,
  initialContent,
}: {
  noteId: string | null;
  initialTitle: string;
  initialContent: string;
}) {
  const navigation = useNavigation();
  const { colors, actualTheme } = useTheme();
  const { createNote, updateNote, deleteNote, translation } = useNotesContext();
  const insets = useSafeAreaInsets();

  const [id, setId] = useState<string | null>(noteId);
  const [title, setTitle] = useState(initialTitle);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  // Verse bottom sheet state
  const [verseSheetVisible, setVerseSheetVisible] = useState(false);
  const [selectedVerseRef, setSelectedVerseRef] = useState<string>('');
  const [selectedVerseRaw, setSelectedVerseRaw] = useState<string>('');
  const [fetchedVerseText, setFetchedVerseText] = useState<string>('');
  const [sheetTranslation, setSheetTranslation] = useState<Translation>(translation);
  const [isLoadingVerse, setIsLoadingVerse] = useState(false);

  // Detected verses for display
  const [detectedVerses, setDetectedVerses] = useState<DetectedVerse[]>([]);

  // Find-in-note state
  const [findVisible, setFindVisible] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [findMatches, setFindMatches] = useState(0);
  const [recentVerses, setRecentVerses] = useState<string[]>([]);

  // Toolbar formatting state
  const [isBoldActive, setIsBoldActive] = useState(false);
  const [isItalicActive, setIsItalicActive] = useState(false);
  const [isUnderlineActive, setIsUnderlineActive] = useState(false);
  const [isOrderedListActive, setIsOrderedListActive] = useState(false);
  const [isBulletListActive, setIsBulletListActive] = useState(false);

  const fetchedRefs = useRef<Set<string>>(new Set());
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const verseDetectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const titleInputRef = useRef<TextInput>(null);
  const translationRef = useRef<Translation>(translation);
  const contentRef = useRef<string>(initialContent);
  const cssInjected = useRef(false);

  // Save indicator
  const [showSaved, setShowSaved] = useState(false);
  const savedOpacity = useRef(new Animated.Value(0)).current;

  // Editor ready state for fade-in (prevents white flash)
  const [editorReady, setEditorReady] = useState(false);
  const editorOpacity = useRef(new Animated.Value(0)).current;

  // Menu state
  const [moreMenuVisible, setMoreMenuVisible] = useState(false);

  // Toolbar position animation
  const toolbarPosition = useRef(new Animated.Value(0)).current;

  // Initialize the editor with the actual initial content
  const editor = useEditorBridge({
    autofocus: false,
    avoidIosKeyboard: true,
    initialContent: initialContent,
    bridgeExtensions: [
      ...TenTapStartKit,
      PlaceholderBridge.configureExtension({ placeholder: 'Start writing...' }),
    ],
  });

  // Track content changes with debouncing
  const content = useEditorContent(editor, { type: 'html', debounceInterval: 300 });

  // Build CSS for theming (includes verse highlighting and bottom padding for toolbar)
  const buildThemeCSS = useCallback((theme: 'light' | 'dark') => {
    const bgColor = theme === 'dark' ? '#1C1C1E' : '#FAF9F6';
    const textColor = theme === 'dark' ? '#FFFFFF' : '#1C1C1E';
    const placeholderColor = theme === 'dark' ? '#8E8E93' : '#8E8E93';

    return `
      body {
        background-color: ${bgColor} !important;
        color: ${textColor} !important;
        font-size: 16px !important;
        line-height: 1.6 !important;
        padding: 12px 16px 80px 16px !important;
        margin: 0 !important;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
      }
      .ProseMirror {
        background-color: ${bgColor} !important;
        color: ${textColor} !important;
        min-height: 100% !important;
        outline: none !important;
        padding-bottom: 80px !important;
      }
      .ProseMirror p.is-editor-empty:first-child::before {
        color: ${placeholderColor} !important;
      }
      .ProseMirror-focused {
        outline: none !important;
      }
      em {
        font-style: italic;
      }
      strong {
        font-weight: bold;
      }
      ul, ol {
        padding-left: 24px;
      }
      .verse-ref {
        color: #C9A86C !important;
        background-color: rgba(201, 168, 108, 0.15) !important;
        border-radius: 3px;
        padding: 1px 3px;
        cursor: pointer;
        -webkit-tap-highlight-color: rgba(201, 168, 108, 0.3);
      }
    `;
  }, []);

  // Inject CSS for theming when editor is ready
  useEffect(() => {
    if (editor && !cssInjected.current) {
      const css = buildThemeCSS(actualTheme);

      // Delay injection to ensure editor is ready, then fade in
      setTimeout(() => {
        editor.injectCSS(css, 'custom-theme');
        cssInjected.current = true;
        setEditorReady(true);
        Animated.timing(editorOpacity, {
          toValue: 1,
          duration: 150,
          useNativeDriver: true,
        }).start();
      }, 50);
    }
  }, [editor, actualTheme, buildThemeCSS, editorOpacity]);

  // Re-inject CSS when theme changes
  useEffect(() => {
    if (editor && cssInjected.current) {
      const css = buildThemeCSS(actualTheme);
      editor.injectCSS(css, 'custom-theme');
    }
  }, [actualTheme, editor, buildThemeCSS]);

  // Track references for note metadata without mutating editor HTML (prevents fragile regex replacements).
  useEffect(() => {
    const refs = detectedVerses.map((v) => v.fullReference);
    fetchedRefs.current = new Set(refs);
  }, [detectedVerses]);

  // Inject click handler for verse taps
  useEffect(() => {
    if (!editor || !editorReady) return;

    const js = `
      (function() {
        if (window.__verseTapHandler) return;
        window.__verseTapHandler = true;

        document.addEventListener('click', function(e) {
          var el = e.target;
          while (el && el !== document.body) {
            if (el.classList && el.classList.contains('verse-ref')) {
              var ref = el.getAttribute('data-verse');
              var raw = el.getAttribute('data-raw');
              if (ref) {
                e.preventDefault();
                e.stopPropagation();
                window.ReactNativeWebView.postMessage(JSON.stringify({
                  type: 'verse-tap',
                  payload: { ref: ref, raw: raw || ref }
                }));
              }
              return;
            }
            el = el.parentElement;
          }
        }, true);
      })();
      true;
    `;

    setTimeout(() => editor.injectJS(js), 300);
  }, [editor, editorReady]);

  // Subscribe to editor state changes for toolbar state
  useEffect(() => {
    if (editor && editorReady) {
      const updateToolbarState = () => {
        try {
          const state = editor.getEditorState();
          // Access the state properties from bridge extensions
          setIsBoldActive((state as any).isBoldActive ?? false);
          setIsItalicActive((state as any).isItalicActive ?? false);
          setIsUnderlineActive((state as any).isUnderlineActive ?? false);
          setIsOrderedListActive((state as any).isOrderedListActive ?? false);
          setIsBulletListActive((state as any).isBulletListActive ?? false);
        } catch {
          // Ignore errors during state check
        }
      };

      // Check immediately
      updateToolbarState();

      // Subscribe to state updates
      const unsubscribe = editor._subscribeToEditorStateUpdate(updateToolbarState);

      return () => {
        unsubscribe();
      };
    }
  }, [editor, editorReady]);

  const flashSaved = useCallback(() => {
    setShowSaved(true);
    Animated.sequence([
      Animated.timing(savedOpacity, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.delay(1000),
      Animated.timing(savedOpacity, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => setShowSaved(false));
  }, [savedOpacity]);

  // Sync with context translation when it changes
  useEffect(() => {
    setSheetTranslation(translation);
    translationRef.current = translation;
  }, [translation]);

  useEffect(() => {
    AsyncStorage.getItem(RECENT_VERSES_KEY).then((saved) => {
      if (!saved) return;
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setRecentVerses(parsed.filter((v): v is string => typeof v === 'string').slice(0, 8));
        }
      } catch {
        // ignore invalid cache
      }
    });
  }, []);

  // Focus title for new notes
  useEffect(() => {
    if (!noteId) {
      setTimeout(() => titleInputRef.current?.focus(), 100);
    }
  }, [noteId]);

  // Toolbar position constants
  const TOOLBAR_HEIGHT = 56;
  const TOOLBAR_MARGIN = 12;

  // Initialize toolbar position
  useEffect(() => {
    toolbarPosition.setValue(insets.bottom + TOOLBAR_MARGIN);
  }, [insets.bottom, toolbarPosition]);

  // Keyboard handling for toolbar
  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const onKeyboardShow = (e: KeyboardEvent) => {
      const height = e.endCoordinates.height;
      setKeyboardHeight(height);
      Animated.timing(toolbarPosition, {
        toValue: height + TOOLBAR_MARGIN,
        duration: Platform.OS === 'ios' ? e.duration || 250 : 150,
        useNativeDriver: false,
      }).start();
    };

    const onKeyboardHide = (e: KeyboardEvent) => {
      setKeyboardHeight(0);
      Animated.timing(toolbarPosition, {
        toValue: insets.bottom + TOOLBAR_MARGIN,
        duration: Platform.OS === 'ios' ? e.duration || 250 : 150,
        useNativeDriver: false,
      }).start();
    };

    const showSub = Keyboard.addListener(showEvent, onKeyboardShow);
    const hideSub = Keyboard.addListener(hideEvent, onKeyboardHide);

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [toolbarPosition, insets.bottom]);

  // Helper to strip HTML tags
  const stripHtml = (html: string): string => {
    return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  };

  // Schedule save with debouncing
  const scheduleSave = useCallback(
    (newTitle: string, newContent: string, newPlainText: string, verseRefs: string[]) => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(async () => {
        let currentId = id;
        if (!currentId) {
          const note = await createNote();
          currentId = note.id;
          setId(currentId);
        }
        await updateNote(currentId, {
          title: newTitle,
          content: newContent,
          plainText: newPlainText,
          verses: verseRefs,
        });
        flashSaved();
      }, 1000);
    },
    [id, createNote, updateNote, flashSaved],
  );

  // Handle content changes from editor
  useEffect(() => {
    if (content === undefined) return;

    contentRef.current = content;
    const plainText = stripHtml(content);
    scheduleSave(title, content, plainText, Array.from(fetchedRefs.current));

    // Detect verses with debouncing
    if (verseDetectTimer.current) clearTimeout(verseDetectTimer.current);
    verseDetectTimer.current = setTimeout(() => {
      const detected = detectVerses(plainText);

      // Filter out incomplete verses (user still typing)
      const filtered = detected.filter((dv) => {
        const idx = plainText.toLowerCase().indexOf(dv.raw.toLowerCase());
        if (idx === -1) return true;
        const charAfter = plainText[idx + dv.raw.length];
        return !charAfter || !/\d/.test(charAfter);
      });

      // Update detected verses state for the floating indicator
      setDetectedVerses(filtered);
    }, 800);
  }, [content, title, scheduleSave]);

  const handleTitleChange = (text: string) => {
    setTitle(text);
    const plainText = stripHtml(contentRef.current);
    scheduleSave(text, contentRef.current, plainText, Array.from(fetchedRefs.current));
  };

  // Handle verse tap (called when user taps a verse reference)
  const handleVerseTap = useCallback(async (verseRef: string, rawText: string) => {
    setSelectedVerseRef(verseRef);
    setSelectedVerseRaw(rawText);
    setVerseSheetVisible(true);
    setIsLoadingVerse(true);
    setFetchedVerseText('');

    try {
      const verse = await fetchVerse(verseRef, sheetTranslation, rawText);
      if (verse) {
        setFetchedVerseText(verse.text);
        fetchedRefs.current.add(verseRef);
        setRecentVerses((prev) => {
          const next = [verseRef, ...prev.filter((item) => item !== verseRef)].slice(0, 8);
          AsyncStorage.setItem(RECENT_VERSES_KEY, JSON.stringify(next));
          return next;
        });
      } else {
        setFetchedVerseText('Could not load verse text.');
      }
    } catch {
      setFetchedVerseText('Error loading verse.');
    } finally {
      setIsLoadingVerse(false);
    }
  }, [sheetTranslation]);

  // Handle translation change in bottom sheet
  const handleSheetTranslationChange = useCallback(async (newTranslation: Translation) => {
    setSheetTranslation(newTranslation);
    setIsLoadingVerse(true);

    try {
      const verse = await fetchVerse(selectedVerseRef, newTranslation, selectedVerseRaw || selectedVerseRef);
      if (verse) {
        setFetchedVerseText(verse.text);
      }
    } catch {
      // Keep existing text on error
    } finally {
      setIsLoadingVerse(false);
    }
  }, [selectedVerseRef, selectedVerseRaw]);

  // Insert verse from bottom sheet at cursor
  const handleSheetInsert = useCallback(async () => {
    if (!fetchedVerseText || !selectedVerseRef) return;

    // Format: italic verse text followed by reference
    const formattedVerse = `<p><em>"${fetchedVerseText}"</em> — ${selectedVerseRef} (${sheetTranslation})</p>`;

    // Get current content and append the verse
    const currentContent = await editor.getHTML();
    editor.setContent(currentContent + formattedVerse);

    setVerseSheetVisible(false);
    setSelectedVerseRef('');
    setSelectedVerseRaw('');
    setFetchedVerseText('');
  }, [fetchedVerseText, selectedVerseRef, sheetTranslation, editor]);

  // Close bottom sheet
  const handleSheetClose = useCallback(() => {
    setVerseSheetVisible(false);
    setSelectedVerseRef('');
    setSelectedVerseRaw('');
    setFetchedVerseText('');
  }, []);

  // Handle WebView messages for verse taps
  const handleWebViewMessage = useCallback((event: any) => {
    try {
      const data = event.nativeEvent?.data;
      if (typeof data !== 'string') return;

      const message = JSON.parse(data);
      if (message.type === 'find-count') {
        setFindMatches(Number(message.payload?.count) || 0);
        return;
      }
      if (message.type === 'verse-tap' && message.payload) {
        const { ref, raw } = message.payload;
        if (ref) {
          handleVerseTap(ref, raw || ref);
        }
      }
    } catch {
      // Ignore parse errors for other messages
    }
  }, [handleVerseTap]);

  const handleDelete = async () => {
    if (id) {
      await deleteNote(id);
    }
    navigation.goBack();
  };

  const handleUndo = useCallback(() => {
    editor.undo();
  }, [editor]);

  const handleSave = useCallback(() => {
    Keyboard.dismiss();
    navigation.goBack();
  }, [navigation]);

  const handleShare = useCallback(async () => {
    const plainText = stripHtml(contentRef.current);
    const shareContent = title ? `${title}\n\n${plainText}` : plainText;
    try {
      await Share.share({
        message: shareContent,
        title: title || 'My Note',
      });
    } catch {
      // Share cancelled or failed silently
    }
  }, [title]);

  const handleMoreOptions = useCallback(() => {
    setMoreMenuVisible(true);
  }, []);

  const runFindInNote = useCallback((query: string) => {
    if (!editor || !query.trim()) {
      setFindMatches(0);
      return;
    }

    const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const js = `
      (function() {
        var root = document.querySelector('.ProseMirror');
        if (!root) return;
        root.innerHTML = root.innerHTML.replace(/<mark class="find-hit">(.*?)<\\/mark>/gi, '$1');
        var regex = new RegExp(${JSON.stringify(escaped)}, 'gi');
        var html = root.innerHTML;
        var matches = html.match(regex) || [];
        root.innerHTML = html.replace(regex, '<mark class="find-hit" style="background:#FFD54F;color:#1C1C1E;border-radius:2px;">$&</mark>');
        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'find-count', payload: { count: matches.length } }));
      })();
      true;
    `;
    editor.injectJS(js);
  }, [editor]);

  // Handle title submit - focus the editor
  const handleTitleSubmit = useCallback(() => {
    editor.focus();
  }, [editor]);

  // Toolbar formatting handlers
  const handleBold = useCallback(() => {
    editor.toggleBold();
  }, [editor]);

  const handleItalic = useCallback(() => {
    editor.toggleItalic();
  }, [editor]);

  const handleUnderline = useCallback(() => {
    editor.toggleUnderline();
  }, [editor]);

  const handleOrderedList = useCallback(() => {
    editor.toggleOrderedList();
  }, [editor]);

  const handleBulletList = useCallback(() => {
    editor.toggleBulletList();
  }, [editor]);

  // Get the background color for the editor container (prevents white flash)
  const editorBgColor = actualTheme === 'dark' ? '#1C1C1E' : '#FAF9F6';

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backButton}
          hitSlop={8}
        >
          <Text style={styles.backChevron}>{'<'}</Text>
        </TouchableOpacity>

        <View style={styles.headerSpacer}>
          {showSaved && (
            <Animated.Text
              style={[styles.savedText, { opacity: savedOpacity }]}
            >
              Saved
            </Animated.Text>
          )}
        </View>

        <TouchableOpacity
          onPress={handleUndo}
          style={styles.undoButton}
          hitSlop={8}
        >
          <Text style={styles.undoIcon}>↺</Text>
        </TouchableOpacity>

        <View style={styles.actionsPill}>
          <TouchableOpacity
            onPress={handleShare}
            style={styles.pillButton}
            hitSlop={8}
          >
            <Text style={styles.shareIcon}>↑</Text>
          </TouchableOpacity>
          <View style={styles.pillDivider} />
          <TouchableOpacity
            onPress={handleMoreOptions}
            style={styles.pillButton}
            hitSlop={8}
          >
            <Text style={styles.dotsIcon}>•••</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          onPress={handleSave}
          style={styles.saveButton}
          hitSlop={8}
        >
          <Text style={styles.saveCheckmark}>✓</Text>
        </TouchableOpacity>
      </View>

      {/* More options dropdown menu */}
      <Modal
        visible={moreMenuVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setMoreMenuVisible(false)}
      >
        <Pressable
          style={styles.menuOverlay}
          onPress={() => setMoreMenuVisible(false)}
        >
          <View style={styles.menuDropdown}>
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => {
                setMoreMenuVisible(false);
                setFindVisible(true);
              }}
            >
              <Text style={styles.menuIcon}>🔍</Text>
              <Text style={styles.menuText}>Find in Note</Text>
            </TouchableOpacity>

            {id && (
              <TouchableOpacity
                style={styles.menuItem}
                onPress={() => {
                  setMoreMenuVisible(false);
                  handleDelete();
                }}
              >
                <Text style={styles.menuIcon}>🗑</Text>
                <Text style={[styles.menuText, { color: '#FF3B30' }]}>Delete Note</Text>
              </TouchableOpacity>
            )}
          </View>
        </Pressable>
      </Modal>

      <Modal
        visible={findVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setFindVisible(false)}
      >
        <Pressable style={styles.menuOverlay} onPress={() => setFindVisible(false)}>
          <Pressable style={styles.findBox} onPress={() => {}}>
            <Text style={styles.findTitle}>Find in Note</Text>
            <TextInput
              style={styles.findInput}
              placeholder="Type text to highlight"
              placeholderTextColor="#8E8E93"
              value={findQuery}
              onChangeText={setFindQuery}
            />
            <View style={styles.findActions}>
              <Text style={styles.findMatchText}>{findMatches} matches</Text>
              <TouchableOpacity
                onPress={() => runFindInNote(findQuery)}
                style={styles.findButton}
              >
                <Text style={styles.findButtonText}>Find</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Verse Bottom Sheet */}
      <Modal
        visible={verseSheetVisible}
        transparent
        animationType="slide"
        onRequestClose={handleSheetClose}
      >
        <Pressable style={styles.sheetOverlay} onPress={handleSheetClose}>
          <Pressable style={styles.sheetContainer} onPress={() => {}}>
            {/* Handle bar */}
            <View style={styles.sheetHandle} />

            {/* Header */}
            <Text style={styles.sheetTitle}>{selectedVerseRef}</Text>

            {/* Translation picker */}
            <View style={styles.translationPicker}>
              {(['KJV', 'WEB', 'ASV'] as Translation[]).map((trans) => (
                <TouchableOpacity
                  key={trans}
                  style={[
                    styles.translationOption,
                    sheetTranslation === trans && styles.translationOptionActive,
                  ]}
                  onPress={() => handleSheetTranslationChange(trans)}
                >
                  <Text
                    style={[
                      styles.translationText,
                      sheetTranslation === trans && styles.translationTextActive,
                    ]}
                  >
                    {trans}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {recentVerses.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.recentRow}>
                {recentVerses.map((ref) => (
                  <TouchableOpacity
                    key={ref}
                    style={styles.recentChip}
                    onPress={() => handleVerseTap(ref, ref)}
                  >
                    <Text style={styles.recentChipText}>{ref}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            {/* Verse text */}
            <ScrollView style={styles.verseTextContainer} keyboardShouldPersistTaps="handled">
              {isLoadingVerse ? (
                <Text style={styles.verseTextLoading}>Loading...</Text>
              ) : (
                <Text style={styles.verseText}>"{fetchedVerseText}"</Text>
              )}
            </ScrollView>

            {/* Actions */}
            <View style={styles.sheetActions}>
              <TouchableOpacity style={styles.cancelButton} onPress={handleSheetClose}>
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.insertButton, !fetchedVerseText && styles.insertButtonDisabled]}
                onPress={handleSheetInsert}
                disabled={!fetchedVerseText || isLoadingVerse}
              >
                <Text style={styles.insertButtonText}>Insert Verse</Text>
              </TouchableOpacity>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Title Input */}
      <View style={styles.titleContainer}>
        <TextInput
          ref={titleInputRef}
          style={[styles.titleInput, { color: colors.textPrimary }]}
          placeholder="Note title..."
          placeholderTextColor={colors.textSecondary}
          value={title}
          onChangeText={handleTitleChange}
          returnKeyType="next"
          blurOnSubmit={true}
          onSubmitEditing={handleTitleSubmit}
        />
        {detectedVerses.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.verseChipsRow}>
            {detectedVerses.slice(0, 8).map((verse) => (
              <TouchableOpacity
                key={`${verse.fullReference}-${verse.raw}`}
                style={styles.verseChip}
                onPress={() => handleVerseTap(verse.fullReference, verse.raw)}
              >
                <Text style={styles.verseChipText}>{verse.raw}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}
      </View>

      {/* Rich Text Editor - fills remaining space */}
      <View style={[styles.editorContainer, { backgroundColor: editorBgColor }]}>
        <Animated.View style={[styles.editorInner, { opacity: editorOpacity }]}>
          <RichText editor={editor} onMessage={handleWebViewMessage} />
        </Animated.View>
      </View>

      {/* Custom Toolbar - absolutely positioned above keyboard */}
      <Animated.View
        style={[
          styles.toolbarContainer,
          {
            bottom: toolbarPosition,
            paddingBottom: keyboardHeight > 0 ? 0 : insets.bottom,
          },
        ]}
      >
        <View style={styles.toolbar}>
          <View style={styles.toolbarInner}>
            <TouchableOpacity
              onPress={handleBold}
              style={[
                styles.toolbarButton,
                isBoldActive && styles.toolbarButtonActive,
              ]}
            >
              <Text style={[styles.toolbarText, styles.boldText]}>B</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleItalic}
              style={[
                styles.toolbarButton,
                isItalicActive && styles.toolbarButtonActive,
              ]}
            >
              <Text style={[styles.toolbarText, styles.italicText]}>I</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleUnderline}
              style={[
                styles.toolbarButton,
                isUnderlineActive && styles.toolbarButtonActive,
              ]}
            >
              <Text style={[styles.toolbarText, styles.underlineText]}>U</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleOrderedList}
              style={[
                styles.toolbarButton,
                isOrderedListActive && styles.toolbarButtonActive,
              ]}
            >
              <Text style={styles.toolbarListText}>1.</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleBulletList}
              style={[
                styles.toolbarButton,
                isBulletListActive && styles.toolbarButtonActive,
              ]}
            >
              <Text style={styles.toolbarBulletText}>•</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Animated.View>
    </SafeAreaView>
  );
}

// Outer component that handles loading
export function NoteEditorScreen() {
  const route = useRoute<RouteProp<EditorRouteParams, 'NoteEditor'>>();
  const noteId = route.params?.noteId ?? null;
  const { getNote } = useNotesContext();
  const { colors } = useTheme();

  const [loaded, setLoaded] = useState(false);
  const [initialTitle, setInitialTitle] = useState('');
  const [initialContent, setInitialContent] = useState('');

  useEffect(() => {
    if (noteId) {
      getNote(noteId).then((note) => {
        if (note) {
          setInitialTitle(note.title);
          setInitialContent(note.content || '');
        }
        setLoaded(true);
      });
    } else {
      setLoaded(true);
    }
  }, [noteId, getNote]);

  if (!loaded) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={styles.loadingContainer}>
          <Text style={{ color: colors.textSecondary }}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <NoteEditor
      noteId={noteId}
      initialTitle={initialTitle}
      initialContent={initialContent}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  // Header styles
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  backButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: DARK_GRAY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backChevron: {
    fontSize: 24,
    fontWeight: '600',
    color: WHITE,
  },
  undoButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: DARK_GRAY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  undoIcon: {
    fontSize: 22,
    color: WHITE,
  },
  headerSpacer: {
    flex: 1,
    alignItems: 'center',
  },
  savedText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#8E8E93',
  },
  actionsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 50,
    borderRadius: 25,
    backgroundColor: DARK_GRAY,
    paddingHorizontal: 4,
  },
  pillButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillDivider: {
    width: 1,
    height: 24,
    backgroundColor: '#3A3A3C',
  },
  shareIcon: {
    fontSize: 20,
    fontWeight: '600',
    color: WHITE,
  },
  dotsIcon: {
    fontSize: 16,
    fontWeight: '600',
    color: WHITE,
    letterSpacing: 2,
  },
  saveButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: GOLD,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveCheckmark: {
    fontSize: 24,
    fontWeight: '700',
    color: WHITE,
  },
  // Menu styles
  menuOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'flex-start',
    alignItems: 'flex-end',
    paddingTop: 80,
    paddingRight: 16,
  },
  menuDropdown: {
    minWidth: 180,
    borderRadius: 12,
    backgroundColor: DARK_GRAY,
    paddingVertical: 8,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    gap: 12,
  },
  menuIcon: {
    fontSize: 18,
    width: 24,
    textAlign: 'center',
  },
  menuText: {
    fontSize: 16,
    fontWeight: '400',
    color: WHITE,
  },

  findBox: {
    minWidth: 280,
    maxWidth: 360,
    borderRadius: 12,
    backgroundColor: DARK_GRAY,
    padding: 14,
  },
  findTitle: {
    fontSize: 16,
    color: WHITE,
    fontWeight: '600',
    marginBottom: 10,
  },
  findInput: {
    borderWidth: 1,
    borderColor: '#3A3A3C',
    borderRadius: 10,
    color: WHITE,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
  },
  findActions: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  findMatchText: {
    color: '#C7C7CC',
    fontSize: 13,
  },
  findButton: {
    backgroundColor: GOLD,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  findButtonText: {
    color: WHITE,
    fontWeight: '600',
  },
  // Title styles
  titleContainer: {
    paddingHorizontal: 16,
  },
  titleInput: {
    fontSize: 24,
    fontWeight: '600',
    paddingVertical: 8,
  },

  verseChipsRow: {
    marginTop: 8,
    marginBottom: 2,
  },
  verseChip: {
    backgroundColor: 'rgba(201, 168, 108, 0.18)',
    borderColor: 'rgba(201, 168, 108, 0.45)',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginRight: 8,
  },
  verseChipText: {
    color: '#C9A86C',
    fontSize: 12,
    fontWeight: '600',
  },
  // Editor styles
  editorContainer: {
    flex: 1,
  },
  editorInner: {
    flex: 1,
  },
  // Custom Toolbar styles
  toolbarContainer: {
    position: 'absolute',
    left: 16,
    right: 16,
  },
  toolbar: {
    width: '100%',
    height: 56,
    borderRadius: 28,
    backgroundColor: DARK_GRAY,
    paddingHorizontal: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 12,
  },
  toolbarInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
  },
  toolbarButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolbarButtonActive: {
    backgroundColor: GOLD,
  },
  toolbarText: {
    fontSize: 20,
    fontWeight: '600',
    color: WHITE,
  },
  boldText: {
    fontWeight: '700',
  },
  italicText: {
    fontStyle: 'italic',
  },
  underlineText: {
    textDecorationLine: 'underline',
  },
  toolbarListText: {
    fontSize: 18,
    fontWeight: '600',
    color: WHITE,
  },
  toolbarBulletText: {
    fontSize: 28,
    fontWeight: '700',
    color: WHITE,
    marginTop: -2,
  },
  // Bottom sheet styles
  sheetOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: DARK_GRAY,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingBottom: 34,
    maxHeight: '60%',
  },
  sheetHandle: {
    width: 40,
    height: 4,
    backgroundColor: '#5C5C5E',
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 12,
    marginBottom: 16,
  },
  sheetTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: WHITE,
    textAlign: 'center',
    marginBottom: 16,
  },
  recentRow: {
    marginTop: 10,
    marginBottom: 4,
  },
  recentChip: {
    backgroundColor: 'rgba(201, 168, 108, 0.2)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginRight: 8,
  },
  recentChipText: {
    color: GOLD,
    fontSize: 12,
    fontWeight: '600',
  },
  translationPicker: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
    marginBottom: 16,
  },
  translationOption: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#3A3A3C',
  },
  translationOptionActive: {
    backgroundColor: GOLD,
  },
  translationText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#8E8E93',
  },
  translationTextActive: {
    color: WHITE,
  },
  verseTextContainer: {
    maxHeight: 150,
    marginBottom: 20,
  },
  verseText: {
    fontSize: 16,
    lineHeight: 24,
    color: WHITE,
    fontStyle: 'italic',
  },
  verseTextLoading: {
    fontSize: 16,
    color: '#8E8E93',
    textAlign: 'center',
  },
  sheetActions: {
    flexDirection: 'row',
    gap: 12,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: '#3A3A3C',
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: WHITE,
  },
  insertButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: GOLD,
    alignItems: 'center',
  },
  insertButtonDisabled: {
    opacity: 0.5,
  },
  insertButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: WHITE,
  },
});
