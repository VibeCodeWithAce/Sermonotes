import { Editor, Mark, Node, mergeAttributes } from '@tiptap/core';
import { findReferences } from '../utils/referenceParser';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import Placeholder from '@tiptap/extension-placeholder';

const VerseReference = Mark.create({
  name: 'verseReference',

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
const ScriptureCard = Node.create({
  name: 'scriptureCard',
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
          const p = el.querySelector('.sc-text');
          return (p ? p.textContent : el.textContent) || '';
        },
        renderHTML: () => ({}),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-scripture-card]' }];
  },

  renderHTML({ node, HTMLAttributes }) {
    const label = TRANSLATION_LABELS[node.attrs.translation] || String(node.attrs.translation).toUpperCase();
    return [
      'div',
      mergeAttributes({ 'data-scripture-card': '', class: 'scripture-card' }, HTMLAttributes),
      ['p', { class: 'sc-text' }, node.attrs.text],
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
