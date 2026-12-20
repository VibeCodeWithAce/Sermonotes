import { Editor, Mark, Node, mergeAttributes } from '@tiptap/core';
import { findReferences } from '../utils/referenceParser';
import { Plugin, PluginKey, TextSelection } from '@tiptap/pm/state';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Placeholder from '@tiptap/extension-placeholder';

const VerseReference = Mark.create({
  name: 'verseReference',
  // Typing right after a reference shouldn't extend the highlight; detection
  // re-reads the whole line and decides (e.g. "John 3" + ":1" -> "John 3:1").
  inclusive: false,

  addAttributes() {
    return {
      reference: {
        default: null,
        parseHTML: (el) => el.getAttribute('data-reference'),
        renderHTML: (attrs) => {
          if (!attrs.reference) return {};
          return { 'data-reference': attrs.reference };
        },
      },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-verse-ref]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'span',
      mergeAttributes(
        { 'data-verse-ref': '', class: 'verse-ref' },
        HTMLAttributes
      ),
      0,
    ];
  },

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('verseReferenceClick'),
        props: {
          handleClick(view, pos, event) {
            // Only open the verse when the tap lands on the highlighted
            // reference itself. ProseMirror maps a tap anywhere on the line
            // (e.g. in the empty space after "John 3:16") to the nearest text
            // position, which can sit inside the mark, so check the element
            // that was actually touched. Any other tap just places the cursor.
            const target = event && event.target;
            const onRef =
              target && target.closest && target.closest('[data-verse-ref]');
            if (!onRef || !view.dom.contains(onRef)) return false;

            const resolved = view.state.doc.resolve(pos);
            const marks = resolved.marks();
            const verseMark = marks.find((m) => m.type.name === 'verseReference');
            if (verseMark) {
              // Find where this exact tapped reference ends, so an inserted
              // verse lands after it (not after an earlier duplicate)
              let endPos = null;
              const parent = resolved.parent;
              const parentStart = resolved.start();
              parent.forEach((child, offset) => {
                const from = parentStart + offset;
                const to = from + child.nodeSize;
                if (
                  endPos === null &&
                  child.isText &&
                  from <= pos &&
                  pos <= to &&
                  verseMark.isInSet(child.marks)
                ) {
                  endPos = to;
                }
              });
              try {
                window.ReactNativeWebView.postMessage(
                  JSON.stringify({
                    type: 'verse-tap',
                    reference: verseMark.attrs.reference,
                    endPos: endPos,
                  })
                );
              } catch (e) {}
              return true;
            }
            return false;
          },
        },
      }),
    ];
  },
});

const TRANSLATION_LABELS = { kjv: 'KJV', web: 'WEB', asv: 'ASV' };

/**
 * A scripture card: an inserted verse shown as its own block with the
 * reference underneath. It behaves as one unit (select / delete as a whole).
 */
/**
 * Enter around a scripture card: keep lists flowing.
 * - Cursor on a card, or just after it: start the next list item (or a new line)
 * - End of the text right above a card inside a list item: start the next item
 *   below the card instead of pushing the card into a new item
 */
function handleEnterNearCard(editor) {
  return editor.commands.command(({ state, tr, dispatch }) => {
    const sel = state.selection;
    const { $from, empty } = sel;
    const cardType = state.schema.nodes.scriptureCard;
    if (!cardType) return false;

    let cardPos = null;
    let fromTextAbove = false;

    if (sel.node && sel.node.type === cardType) {
      cardPos = sel.from;
    } else if (empty && $from.nodeBefore && $from.nodeBefore.type === cardType) {
      cardPos = $from.pos - $from.nodeBefore.nodeSize;
    } else if (
      empty &&
      $from.parent.isTextblock &&
      $from.parentOffset === $from.parent.content.size &&
      $from.depth > 0
    ) {
      const after = $from.after();
      const next = state.doc.resolve(after).nodeAfter;
      if (next && next.type === cardType) {
        cardPos = after;
        fromTextAbove = true;
      }
    }
    if (cardPos === null) return false;

    const $card = state.doc.resolve(cardPos);
    let insertAt = null;
    let newNode = null;
    let cursorOffset = 0;

    for (let d = $card.depth; d > 0; d--) {
      const node = $card.node(d);
      if (node.type.name === 'listItem') {
        insertAt = $card.after(d);
        newNode = node.type.create(null, state.schema.nodes.paragraph.create());
        cursorOffset = 2;
        break;
      }
    }

    if (insertAt === null) {
      // Not in a list: normal Enter above a card is fine; on/after a card add a new line
      if (fromTextAbove) return false;
      insertAt = cardPos + state.doc.nodeAt(cardPos).nodeSize;
      newNode = state.schema.nodes.paragraph.create();
      cursorOffset = 1;
    }

    if (dispatch) {
      tr.insert(insertAt, newNode);
      tr.setSelection(TextSelection.create(tr.doc, insertAt + cursorOffset));
      tr.scrollIntoView();
    }
    return true;
  });
}

/**
 * Read verses back from a saved card:
 *   <sup class="vn">2</sup>text <span class="wj">words of Jesus</span> …
 * Returns null for a plain single-verse card (it only needs `text`).
 */
function parseVerseParts(el) {
  const p = el.querySelector('.sc-text');
  if (!p) return null;
  if (!p.querySelector('sup.vn') && !p.querySelector('span.wj')) return null;
  const verses = [];
  let current = null;
  const ensure = () => {
    if (!current) { current = { verse: 0, text: '', red: [] }; verses.push(current); }
    return current;
  };
  p.childNodes.forEach((child) => {
    if (child.nodeType === 1 && child.tagName === 'SUP' && child.classList.contains('vn')) {
      current = { verse: parseInt(child.textContent, 10) || 0, text: '', red: [] };
      verses.push(current);
      return;
    }
    const v = ensure();
    const t = child.textContent || '';
    if (child.nodeType === 1 && child.tagName === 'SPAN' && child.classList.contains('wj')) {
      v.red.push([v.text.length, v.text.length + t.length]);
    }
    v.text += t;
  });
  verses.forEach((v) => {
    const lead = v.text.length - v.text.replace(/^\s+/, '').length;
    v.text = v.text.trim();
    v.red = v.red
      .map(([a, b]) => [Math.max(0, a - lead), Math.min(v.text.length, b - lead)])
      .filter(([a, b]) => a < b);
    if (!v.red.length) delete v.red;
  });
  return verses.length > 1 || verses.some((v) => v.red) ? verses : null;
}

/** Split a verse into plain and words-of-Jesus pieces. */
function verseSegments(v) {
  const text = String(v.text || '');
  if (!Array.isArray(v.red) || !v.red.length) return [{ text, red: false }];
  const out = [];
  let at = 0;
  v.red.forEach(([a, b]) => {
    if (a > at) out.push({ text: text.slice(at, a), red: false });
    if (b > a) out.push({ text: text.slice(a, b), red: true });
    at = Math.max(at, b);
  });
  if (at < text.length) out.push({ text: text.slice(at), red: false });
  return out;
}

const ScriptureCard = Node.create({
  name: 'scriptureCard',
  priority: 1000,
  group: 'block',
  atom: true,
  selectable: true,
  draggable: false,

  addAttributes() {
    return {
      reference: {
        default: '',
        parseHTML: (el) => el.getAttribute('data-reference') || '',
        renderHTML: (attrs) => ({ 'data-reference': attrs.reference }),
      },
      translation: {
        default: 'kjv',
        parseHTML: (el) => el.getAttribute('data-translation') || 'kjv',
        renderHTML: (attrs) => ({ 'data-translation': attrs.translation }),
      },
      text: {
        default: '',
        parseHTML: (el) => {
          const verses = parseVerseParts(el);
          if (verses) return verses.map((v) => v.text).join(' ');
          const p = el.querySelector('.sc-text');
          return (p ? p.textContent : el.textContent) || '';
        },
        renderHTML: () => ({}),
      },
      verses: {
        default: null,
        parseHTML: (el) => parseVerseParts(el),
        renderHTML: () => ({}),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-scripture-card]' }];
  },

  addKeyboardShortcuts() {
    return {
      Enter: ({ editor }) => handleEnterNearCard(editor),
    };
  },

  renderHTML({ node, HTMLAttributes }) {
    const verses = node.attrs.verses;
    let textSpec = ['p', { class: 'sc-text' }, node.attrs.text];
    const multi = Array.isArray(verses) && verses.length > 1;
    const anyRed = Array.isArray(verses) && verses.some((v) => Array.isArray(v.red) && v.red.length);
    if (multi || anyRed) {
      const children = [];
      verses.forEach((v, i) => {
        if (multi) children.push(['sup', { class: 'vn' }, String(v.verse)]);
        verseSegments(v).forEach((seg) => {
          if (!seg.text) return;
          children.push(seg.red ? ['span', { class: 'wj' }, seg.text] : seg.text);
        });
        if (i < verses.length - 1) children.push(' ');
      });
      textSpec = ['p', { class: 'sc-text' }].concat(children);
    }
    const label = TRANSLATION_LABELS[node.attrs.translation] || String(node.attrs.translation).toUpperCase();
    return [
      'div',
      mergeAttributes({ 'data-scripture-card': '', class: 'scripture-card' }, HTMLAttributes),
      textSpec,
      ['p', { class: 'sc-ref' }, String(node.attrs.reference).replace(/,(?=\d)/g, ', ') + ' \u00B7 ' + label],
    ];
  },
});

window.__TiptapEditor = Editor;
window.__TiptapScriptureCard = ScriptureCard;
window.__findReferences = findReferences;
window.__TiptapStarterKit = StarterKit;
window.__TiptapUnderline = Underline;
window.__TiptapPlaceholder = Placeholder;
window.__TiptapVerseReference = VerseReference;
