import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ThemeMode = 'light' | 'dark' | 'sepia' | 'soft' | 'high-contrast';

interface LexiModeState {
  // Theme
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;

  // Typography
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  wordSpacing: number;
  paragraphSpacing: number;
  fontFamily: string;
  textAlign: 'left' | 'center' | 'justify';
  pageWidth: number;
  
  setFontSize: (size: number) => void;
  setLineHeight: (height: number) => void;
  setLetterSpacing: (spacing: number) => void;
  setWordSpacing: (spacing: number) => void;
  setParagraphSpacing: (spacing: number) => void;
  setFontFamily: (font: string) => void;
  setTextAlign: (align: 'left' | 'center' | 'justify') => void;
  setPageWidth: (width: number) => void;

  // Reading Aids
  readingRulerEnabled: boolean;
  readingMaskEnabled: boolean;
  readingFocusEnabled: boolean;
  readAloudEnabled: boolean;
  ttsRate: number;
  
  setReadingRuler: (enabled: boolean) => void;
  setReadingMask: (enabled: boolean) => void;
  setReadingFocus: (enabled: boolean) => void;
  setReadAloud: (enabled: boolean) => void;
  setTtsRate: (rate: number) => void;
}

export const useLexiModeStore = create<LexiModeState>()(
  persist(
    (set) => ({
      theme: 'light',
      setTheme: (theme) => set({ theme }),

      fontSize: 20,
      lineHeight: 1.8,
      letterSpacing: 1,
      wordSpacing: 2,
      paragraphSpacing: 24,
      fontFamily: 'OpenDyslexic',
      textAlign: 'left',
      pageWidth: 800,

      setFontSize: (fontSize) => set({ fontSize }),
      setLineHeight: (lineHeight) => set({ lineHeight }),
      setLetterSpacing: (letterSpacing) => set({ letterSpacing }),
      setWordSpacing: (wordSpacing) => set({ wordSpacing }),
      setParagraphSpacing: (paragraphSpacing) => set({ paragraphSpacing }),
      setFontFamily: (fontFamily) => set({ fontFamily }),
      setTextAlign: (textAlign) => set({ textAlign }),
      setPageWidth: (pageWidth) => set({ pageWidth }),

      readingRulerEnabled: false,
      readingMaskEnabled: false,
      readingFocusEnabled: false,
      readAloudEnabled: false,
      ttsRate: 1,

      setReadingRuler: (readingRulerEnabled) => set({ readingRulerEnabled }),
      setReadingMask: (readingMaskEnabled) => set({ readingMaskEnabled }),
      setReadingFocus: (readingFocusEnabled) => set({ readingFocusEnabled }),
      setReadAloud: (readAloudEnabled) => set({ readAloudEnabled }),
      setTtsRate: (ttsRate) => set({ ttsRate }),
    }),
    {
      name: 'leximode-settings',
      partialize: (state) => ({
        theme: state.theme,
        fontSize: state.fontSize,
        lineHeight: state.lineHeight,
        letterSpacing: state.letterSpacing,
        wordSpacing: state.wordSpacing,
        paragraphSpacing: state.paragraphSpacing,
        fontFamily: state.fontFamily,
        textAlign: state.textAlign,
        pageWidth: state.pageWidth,
        readingRulerEnabled: state.readingRulerEnabled,
        readingMaskEnabled: state.readingMaskEnabled,
        readingFocusEnabled: state.readingFocusEnabled,
        ttsRate: state.ttsRate,
      }),
    }
  )
);
