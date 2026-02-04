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
import { RichEditor } from 'react-native-pell-rich-editor';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute, RouteProp } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../context/ThemeContext';
import { useNotes } from '../hooks/useNotes';
import { detectVerses } from '../utils/verseDetector';
import { fetchVerse } from '../utils/bibleApi';
import { Translation, DetectedVerse } from '../types';

// Colors
const DARK_GRAY = '#2C2C2E';
const GOLD = '#C9A86C';
const WHITE = '#FFFFFF';

type EditorRouteParams = {
  NoteEditor: { noteId: string | null };
};

export function NoteEditorScreen() {
  const navigation = useNavigation();
  const route = useRoute<RouteProp<EditorRouteParams, 'NoteEditor'>>();
  const noteId = route.params?.noteId ?? null;

  const { colors } = useTheme();
  const { createNote, updateNote, getNote, deleteNote } = useNotes();
  const insets = useSafeAreaInsets();

  const [id, setId] = useState<string | null>(noteId);
  const [title, setTitle] = useState('');
  const [initialContent, setInitialContent] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  // Verse bottom sheet state
  const [verseSheetVisible, setVerseSheetVisible] = useState(false);
  const [selectedVerseRef, setSelectedVerseRef] = useState<string>('');
  const [selectedVerseRaw, setSelectedVerseRaw] = useState<string>('');
  const [fetchedVerseText, setFetchedVerseText] = useState<string>('');
  const [sheetTranslation, setSheetTranslation] = useState<Translation>('KJV');
  const [isLoadingVerse, setIsLoadingVerse] = useState(false);

  const fetchedRefs = useRef<Set<string>>(new Set());
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const verseDetectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const titleInputRef = useRef<TextInput>(null);
  const richText = useRef<RichEditor>(null);
  const scrollRef = useRef<ScrollView>(null);
  const translationRef = useRef<Translation>('KJV');
  const contentRef = useRef<string>('');
  const highlightedVerses = useRef<Set<string>>(new Set());

  // Save indicator
  const [showSaved, setShowSaved] = useState(false);
  const savedOpacity = useRef(new Animated.Value(0)).current;

  // Menu state
  const [moreMenuVisible, setMoreMenuVisible] = useState(false);

  // Active formatting states
  const [isBold, setIsBold] = useState(false);
  const [isItalic, setIsItalic] = useState(false);
  const [isUnderline, setIsUnderline] = useState(false);
  const [isOrderedList, setIsOrderedList] = useState(false);
  const [isBulletList, setIsBulletList] = useState(false);

  // Animated toolbar position
  const toolbarPosition = useRef(new Animated.Value(0)).current;

  // Check formatting state from the actual editor
  const checkFormattingState = useCallback(() => {
    if (!richText.current) return;

    richText.current.commandDOM(`
      (function() {
        try {
          var states = {
            bold: document.queryCommandState('bold'),
            italic: document.queryCommandState('italic'),
            underline: document.queryCommandState('underline'),
            orderedList: document.queryCommandState('insertOrderedList'),
            bulletList: document.queryCommandState('insertUnorderedList')
          };
          window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'formatState', data: states }));
        } catch(e) {}
      })();
    `);
  }, []);

  // Highlight detected verses in the editor content
  const highlightVersesInEditor = useCallback((detectedVerses: DetectedVerse[]) => {
    if (!richText.current || detectedVerses.length === 0) return;

    // Build the highlighting script
    const versesToHighlight = detectedVerses
      .filter(dv => !highlightedVerses.current.has(dv.raw))
      .map(dv => ({
        raw: dv.raw,
        ref: dv.fullReference
      }));

    if (versesToHighlight.length === 0) return;

    const script = `
      (function() {
        try {
          var versesToFind = ${JSON.stringify(versesToHighlight)};
          var modified = false;

          // Walk through text nodes to find and highlight verses
          function highlightInNode(node) {
            if (node.nodeType === Node.TEXT_NODE) {
              var text = node.textContent;
              for (var i = 0; i < versesToFind.length; i++) {
                var verse = versesToFind[i];
                var idx = text.toLowerCase().indexOf(verse.raw.toLowerCase());
                if (idx !== -1) {
                  // Found the verse reference - split and wrap
                  var before = text.substring(0, idx);
                  var match = text.substring(idx, idx + verse.raw.length);
                  var after = text.substring(idx + verse.raw.length);

                  var span = document.createElement('span');
                  span.className = 'verse-ref';
                  span.setAttribute('data-verse', verse.ref);
                  span.setAttribute('data-raw', verse.raw);
                  span.textContent = match;

                  var parent = node.parentNode;
                  if (parent && parent.className !== 'verse-ref') {
                    var frag = document.createDocumentFragment();
                    if (before) frag.appendChild(document.createTextNode(before));
                    frag.appendChild(span);
                    if (after) frag.appendChild(document.createTextNode(after));
                    parent.replaceChild(frag, node);
                    modified = true;
                    return true; // Node was modified
                  }
                }
              }
            } else if (node.nodeType === Node.ELEMENT_NODE && node.className !== 'verse-ref' && node.tagName !== 'EM') {
              // Recurse into child nodes (skip already highlighted spans and em tags)
              var children = Array.from(node.childNodes);
              for (var j = 0; j < children.length; j++) {
                if (highlightInNode(children[j])) {
                  // Re-get children after modification
                  children = Array.from(node.childNodes);
                }
              }
            }
            return false;
          }

          highlightInNode(document.body);

          if (modified) {
            // Restore cursor to end
            var range = document.createRange();
            var sel = window.getSelection();
            range.selectNodeContents(document.body);
            range.collapse(false);
            sel.removeAllRanges();
            sel.addRange(range);
          }
        } catch(e) {
          console.log('Highlight error:', e);
        }
      })();
    `;

    richText.current.commandDOM(script);

    // Track highlighted verses by their raw text
    versesToHighlight.forEach(v => highlightedVerses.current.add(v.raw));
  }, []);

  // Handle verse tap from editor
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

  // Insert verse from bottom sheet
  const handleSheetInsert = useCallback(() => {
    if (!fetchedVerseText || !selectedVerseRef || !selectedVerseRaw) return;

    // Escape the verse text for safe insertion
    const escapedText = fetchedVerseText
      .replace(/\\/g, '\\\\')
      .replace(/"/g, '\\"')
      .replace(/'/g, "\\'")
      .replace(/\n/g, ' ')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    // Escape the raw text for use in selector
    const escapedRaw = selectedVerseRaw.replace(/"/g, '\\"').replace(/'/g, "\\'");

    // Simple inline format: <em>"Verse text"</em> — Reference (Translation)
    const formattedVerse = `<em>"${escapedText}"</em> — ${selectedVerseRef} (${sheetTranslation}) `;

    // Select the span and replace it using execCommand for proper undo support
    const script = `
      (function() {
        try {
          var span = document.querySelector('span.verse-ref[data-raw="${escapedRaw}"]');
          if (span) {
            // Select the span content
            var range = document.createRange();
            range.selectNode(span);
            var sel = window.getSelection();
            sel.removeAllRanges();
            sel.addRange(range);

            // Delete and insert in one action for undo support
            document.execCommand('insertHTML', false, '${formattedVerse.replace(/'/g, "\\'")}');
          }
        } catch(e) {
          console.log('Insert error:', e);
        }
      })();
    `;

    richText.current?.commandDOM(script);

    // Remove from highlighted set so the same raw text can be highlighted again if typed later
    highlightedVerses.current.delete(selectedVerseRaw);

    setVerseSheetVisible(false);
    setSelectedVerseRef('');
    setSelectedVerseRaw('');
    setFetchedVerseText('');
  }, [fetchedVerseText, selectedVerseRef, selectedVerseRaw, sheetTranslation]);

  // Close bottom sheet
  const handleSheetClose = useCallback(() => {
    setVerseSheetVisible(false);
    setSelectedVerseRef('');
    setSelectedVerseRaw('');
    setFetchedVerseText('');
  }, []);

  // Set up editor listeners including verse tap detection and auto-list
  const setupEditorListeners = useCallback(() => {
    if (!richText.current) return;

    richText.current.commandDOM(`
      (function() {
        if (window._editorListenersV2) return;
        window._editorListenersV2 = true;

        // Format state reporting
        function reportFormattingState() {
          try {
            var states = {
              bold: document.queryCommandState('bold'),
              italic: document.queryCommandState('italic'),
              underline: document.queryCommandState('underline'),
              orderedList: document.queryCommandState('insertOrderedList'),
              bulletList: document.queryCommandState('insertUnorderedList')
            };
            window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'formatState', data: states }));
          } catch(e) {}
        }

        document.addEventListener('selectionchange', reportFormattingState);
        document.addEventListener('keyup', reportFormattingState);

        // Auto-list detection: convert "1. ", "- ", "* " at start of line to lists
        // Trigger on space key after "1." or "-" or "*"
        document.addEventListener('keyup', function(e) {
          if (e.key !== ' ' && e.keyCode !== 32) return;

          try {
            // Don't trigger if already in a list
            if (document.queryCommandState('insertOrderedList') || document.queryCommandState('insertUnorderedList')) {
              return;
            }

            var selection = window.getSelection();
            if (!selection.rangeCount) return;

            var range = selection.getRangeAt(0);
            var node = range.startContainer;
            if (!node) return;

            // Get text content - handle both text nodes and elements
            var text = '';
            if (node.nodeType === Node.TEXT_NODE) {
              text = node.textContent || '';
            } else if (node.nodeType === Node.ELEMENT_NODE) {
              text = node.innerText || node.textContent || '';
            }

            // Check for "1. " - ordered list
            if (text === '1. ' || text === '1.  ') {
              document.execCommand('selectAll', false, null);
              document.execCommand('delete', false, null);
              document.execCommand('insertOrderedList', false, null);
              reportFormattingState();
              return;
            }

            // Check for "- " or "* " - bullet list
            if (text === '- ' || text === '-  ' || text === '* ' || text === '*  ') {
              document.execCommand('selectAll', false, null);
              document.execCommand('delete', false, null);
              document.execCommand('insertUnorderedList', false, null);
              reportFormattingState();
              return;
            }
          } catch(err) {
            // Silently ignore errors
          }
        });

        // Verse tap detection
        document.addEventListener('click', function(e) {
          var target = e.target;
          if (target.classList && target.classList.contains('verse-ref')) {
            e.preventDefault();
            e.stopPropagation();
            var verseRef = target.getAttribute('data-verse');
            var rawText = target.getAttribute('data-raw') || target.textContent;
            window.ReactNativeWebView.postMessage(JSON.stringify({
              type: 'verseTap',
              verse: verseRef,
              raw: rawText
            }));
          }
        }, true);
      })();
    `);
  }, []);

  // Handle messages from the editor
  const handleEditorMessage = useCallback((message: { type: string; id?: string; data?: string }) => {
    // Try to parse as JSON first
    let parsed = message;
    if (typeof message.data === 'string') {
      try {
        parsed = JSON.parse(message.data);
      } catch {
        // Not JSON, use as-is
      }
    }

    if (parsed.type === 'formatState') {
      try {
        const data = typeof parsed.data === 'string' ? JSON.parse(parsed.data) : parsed.data;
        if (data) {
          setIsBold(!!data.bold);
          setIsItalic(!!data.italic);
          setIsUnderline(!!data.underline);
          setIsOrderedList(!!data.orderedList);
          setIsBulletList(!!data.bulletList);
        }
      } catch {
        // Failed to parse
      }
    } else if (parsed.type === 'verseTap') {
      const verse = (parsed as any).verse;
      const raw = (parsed as any).raw || verse;
      if (verse) {
        handleVerseTap(verse, raw);
      }
    }
  }, [handleVerseTap]);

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

  useEffect(() => {
    AsyncStorage.getItem('sermonotes_translation').then((saved) => {
      if (saved === 'KJV' || saved === 'WEB' || saved === 'ASV') {
        setSheetTranslation(saved);
        translationRef.current = saved;
      }
    });
  }, []);

  const TOOLBAR_FLOAT_OFFSET = 12;

  useEffect(() => {
    if (keyboardHeight === 0) {
      toolbarPosition.setValue(insets.bottom + TOOLBAR_FLOAT_OFFSET);
    }
  }, [insets.bottom, keyboardHeight, toolbarPosition]);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const onKeyboardShow = (e: KeyboardEvent) => {
      const height = e.endCoordinates.height;
      setKeyboardHeight(height);
      Animated.timing(toolbarPosition, {
        toValue: height + TOOLBAR_FLOAT_OFFSET,
        duration: Platform.OS === 'ios' ? e.duration || 250 : 150,
        useNativeDriver: false,
      }).start();
    };

    const onKeyboardHide = (e: KeyboardEvent) => {
      setKeyboardHeight(0);
      Animated.timing(toolbarPosition, {
        toValue: insets.bottom + TOOLBAR_FLOAT_OFFSET,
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

  useEffect(() => {
    if (noteId) {
      getNote(noteId).then((note) => {
        if (note) {
          setTitle(note.title);
          setInitialContent(note.content);
          contentRef.current = note.content;
        }
        setLoaded(true);
      });
    } else {
      setLoaded(true);
      setTimeout(() => titleInputRef.current?.focus(), 100);
    }
  }, [noteId, getNote]);

  const scheduleSave = useCallback(
    (newTitle: string, newContent: string, verseRefs: string[]) => {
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
          verses: verseRefs,
        });
        flashSaved();
      }, 1000);
    },
    [id, createNote, updateNote, flashSaved],
  );

  const handleTitleChange = (text: string) => {
    setTitle(text);
    scheduleSave(text, contentRef.current, Array.from(fetchedRefs.current));
  };

  const handleContentChange = useCallback(
    (html: string) => {
      contentRef.current = html;
      scheduleSave(title, html, Array.from(fetchedRefs.current));

      // Check formatting state whenever content changes
      checkFormattingState();

      const plainText = html.replace(/<[^>]*>/g, ' ');

      if (verseDetectTimer.current) clearTimeout(verseDetectTimer.current);
      verseDetectTimer.current = setTimeout(() => {
        const detected = detectVerses(plainText);

        // Filter out incomplete verses (being typed)
        const filtered = detected.filter((dv) => {
          const idx = plainText.toLowerCase().indexOf(dv.raw.toLowerCase());
          if (idx === -1) return true;
          const charAfter = plainText[idx + dv.raw.length];
          return !charAfter || !/\d/.test(charAfter);
        });

        if (filtered.length > 0) {
          highlightVersesInEditor(filtered);
        }
      }, 800);
    },
    [title, scheduleSave, checkFormattingState, highlightVersesInEditor]
  );

  const handleDelete = async () => {
    if (id) {
      await deleteNote(id);
    }
    navigation.goBack();
  };

  const handleUndo = useCallback(() => {
    richText.current?.commandDOM('document.execCommand("undo", false, null)');
  }, []);

  const handleSave = useCallback(() => {
    Keyboard.dismiss();
    navigation.goBack();
  }, [navigation]);

  const handleShare = useCallback(async () => {
    const plainText = contentRef.current.replace(/<[^>]*>/g, ' ').trim();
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

  // Toolbar formatting handlers
  const handleBold = useCallback(() => {
    richText.current?.commandDOM('document.execCommand("bold", false, null)');
    setTimeout(checkFormattingState, 50);
  }, [checkFormattingState]);

  const handleItalic = useCallback(() => {
    richText.current?.commandDOM('document.execCommand("italic", false, null)');
    setTimeout(checkFormattingState, 50);
  }, [checkFormattingState]);

  const handleUnderline = useCallback(() => {
    richText.current?.commandDOM('document.execCommand("underline", false, null)');
    setTimeout(checkFormattingState, 50);
  }, [checkFormattingState]);

  const handleOrderedList = useCallback(() => {
    richText.current?.commandDOM('document.execCommand("insertOrderedList", false, null)');
    setTimeout(checkFormattingState, 50);
  }, [checkFormattingState]);

  const handleBulletList = useCallback(() => {
    richText.current?.commandDOM('document.execCommand("insertUnorderedList", false, null)');
    setTimeout(checkFormattingState, 50);
  }, [checkFormattingState]);

  const handleDashedList = useCallback(() => {
    richText.current?.commandDOM('document.execCommand("insertUnorderedList", false, null)');
    setTimeout(checkFormattingState, 50);
  }, [checkFormattingState]);

  if (!loaded) return null;

  const toolbarBottom = keyboardHeight > 0 ? keyboardHeight + TOOLBAR_FLOAT_OFFSET : insets.bottom + TOOLBAR_FLOAT_OFFSET;
  const toolbarHeight = 56;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={styles.flex}>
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

              {/* Verse text */}
              <ScrollView style={styles.verseTextContainer}>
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
            onSubmitEditing={() => richText.current?.focusContentEditor()}
          />
        </View>

        {/* Rich Text Editor */}
        <ScrollView
          ref={scrollRef}
          style={[styles.editorScroll, { marginBottom: toolbarBottom + toolbarHeight }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          nestedScrollEnabled
          showsVerticalScrollIndicator={true}
        >
          <RichEditor
            ref={richText}
            initialContentHTML={initialContent}
            onChange={handleContentChange}
            placeholder="Start writing..."
            autoCapitalize="sentences"
            scrollEnabled={true}
            useContainer={true}
            onCursorPosition={(scrollY) => {
              scrollRef.current?.scrollTo({ y: scrollY - 100, animated: true });
              checkFormattingState();
            }}
            onMessage={handleEditorMessage}
            editorInitializedCallback={setupEditorListeners}
            editorStyle={{
              backgroundColor: colors.background,
              color: colors.textPrimary,
              placeholderColor: colors.textSecondary,
              contentCSSText: `
                font-size: 16px;
                padding: 12px 16px;
                line-height: 1.6;
                min-height: 200px;
                padding-bottom: 60px;
              `,
              cssText: `
                .verse-ref {
                  color: ${GOLD};
                  text-decoration: underline;
                  text-decoration-color: ${GOLD};
                  cursor: pointer;
                  background-color: rgba(201, 168, 108, 0.15);
                  padding: 2px 4px;
                  border-radius: 3px;
                }
                blockquote {
                  border-left: 3px solid ${colors.accent};
                  margin: 16px 0;
                  padding: 8px 16px;
                  background-color: ${colors.verseCardBackground};
                  border-radius: 0 8px 8px 0;
                }
                blockquote em {
                  font-style: italic;
                }
              `,
            }}
            style={styles.richEditor}
          />
        </ScrollView>

        {/* Custom Toolbar */}
        <Animated.View
          style={[
            styles.toolbarContainer,
            { bottom: toolbarPosition },
          ]}
        >
          <View style={styles.toolbar}>
            <View style={styles.toolbarInner}>
              <TouchableOpacity
                onPress={handleBold}
                style={[styles.toolbarButton, isBold && styles.toolbarButtonActive]}
              >
                <Text style={[styles.toolbarText, styles.boldText]}>B</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleItalic}
                style={[styles.toolbarButton, isItalic && styles.toolbarButtonActive]}
              >
                <Text style={[styles.toolbarText, styles.italicText]}>I</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleUnderline}
                style={[styles.toolbarButton, isUnderline && styles.toolbarButtonActive]}
              >
                <Text style={[styles.toolbarText, styles.underlineText]}>U</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleOrderedList}
                style={[styles.toolbarButton, isOrderedList && styles.toolbarButtonActive]}
              >
                <Text style={styles.toolbarListText}>1.</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleBulletList}
                style={[styles.toolbarButton, isBulletList && styles.toolbarButtonActive]}
              >
                <Text style={styles.toolbarBulletText}>•</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleDashedList}
                style={styles.toolbarButton}
              >
                <Text style={styles.toolbarDashText}>—</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Animated.View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    flex: 1,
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
  // Title styles
  titleContainer: {
    paddingHorizontal: 16,
  },
  titleInput: {
    fontSize: 24,
    fontWeight: '600',
    paddingVertical: 8,
    marginBottom: 8,
  },
  // Editor styles
  editorScroll: {
    flex: 1,
  },
  richEditor: {
    minHeight: 300,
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
  // Toolbar styles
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
  toolbarDashText: {
    fontSize: 24,
    fontWeight: '500',
    color: WHITE,
  },
});
