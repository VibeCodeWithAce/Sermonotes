import { TIPTAP_BUNDLE } from './tiptap-bundle';

interface EditorHtmlOptions {
  initialContent: string;
  textColor: string;
  backgroundColor: string;
  placeholderColor: string;
  fontSize?: number;
  booksData?: string;
}

export function generateEditorHtml(options: EditorHtmlOptions): string {
  const {
    initialContent,
    textColor,
    backgroundColor,
    placeholderColor,
    fontSize = 17,
    booksData = '[]',
  } = options;

  const escapedContent = JSON.stringify(initialContent);

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body {
      height: 100%;
      background: ${backgroundColor};
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
      font-size: ${fontSize}px;
      line-height: 1.5;
      color: ${textColor};
      padding: 4px 0;
      -webkit-overflow-scrolling: touch;
      -webkit-tap-highlight-color: transparent;
    }
    #editor {
      min-height: 100%;
    }
    .ProseMirror {
      outline: none;
      min-height: 300px;
      padding: 4px 16px;
    }
    .ProseMirror p {
      margin: 0 0 2px 0;
    }
    .ProseMirror p.is-editor-empty:first-child::before {
      content: attr(data-placeholder);
      color: ${placeholderColor};
      pointer-events: none;
      float: left;
      height: 0;
    }
    .ProseMirror ul, .ProseMirror ol {
      padding-left: 24px;
      margin: 4px 0;
    }
    .ProseMirror li {
      margin: 2px 0;
    }
    .ProseMirror li p {
      margin: 0;
    }
    .ProseMirror strong { font-weight: 700; }
    .ProseMirror em { font-style: italic; }
    .ProseMirror u { text-decoration: underline; }
    .ProseMirror blockquote {
      border-left: 3px solid #C9A86C;
      padding-left: 12px;
      margin: 8px 0;
      opacity: 0.85;
    }
  </style>
</head>
<body>
  <div id="editor"></div>

  <script>${TIPTAP_BUNDLE}</script>

  <script>
    (function() {
      function post(msg) {
        try {
          window.ReactNativeWebView.postMessage(JSON.stringify(msg));
        } catch(e) {}
      }

      try {
        var Editor = window.__TiptapEditor;
        var StarterKit = window.__TiptapStarterKit;
        var Underline = window.__TiptapUnderline;
        var Placeholder = window.__TiptapPlaceholder;
        var VerseReference = window.__TiptapVerseReference;

        var editor = new Editor({
          element: document.getElementById('editor'),
          extensions: [
            StarterKit.configure({
              heading: false,
              codeBlock: false,
              code: false,
              horizontalRule: false,
            }),
            Underline,
            Placeholder.configure({
              placeholder: 'Start writing...',
            }),
            VerseReference,
          ],
          content: ${escapedContent},
          editorProps: {
            attributes: {
              spellcheck: 'true',
            },
          },
          onUpdate: function(props) {
            if (!isApplyingMarks) {
              post({ type: 'content-change', html: props.editor.getHTML() });
              scheduleDetection();
            }
          },
          onSelectionUpdate: function(props) {
            post({
              type: 'selection-change',
              marks: {
                bold: props.editor.isActive('bold'),
                italic: props.editor.isActive('italic'),
                underline: props.editor.isActive('underline'),
                bulletList: props.editor.isActive('bulletList'),
                orderedList: props.editor.isActive('orderedList'),
              },
            });
          },
          onFocus: function() {
            post({ type: 'editor-focus' });
          },
          onBlur: function() {
            post({ type: 'editor-blur' });
          },
        });

        function postMarks() {
          post({
            type: 'selection-change',
            marks: {
              bold: editor.isActive('bold'),
              italic: editor.isActive('italic'),
              underline: editor.isActive('underline'),
              bulletList: editor.isActive('bulletList'),
              orderedList: editor.isActive('orderedList'),
            },
          });
        }

        // === Verse Detection Engine ===
        var booksData = ${booksData};
        var isApplyingMarks = false;
        var detectTimer = null;

        // Build regex from books data
        var bookPatterns = [];
        booksData.forEach(function(b) {
          var names = [b.name].concat(b.abbrevs);
          names.forEach(function(n) {
            bookPatterns.push(n.replace(/[.*+?^\${}()|[\\]\\\\]/g, '\\\\$&') + '\\\\.?');
          });
        });
        // Sort by length descending so longest match wins
        bookPatterns.sort(function(a, b) { return b.length - a.length; });

        var verseRegex = null;
        if (bookPatterns.length > 0) {
          var bookGroup = '(' + bookPatterns.join('|') + ')';
          var cvPattern = '\\\\s+(\\\\d{1,3})(?:\\\\s*:\\\\s*(\\\\d{1,3})(?:\\\\s*[-\\u2013]\\\\s*(\\\\d{1,3}))?)?';
          verseRegex = new RegExp(bookGroup + cvPattern, 'gi');
        }

        function scheduleDetection() {
          if (detectTimer) clearTimeout(detectTimer);
          detectTimer = setTimeout(runDetection, 500);
        }

        function runDetection() {
          if (!verseRegex) return;
          var tr = editor.state.tr;
          var doc = editor.state.doc;
          var markType = editor.schema.marks.verseReference;
          if (!markType) return;

          // Step 1: Remove all existing verseReference marks
          doc.descendants(function(node, pos) {
            if (node.isText) {
              node.marks.forEach(function(mark) {
                if (mark.type.name === 'verseReference') {
                  tr.removeMark(pos, pos + node.nodeSize, markType);
                }
              });
            }
          });

          // Step 2: Scan text nodes and apply marks
          doc.descendants(function(node, pos) {
            if (!node.isText) return;
            // Skip nodes that have both italic and underline (inserted verse text)
            var hasItalic = node.marks.some(function(m) { return m.type.name === 'italic'; });
            var hasUnderline = node.marks.some(function(m) { return m.type.name === 'underline'; });
            if (hasItalic && hasUnderline) return;

            var text = node.text;
            verseRegex.lastIndex = 0;
            var match;
            while ((match = verseRegex.exec(text)) !== null) {
              // Boundary check: must be at start or preceded by whitespace/punctuation
              if (match.index > 0) {
                var prev = text.charAt(match.index - 1);
                if (/[a-zA-Z0-9]/.test(prev)) continue;
              }
              var from = pos + match.index;
              var to = from + match[0].length;
              var reference = match[0].trim();
              tr.addMark(from, to, markType.create({ reference: reference }));
            }
          });

          if (tr.steps.length > 0) {
            isApplyingMarks = true;
            editor.view.dispatch(tr);
            isApplyingMarks = false;
          }
        }

        // Run initial detection after editor loads
        setTimeout(runDetection, 300);

        window.executeCommand = function(cmd) {
          switch(cmd.type) {
            case 'toggle-bold':
              editor.chain().focus().toggleBold().run();
              postMarks();
              break;
            case 'toggle-italic':
              editor.chain().focus().toggleItalic().run();
              postMarks();
              break;
            case 'toggle-underline':
              editor.chain().focus().toggleUnderline().run();
              postMarks();
              break;
            case 'toggle-bullet-list':
              editor.chain().focus().toggleBulletList().run();
              postMarks();
              break;
            case 'toggle-ordered-list':
              editor.chain().focus().toggleOrderedList().run();
              postMarks();
              break;
            case 'set-content':
              editor.commands.setContent(cmd.html);
              break;
            case 'focus':
              editor.commands.focus('end');
              break;
            case 'blur':
              editor.commands.blur();
              break;
            case 'get-content':
              post({ type: 'content-response', html: editor.getHTML() });
              break;
            case 'undo':
              editor.chain().focus().undo().run();
              break;
            case 'insert-verse-text':
              // Find the verseReference mark matching cmd.reference and insert text after it
              var found = false;
              var insertEndPos = null;
              editor.state.doc.descendants(function(node, nodePos) {
                if (found) return false;
                if (!node.isText) return; // return undefined — keep recursing into children
                node.marks.forEach(function(mark) {
                  if (found) return;
                  if (mark.type.name === 'verseReference' && mark.attrs.reference === cmd.reference) {
                    insertEndPos = nodePos + node.nodeSize;
                    found = true;
                  }
                });
              });
              if (insertEndPos !== null) {
                var insertText = ' - \\u201C' + cmd.text + '\\u201D (' + cmd.translation.toUpperCase() + ')';
                var schema = editor.schema;
                var insertMarks = [schema.marks.italic.create(), schema.marks.underline.create()];
                var textNode = schema.text(insertText, insertMarks);
                isApplyingMarks = true;
                editor.view.dispatch(editor.state.tr.insert(insertEndPos, textNode));
                isApplyingMarks = false;
              }
              break;
          }
        };

        // Scroll cursor into view when keyboard opens
        if (window.visualViewport) {
          var lastVVHeight = window.visualViewport.height;
          window.visualViewport.addEventListener('resize', function() {
            var newHeight = window.visualViewport.height;
            var kbOpened = newHeight < lastVVHeight - 50;
            lastVVHeight = newHeight;
            if (kbOpened) {
              setTimeout(function() {
                var sel = window.getSelection();
                if (sel && sel.rangeCount > 0) {
                  var range = sel.getRangeAt(0);
                  var node = range.startContainer;
                  var el = node.nodeType === 3 ? node.parentElement : node;
                  if (el && el.scrollIntoView) {
                    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
                  }
                }
              }, 350);
            }
          });
        }

        // Also scroll cursor into view on every selection change while keyboard is up
        editor.on('selectionUpdate', function() {
          if (window.visualViewport && window.visualViewport.height < window.innerHeight - 50) {
            setTimeout(function() {
              var sel = window.getSelection();
              if (sel && sel.rangeCount > 0) {
                var range = sel.getRangeAt(0);
                var rect = range.getBoundingClientRect();
                var vvHeight = window.visualViewport.height;
                // Only scroll if cursor is below the visible area (behind toolbar)
                if (rect.bottom > vvHeight - 80) {
                  var node = range.startContainer;
                  var el = node.nodeType === 3 ? node.parentElement : node;
                  if (el && el.scrollIntoView) {
                    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
                  }
                }
              }
            }, 50);
          }
        });

        // Dismiss keyboard on scroll (like iOS Notes)
        // But NOT when dragging selection handles (text highlighting)
        var scrollStartY = null;
        var isScrollDismissing = false;
        var isSelectingText = false;
        var touchStartSelection = '';

        document.addEventListener('touchstart', function(e) {
          scrollStartY = e.touches[0].clientY;
          isScrollDismissing = false;
          isSelectingText = false;
          // Snapshot the current selection to detect handle drags
          var sel = window.getSelection();
          touchStartSelection = sel ? sel.toString() : '';
        }, { passive: true });

        document.addEventListener('touchmove', function(e) {
          if (scrollStartY === null || isScrollDismissing || isSelectingText) return;
          // Check if selection has changed — means user is dragging a handle
          var sel = window.getSelection();
          var currentSelection = sel ? sel.toString() : '';
          if (currentSelection !== touchStartSelection && currentSelection.length > 0) {
            isSelectingText = true;
            return;
          }
          var deltaY = Math.abs(e.touches[0].clientY - scrollStartY);
          if (deltaY > 30) {
            isScrollDismissing = true;
            editor.commands.blur();
          }
        }, { passive: true });

        post({ type: 'editor-ready' });
      } catch(e) {
        post({ type: 'editor-error', message: e.toString() });
      }
    })();
  </script>
</body>
</html>`;
}
