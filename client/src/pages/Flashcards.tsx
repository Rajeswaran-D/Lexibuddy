import { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Search, Layers, Calendar, Loader2, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { useNotesStore } from '../store/useNotesStore';
import { apiFetch, readJsonSafe } from '../lib/api';
import { format } from 'date-fns';

interface Flashcard {
  question: string;
  answer: string;
}

export default function Flashcards() {
  const navigate = useNavigate();
  const { notes, loadNotes, isInitialized, isLoading } = useNotesStore();
  const [searchQuery, setSearchQuery] = useState('');
  
  const [selectedNote, setSelectedNote] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Deck state
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const navTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (navTimerRef.current !== null) {
        window.clearTimeout(navTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isInitialized) loadNotes();
  }, [isInitialized, loadNotes]);

  const filteredNotes = notes.filter(note => 
    note.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleGenerateCards = async (noteId: string, forceRegenerate = false) => {
    setSelectedNote(noteId);
    setCards([]);
    setError(null);
    setCurrentIndex(0);
    setIsFlipped(false);
    setIsGenerating(true);
    
    const note = notes.find(n => n.id === noteId);
    if (!note) {
      setError("Note not found.");
      setIsGenerating(false);
      return;
    }

    try {
      if (!forceRegenerate) {
        const savedRes = await apiFetch(`/api/notes/${encodeURIComponent(noteId)}/flashcards`);
        if (savedRes.ok) {
          const savedData = await readJsonSafe(savedRes);
          const validSaved = Array.isArray(savedData.flashcards)
            ? savedData.flashcards.filter(
                (c: any) =>
                  c &&
                  typeof c === 'object' &&
                  typeof c.question === 'string' &&
                  typeof c.answer === 'string' &&
                  c.question.trim() &&
                  c.answer.trim()
              )
            : [];
          if (validSaved.length > 0) {
            setCards(validSaved);
            return;
          }
        }
      }

      const response = await apiFetch('/api/rag/flashcards', {
        method: 'POST',
        body: JSON.stringify({ content: note.content })
      });

      const data = await readJsonSafe(response);

      if (!response.ok) {
        throw new Error(data.error || 'Failed to generate flashcards');
      }

      setCards(data.flashcards);
      apiFetch(`/api/notes/${encodeURIComponent(noteId)}/flashcards`, {
        method: 'PUT',
        body: JSON.stringify({ flashcards: data.flashcards })
      })
        .then((res) => { if (!res.ok) throw new Error('save failed'); })
        .catch(() => setError('Deck generated, but failed to save it to MySQL.'));
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred while generating flashcards.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleNext = () => {
    if (navTimerRef.current !== null) {
      window.clearTimeout(navTimerRef.current);
    }
    if (currentIndex < cards.length - 1) {
      setIsFlipped(false);
      navTimerRef.current = window.setTimeout(() => {
        setCurrentIndex(prev => Math.min(prev + 1, cards.length - 1));
        navTimerRef.current = null;
      }, 150);
    }
  };

  const handlePrev = () => {
    if (navTimerRef.current !== null) {
      window.clearTimeout(navTimerRef.current);
    }
    if (currentIndex > 0) {
      setIsFlipped(false);
      navTimerRef.current = window.setTimeout(() => {
        setCurrentIndex(prev => Math.max(prev - 1, 0));
        navTimerRef.current = null;
      }, 150);
    }
  };

  const activeCard = cards[Math.min(Math.max(currentIndex, 0), Math.max(cards.length - 1, 0))];

  return (
    <div className="min-h-screen bg-slate-50 relative overflow-hidden p-4 md:p-6 pb-24 md:pb-6  animate-fade-in flex flex-col">
      <div className="max-w-5xl mx-auto w-full pt-4 flex-1 flex flex-col">
        
        <div className="flex items-center mb-8 gap-4">
          <button 
            onClick={() => navigate('/dashboard')}
            className="flex items-center text-muted-foreground hover:text-foreground transition-colors w-fit"
          >
            <ArrowLeft className="w-5 h-5 mr-2" />
            Back to Dashboard
          </button>
        </div>

        <div className="flex flex-col mb-8">
          <h1 className="text-4xl font-bold text-foreground mb-2">Flashcards</h1>
          <p className="text-muted-foreground text-lg">
            Instantly extract key concepts and build 3D flippable study decks.
          </p>
        </div>

        {cards.length > 0 ? (
          <div className="bg-white/60 backdrop-blur-2xl border border-white/50 rounded-3xl p-8 shadow-sm w-full flex flex-col animate-fade-in relative" style={{ minHeight: '500px' }}>
             
             <div className="flex justify-between items-center mb-8 border-b pb-4">
                <h2 className="text-2xl font-bold text-pink-500 flex items-center">
                  <Layers className="w-6 h-6 mr-3" />
                  Study Deck
                </h2>
                <div className="flex gap-2">
                  {selectedNote && (
                    <button 
                      onClick={() => handleGenerateCards(selectedNote, true)}
                      disabled={isGenerating}
                      className="bg-pink-50 hover:bg-pink-100 text-pink-600 px-4 py-2 rounded-xl transition-colors font-semibold text-sm disabled:opacity-50"
                    >
                      Regenerate
                    </button>
                  )}
                  <button 
                    onClick={() => setCards([])}
                    className="bg-muted hover:bg-muted/80 text-foreground px-4 py-2 rounded-xl transition-colors font-semibold text-sm"
                  >
                    Close Deck
                  </button>
                </div>
             </div>
             
             <div className="flex-1 flex flex-col items-center justify-center w-full">
               {/* 3D Flashcard */}
               <div className="w-full max-w-2xl mb-8" style={{ perspective: '1000px' }}>
                 <div 
                   className="relative w-full h-80 sm:h-96 rounded-3xl cursor-pointer transition-transform duration-700 shadow-xl"
                   style={{
                     transformStyle: 'preserve-3d',
                     transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)'
                   }}
                   onClick={() => setIsFlipped(!isFlipped)}
                 >
                   
                   {/* Front (Question) */}
                   <div 
                     className="absolute inset-0 bg-gradient-to-br from-pink-50 to-white border-2 border-pink-200 rounded-3xl flex flex-col items-center justify-center p-8 text-center shadow-inner"
                     style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden' }}
                   >
                      <span className="absolute top-6 left-6 text-pink-400 font-bold tracking-widest text-sm uppercase">Question</span>
                      <h3 className="text-2xl sm:text-3xl font-extrabold text-foreground leading-relaxed px-4">
                        {activeCard?.question}
                      </h3>
                      <span className="absolute bottom-6 text-muted-foreground/50 text-sm flex items-center font-semibold">
                        <RotateCcw className="w-4 h-4 mr-2" /> Click to flip
                      </span>
                   </div>

                   {/* Back (Answer) */}
                   <div 
                     className="absolute inset-0 bg-gradient-to-br from-indigo-50 to-white border-2 border-indigo-200 rounded-3xl flex flex-col items-center justify-center p-8 text-center shadow-inner"
                     style={{ 
                       backfaceVisibility: 'hidden', 
                       WebkitBackfaceVisibility: 'hidden',
                       transform: 'rotateY(180deg)' 
                     }}
                   >
                      <span className="absolute top-6 left-6 text-indigo-400 font-bold tracking-widest text-sm uppercase">Answer</span>
                      <p className="text-xl sm:text-2xl text-foreground font-semibold leading-relaxed px-4 overflow-y-auto max-h-[250px]">
                        {activeCard?.answer}
                      </p>
                   </div>
                 </div>
               </div>

               {/* Controls */}
               <div className="flex items-center gap-6 mt-4">
                  <button 
                    onClick={handlePrev}
                    disabled={currentIndex === 0}
                    className="p-4 rounded-full bg-muted text-foreground hover:bg-pink-100 hover:text-pink-600 transition-colors disabled:opacity-30 disabled:cursor-not-allowed shadow-sm border"
                  >
                    <ChevronLeft className="w-8 h-8" />
                  </button>
                  <div className="text-xl font-bold text-muted-foreground w-24 text-center">
                    {currentIndex + 1} / {cards.length}
                  </div>
                  <button 
                    onClick={handleNext}
                    disabled={currentIndex === cards.length - 1}
                    className="p-4 rounded-full bg-muted text-foreground hover:bg-pink-100 hover:text-pink-600 transition-colors disabled:opacity-30 disabled:cursor-not-allowed shadow-sm border"
                  >
                    <ChevronRight className="w-8 h-8" />
                  </button>
               </div>
             </div>
          </div>
        ) : (
          <>
            <div className="relative w-full max-w-md mb-8">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <Search className="w-5 h-5 text-muted-foreground" />
              </div>
              <input
                type="text"
                placeholder="Search your notes to generate cards..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-11 pr-4 py-3 bg-white/60 backdrop-blur-2xl border border-white/50 rounded-2xl focus:outline-none focus:ring-2 focus:ring-pink-500 shadow-sm text-foreground placeholder:text-muted-foreground"
              />
            </div>

            {error && (
              <div className="bg-red-50 text-red-600 p-4 rounded-xl mb-6 border border-red-200">
                {error}
              </div>
            )}

            {(!isInitialized || isLoading) && notes.length === 0 ? (
              <div className="bg-white/60 backdrop-blur-2xl border border-white/50 rounded-3xl p-8 md:p-16 text-center flex flex-col items-center">
                <Loader2 className="w-12 h-12 text-pink-500 animate-spin mb-4" />
                <p className="text-muted-foreground font-semibold">Loading your notes...</p>
              </div>
            ) : notes.length === 0 ? (
              <div className="bg-white/60 backdrop-blur-2xl border border-white/50 rounded-3xl p-8 md:p-16 text-center">
                <Layers className="w-16 h-16 text-muted-foreground/30 mx-auto mb-6" />
                <h3 className="text-2xl font-bold text-foreground mb-4">No notes available</h3>
                <p className="text-muted-foreground mb-8">Upload some study materials first to generate flashcards.</p>
                <button 
                  onClick={() => navigate('/upload')}
                  className="bg-pink-500 hover:bg-pink-600 text-white font-semibold py-3 px-8 rounded-2xl shadow-md"
                >
                  Upload Notes
                </button>
              </div>
            ) : filteredNotes.length === 0 ? (
              <div className="bg-white/60 backdrop-blur-2xl border border-white/50 rounded-3xl p-8 md:p-12 text-center">
                <p className="text-muted-foreground mb-4 font-semibold">No notes match "{searchQuery}".</p>
                <button
                  onClick={() => setSearchQuery('')}
                  className="px-5 py-2.5 bg-pink-50 text-pink-600 font-semibold rounded-xl hover:bg-pink-100 transition-colors"
                >
                  Clear Search
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredNotes.map(note => (
                  <div 
                    key={note.id}
                    className="bg-white/60 backdrop-blur-2xl border border-white/50 rounded-3xl p-6 hover:shadow-2xl hover:border-primary/50 hover:-translate-y-2 transition-all duration-300 flex flex-col h-full group"
                  >
                    <div className="flex items-center text-pink-600 bg-pink-100 px-3 py-1 rounded-full w-fit mb-4">
                      <Calendar className="w-4 h-4 mr-2" />
                      <span className="text-sm font-semibold">{format(new Date(note.createdAt), 'MMM d, yyyy')}</span>
                    </div>
                    
                    <h3 className="text-xl font-bold text-foreground mb-3 line-clamp-2" title={note.title}>
                      {note.title}
                    </h3>
                    
                    <p className="text-muted-foreground line-clamp-3 mb-6 flex-1 text-sm leading-relaxed">
                      {note.preview}
                    </p>
                    
                    <button 
                      onClick={() => handleGenerateCards(note.id)}
                      disabled={isGenerating && selectedNote === note.id}
                      className="w-full bg-pink-50 hover:bg-pink-500 text-pink-600 hover:text-white font-semibold py-3 rounded-xl transition-colors mt-auto flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed group-hover:bg-pink-500 group-hover:text-white"
                    >
                      {isGenerating && selectedNote === note.id ? (
                        <>
                          <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                          Building Deck...
                        </>
                      ) : (
                        'GENERATE DECK'
                      )}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
      
    </div>
  );
}
