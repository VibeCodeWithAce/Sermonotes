import React, { createContext, useContext, useReducer, useEffect, useCallback, useRef } from 'react';
import * as SQLite from 'expo-sqlite';
import { useColorScheme } from 'react-native';
import { Note, Settings, ThemeColors } from '../types';
import { lightColors, darkColors } from '../constants/colors';
import { isHtmlContent, plainTextToHtml } from '../utils/htmlHelpers';
import { warmUpKjvDb } from '../utils/kjvDb';

interface AppState {
  notes: Note[];
  settings: Settings;
  dbReady: boolean;
}

const defaultSettings: Settings = {
  theme: 'system',
  defaultTranslation: 'kjv',
  fontSize: 'medium',
};

const initialState: AppState = {
  notes: [],
  settings: defaultSettings,
  dbReady: false,
};

type Action =
  | { type: 'SET_NOTES'; notes: Note[] }
  | { type: 'ADD_NOTE'; note: Note }
  | { type: 'UPDATE_NOTE'; id: string; title: string; content: string; updatedAt: string }
  | { type: 'DELETE_NOTE'; id: string }
  | { type: 'SET_SETTINGS'; settings: Settings }
  | { type: 'SET_DB_READY' };

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'SET_NOTES':
      return { ...state, notes: action.notes };
    case 'ADD_NOTE':
      return { ...state, notes: [action.note, ...state.notes] };
    case 'UPDATE_NOTE': {
      const existing = state.notes.find((n) => n.id === action.id);
      if (!existing) return state;
      const updated: Note = {
        ...existing,
        title: action.title,
        content: action.content,
        updatedAt: action.updatedAt,
      };
      // Most recently edited note moves to the top, like Apple Notes
      return { ...state, notes: [updated, ...state.notes.filter((n) => n.id !== action.id)] };
    }
    case 'DELETE_NOTE':
      return { ...state, notes: state.notes.filter((n) => n.id !== action.id) };
    case 'SET_SETTINGS':
      return { ...state, settings: action.settings };
    case 'SET_DB_READY':
      return { ...state, dbReady: true };
    default:
      return state;
  }
}

interface AppContextType {
  state: AppState;
  colors: ThemeColors;
  isDark: boolean;
  createNote: () => Promise<Note>;
  updateNote: (id: string, content: string, title: string) => Promise<void>;
  deleteNote: (id: string) => Promise<void>;
  deleteAllNotes: () => Promise<void>;
  loadNotes: () => Promise<void>;
  updateSetting: (key: keyof Settings, value: string) => Promise<void>;
  getDb: () => SQLite.SQLiteDatabase | null;
}

const AppContext = createContext<AppContextType | null>(null);

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const dbRef = useRef<SQLite.SQLiteDatabase | null>(null);
  const settingsRef = useRef(state.settings);
  settingsRef.current = state.settings;
  const systemColorScheme = useColorScheme();

  const isDark =
    state.settings.theme === 'dark' ||
    (state.settings.theme === 'system' && systemColorScheme === 'dark');
  const colors = isDark ? darkColors : lightColors;

  useEffect(() => {
    async function init() {
      const db = await SQLite.openDatabaseAsync('sermonotes.db');
      dbRef.current = db;

      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS notes (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL DEFAULT '',
          content TEXT NOT NULL DEFAULT '',
          createdAt TEXT NOT NULL,
          updatedAt TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS cached_verses (
          reference TEXT NOT NULL,
          translation TEXT NOT NULL,
          text TEXT NOT NULL,
          fetchedAt TEXT NOT NULL,
          PRIMARY KEY (reference, translation)
        );
        CREATE TABLE IF NOT EXISTS settings (
          key TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );
      `);

      const settingsRows = await db.getAllAsync<{ key: string; value: string }>(
        'SELECT key, value FROM settings'
      );
      const loadedSettings = { ...defaultSettings };
      for (const row of settingsRows) {
        (loadedSettings as any)[row.key] = row.value;
      }
      dispatch({ type: 'SET_SETTINGS', settings: loadedSettings });

      const notes = await db.getAllAsync<Note>(
        'SELECT * FROM notes ORDER BY updatedAt DESC'
      );

      // Migrate legacy plain text notes to HTML
      for (const note of notes) {
        if (note.content && !isHtmlContent(note.content)) {
          const idx = note.content.indexOf('\n');
          const body = idx === -1 ? note.content : note.content.substring(idx + 1);
          const html = plainTextToHtml(body);
          await db.runAsync('UPDATE notes SET content = ? WHERE id = ?', [html, note.id]);
          note.content = html;
        }
      }

      dispatch({ type: 'SET_NOTES', notes });
      dispatch({ type: 'SET_DB_READY' });

      // Prepare the offline Bible in the background so the first verse tap is instant
      warmUpKjvDb();
    }
    init().catch((err) => console.error('Failed to initialise database', err));
  }, []);

  const loadNotes = useCallback(async () => {
    if (!dbRef.current) return;
    const notes = await dbRef.current.getAllAsync<Note>(
      'SELECT * FROM notes ORDER BY updatedAt DESC'
    );
    dispatch({ type: 'SET_NOTES', notes });
  }, []);

  const createNote = useCallback(async (): Promise<Note> => {
    const db = dbRef.current!;
    const now = new Date().toISOString();
    const note: Note = {
      id: Date.now().toString(36) + Math.random().toString(36).substring(2, 10),
      title: '',
      content: '',
      createdAt: now,
      updatedAt: now,
    };
    await db.runAsync(
      'INSERT INTO notes (id, title, content, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?)',
      [note.id, note.title, note.content, note.createdAt, note.updatedAt]
    );
    dispatch({ type: 'ADD_NOTE', note });
    return note;
  }, []);

  const updateNote = useCallback(async (id: string, content: string, title: string) => {
    const db = dbRef.current!;
    const now = new Date().toISOString();
    await db.runAsync(
      'UPDATE notes SET content = ?, title = ?, updatedAt = ? WHERE id = ?',
      [content, title, now, id]
    );
    dispatch({ type: 'UPDATE_NOTE', id, title, content, updatedAt: now });
  }, []);

  const deleteNote = useCallback(async (id: string) => {
    const db = dbRef.current!;
    await db.runAsync('DELETE FROM notes WHERE id = ?', [id]);
    dispatch({ type: 'DELETE_NOTE', id });
  }, []);

  const deleteAllNotes = useCallback(async () => {
    const db = dbRef.current!;
    await db.runAsync('DELETE FROM notes');
    dispatch({ type: 'SET_NOTES', notes: [] });
  }, []);

  const updateSetting = useCallback(async (key: keyof Settings, value: string) => {
    const db = dbRef.current!;
    await db.runAsync(
      'INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)',
      [key, value]
    );
    dispatch({
      type: 'SET_SETTINGS',
      settings: { ...settingsRef.current, [key]: value },
    });
  }, []);

  return (
    <AppContext.Provider
      value={{
        state,
        colors,
        isDark,
        createNote,
        updateNote,
        deleteNote,
        deleteAllNotes,
        loadNotes,
        updateSetting,
        getDb: () => dbRef.current,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}
