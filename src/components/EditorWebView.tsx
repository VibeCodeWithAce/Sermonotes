import React, { useRef, useCallback, forwardRef, useImperativeHandle, useState, useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { WebView as RNWebView, WebViewMessageEvent, WebViewProps } from 'react-native-webview';

// react-native-webview 14 types its component with `props: X & undefined` (never).
// Re-type it with the real props until the library fixes its definitions.
interface WebViewHandle {
  injectJavaScript: (script: string) => void;
}
const WebView = RNWebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<WebViewHandle> }
>;
import { ThemeColors } from '../types';
import { generateEditorHtml } from '../editor/editorHtml';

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
  focusTitle: () => void;
  setDateLabel: (label: string) => void;
  blur: () => void;
  undo: () => void;
  insertVerseText: (
    reference: string,
    text: string,
    translation: string,
    endPos?: number | null,
    verses?: { verse: number; text: string; red?: [number, number][] }[]
  ) => void;
}

interface Props {
  initialContent: string;
  initialTitle: string;
  dateLabel?: string;
  colors: ThemeColors;
  fontSize?: number;
  autoFocusTitle?: boolean;
  onContentChange: (html: string) => void;
  onTitleChange: (title: string) => void;
  onActiveMarksChange: (marks: ActiveMarks) => void;
  onVerseTap?: (reference: string, endPos: number | null) => void;
}

export const EditorWebView = forwardRef<EditorWebViewRef, Props>(
  (
    {
      initialContent,
      initialTitle,
      dateLabel,
      colors,
      fontSize = 17,
      autoFocusTitle,
      onContentChange,
      onTitleChange,
      onActiveMarksChange,
      onVerseTap,
    },
    ref
  ) => {
    const webViewRef = useRef<WebViewHandle>(null);
    const readyRef = useRef(false);

    const sendCommand = useCallback((cmd: object) => {
      webViewRef.current?.injectJavaScript(
        `window.executeCommand && window.executeCommand(${JSON.stringify(cmd)}); true;`
      );
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        toggleBold: () => sendCommand({ type: 'toggle-bold' }),
        toggleItalic: () => sendCommand({ type: 'toggle-italic' }),
        toggleUnderline: () => sendCommand({ type: 'toggle-underline' }),
        toggleBulletList: () => sendCommand({ type: 'toggle-bullet-list' }),
        toggleOrderedList: () => sendCommand({ type: 'toggle-ordered-list' }),
        focus: () => sendCommand({ type: 'focus' }),
        focusTitle: () => sendCommand({ type: 'focus-title' }),
        setDateLabel: (label: string) => sendCommand({ type: 'set-date-label', label }),
        blur: () => sendCommand({ type: 'blur' }),
        undo: () => sendCommand({ type: 'undo' }),
        insertVerseText: (reference, text, translation, endPos, verses) =>
          sendCommand({ type: 'insert-verse-text', reference, text, translation, endPos, verses }),
      }),
      [sendCommand]
    );

    // Build the page once. Theme and font size changes are applied live below,
    // so the editor never reloads (and never loses the cursor) mid-note.
    const [html] = useState(() =>
      generateEditorHtml({
        initialContent,
        initialTitle,
        dateLabel,
        textColor: colors.text,
        // Transparent so the screen's red glow shows behind the title.
        backgroundColor: 'transparent',
        placeholderColor: colors.textSecondary,
        accentTextColor: colors.accentText,
        jesusColor: colors.brandText,
        fontSize,
      })
    );

    useEffect(() => {
      if (!readyRef.current) return;
      sendCommand({
        type: 'set-theme',
        text: colors.text,
        background: 'transparent',
        placeholder: colors.textSecondary,
        accentText: colors.accentText,
        jesus: colors.brandText,
      });
    }, [colors.text, colors.background, colors.textSecondary, colors.accentText, colors.brandText, sendCommand]);

    useEffect(() => {
      if (!readyRef.current) return;
      sendCommand({ type: 'set-font-size', size: fontSize });
    }, [fontSize, sendCommand]);

    const handleMessage = useCallback(
      (event: WebViewMessageEvent) => {
        let msg: any;
        try {
          msg = JSON.parse(event.nativeEvent.data);
        } catch {
          return;
        }
        if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') return;
        switch (msg.type) {
          case 'content-change':
            if (typeof msg.html !== 'string') return;
            onContentChange(msg.html);
            break;
          case 'title-change':
            if (typeof msg.title !== 'string') return;
            onTitleChange(msg.title);
            break;
          case 'selection-change':
            onActiveMarksChange(msg.marks);
            break;
          case 'editor-ready':
            readyRef.current = true;
            if (autoFocusTitle) sendCommand({ type: 'focus-title' });
            break;
          case 'verse-tap':
            if (typeof msg.reference !== 'string') return;
            onVerseTap?.(msg.reference, typeof msg.endPos === 'number' ? msg.endPos : null);
            break;
          case 'editor-error':
            console.warn('Editor error:', msg.message);
            break;
        }
      },
      [onContentChange, onTitleChange, onActiveMarksChange, onVerseTap, autoFocusTitle, sendCommand]
    );

    return (
      <WebView
        ref={webViewRef}
        source={{ html }}
        style={[styles.webview, { backgroundColor: 'transparent' }]}
        originWhitelist={['*']}
        // The editor is a local page. Never let it navigate anywhere else: a
        // page loaded in here could talk to the app through postMessage.
        onShouldStartLoadWithRequest={(req) =>
          req.url === 'about:blank' || req.url.startsWith('about:') || req.url.startsWith('data:')
        }
        setSupportMultipleWindows={false}
        javaScriptCanOpenWindowsAutomatically={false}
        allowFileAccess={false}
        allowFileAccessFromFileURLs={false}
        allowUniversalAccessFromFileURLs={false}
        allowsLinkPreview={false}
        dataDetectorTypes="none"
        mixedContentMode="never"
        cacheEnabled={false}
        javaScriptEnabled
        scrollEnabled
        onMessage={handleMessage}
        keyboardDisplayRequiresUserAction={false}
        hideKeyboardAccessoryView
        showsVerticalScrollIndicator={false}
        automaticallyAdjustContentInsets={false}
        decelerationRate="normal"
      />
    );
  }
);

const styles = StyleSheet.create({
  webview: {
    flex: 1,
  },
});
