import { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import type { CSSProperties } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Play, Square, RotateCcw, Bot, BrainCircuit } from 'lucide-react';
import { useNotesStore } from '../store/useNotesStore';
import { useLexiModeStore } from '../store/useLexiModeStore';
import LexiToolbar from '../components/leximode/LexiToolbar';
import ReadingRuler from '../components/leximode/ReadingRuler';
import { useChatStore } from '../store/useChatStore';
import ChatbotSidebar from '../components/leximode/ChatbotSidebar';
import { cn } from '../lib/utils';

function sanitizeParagraph(para: string): string {
  let displayPara = para;
  if (displayPara.startsWith('## ')) displayPara = displayPara.substring(3);
  else if (displayPara.startsWith('### ')) displayPara = displayPara.substring(4);

  return displayPara
    ? displayPara.replace(/^#+\s+/g, '').replace(/^[•\-*]\s+/g, '').replace(/[*_~`]/g, '').trim()
    : '';
}

export default function LexiMode() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { notes, loadNotes, isInitialized, isLoading } = useNotesStore();
  const settings = useLexiModeStore();
  const { setIsOpen: setChatOpen } = useChatStore();

  const transientNote = (location.state as { transientNote?: any } | null)?.transientNote;
  const isTransient = Boolean(transientNote);

  const [note, setNote] = useState<any>(
    transientNote || notes.find(n => n.id === id)
  );
  const [focusedIndex, setFocusedIndex] = useState<number>(-1);
  const [playingWordIndex, setPlayingWordIndex] = useState<{ p: number; charIndex: number } | null>(null);
  const [hasPausedPosition, setHasPausedPosition] = useState(false);

  const resumePositionRef = useRef<{ p: number; charIndex: number }>({ p: 0, charIndex: 0 });
  const speechRunIdRef = useRef(0);

  // Stop TTS and reset readAloudEnabled when leaving the page
  useEffect(() => {
    return () => {
      speechRunIdRef.current++;
      window.speechSynthesis.cancel();
      useLexiModeStore.getState().setReadAloud(false);
    };
  }, []);

  // Reset resume position when switching to a different note
  useEffect(() => {
    speechRunIdRef.current++;
    window.speechSynthesis.cancel();
    useLexiModeStore.getState().setReadAloud(false);
    resumePositionRef.current = { p: 0, charIndex: 0 };
    setPlayingWordIndex(null);
    setHasPausedPosition(false);
  }, [id]);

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
  const prevTtsRateRef = useRef<number>(settings.ttsRate);
  useEffect(() => {
    paragraphsRef.current = paragraphs;
  }, [paragraphs]);
  useEffect(() => {
    ttsRateRef.current = settings.ttsRate;
  }, [settings.ttsRate]);

  // TTS Engine - resumes from exact word offset and guards against stale callbacks
  const playFrom = useCallback((pIndex: number, startCharIndex = 0) => {
    const runId = ++speechRunIdRef.current;
    window.speechSynthesis.cancel();
    const list = paragraphsRef.current;

    if (pIndex >= list.length) {
      resumePositionRef.current = { p: 0, charIndex: 0 };
      setHasPausedPosition(false);
      setPlayingWordIndex(null);
      useLexiModeStore.getState().setReadAloud(false);
      return;
    }

    const sanitizedText = sanitizeParagraph(list[pIndex]);
    if (!sanitizedText) {
      playFrom(pIndex + 1, 0);
      return;
    }

    let safeStart = Math.max(0, Math.min(startCharIndex, sanitizedText.length));
    // Snap backward to word boundary so resume never starts mid-word
    while (safeStart > 0 && safeStart < sanitizedText.length && !/\s/.test(sanitizedText[safeStart - 1])) {
      safeStart--;
    }

    const textToSpeak = sanitizedText.slice(safeStart);
    if (!textToSpeak.trim()) {
      playFrom(pIndex + 1, 0);
      return;
    }

    resumePositionRef.current = { p: pIndex, charIndex: safeStart };
    setPlayingWordIndex({ p: pIndex, charIndex: safeStart });
    setHasPausedPosition(pIndex > 0 || safeStart > 0);

    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    utterance.rate = ttsRateRef.current;
    utterance.volume = 1;

    const el = document.getElementById(`para-${pIndex}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    utterance.onboundary = (e) => {
      if (runId !== speechRunIdRef.current) return;
      if (e.name === 'word') {
        const absoluteIndex = safeStart + e.charIndex;
        resumePositionRef.current = { p: pIndex, charIndex: absoluteIndex };
        setPlayingWordIndex({ p: pIndex, charIndex: absoluteIndex });
      }
    };

    utterance.onend = () => {
      if (runId !== speechRunIdRef.current) return;
      if (useLexiModeStore.getState().readAloudEnabled) {
        playFrom(pIndex + 1, 0);
      }
    };

    utterance.onerror = (e) => {
      if (runId !== speechRunIdRef.current) return;
      if (e.error === 'interrupted' || e.error === 'canceled') return;
      console.error('TTS Error:', e);
      useLexiModeStore.getState().setReadAloud(false);
    };

    window.speechSynthesis.speak(utterance);
  }, []);

  // Restart active utterance cleanly when ttsRate changes mid-speech
  useEffect(() => {
    if (prevTtsRateRef.current !== settings.ttsRate) {
      prevTtsRateRef.current = settings.ttsRate;
      if (settings.readAloudEnabled) {
        playFrom(resumePositionRef.current.p, resumePositionRef.current.charIndex);
      }
    }
  }, [settings.ttsRate, settings.readAloudEnabled, playFrom]);

  const handleToggleReadAloud = () => {
    if (settings.readAloudEnabled) {
      // Pause/stop while preserving resumePositionRef and highlighted word
      speechRunIdRef.current++;
      window.speechSynthesis.cancel();
      settings.setReadAloud(false);
      setHasPausedPosition(resumePositionRef.current.p > 0 || resumePositionRef.current.charIndex > 0);
    } else {
      settings.setReadAloud(true);
      playFrom(resumePositionRef.current.p, resumePositionRef.current.charIndex);
    }
  };

  const handleRestartReadAloud = () => {
    resumePositionRef.current = { p: 0, charIndex: 0 };
    setHasPausedPosition(false);
    settings.setReadAloud(true);
    playFrom(0, 0);
  };

  if (!note) {
    if (isInitialized && !isLoading) {
      return (
        <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center p-6 text-center">
          <h1 className="text-2xl font-bold mb-2">Note not found</h1>
          <p className="text-muted-foreground mb-6">This note may have been deleted or belongs to another account.</p>
          <button
            onClick={() => navigate('/notes')}
            className="px-6 py-3 bg-primary text-primary-foreground font-semibold rounded-xl"
          >
            Back to My Notes
          </button>
        </div>
      );
    }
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
            speechRunIdRef.current++;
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
            className="flex items-center px-3 md:px-5 py-2 md:py-2.5 rounded-full font-bold bg-primary/15 hover:bg-primary/25 text-primary transition-all duration-300 shadow-sm hover:shadow-md border border-primary/30"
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

          {!settings.readAloudEnabled && hasPausedPosition && (
            <button
              onClick={handleRestartReadAloud}
              className="flex items-center px-3 py-2 md:py-2.5 rounded-full font-bold bg-background hover:bg-muted text-muted-foreground hover:text-foreground transition-all duration-300 shadow-sm border border-border"
              title="Restart from beginning"
            >
              <RotateCcw className="w-4 h-4 md:mr-1.5" />
              <span className="hidden md:inline">Restart</span>
            </button>
          )}

          <button
            onClick={handleToggleReadAloud}
            className={cn(
              'flex items-center px-3 md:px-5 py-2 md:py-2.5 rounded-full font-bold transition-all duration-300 shadow-sm hover:shadow-md border',
              settings.readAloudEnabled
                ? 'bg-red-500/15 hover:bg-red-500/25 text-red-600 border-red-400/50'
                : 'bg-background hover:bg-muted text-foreground border-border hover:border-primary/40'
            )}
            title={settings.readAloudEnabled ? 'Stop' : hasPausedPosition ? 'Resume' : 'Read Aloud'}
          >
            {settings.readAloudEnabled ? (
              <><Square className="w-5 h-5 md:mr-2" fill="currentColor" /> <span className="hidden md:inline">Stop</span></>
            ) : (
              <><Play className="w-5 h-5 md:mr-2" fill="currentColor" /> <span className="hidden md:inline">{hasPausedPosition ? 'Resume' : 'Read Aloud'}</span></>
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

          if (para.startsWith('## ')) {
            isH2 = true;
          } else if (para.startsWith('### ')) {
            isH3 = true;
          } else if (para.startsWith('• ') || para.startsWith('- ') || para.startsWith('* ')) {
            isBullet = true;
          }

          const sanitizedText = sanitizeParagraph(para);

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
            playfulStyles = 'text-2xl md:text-3xl font-bold text-primary border-l-4 border-primary/60 pl-4 py-1 mt-6 mb-3';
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
                  playFrom(i, 0);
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
