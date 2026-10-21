const SCRIPTURE_CARD_RE =
  /<div[^>]*data-scripture-card[^>]*>\s*<p[^>]*class="sc-text"[^>]*>([\s\S]*?)<\/p>\s*<p[^>]*class="sc-ref"[^>]*>([\s\S]*?)<\/p>\s*<\/div>/gi;

const SUP_DIGITS: Record<string, string> = {
  '0': '\u2070', '1': '\u00B9', '2': '\u00B2', '3': '\u00B3', '4': '\u2074',
  '5': '\u2075', '6': '\u2076', '7': '\u2077', '8': '\u2078', '9': '\u2079',
};

/** Card verse text with small superscript verse numbers kept */
function cardText(inner: string): string {
  return inner
    .replace(/<sup[^>]*class="vn"[^>]*>(\d+)<\/sup>/g, (_m, n: string) =>
      n.split('').map((d) => SUP_DIGITS[d] ?? d).join('')
    )
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Turn scripture cards into readable quoted text */
function flattenScriptureCards(html: string, separator: string): string {
  return html.replace(
    SCRIPTURE_CARD_RE,
    (_m, text, ref) => `${separator}\u201C${cardText(text)}\u201D \u2014 ${ref.trim().replace(/\s*\u00B7\s*/, ' (')})${separator}`
  );
}

/** Strip HTML tags to get plain text for search and preview */
export function stripHtml(html: string): string {
  return flattenScriptureCards(html, ' ')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/p>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/** Check if content is HTML (vs legacy plain text) */
export function isHtmlContent(content: string): boolean {
  return content.startsWith('<') || content.includes('<p>');
}

/** Convert legacy plain text body to HTML paragraphs */
export function plainTextToHtml(plainText: string): string {
  if (!plainText) return '<p></p>';
  return plainText
    .split('\n')
    .map((line) => `<p>${escapeHtml(line) || '<br>'}</p>`)
    .join('');
}

/** Get preview text from HTML content */
export function getHtmlPreview(html: string, maxLength: number = 80): string {
  return stripHtml(html).substring(0, maxLength);
}

/** Convert HTML to readable plain text preserving paragraph breaks (for export/share) */
export function htmlToPlainText(html: string): string {
  return flattenScriptureCards(html, '<p></p>')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/li>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
