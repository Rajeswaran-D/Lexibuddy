import { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import type { CSSProperties } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Play, Square, Bot, BrainCircuit } from 'lucide-react';
import { useNotesStore } from '../store/useNotesStore';
import { useLexiModeStore } from '../store/useLexiModeStore';
import LexiToolbar from '../components/leximode/LexiToolbar';
import ReadingRuler from '../components/leximode/ReadingRuler';
import { useChatStore } from '../store/useChatStore';
import ChatbotSidebar from '../components/leximode/ChatbotSidebar';
import { cn } from '../lib/utils';

export default function LexiMode() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { notes, loadNotes, isInitialized } = useNotesStore();
  const settings = useLexiModeStore();
  const { setIsOpen: setChatOpen } = useChatStore();

  const transientNote = (location.state as { transientNote?: any } | null)?.transientNote;
  const isTransient = Boolean(transientNote);

  const [note, setNote] = useState<any>(
    transientNote || notes.find(n => n.id === id)
  );
  const [focusedIndex, setFocusedIndex] = useState<number>(-1);
  const [playingWordIndex, setPlayingWordIndex] = useState<{ p: number; charIndex: number } | null>(null);

  // Stop TTS and reset readAloudEnabled when leaving the page
  useEffect(() => {
    return () => {
      window.speechSynthesis.cancel();
      useLexiModeStore.getState().setReadAloud(false);
    };
  }, []);

  useEffect(() => {
    if (!settings.readAloudEnabled) {
      window.speechSynthesis.cancel();
      setPlayingWordIndex(null);
    }
  }, [settings.readAloudEnabled]);

  useEffect(() => {
    if (!isInitialized) loadNotes();
  }, [isInitialized, loadNotes]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('autochat') === 'true' && !isTransient) {
      setChatOpen(true);
    }
  }, [location.search, setChatOpen, isTransient]);

  useEffect(() => {
    if (!transientNote) {
      setNote(notes.find(n => n.id === id));
    } else {
      setNote(transientNote);
    }
  }, [notes, id, transientNote]);

  useEffect(() => {
    document.body.className = `theme-${settings.theme}`;
    return () => { document.body.className = ''; };
  }, [settings.theme]);

  // Split text into proper paragraphs (by double newlines)
  const paragraphs = useMemo<string[]>(() => {
    if (!note?.content) return [];
    return note.content.split(/\n\s*\n/).filter((p: string) => p.trim().length > 0);
  }, [note]);

  const paragraphsRef = useRef<string[]>(paragraphs);
  const ttsRateRef = useRef<number>(settings.ttsRate);
  useEffect(() => {
    paragraphsRef.current = paragraphs;
  }, [paragraphs]);
  useEffect(() => {
    ttsRateRef.current = settings.ttsRate;
  }, [settings.ttsRate]);

  // TTS Engine - reads latest paragraphs/rate via refs so changes take effect cleanly
  const playFrom = useCallback((pIndex: number) => {
    window.speechSynthesis.cancel();
    const list = paragraphsRef.current;

    if (pIndex >= list.length) {
      useLexiModeStore.getState().setReadAloud(false);
      setPlayingWordIndex(null);
      return;
    }

    let displayPara = list[pIndex];
    if (displayPara.startsWith('## ')) displayPara = displayPara.substring(3);
    else if (displayPara.startsWith('### ')) displayPara = displayPara.substring(4);

    const sanitizedText = displayPara
      ? displayPara.replace(/^#+\s+/g, '').replace(/^[•\-*]\s+/g, '').replace(/[*_~`]/g, '').trim()
      : '';

    if (!sanitizedText) {
      playFrom(pIndex + 1);
      return;
    }

    setPlayingWordIndex({ p: pIndex, charIndex: 0 });

    const utterance = new SpeechSynthesisUtterance(sanitizedText);
    utterance.rate = ttsRateRef.current;
    utterance.volume = 1;

    const el = document.getElementById(`para-${pIndex}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    utterance.onboundary = (e) => {
      if (e.name === 'word') {
        setPlayingWordIndex({ p: pIndex, charIndex: e.charIndex });
      }
    };

    utterance.onend = () => {
      if (useLexiModeStore.getState().readAloudEnabled) {
        playFrom(pIndex + 1);
      }
    };

    utterance.onerror = (e) => {
      if (e.error === 'interrupted') return;
      console.error('TTS Error:', e);
      setPlayingWordIndex(null);
    };

    window.speechSynthesis.speak(utterance);
  }, []);

  // Start reading automatically when toggled ON
  useEffect(() => {
    if (settings.readAloudEnabled && playingWordIndex === null) {
      playFrom(0);
    }
  }, [settings.readAloudEnabled, playingWordIndex, playFrom]);

  if (!note) {
    return <div className="p-10 text-center text-foreground">Loading note...</div>;
  }

  const readerStyles: CSSProperties = {
    fontSize: `${settings.fontSize}px`,
    lineHeight: settings.lineHeight,
    letterSpacing: `${settings.letterSpacing}px`,
    wordSpacing: `${settings.wordSpacing}px`,
    fontFamily: settings.fontFamily,
    textAlign: settings.textAlign,
    maxWidth: `${settings.pageWidth}px`,
  };

  return (
    <div className="min-h-screen transition-colors duration-500 pb-32 bg-background text-foreground relative overflow-hidden font-['Outfit']">

      {/* Top Navigation */}
      <div className="fixed top-0 left-0 right-0 p-3 md:p-4 flex justify-between items-center bg-background/90 backdrop-blur-2xl border-b border-border z-40 shadow-sm">
        <button
          onClick={() => {
            window.speechSynthesis.cancel();
            settings.setReadAloud(false);
            navigate(-1);
          }}
          className="flex items-center text-muted-foreground hover:text-foreground transition-colors shrink-0"
        >
          <ArrowLeft className="w-5 h-5 md:mr-2" />
          <span className="hidden md:inline">Back</span>
        </button>
        <h1 className="font-bold text-foreground truncate max-w-[100px] md:max-w-md mx-2">{note.title}</h1>

        {/* Right Controls */}
        <div className="flex gap-1.5 md:gap-3 shrink-0">
          <button
            onClick={() =>
              navigate(`/quiz/${id}`, isTransient ? { state: { transientNote: note } } : undefined)
            }
            className="flex items-center px-3 md:px-5 py-2 md:py-2.5 rounded-full font-bold bg-purple-500/15 hover:bg-purple-500/25 text-purple-600 dark:text-purple-300 transition-all duration-300 shadow-sm hover:shadow-md border border-purple-400/40"
            title="Take Quiz"
          >
            <BrainCircuit className="w-5 h-5 md:mr-2" /> <span className="hidden md:inline">Take Quiz</span>
          </button>

          {!isTransient && (
            <button
              onClick={() => setChatOpen(true)}
              className="flex items-center px-3 md:px-5 py-2 md:py-2.5 rounded-full font-bold bg-primary/10 hover:bg-primary/20 text-primary transition-all duration-300 shadow-sm hover:shadow-md border border-primary/20"
              title="Ask AI"
            >
              <Bot className="w-5 h-5 md:mr-2" /> <span className="hidden md:inline">Ask AI</span>
            </button>
          )}

          <button
            onClick={() => settings.setReadAloud(!settings.readAloudEnabled)}
            className={cn(
              'flex items-center px-3 md:px-5 py-2 md:py-2.5 rounded-full font-bold transition-all duration-300 shadow-sm hover:shadow-md border',
              settings.readAloudEnabled
                ? 'bg-red-500/15 hover:bg-red-500/25 text-red-600 border-red-400/50'
                : 'bg-background hover:bg-muted text-foreground border-border hover:border-primary/40'
            )}
            title={settings.readAloudEnabled ? 'Stop' : 'Read Aloud'}
          >
            {settings.readAloudEnabled ? (
              <><Square className="w-5 h-5 md:mr-2" fill="currentColor" /> <span className="hidden md:inline">Stop</span></>
            ) : (
              <><Play className="w-5 h-5 md:mr-2" fill="currentColor" /> <span className="hidden md:inline">Read Aloud</span></>
            )}
          </button>
        </div>
      </div>

      {/* Reader Content */}
      <div className="relative z-10 max-w-4xl mx-auto pt-20 md:pt-32 px-4 md:px-0">
        <div
          className="bg-background text-foreground shadow-[0_8px_30px_rgb(0,0,0,0.08)] border border-border rounded-3xl p-6 md:p-16 transition-all duration-300 pb-24 mx-auto"
          style={readerStyles}
        >
        {paragraphs.map((para, i) => {
          let isH2 = false;
          let isH3 = false;
          let isBullet = false;
          let displayPara = para;

          if (displayPara.startsWith('## ')) {
            isH2 = true;
            displayPara = displayPara.substring(3);
          } else if (displayPara.startsWith('### ')) {
            isH3 = true;
            displayPara = displayPara.substring(4);
          } else if (displayPara.startsWith('• ') || displayPara.startsWith('- ') || displayPara.startsWith('* ')) {
            isBullet = true;
          }

          const sanitizedText = displayPara
            ? displayPara.replace(/^#+\s+/g, '').replace(/^[•\-*]\s+/g, '').replace(/[*_~`]/g, '').trim()
            : '';

          const wordsWithIndices: { word: string; charIndex: number }[] = [];
          const regex = /\S+|\s+/g;
          let match: RegExpExecArray | null;
          while ((match = regex.exec(sanitizedText)) !== null) {
            wordsWithIndices.push({ word: match[0], charIndex: match.index });
          }

          let playfulStyles = 'border-l-4 border-transparent pl-4';
          if (isH2) {
            playfulStyles = 'text-3xl md:text-4xl font-extrabold text-primary border-b-4 border-primary/40 pb-2 mt-8 mb-4';
          } else if (isH3) {
            playfulStyles = 'text-2xl md:text-3xl font-bold text-teal-600 border-l-4 border-teal-400 pl-4 py-1 mt-6 mb-3';
          } else if (isBullet) {
            playfulStyles = "flex items-start ml-4 md:ml-8 my-2 relative before:content-['•'] before:text-primary before:font-bold before:absolute before:-left-4 before:top-0";
          }

          const activeWordCharIndex = playingWordIndex?.p === i ? playingWordIndex.charIndex : null;

          return (
            <p
              key={i}
              id={`para-${i}`}
              className={cn(
                'transition-all duration-500 ease-out whitespace-pre-wrap',
                playfulStyles,
                settings.readingFocusEnabled
                  ? focusedIndex === i || activeWordCharIndex !== null
                    ? 'opacity-100 blur-none scale-[1.02] shadow-sm'
                    : focusedIndex === -1 && playingWordIndex === null
                      ? 'opacity-100'
                      : 'opacity-30 blur-[2px]'
                  : 'opacity-100'
              )}
              style={{ marginBottom: isH2 || isH3 ? undefined : `${settings.paragraphSpacing}px` }}
              onMouseEnter={() => setFocusedIndex(i)}
              onMouseLeave={() => setFocusedIndex(-1)}
              onClick={() => {
                if (settings.readAloudEnabled) {
                  playFrom(i);
                }
              }}
            >
              <span className="inline-block w-full">
                {wordsWithIndices.map((w, j) => {
                  const isPlayingWord =
                    activeWordCharIndex !== null &&
                    w.charIndex >= activeWordCharIndex &&
                    (j === wordsWithIndices.length - 1 || wordsWithIndices[j + 1].charIndex > activeWordCharIndex);

                  const isCurrentlySpoken = isPlayingWord && w.word.trim().length > 0;

                  return (
                    <span
                      key={j}
                      className={cn(
                        'transition-colors duration-150 rounded px-0.5',
                        isCurrentlySpoken ? 'bg-amber-300 text-amber-900 ring-2 ring-amber-200 font-medium' : '',
                        settings.readAloudEnabled && !isCurrentlySpoken && w.word.trim().length > 0
                          ? 'hover:bg-primary/10 cursor-pointer'
                          : ''
                      )}
                    >
                      {w.word}
                    </span>
                  );
                })}
              </span>
            </p>
          );
        })}
        </div>
      </div>

      {/* Reading Aids (mount when either ruler or mask is enabled) */}
      {(settings.readingRulerEnabled || settings.readingMaskEnabled) && <ReadingRuler />}

      {/* Toolbar */}
      <LexiToolbar />

      {/* AI Chatbot Sidebar (persisted notes only) */}
      {!isTransient && <ChatbotSidebar documentId={id || ''} />}
    </div>
  );
}
