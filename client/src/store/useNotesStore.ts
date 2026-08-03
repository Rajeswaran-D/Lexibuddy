import { create } from 'zustand';
import localforage from 'localforage';
import { v4 as uuidv4 } from 'uuid';

export interface Note {
  id: string;
  title: string;
  content: string;
  createdAt: number;
  preview: string;
}

interface NotesState {
  notes: Note[];
  isLoading: boolean;
  isInitialized: boolean;
  loadNotes: () => Promise<void>;
  addNote: (title: string, content: string) => Promise<string>;
  deleteNote: (id: string) => Promise<void>;
  renameNote: (id: string, newTitle: string) => Promise<void>;
}

// Initialize localforage instance
const storage = localforage.createInstance({
  name: 'LexiLensDB',
  storeName: 'notes',
});

export const useNotesStore = create<NotesState>((set, get) => ({
  notes: [],
  isLoading: false,
  isInitialized: false,

  loadNotes: async () => {
    set({ isLoading: true });
    try {
      const keys = await storage.keys();
      const loadedNotes: Note[] = [];
      
      for (const key of keys) {
        const note = await storage.getItem<Note>(key);
        if (note) loadedNotes.push(note);
      }
      
      // Sort by newest first
      loadedNotes.sort((a, b) => b.createdAt - a.createdAt);
      set({ notes: loadedNotes, isInitialized: true });
    } catch (error) {
      console.error("Failed to load notes", error);
    } finally {
      set({ isLoading: false });
    }
  },

  addNote: async (title, content) => {
    const id = uuidv4();
    const preview = content.substring(0, 150).replace(/\s+/g, ' ') + '...';
    const newNote: Note = {
      id,
      title,
      content,
      createdAt: Date.now(),
      preview,
    };

    await storage.setItem(id, newNote);
    
    // Update local state by putting new note at the beginning
    set((state) => ({
      notes: [newNote, ...state.notes]
    }));
    
    return id;
  },

  deleteNote: async (id) => {
    await storage.removeItem(id);
    set((state) => ({
      notes: state.notes.filter((n) => n.id !== id)
    }));
  },

  renameNote: async (id, newTitle) => {
    const note = await storage.getItem<Note>(id);
    if (!note) return;
    
    note.title = newTitle;
    await storage.setItem(id, note);
    
    set((state) => ({
      notes: state.notes.map((n) => (n.id === id ? { ...n, title: newTitle } : n))
    }));
  }
}));
