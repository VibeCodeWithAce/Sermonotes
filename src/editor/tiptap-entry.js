import { Editor, Mark, mergeAttributes } from '@tiptap/core';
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
        {
          'data-verse-ref': '',
          style:
            'background: rgba(201,168,108,0.15); border-radius: 3px; padding: 1px 2px; cursor: pointer;',
        },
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

window.__TiptapEditor = Editor;
window.__TiptapStarterKit = StarterKit;
window.__TiptapUnderline = Underline;
window.__TiptapPlaceholder = Placeholder;
window.__TiptapVerseReference = VerseReference;
