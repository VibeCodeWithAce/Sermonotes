import { Note } from '../types';

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

const DAY = 24 * 60 * 60 * 1000;

export function formatRelativeDate(isoString: string): string {
  const date = new Date(isoString);
  const now = new Date();
  const timeStr = date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const days = Math.round((startOfDay(now).getTime() - startOfDay(date).getTime()) / DAY);

  if (days === 0) return `Today, ${timeStr}`;
  if (days === 1) return `Yesterday, ${timeStr}`;
  if (days < 7) return `${date.toLocaleDateString([], { weekday: 'long' })}, ${timeStr}`;
  return date.toLocaleDateString([], { month: 'long', day: 'numeric', year: 'numeric' });
}

/** Short date shown on each note row, like Apple Notes. */
export function formatListDate(isoString: string): string {
  const date = new Date(isoString);
  const now = new Date();
  const days = Math.round((startOfDay(now).getTime() - startOfDay(date).getTime()) / DAY);

  if (days === 0) return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (days === 1) return 'Yesterday';
  if (days < 7) return date.toLocaleDateString([], { weekday: 'long' });
  return date.toLocaleDateString([], { day: 'numeric', month: 'numeric', year: '2-digit' });
}

export interface NoteSection {
  key: string;
  title: string;
  data: Note[];
}

/** Group notes into Pinned, Today, Yesterday, Previous 7 Days, Previous 30 Days, then months and years. */
export function groupNotesByDate(notes: Note[]): NoteSection[] {
  const now = new Date();
  const today = startOfDay(now).getTime();
  const sections = new Map<string, NoteSection>();

  const push = (key: string, title: string, note: Note) => {
    if (!sections.has(key)) sections.set(key, { key, title, data: [] });
    sections.get(key)!.data.push(note);
  };

  const sorted = [...notes].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));

  for (const note of sorted.filter((n) => n.pinned)) push('pinned', 'Pinned', note);

  for (const note of sorted.filter((n) => !n.pinned)) {
    const date = new Date(note.updatedAt);
    const days = Math.round((today - startOfDay(date).getTime()) / DAY);
    if (days <= 0) push('today', 'Today', note);
    else if (days === 1) push('yesterday', 'Yesterday', note);
    else if (days < 7) push('week', 'Previous 7 Days', note);
    else if (days < 30) push('month', 'Previous 30 Days', note);
    else if (date.getFullYear() === now.getFullYear()) {
      const title = date.toLocaleDateString([], { month: 'long' });
      push(`m-${date.getMonth()}`, title, note);
    } else {
      push(`y-${date.getFullYear()}`, String(date.getFullYear()), note);
    }
  }

  return Array.from(sections.values());
}
