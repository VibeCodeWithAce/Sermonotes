import { TIPTAP_BUNDLE } from './tiptap-bundle';

interface EditorHtmlOptions {
  initialContent: string;
  initialTitle?: string;
  dateLabel?: string;
  textColor: string;
  backgroundColor: string;
  placeholderColor: string;
  accentTextColor?: string;
  jesusColor?: string;
  fontSize?: number;
}

export function generateEditorHtml(options: EditorHtmlOptions): string {
  const {
    initialContent,
    initialTitle = '',
    dateLabel = '',
    textColor,
    backgroundColor,
    placeholderColor,
    accentTextColor = '#8F6F33',
    jesusColor = '#B3433A',
    fontSize = 17,
  } = options;

  // JSON inside a <script> tag: escape "<" (so text like "</script>" can't end
  // the tag early) and the two line separators JavaScript treats as newlines.
  const toScript = (v: string) =>
    JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  const escapedContent = toScript(initialContent);
  const escapedTitle = toScript(initialTitle);
  const escapedDateLabel = toScript(dateLabel);

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
  <style>
    :root {
      --text: ${textColor};
      --bg: ${backgroundColor};
      --placeholder: ${placeholderColor};
      --font-size: ${fontSize}px;
      --accent: #C9A86C;
      --accent-text: ${accentTextColor};
      --wj: ${jesusColor};
    }
    .verse-ref {
      color: var(--accent-text);
      background: rgba(201, 168, 108, 0.16);
      border-radius: 4px;
      padding: 1px 3px;
      margin: 0 -1px;
      cursor: pointer;
    }
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body {
      min-height: 100%;
      background: var(--bg);
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;
      font-size: var(--font-size);
      line-height: 1.5;
      color: var(--text);
      padding: 0 0 120px 0;
      -webkit-overflow-scrolling: touch;
      -webkit-tap-highlight-color: transparent;
      -webkit-text-size-adjust: 100%;
      caret-color: var(--accent);
    }
    ::selection { background: rgba(201, 168, 108, 0.35); }
    #meta {
      text-align: center;
      font-size: 12px;
      font-weight: 500;
      color: var(--placeholder);
      padding: 2px 16px 0;
      min-height: 16px;
      font-variant-numeric: tabular-nums;
    }
    #title {
      display: block;
      width: 100%;
      border: none;
      outline: none;
      resize: none;
      overflow: hidden;
      background: transparent;
      color: var(--text);
      font-family: ui-serif, 'New York', Georgia, 'Noto Serif', serif;
      font-size: 30px;
      font-weight: 700;
      line-height: 1.2;
      letter-spacing: -0.2px;
      padding: 8px 16px 10px;
      caret-color: var(--accent);
    }
    #title::placeholder { color: var(--placeholder); opacity: 1; }
    #editor {
      min-height: 60vh;
    }
    /* iPad: keep lines a comfortable reading length */
    #meta, #title, #editor {
      max-width: 720px;
      margin-left: auto;
      margin-right: auto;
    }
    @media (min-width: 700px) {
      #meta { padding-top: 14px; }
      #title { font-size: 36px; padding-top: 14px; padding-bottom: 12px; }
    }
    .ProseMirror {
      outline: none;
      min-height: 60vh;
      padding: 0 16px 4px;
    }
    .ProseMirror p {
      margin: 0 0 2px 0;
    }
    .ProseMirror p.is-editor-empty:first-child::before {
      content: attr(data-placeholder);
      color: var(--placeholder);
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
    .scripture-card {
      position: relative;
      margin: 10px 0 12px;
      padding: 12px 14px 11px 16px;
      border-left: 3px solid var(--accent);
      border-radius: 0 10px 10px 0;
      background: rgba(201, 168, 108, 0.12);
      cursor: default;
    }
    .scripture-card .sc-text {
      font-family: ui-serif, 'New York', Georgia, 'Noto Serif', serif;
      font-size: calc(var(--font-size) + 1px);
      line-height: 1.55;
      margin: 0 0 6px;
    }
    .scripture-card sup.vn {
      font-family: -apple-system, BlinkMacSystemFont, system-ui, sans-serif;
      font-size: 0.6em;
      font-weight: 700;
      color: var(--accent-text);
      vertical-align: super;
      line-height: 0;
      margin-right: 2px;
    }
    .scripture-card sup.vn:not(:first-child) { margin-left: 1px; }
    .scripture-card .wj { color: var(--wj); font-style: italic; }
    .scripture-card .sc-ref {
      font-size: 13px;
      font-weight: 600;
      letter-spacing: 0.2px;
      color: var(--accent-text);
      margin: 0;
    }
    .ProseMirror-selectednode.scripture-card {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }
    li .scripture-card { margin-left: -4px; }
    .ProseMirror blockquote {
      border-left: 3px solid var(--accent);
      padding-left: 12px;
      margin: 8px 0;
      opacity: 0.85;
    }
  </style>
</head>
<body>
  <div id="meta"></div>
  <textarea id="title" rows="1" placeholder="Title" maxlength="100" autocapitalize="sentences" spellcheck="true"></textarea>
  <div id="editor"></div>

  <script>${TIPTAP_BUNDLE}</script>

  <script>
    (function() {
      function post(msg) {
        try {
          window.ReactNativeWebView.postMessage(JSON.stringify(msg));
        } catch(e) {}
      }

      // === Title field (scrolls together with the note body) ===
      var titleEl = document.getElementById('title');
      titleEl.value = ${escapedTitle};
      function resizeTitle() {
        titleEl.style.height = 'auto';
        titleEl.style.height = titleEl.scrollHeight + 'px';
      }
      resizeTitle();
      window.addEventListener('resize', resizeTitle); // rotation, list shown or hidden

      // === Date + word count line ===
      var metaEl = document.getElementById('meta');
      var dateLabel = ${escapedDateLabel};
      var metaTimer = null;
      function countWords() {
        var text = titleEl.value + ' ' + (window.__editor ? window.__editor.getText({ blockSeparator: ' ' }) : '');
        var m = text.trim().match(/[\\p{L}\\p{N}'\u2019-]+/gu);
        return m ? m.length : 0;
      }
      function updateMeta() {
        var words = countWords();
        var parts = [];
        if (dateLabel) parts.push(dateLabel);
        if (words > 0) parts.push(words + (words === 1 ? ' word' : ' words'));
        metaEl.textContent = parts.join('  \u00B7  ');
      }
      function scheduleMeta() {
        if (metaTimer) clearTimeout(metaTimer);
        metaTimer = setTimeout(updateMeta, 250);
      }

      titleEl.addEventListener('input', function() {
        scheduleMeta();
        if (titleEl.value.indexOf('\\n') !== -1) {
          titleEl.value = titleEl.value.replace(/\\n/g, ' ');
        }
        resizeTitle();
        post({ type: 'title-change', title: titleEl.value });
      });
      titleEl.addEventListener('keydown', function(e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (window.__editor) window.__editor.commands.focus('start');
        }
      });
      titleEl.addEventListener('focus', function() {
        // iOS may nudge the page when the keyboard opens; keep the title fully visible
        setTimeout(function() { if (document.activeElement === titleEl) window.scrollTo(0, 0); }, 50);
        setTimeout(function() { if (document.activeElement === titleEl) window.scrollTo(0, 0); }, 350);
        post({ type: 'title-focus' });
      });

      try {
        var Editor = window.__TiptapEditor;
        var StarterKit = window.__TiptapStarterKit;
        var Underline = window.__TiptapUnderline;
        var Placeholder = window.__TiptapPlaceholder;
        var VerseReference = window.__TiptapVerseReference;
        var ScriptureCard = window.__TiptapScriptureCard;
        var findReferences = window.__findReferences;

        var editor = new Editor({
          element: document.getElementById('editor'),
          extensions: [
            StarterKit.configure({
              heading: false,
              codeBlock: false,
              code: false,
              horizontalRule: false,
              underline: false,
            }),
            Underline,
            Placeholder.configure({
              placeholder: 'Start writing...',
            }),
            VerseReference,
            ScriptureCard,
          ],
          content: ${escapedContent},
          editorProps: {
            attributes: {
              spellcheck: 'true',
            },
          },
          onUpdate: function(props) {
            scheduleMeta();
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

        window.__editor = editor;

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
        var isApplyingMarks = false;
        var detectTimer = null;

        function scheduleDetection() {
          if (detectTimer) clearTimeout(detectTimer);
          detectTimer = setTimeout(runDetection, 500);
        }

        function runDetection() {
          if (!findReferences) return;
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

          // Step 2: Scan each paragraph as a whole and apply marks.
          // Text is split into separate nodes wherever marks change, so a
          // reference that was highlighted as "John 3" and then extended with
          // ":1" lives in two nodes. Joining the paragraph's text first lets
          // the parser see "John 3:1" again.
          doc.descendants(function(block, blockPos) {
            if (!block.isTextblock) return true;
            var text = '';
            var map = []; // map[i] = document position of character i
            block.forEach(function(child, offset) {
              var start = blockPos + 1 + offset;
              var legacy = child.isText &&
                child.marks.some(function(m) { return m.type.name === 'italic'; }) &&
                child.marks.some(function(m) { return m.type.name === 'underline'; });
              if (child.isText && !legacy) {
                for (var k = 0; k < child.text.length; k++) {
                  text += child.text[k];
                  map.push(start + k);
                }
              } else {
                // Inline non-text (e.g. line break) or old inserted-verse text:
                // a newline keeps references from joining across it.
                var n = child.isText ? child.text.length : 1;
                for (var j = 0; j < n; j++) { text += '\\n'; map.push(start + j); }
              }
            });
            var found = findReferences(text);
            for (var i = 0; i < found.length; i++) {
              var a = found[i].index, b = a + found[i].length - 1;
              if (b >= map.length) continue;
              tr.addMark(map[a], map[b] + 1, markType.create({ reference: found[i].reference }));
            }
            return false;
          });

          if (tr.steps.length > 0) {
            isApplyingMarks = true;
            editor.view.dispatch(tr);
            isApplyingMarks = false;
          }
        }

        // Run initial detection after editor loads
        setTimeout(function() {
          runDetection();
          migrateLegacyVerses();
          updateMeta();
        }, 300);

        // Older notes stored inserted verses as underlined italic text:
        //   John 3:16 - \u201CFor God so loved...\u201D (KJV)
        // Turn those into scripture cards once.
        function migrateLegacyVerses() {
          var cardType = editor.schema.nodes.scriptureCard;
          if (!cardType) return;
          var re = /^\\s*-\\s*\u201C([\\s\\S]+)\u201D\\s*\\((KJV|WEB|ASV)\\)\\s*$/;
          var found = [];
          editor.state.doc.descendants(function(node, pos) {
            if (!node.isText) return;
            var italic = node.marks.some(function(m) { return m.type.name === 'italic'; });
            var underline = node.marks.some(function(m) { return m.type.name === 'underline'; });
            if (!italic || !underline) return;
            var m = node.text.match(re);
            if (!m) return;
            var $pos = editor.state.doc.resolve(pos);
            var before = $pos.nodeBefore;
            var refMark = before && before.marks.find(function(mk) { return mk.type.name === 'verseReference'; });
            if (!refMark) return;
            found.push({
              from: pos,
              to: pos + node.nodeSize,
              blockEnd: $pos.after($pos.depth),
              reference: refMark.attrs.reference,
              text: m[1].trim(),
              translation: m[2].toLowerCase(),
            });
          });
          if (!found.length) return;
          var tr = editor.state.tr;
          // Work backwards so earlier positions stay valid
          for (var i = found.length - 1; i >= 0; i--) {
            var f = found[i];
            tr.insert(f.blockEnd, cardType.create({ reference: f.reference, translation: f.translation, text: f.text }));
            tr.delete(f.from, f.to);
          }
          isApplyingMarks = true;
          editor.view.dispatch(tr);
          isApplyingMarks = false;
          post({ type: 'content-change', html: editor.getHTML() });
        }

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
            case 'focus-title':
              titleEl.focus({ preventScroll: true });
              window.scrollTo(0, 0);
              var len = titleEl.value.length;
              titleEl.setSelectionRange(len, len);
              break;
            case 'blur':
              editor.commands.blur();
              titleEl.blur();
              if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
              try { window.getSelection().removeAllRanges(); } catch (e) {}
              break;
            case 'set-theme':
              var root = document.documentElement.style;
              root.setProperty('--text', cmd.text);
              root.setProperty('--bg', cmd.background);
              root.setProperty('--placeholder', cmd.placeholder);
              if (cmd.accentText) root.setProperty('--accent-text', cmd.accentText);
              if (cmd.jesus) root.setProperty('--wj', cmd.jesus);
              break;
            case 'set-date-label':
              dateLabel = cmd.label || '';
              updateMeta();
              break;
            case 'set-font-size':
              document.documentElement.style.setProperty('--font-size', cmd.size + 'px');
              break;
            case 'get-content':
              post({ type: 'content-response', html: editor.getHTML() });
              break;
            case 'undo':
              editor.chain().focus().undo().run();
              break;
            case 'insert-verse-text':
              var insertEndPos = null;
              var doc = editor.state.doc;
              // Prefer the exact reference the user tapped
              if (typeof cmd.endPos === 'number' && cmd.endPos > 0 && cmd.endPos <= doc.content.size) {
                var before = doc.resolve(cmd.endPos).nodeBefore;
                var stillThere = before && before.isText && before.marks.some(function(m) {
                  return m.type.name === 'verseReference' && m.attrs.reference === cmd.reference;
                });
                if (stillThere) insertEndPos = cmd.endPos;
              }
              // Fall back to the first matching reference
              if (insertEndPos === null) {
                var found = false;
                doc.descendants(function(node, nodePos) {
                  if (found) return false;
                  if (!node.isText) return;
                  node.marks.forEach(function(mark) {
                    if (found) return;
                    if (mark.type.name === 'verseReference' && mark.attrs.reference === cmd.reference) {
                      insertEndPos = nodePos + node.nodeSize;
                      found = true;
                    }
                  });
                });
              }
              if (insertEndPos !== null) {
                var $end = editor.state.doc.resolve(insertEndPos);
                // Place the card right after the paragraph that contains the reference
                var cardPos = $end.depth > 0 ? $end.after($end.depth) : insertEndPos;
                // Keep cards in the order they were added: go past any cards already there
                var nextNode = editor.state.doc.resolve(cardPos).nodeAfter;
                while (nextNode && nextNode.type.name === 'scriptureCard') {
                  cardPos += nextNode.nodeSize;
                  nextNode = editor.state.doc.resolve(cardPos).nodeAfter;
                }
                var card = editor.schema.nodes.scriptureCard.create({
                  reference: cmd.reference,
                  translation: cmd.translation,
                  text: cmd.text,
                  verses: Array.isArray(cmd.verses) && (
                      (cmd.verses.length > 1 && cmd.verses.every(function(v) { return v.verse > 0; })) ||
                      cmd.verses.some(function(v) { return v.red && v.red.length; })
                    )
                    ? cmd.verses
                    : null,
                });
                var tr2 = editor.state.tr.insert(cardPos, card);
                // Keep an empty line after a card at the very end so writing can continue
                var afterCard = cardPos + card.nodeSize;
                if (afterCard >= tr2.doc.content.size) {
                  tr2 = tr2.insert(afterCard, editor.schema.nodes.paragraph.create());
                }
                isApplyingMarks = true;
                editor.view.dispatch(tr2);
                isApplyingMarks = false;
                setTimeout(function() {
                  var el = editor.view.nodeDOM(cardPos);
                  if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
                }, 50);
                post({ type: 'content-change', html: editor.getHTML() });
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
                if (document.activeElement === titleEl) {
                  window.scrollTo(0, 0);
                  return;
                }
                if (!editor.isFocused) return;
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
          if (document.activeElement === titleEl || !editor.isFocused) return;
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
            if (document.activeElement === titleEl) titleEl.blur();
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
