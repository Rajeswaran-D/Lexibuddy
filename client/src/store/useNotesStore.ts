import { create } from 'zustand';
import localforage from 'localforage';
import { apiFetch, readJsonSafe } from '../lib/api';

export interface Note {
  id: string;
  title: string;
  content: string;
  createdAt: number;
  updatedAt?: number;
  preview: string;
  summary?: string | null;
}

interface NotesState {
  notes: Note[];
  isLoading: boolean;
  isInitialized: boolean;
  error: string | null;
  legacyMigrationCount: number;
  loadNotes: () => Promise<void>;
  addNote: (title: string, content: string) => Promise<string>;
  deleteNote: (id: string) => Promise<void>;
  renameNote: (id: string, newTitle: string) => Promise<void>;
  saveSummary: (id: string, summary: string) => Promise<void>;
  migrateLegacyNotes: () => Promise<number>;
  clearLegacyMigrationNotice: () => void;
  reset: () => void;
}

// Legacy browser IndexedDB store (used strictly for one-time migration into MySQL)
const legacyStorage = localforage.createInstance({
  name: 'LexiLensDB',
  storeName: 'notes',
});

export const useNotesStore = create<NotesState>((set) => ({
  notes: [],
  isLoading: false,
  isInitialized: false,
  error: null,
  legacyMigrationCount: 0,

  loadNotes: async () => {
    set({ isLoading: true, error: null });
    try {
      const res = await apiFetch('/api/notes');
      const data = await readJsonSafe(res);
      if (!res.ok) {
        throw new Error(data.error || 'Failed to load notes.');
      }
      set({ notes: data.notes || [], isInitialized: true });
    } catch (error: any) {
      console.error('Failed to load notes', error);
      set({ error: error.message || 'Failed to load notes.', isInitialized: true });
    } finally {
      set({ isLoading: false });
    }
  },

  addNote: async (title, content) => {
    const res = await apiFetch('/api/notes', {
      method: 'POST',
      body: JSON.stringify({ title, content }),
    });
    const data = await readJsonSafe(res);
    if (!res.ok) {
      throw new Error(data.error || 'Failed to save note.');
    }

    const newNote: Note = data.note;
    set((state) => ({
      notes: [newNote, ...state.notes],
    }));

    return newNote.id;
  },

  deleteNote: async (id) => {
    const res = await apiFetch(`/api/notes/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      const data = await readJsonSafe(res).catch(() => ({}));
      throw new Error(data.error || 'Failed to delete note.');
    }
    set((state) => ({
      notes: state.notes.filter((n) => n.id !== id),
    }));
  },

  renameNote: async (id, newTitle) => {
    const res = await apiFetch(`/api/notes/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ title: newTitle }),
    });
    const data = await readJsonSafe(res);
    if (!res.ok) {
      throw new Error(data.error || 'Failed to rename note.');
    }
    set((state) => ({
      notes: state.notes.map((n) => (n.id === id ? data.note : n)),
    }));
  },

  saveSummary: async (id, summary) => {
    const res = await apiFetch(`/api/notes/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ summary }),
    });
    const data = await readJsonSafe(res);
    if (!res.ok) {
      throw new Error(data.error || 'Failed to save summary.');
    }
    set((state) => ({
      notes: state.notes.map((n) => (n.id === id ? data.note : n)),
    }));
  },

  migrateLegacyNotes: async () => {
    try {
      const keys = await legacyStorage.keys();
      if (!keys.length) return 0;

      const legacyNotes: Note[] = [];
      for (const key of keys) {
        const item = await legacyStorage.getItem<Note>(key);
        if (item && item.title && item.content) {
          legacyNotes.push(item);
        }
      }

      if (!legacyNotes.length) return 0;

      const res = await apiFetch('/api/notes/import', {
        method: 'POST',
        body: JSON.stringify({ notes: legacyNotes }),
      });

      if (!res.ok) {
        console.warn('Legacy note migration failed with status', res.status);
        return 0;
      }

      const data = await readJsonSafe(res);
      const importedIds: string[] = Array.isArray(data.importedIds) ? data.importedIds : [];

      // Only remove legacy records that were confirmed imported/already present in MySQL
      for (const id of importedIds) {
        await legacyStorage.removeItem(id);
      }

      if (Array.isArray(data.notes)) {
        set({
          notes: data.notes,
          isInitialized: true,
          legacyMigrationCount: data.imported || 0,
        });
      }

      return data.imported || 0;
    } catch (error) {
      console.warn('Legacy IndexedDB migration skipped:', error);
      return 0;
    }
  },

  clearLegacyMigrationNotice: () => set({ legacyMigrationCount: 0 }),

  reset: () => set({ notes: [], isLoading: false, isInitialized: false, error: null, legacyMigrationCount: 0 }),
}));
