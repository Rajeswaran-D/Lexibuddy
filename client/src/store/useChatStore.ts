import { create } from 'zustand';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

interface ChatState {
  isOpen: boolean;
  activeNoteId: string | null;
  messages: ChatMessage[];
  isLoading: boolean;
  setIsOpen: (isOpen: boolean) => void;
  setActiveNote: (noteId: string | null) => void;
  setMessages: (messages: ChatMessage[]) => void;
  addMessage: (msg: ChatMessage) => void;
  setLoading: (isLoading: boolean) => void;
  clearHistory: () => void;
}

export const useChatStore = create<ChatState>((set) => ({
  isOpen: false,
  activeNoteId: null,
  messages: [],
  isLoading: false,
  setIsOpen: (isOpen) => set({ isOpen }),
  setActiveNote: (activeNoteId) =>
    set((state) =>
      state.activeNoteId === activeNoteId
        ? state
        : { activeNoteId, messages: [], isLoading: false }
    ),
  setMessages: (messages) => set({ messages }),
  addMessage: (msg) => set((state) => ({ messages: [...state.messages, msg] })),
  setLoading: (isLoading) => set({ isLoading }),
  clearHistory: () => set({ messages: [], activeNoteId: null, isOpen: false }),
}));
