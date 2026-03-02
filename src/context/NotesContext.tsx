import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import * as SQLite from 'expo-sqlite';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Note, Translation } from '../types';

const DB_NAME = 'sermonotes.db';
const TRANSLATION_KEY = 'sermonotes_translation';

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

type NotesContextType = {
  notes: Note[];
  loading: boolean;
  dbReady: boolean;
  translation: Translation;
  setTranslation: (translation: Translation) => void;
  loadNotes: () => Promise<void>;
  createNote: () => Promise<Note>;
  updateNote: (id: string, updates: Partial<Omit<Note, 'id' | 'createdAt'>>) => Promise<void>;
  deleteNote: (id: string) => Promise<void>;
  getNote: (id: string) => Promise<Note | null>;
  searchNotes: (query: string) => Promise<Note[]>;
  deleteAllNotes: () => Promise<void>;
  exportNotes: () => Promise<string>;
};

const NotesContext = createContext<NotesContextType | null>(null);

export function NotesProvider({ children }: { children: React.ReactNode }) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [dbReady, setDbReady] = useState(false);
  const [translation, setTranslationState] = useState<Translation>('KJV');

  // Database refs - persist across re-renders
  const dbRef = useRef<SQLite.SQLiteDatabase | null>(null);
  const dbInitPromise = useRef<Promise<SQLite.SQLiteDatabase> | null>(null);

  // Initialize database with lock to prevent race conditions
  const getDb = useCallback(async (): Promise<SQLite.SQLiteDatabase | null> => {
    // If already initialized, return immediately
    if (dbRef.current) {
      return dbRef.current;
    }

    // If initialization is in progress, wait for it
    if (dbInitPromise.current) {
      return dbInitPromise.current;
    }

    // Start initialization
    dbInitPromise.current = (async () => {
      try {
        const db = await SQLite.openDatabaseAsync(DB_NAME);
        await db.execAsync(`
          CREATE TABLE IF NOT EXISTS notes (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL DEFAULT '',
            content TEXT NOT NULL DEFAULT '',
            plainText TEXT NOT NULL DEFAULT '',
            verses TEXT NOT NULL DEFAULT '[]',
            createdAt TEXT NOT NULL,
            updatedAt TEXT NOT NULL
          );
        `);
        // Add plainText column if it doesn't exist (migration for existing databases)
        try {
          await db.execAsync(`ALTER TABLE notes ADD COLUMN plainText TEXT NOT NULL DEFAULT '';`);
        } catch {
          // Column already exists, ignore
        }
        dbRef.current = db;
        setDbReady(true);
        return db;
      } catch (error) {
        console.error('Failed to initialize database:', error);
        dbInitPromise.current = null;
        throw error;
      }
    })();

    return dbInitPromise.current;
  }, []);

  const rowToNote = (row: any): Note => ({
    id: row.id,
    title: row.title,
    content: row.content,
    plainText: row.plainText || '',
    verses: JSON.parse(row.verses || '[]'),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });

  const loadNotes = useCallback(async () => {
    try {
      const db = await getDb();
      if (!db) {
        console.warn('Database not available');
        return;
      }
      const rows = await db.getAllAsync(
        'SELECT * FROM notes ORDER BY updatedAt DESC',
      );
      setNotes(rows.map(rowToNote));
    } catch (error) {
      console.error('Failed to load notes:', error);
    } finally {
      setLoading(false);
    }
  }, [getDb]);

  const createNote = useCallback(async (): Promise<Note> => {
    const now = new Date().toISOString();
    const note: Note = {
      id: generateId(),
      title: '',
      content: '',
      plainText: '',
      verses: [],
      createdAt: now,
      updatedAt: now,
    };

    try {
      const db = await getDb();
      if (!db) {
        console.error('Database not initialized, cannot create note');
        return note;
      }
      await db.runAsync(
        'INSERT INTO notes (id, title, content, plainText, verses, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [note.id, note.title, note.content, note.plainText, JSON.stringify(note.verses), note.createdAt, note.updatedAt],
      );
      setNotes((prev) => [note, ...prev]);
    } catch (error) {
      console.error('Failed to create note:', error);
    }

    return note;
  }, [getDb]);

  const updateNote = useCallback(
    async (id: string, updates: Partial<Omit<Note, 'id' | 'createdAt'>>) => {
      // Skip if database not ready
      if (!dbRef.current) {
        console.warn('Database not ready, skipping update');
        return;
      }

      const updatedAt = new Date().toISOString();
      const fields: string[] = ['updatedAt = ?'];
      const values: any[] = [updatedAt];

      if (updates.title !== undefined) {
        fields.push('title = ?');
        values.push(updates.title);
      }
      if (updates.content !== undefined) {
        fields.push('content = ?');
        values.push(updates.content);
      }
      if (updates.plainText !== undefined) {
        fields.push('plainText = ?');
        values.push(updates.plainText);
      }
      if (updates.verses !== undefined) {
        fields.push('verses = ?');
        values.push(JSON.stringify(updates.verses));
      }

      values.push(id);

      try {
        const db = dbRef.current;
        if (!db) {
          console.warn('Database connection lost');
          return;
        }
        await db.runAsync(
          `UPDATE notes SET ${fields.join(', ')} WHERE id = ?`,
          values,
        );
        setNotes((prev) =>
          prev
            .map((n) =>
              n.id === id ? { ...n, ...updates, updatedAt } : n,
            )
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
        );
      } catch (error) {
        console.error('Failed to update note:', error);
      }
    },
    [],
  );

  const deleteNote = useCallback(
    async (id: string) => {
      try {
        const db = await getDb();
        if (!db) {
          console.error('Database not initialized, cannot delete note');
          return;
        }
        await db.runAsync('DELETE FROM notes WHERE id = ?', [id]);
        setNotes((prev) => prev.filter((n) => n.id !== id));
      } catch (error) {
        console.error('Failed to delete note:', error);
      }
    },
    [getDb],
  );

  const getNote = useCallback(
    async (id: string): Promise<Note | null> => {
      try {
        const db = await getDb();
        if (!db) {
          console.error('Database not initialized, cannot get note');
          return null;
        }
        const row = await db.getFirstAsync('SELECT * FROM notes WHERE id = ?', [id]);
        return row ? rowToNote(row) : null;
      } catch (error) {
        console.error('Failed to get note:', error);
        return null;
      }
    },
    [getDb],
  );

  const searchNotes = useCallback(
    async (query: string): Promise<Note[]> => {
      if (!query.trim()) return notes;

      try {
        const db = await getDb();
        if (!db) {
          console.error('Database not initialized, cannot search notes');
          return [];
        }
        const pattern = `%${query}%`;
        const rows = await db.getAllAsync(
          'SELECT * FROM notes WHERE title LIKE ? OR plainText LIKE ? ORDER BY updatedAt DESC',
          [pattern, pattern],
        );
        return rows.map(rowToNote);
      } catch (error) {
        console.error('Failed to search notes:', error);
        return [];
      }
    },
    [getDb, notes],
  );



  const deleteAllNotes = useCallback(async () => {
    try {
      const db = await getDb();
      if (!db) {
        console.error('Database not initialized, cannot delete all notes');
        return;
      }
      await db.withTransactionAsync(async () => {
        await db.runAsync('DELETE FROM notes');
      });
      setNotes([]);
    } catch (error) {
      console.error('Failed to delete all notes:', error);
    }
  }, [getDb]);

  const exportNotes = useCallback(async (): Promise<string> => {
    const sorted = [...notes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return JSON.stringify({
      app: 'Sermonotes',
      version: 1,
      exportedAt: new Date().toISOString(),
      notes: sorted,
    }, null, 2);
  }, [notes]);

  const setTranslation = useCallback((newTranslation: Translation) => {
    setTranslationState(newTranslation);
    AsyncStorage.setItem(TRANSLATION_KEY, newTranslation);
  }, []);

  // Load translation preference on mount
  useEffect(() => {
    AsyncStorage.getItem(TRANSLATION_KEY).then((saved) => {
      if (saved === 'KJV' || saved === 'WEB' || saved === 'ASV') {
        setTranslationState(saved);
      }
    });
  }, []);

  // Load notes on mount
  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  return (
    <NotesContext.Provider
      value={{
        notes,
        loading,
        dbReady,
        translation,
        setTranslation,
        loadNotes,
        createNote,
        updateNote,
        deleteNote,
        getNote,
        searchNotes,
        deleteAllNotes,
        exportNotes,
      }}
    >
      {children}
    </NotesContext.Provider>
  );
}

export function useNotesContext(): NotesContextType {
  const context = useContext(NotesContext);
  if (!context) {
    throw new Error('useNotesContext must be used within a NotesProvider');
  }
  return context;
}
