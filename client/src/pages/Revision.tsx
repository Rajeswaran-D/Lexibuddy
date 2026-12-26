import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Search, BookOpenCheck, Calendar, Loader2, Send, CheckCircle } from 'lucide-react';
import { useNotesStore } from '../store/useNotesStore';
import { apiFetch, readJsonSafe } from '../lib/api';
import { format } from 'date-fns';
import { cn } from '../lib/utils';

export default function Revision() {
  const navigate = useNavigate();
  const { notes, loadNotes, isInitialized, isLoading } = useNotesStore();
  const [searchQuery, setSearchQuery] = useState('');
  
  const [selectedNote, setSelectedNote] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isGrading, setIsGrading] = useState(false);
  
  const [questions, setQuestions] = useState<string[]>([]);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [grades, setGrades] = useState<{score: number, feedback: string}[] | null>(null);
  
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isInitialized) loadNotes();
  }, [isInitialized, loadNotes]);

  const filteredNotes = notes.filter(note => 
    note.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleStartRevision = async (noteId: string) => {
    setSelectedNote(noteId);
    setQuestions([]);
    setAnswers({});
    setGrades(null);
    setError(null);
    setIsGenerating(true);
    
    const note = notes.find(n => n.id === noteId);
    if (!note) {
      setError('Note not found. Please refresh your library and try again.');
      setIsGenerating(false);
      return;
    }

    try {
      const response = await apiFetch('/api/rag/revision/generate', {
        method: 'POST',
        body: JSON.stringify({ content: note.content })
      });

      const data = await readJsonSafe(response);
      if (!response.ok) throw new Error(data.error || 'Failed to generate questions');
      if (!Array.isArray(data.questions) || data.questions.length === 0) {
        throw new Error('AI returned revision questions in an unexpected format.');
      }

      setQuestions(data.questions);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSubmitAnswers = async () => {
    const note = notes.find(n => n.id === selectedNote);
    if (!note) {
      setError('Note not found. Please reopen this revision session.');
      setIsGrading(false);
      return;
    }

    setIsGrading(true);
    setError(null);

    const qaPairs = questions.map((q, i) => ({
      question: q,
      answer: answers[i] || "No answer provided."
    }));

    try {
      const response = await apiFetch('/api/rag/revision/grade', {
        method: 'POST',
        body: JSON.stringify({ content: note.content, qaPairs })
      });

      const data = await readJsonSafe(response);
      if (!response.ok) throw new Error(data.error || 'Failed to grade answers');
      if (!Array.isArray(data.grades)) {
        throw new Error('AI returned grades in an unexpected format.');
      }

      setGrades(data.grades);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsGrading(false);
    }
  };

  const totalScore = grades ? grades.reduce((acc, g) => acc + g.score, 0) : 0;
  const maxScore = questions.length * 10;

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
          <h1 className="text-4xl font-bold text-foreground mb-2">Revision Hub</h1>
          <p className="text-muted-foreground text-lg">
            Take an AI-graded mock exam to test your deep understanding.
          </p>
        </div>

        {questions.length > 0 ? (
          <div className="bg-white/80 backdrop-blur-xl border border-white/20 rounded-[2rem] p-8 sm:p-10 shadow-2xl shadow-cyan-900/5 w-full animate-fade-in relative overflow-hidden">
             
             {/* Decorative background element */}
             <div className="absolute top-0 right-0 -mr-20 -mt-20 w-64 h-64 bg-cyan-400/10 rounded-full blur-3xl pointer-events-none"></div>

             <div className="flex justify-between items-center mb-10 border-b border-border/50 pb-6 relative z-10">
                <h2 className="text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-cyan-600 to-blue-500 flex items-center">
                  <BookOpenCheck className="w-8 h-8 mr-3 text-cyan-500" />
                  Mock Exam
                </h2>
                <button 
                  onClick={() => setQuestions([])}
                  className="bg-muted/50 hover:bg-muted text-foreground px-5 py-2.5 rounded-xl transition-colors font-bold text-sm shadow-sm"
                >
                  End Exam
                </button>
             </div>

             {grades && (
               <div className="bg-gradient-to-br from-cyan-50 to-blue-50 border border-cyan-100 rounded-3xl p-8 mb-10 flex items-center justify-between shadow-sm relative z-10">
                 <div>
                   <h3 className="text-2xl font-black text-cyan-900 mb-2">Exam Results</h3>
                   <p className="text-cyan-700/80 font-semibold text-lg">Your AI Professor has graded your answers.</p>
                 </div>
                 <div className="bg-white rounded-2xl px-8 py-5 shadow-md border border-cyan-50 flex flex-col items-center transform hover:scale-105 transition-transform">
                   <span className="text-xs text-muted-foreground font-black uppercase tracking-widest mb-1">Total Score</span>
                   <span className="text-4xl font-black text-cyan-600">{totalScore} <span className="text-2xl text-muted-foreground/30">/ {maxScore}</span></span>
                 </div>
               </div>
             )}
             
             <div className="space-y-10 relative z-10">
               {questions.map((q, idx) => (
                 <div key={idx} className="bg-white rounded-3xl p-8 border border-border shadow-sm hover:shadow-md transition-shadow">
                   <h3 className="text-xl font-bold text-foreground mb-6 leading-relaxed">
                     <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-cyan-100 text-cyan-700 mr-3 text-sm">
                       {idx + 1}
                     </span> 
                     {q}
                   </h3>
                   
                   <textarea
                     value={answers[idx] || ''}
                     onChange={(e) => setAnswers({...answers, [idx]: e.target.value})}
                     disabled={!!grades || isGrading}
                     placeholder="Type your detailed answer here..."
                     className="w-full h-36 p-5 bg-muted/20 border border-border rounded-2xl focus:outline-none focus:ring-2 focus:ring-cyan-500/50 shadow-inner resize-none disabled:bg-muted/50 disabled:cursor-not-allowed text-foreground text-lg leading-relaxed transition-all"
                   />

                   {grades && grades[idx] && (
                     <div className="mt-6 bg-gradient-to-r from-cyan-50/50 to-transparent border border-cyan-100 rounded-2xl p-5 animate-fade-in flex flex-col sm:flex-row gap-5 items-start">
                       <div className="flex flex-col items-center justify-center bg-white shadow-sm border border-cyan-50 rounded-xl p-4 min-w-[90px]">
                         <span className="text-[10px] font-black text-cyan-400 uppercase tracking-widest mb-1">Score</span>
                         <span className={cn("text-2xl font-black", grades[idx].score >= 8 ? "text-emerald-500" : grades[idx].score >= 5 ? "text-orange-500" : "text-red-500")}>
                           {grades[idx].score}<span className="text-sm text-muted-foreground/40">/10</span>
                         </span>
                       </div>
                       <div className="flex-1 pt-1">
                         <h4 className="text-sm font-black text-cyan-800 flex items-center mb-2 uppercase tracking-wide">
                           <CheckCircle className="w-5 h-5 mr-2 text-cyan-500" /> AI Feedback
                         </h4>
                         <p className="text-cyan-900/80 text-base leading-relaxed font-medium">
                           {grades[idx].feedback}
                         </p>
                       </div>
                     </div>
                   )}
                 </div>
               ))}
             </div>

             {!grades && (
               <div className="mt-8 flex justify-end">
                 <button 
                   onClick={handleSubmitAnswers}
                   disabled={isGrading}
                   className="bg-cyan-500 hover:bg-cyan-600 text-white font-bold py-4 px-8 rounded-2xl shadow-md transition-colors flex items-center disabled:opacity-50 disabled:cursor-not-allowed"
                 >
                   {isGrading ? (
                     <>
                       <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                       Grading Exam...
                     </>
                   ) : (
                     <>
                       <Send className="w-5 h-5 mr-2" />
                       Submit Answers
                     </>
                   )}
                 </button>
               </div>
             )}
          </div>
        ) : (
          <>
            <div className="relative w-full max-w-md mb-8">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <Search className="w-5 h-5 text-muted-foreground" />
              </div>
              <input
                type="text"
                placeholder="Search your notes to revise..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-11 pr-4 py-3 bg-white/60 backdrop-blur-2xl border border-white/50 rounded-2xl focus:outline-none focus:ring-2 focus:ring-cyan-500 shadow-sm text-foreground placeholder:text-muted-foreground"
              />
            </div>

            {error && (
              <div className="bg-red-50 text-red-600 p-4 rounded-xl mb-6 border border-red-200">
                {error}
              </div>
            )}

            {(!isInitialized || isLoading) && notes.length === 0 ? (
              <div className="bg-white/60 backdrop-blur-2xl border border-white/50 rounded-3xl p-8 md:p-16 text-center flex flex-col items-center">
                <Loader2 className="w-12 h-12 text-cyan-500 animate-spin mb-4" />
                <p className="text-muted-foreground font-semibold">Loading your notes...</p>
              </div>
            ) : notes.length === 0 ? (
              <div className="bg-white/60 backdrop-blur-2xl border border-white/50 rounded-3xl p-8 md:p-16 text-center">
                <BookOpenCheck className="w-16 h-16 text-muted-foreground/30 mx-auto mb-6" />
                <h3 className="text-2xl font-bold text-foreground mb-4">No notes available</h3>
                <p className="text-muted-foreground mb-8">Upload some study materials first to start revising.</p>
                <button 
                  onClick={() => navigate('/upload')}
                  className="bg-cyan-500 hover:bg-cyan-600 text-white font-semibold py-3 px-8 rounded-2xl shadow-md"
                >
                  Upload Notes
                </button>
              </div>
            ) : filteredNotes.length === 0 ? (
              <div className="bg-white/60 backdrop-blur-2xl border border-white/50 rounded-3xl p-8 md:p-12 text-center">
                <p className="text-muted-foreground mb-4 font-semibold">No notes match "{searchQuery}".</p>
                <button
                  onClick={() => setSearchQuery('')}
                  className="px-5 py-2.5 bg-cyan-50 text-cyan-600 font-semibold rounded-xl hover:bg-cyan-100 transition-colors"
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
                    <div className="flex items-center text-cyan-600 bg-cyan-100 px-3 py-1 rounded-full w-fit mb-4">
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
                      onClick={() => handleStartRevision(note.id)}
                      disabled={isGenerating && selectedNote === note.id}
                      className="w-full bg-cyan-50 hover:bg-cyan-500 text-cyan-600 hover:text-white font-semibold py-3 rounded-xl transition-colors mt-auto flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed group-hover:bg-cyan-500 group-hover:text-white"
                    >
                      {isGenerating && selectedNote === note.id ? (
                        <>
                          <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                          Creating Exam...
                        </>
                      ) : (
                        'START REVISION'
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
