import React, { useRef, useCallback, forwardRef, useImperativeHandle, useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { WebView, WebViewMessageEvent } from 'react-native-webview';
import { ThemeColors } from '../types';
import { generateEditorHtml } from '../editor/editorHtml';
import { BIBLE_BOOKS } from '../constants/books';

export interface ActiveMarks {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  bulletList: boolean;
  orderedList: boolean;
}

export interface EditorWebViewRef {
  toggleBold: () => void;
  toggleItalic: () => void;
  toggleUnderline: () => void;
  toggleBulletList: () => void;
  toggleOrderedList: () => void;
  focus: () => void;
  blur: () => void;
  undo: () => void;
  insertVerseText: (reference: string, text: string, translation: string) => void;
}

interface Props {
  initialContent: string;
  colors: ThemeColors;
  fontSize?: number;
  onContentChange: (html: string) => void;
  onActiveMarksChange: (marks: ActiveMarks) => void;
  onVerseTap?: (reference: string) => void;
}

export const EditorWebView = forwardRef<EditorWebViewRef, Props>(
  ({ initialContent, colors, fontSize, onContentChange, onActiveMarksChange, onVerseTap }, ref) => {
    const webViewRef = useRef<WebView>(null);

    const sendCommand = useCallback((cmd: object) => {
      webViewRef.current?.injectJavaScript(
        `window.executeCommand(${JSON.stringify(cmd)}); true;`
      );
    }, []);

    useImperativeHandle(ref, () => ({
      toggleBold: () => sendCommand({ type: 'toggle-bold' }),
      toggleItalic: () => sendCommand({ type: 'toggle-italic' }),
      toggleUnderline: () => sendCommand({ type: 'toggle-underline' }),
      toggleBulletList: () => sendCommand({ type: 'toggle-bullet-list' }),
      toggleOrderedList: () => sendCommand({ type: 'toggle-ordered-list' }),
      focus: () => sendCommand({ type: 'focus' }),
      blur: () => sendCommand({ type: 'blur' }),
      undo: () => sendCommand({ type: 'undo' }),
      insertVerseText: (reference: string, text: string, translation: string) =>
        sendCommand({ type: 'insert-verse-text', reference, text, translation }),
    }), [sendCommand]);

    const handleMessage = useCallback((event: WebViewMessageEvent) => {
      try {
        const msg = JSON.parse(event.nativeEvent.data);
        switch (msg.type) {
          case 'content-change':
            onContentChange(msg.html);
            break;
          case 'selection-change':
            onActiveMarksChange(msg.marks);
            break;
          case 'editor-ready':
            break;
          case 'verse-tap':
            onVerseTap?.(msg.reference);
            break;
          case 'editor-error':
            console.warn('TipTap error:', msg.message);
            break;
        }
      } catch (e) {
        // ignore parse errors
      }
    }, [onContentChange, onActiveMarksChange, onVerseTap]);

    const html = useMemo(
      () =>
        generateEditorHtml({
          initialContent,
          textColor: colors.text,
          backgroundColor: colors.background,
          placeholderColor: colors.textSecondary,
          fontSize,
          booksData: JSON.stringify(BIBLE_BOOKS),
        }),
      [initialContent, colors.text, colors.background, colors.textSecondary, fontSize]
    );

    return (
      <WebView
        ref={webViewRef}
        source={{ html }}
        style={styles.webview}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        scrollEnabled
        onMessage={handleMessage}
        keyboardDisplayRequiresUserAction={false}
        hideKeyboardAccessoryView
        allowsInlineMediaPlayback
        mixedContentMode="compatibility"
        showsVerticalScrollIndicator={false}
      />
    );
  }
);

const styles = StyleSheet.create({
  webview: {
    flex: 1,
    backgroundColor: 'transparent',
  },
});
