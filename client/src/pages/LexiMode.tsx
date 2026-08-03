import React, { useEffect, useState, useMemo, useRef } from 'react';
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
  
  const [note, setNote] = useState<any>(
    location.state?.transientNote || notes.find(n => n.id === id)
  );
  const [focusedIndex, setFocusedIndex] = useState<number>(-1);
  const [playingWordIndex, setPlayingWordIndex] = useState<{p: number, charIndex: number} | null>(null);

  // Stop TTS when leaving the page or turning it off
  useEffect(() => {
    if (!settings.readAloudEnabled) {
      window.speechSynthesis.cancel();
      setPlayingWordIndex(null);
    }
    return () => window.speechSynthesis.cancel();
  }, [settings.readAloudEnabled]);

  useEffect(() => {
    if (!isInitialized) loadNotes();
  }, [isInitialized, loadNotes]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('autochat') === 'true') {
      setChatOpen(true);
    }
  }, [location.search, setChatOpen]);

  useEffect(() => {
    if (!location.state?.transientNote) {
      setNote(notes.find(n => n.id === id));
    }
  }, [notes, id, location.state]);

  useEffect(() => {
    document.body.className = `theme-${settings.theme}`;
    return () => { document.body.className = ''; };
  }, [settings.theme]);

  // Split text into proper paragraphs (by double newlines)
  const paragraphs = useMemo(() => {
    if (!note) return [];
    return note.content.split(/\n\s*\n/).filter(p => p.trim().length > 0);
  }, [note]);

  // TTS Engine - Reads full paragraphs for natural human prosody
  const playFrom = (pIndex: number) => {
    window.speechSynthesis.cancel();
    
    if (pIndex >= paragraphs.length) {
      settings.setReadAloud(false);
      setPlayingWordIndex(null);
      return;
    }

    let displayPara = paragraphs[pIndex];
    if (displayPara.startsWith('## ')) displayPara = displayPara.substring(3);
    else if (displayPara.startsWith('### ')) displayPara = displayPara.substring(4);

    // Sanitize text for TTS (remove markdown hashes, bullets, bolding stars)
    let sanitizedText = displayPara
      ? displayPara.replace(/^#+\s+/g, '').replace(/^[•\-*]\s+/g, '').replace(/[*_~`]/g, '').trim()
      : '';

    if (!sanitizedText) {
      playFrom(pIndex + 1);
      return;
    }

    setPlayingWordIndex({ p: pIndex, charIndex: 0 });

    const utterance = new SpeechSynthesisUtterance(sanitizedText);
    utterance.rate = settings.ttsRate;
    utterance.volume = 1; // Loud voice
    
    // Auto-scroll to the paragraph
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
      // Continue to next paragraph if still enabled
      if (useLexiModeStore.getState().readAloudEnabled) {
        playFrom(pIndex + 1);
      }
    };
    
    utterance.onerror = (e) => {
      if (e.error === 'interrupted') return; // Ignore intentional cancellation
      console.error("TTS Error:", e);
      setPlayingWordIndex(null);
    };

    window.speechSynthesis.speak(utterance);
  };

  // Start reading automatically if toggled from toolbar
  useEffect(() => {
    if (settings.readAloudEnabled && playingWordIndex === null) {
      playFrom(0);
    }
  }, [settings.readAloudEnabled]);

  if (!note) {
    return <div className="p-10 text-center">Loading note...</div>;
  }

  const readerStyles = {
    fontSize: `${settings.fontSize}px`,
    lineHeight: settings.lineHeight,
    letterSpacing: `${settings.letterSpacing}px`,
    wordSpacing: `${settings.wordSpacing}px`,
    fontFamily: settings.fontFamily,
    textAlign: settings.textAlign,
    maxWidth: `${settings.pageWidth}px`,
  } as React.CSSProperties;

  return (
    <div className="min-h-screen transition-colors duration-300 pb-32">
      {/* Top Navigation */}
      <div className="fixed top-0 left-0 right-0 p-4 flex justify-between items-center bg-background/80 backdrop-blur-md border-b z-40">
        <button 
          onClick={() => {
            window.speechSynthesis.cancel();
            settings.setReadAloud(false);
            navigate(-1);
          }}
          className="flex items-center text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="w-5 h-5 mr-2" />
          Back
        </button>
        <h1 className="font-bold text-foreground truncate max-w-xs md:max-w-md">{note.title}</h1>
        
        {/* Right Controls */}
        <div className="flex gap-3">
          <button 
            onClick={() => navigate(`/quiz/${id}`)}
            className="flex items-center px-5 py-2.5 rounded-full font-bold bg-purple-100 hover:bg-purple-200 text-purple-700 transition-all duration-300 shadow-sm hover:shadow-md border border-purple-200"
          >
            <BrainCircuit className="w-5 h-5 mr-2" /> Take Quiz
          </button>
          
          <button 
            onClick={() => setChatOpen(true)}
            className="flex items-center px-5 py-2.5 rounded-full font-bold bg-primary/10 hover:bg-primary/20 text-primary transition-all duration-300 shadow-sm hover:shadow-md border border-primary/20"
          >
            <Bot className="w-5 h-5 mr-2" /> Ask AI
          </button>
          
          <button 
            onClick={() => settings.setReadAloud(!settings.readAloudEnabled)}
            className={cn(
              "flex items-center px-5 py-2.5 rounded-full font-bold transition-all duration-300 shadow-sm hover:shadow-md border",
              settings.readAloudEnabled 
                ? "bg-red-100 hover:bg-red-200 text-red-700 border-red-300" 
                : "bg-background hover:bg-muted text-foreground border-border hover:border-primary/40"
            )}
          >
            {settings.readAloudEnabled ? (
              <><Square className="w-5 h-5 mr-2" fill="currentColor" /> Stop</>
            ) : (
              <><Play className="w-5 h-5 mr-2" fill="currentColor" /> Read Aloud</>
            )}
          </button>
        </div>
      </div>

      {/* Reader Content */}
      <div 
        className="mx-auto pt-24 px-6 md:px-12 transition-all duration-300 pb-16"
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

          // Pre-sanitize text to match TTS exactly
          let sanitizedText = displayPara
            ? displayPara.replace(/^#+\s+/g, '').replace(/^[•\-*]\s+/g, '').replace(/[*_~`]/g, '').trim()
            : '';
            
          // Split into words, keeping track of character indices
          const wordsWithIndices: { word: string, charIndex: number }[] = [];
          const regex = /\S+|\s+/g; // Match non-whitespace or whitespace
          let match;
          while ((match = regex.exec(sanitizedText)) !== null) {
            wordsWithIndices.push({ word: match[0], charIndex: match.index });
          }

          // Determine playful styles based on paragraph type
          let playfulStyles = "border-l-4 border-transparent pl-4"; // Default
          if (isH2) {
            playfulStyles = "text-3xl md:text-4xl font-extrabold text-blue-600 border-b-8 border-blue-300 pb-4 mt-12 mb-6 bg-blue-50/50 rounded-t-3xl px-6 pt-4 font-['Comic_Sans_MS',sans-serif]";
          } else if (isH3) {
            playfulStyles = "text-2xl md:text-3xl font-bold text-teal-600 border-l-8 border-teal-400 pl-6 py-3 mt-8 mb-4 bg-teal-50/80 rounded-r-2xl font-['Comic_Sans_MS',sans-serif]";
          } else if (isBullet) {
            playfulStyles = "border-l-4 border-purple-300 pl-6 ml-4 bg-purple-50/30 rounded-r-xl py-2 my-2";
          }

          return (
            <p 
              key={i} 
              id={`para-${i}`}
              className={cn(
                "transition-all duration-500 ease-out whitespace-pre-wrap",
                playfulStyles,
                settings.readingFocusEnabled
                  ? focusedIndex === i || (playingWordIndex?.p === i)
                    ? "opacity-100 blur-none scale-[1.02] shadow-sm"
                    : focusedIndex === -1 && playingWordIndex === null
                      ? "opacity-100" 
                      : "opacity-30 blur-[2px]"
                  : "opacity-100"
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
                  const isPlayingWord = playingWordIndex?.p === i && 
                                        w.charIndex >= playingWordIndex.charIndex && 
                                        (j === wordsWithIndices.length - 1 || wordsWithIndices[j+1].charIndex > playingWordIndex.charIndex);
                                        
                  // We also highlight non-whitespace words that match the current spoken index
                  const isCurrentlySpoken = isPlayingWord && w.word.trim().length > 0;

                  return (
                    <span 
                      key={j} 
                      className={cn(
                        "transition-colors duration-150 rounded px-0.5",
                        isCurrentlySpoken ? "bg-amber-300 text-amber-900 ring-2 ring-amber-200 font-medium" : "",
                        settings.readAloudEnabled && !isCurrentlySpoken && w.word.trim().length > 0 ? "hover:bg-primary/10 cursor-pointer" : ""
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

      {/* Reading Aids */}
      {settings.readingRulerEnabled && <ReadingRuler />}

      {/* Toolbar */}
      <LexiToolbar />
      
      {/* AI Chatbot Sidebar */}
      <ChatbotSidebar documentId={id || ''} />
    </div>
  );
}
