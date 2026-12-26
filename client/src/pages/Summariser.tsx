import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Search, FileText, Calendar, Loader2, BookOpen } from 'lucide-react';
import { useNotesStore } from '../store/useNotesStore';
import { apiFetch, readJsonSafe } from '../lib/api';
import { format } from 'date-fns';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

export default function Summariser() {
  const navigate = useNavigate();
  const { notes, loadNotes, isInitialized, isLoading, saveSummary } = useNotesStore();
  const [searchQuery, setSearchQuery] = useState('');
  
  const [selectedNote, setSelectedNote] = useState<string | null>(null);
  const [isSummarizing, setIsSummarizing] = useState(false);
  const [summary, setSummary] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isInitialized) {
      loadNotes();
    }
  }, [isInitialized, loadNotes]);

  const filteredNotes = notes.filter(note => 
    note.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleGenerateSummary = async (noteId: string) => {
    setSelectedNote(noteId);
    setSummary(null);
    setError(null);
    setIsSummarizing(true);
    
    const note = notes.find(n => n.id === noteId);
    if (!note) {
      setError("Note not found.");
      setIsSummarizing(false);
      return;
    }

    try {
      const response = await apiFetch('/api/rag/summarize', {
        method: 'POST',
        body: JSON.stringify({ content: note.content })
      });

      const data = await readJsonSafe(response);

      if (!response.ok) {
        throw new Error(data.error || 'Failed to generate summary');
      }

      setSummary(data.summary);
      saveSummary(noteId, data.summary).catch(() =>
        setError('Summary generated, but failed to save it to MySQL.')
      );
    } catch (err: any) {
      setError(err.message || 'An unexpected error occurred while generating the summary.');
    } finally {
      setIsSummarizing(false);
    }
  };

  const handleReadInLexiMode = () => {
    if (!summary || !selectedNote) return;
    const originalTitle = notes.find(n => n.id === selectedNote)?.title || 'Document';
    
    // Pass as transient state so it doesn't get saved permanently in the DB
    navigate('/leximode/summary-view', {
      state: {
        transientNote: {
          id: 'summary-view',
          title: `Summary: ${originalTitle}`,
          content: summary,
          createdAt: Date.now(),
          preview: summary.substring(0, 100)
        }
      }
    });
  };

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
          <h1 className="text-4xl font-bold text-foreground mb-2">Summariser</h1>
          <p className="text-muted-foreground text-lg">
            Instantly generate structured summaries from any of your uploaded documents.
          </p>
        </div>

        {summary ? (
          <div className="bg-white/60 backdrop-blur-2xl border border-white/50 rounded-3xl p-8 shadow-sm flex-1 flex flex-col h-full animate-fade-in">
             <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-8 pb-6 border-b gap-4">
                <h2 className="text-3xl font-bold text-primary flex items-center">
                  <FileText className="w-8 h-8 mr-3" />
                  AI Summary
                </h2>
                <div className="flex flex-wrap gap-4">
                  <button 
                    onClick={handleReadInLexiMode}
                    className="flex items-center bg-primary hover:bg-primary/90 text-primary-foreground px-5 py-2.5 rounded-xl transition-colors font-bold shadow-sm"
                  >
                    <BookOpen className="w-5 h-5 mr-2" />
                    Read in LexiMode
                  </button>
                  <button 
                    onClick={() => setSummary(null)}
                    className="bg-muted hover:bg-muted/80 text-foreground px-5 py-2.5 rounded-xl transition-colors font-semibold"
                  >
                    Close Summary
                  </button>
                </div>
             </div>
             
             <div className="max-w-4xl overflow-y-auto pr-4 pb-12 w-full mx-auto">
               <div className="prose prose-lg prose-slate max-w-none text-foreground/90">
                 <ReactMarkdown 
                   remarkPlugins={[remarkMath]}
                   rehypePlugins={[rehypeKatex]}
                 >
                   {summary}
                 </ReactMarkdown>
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
                placeholder="Search your notes to summarize..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-11 pr-4 py-3 bg-white/60 backdrop-blur-2xl border border-white/50 rounded-2xl focus:outline-none focus:ring-2 focus:ring-primary shadow-sm text-foreground placeholder:text-muted-foreground"
              />
            </div>

            {error && (
              <div className="bg-red-50 text-red-600 p-4 rounded-xl mb-6 border border-red-200">
                {error}
              </div>
            )}

            {(!isInitialized || isLoading) && notes.length === 0 ? (
              <div className="bg-white/60 backdrop-blur-2xl border border-white/50 rounded-3xl p-8 md:p-16 text-center flex flex-col items-center">
                <Loader2 className="w-12 h-12 text-primary animate-spin mb-4" />
                <p className="text-muted-foreground font-semibold">Loading your notes...</p>
              </div>
            ) : notes.length === 0 ? (
              <div className="bg-white/60 backdrop-blur-2xl border border-white/50 rounded-3xl p-8 md:p-16 text-center">
                <FileText className="w-16 h-16 text-muted-foreground/30 mx-auto mb-6" />
                <h3 className="text-2xl font-bold text-foreground mb-4">No notes available</h3>
                <p className="text-muted-foreground mb-8">Upload some study materials first to generate summaries.</p>
                <button 
                  onClick={() => navigate('/upload')}
                  className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold py-3 px-8 rounded-2xl shadow-md"
                >
                  Upload Notes
                </button>
              </div>
            ) : filteredNotes.length === 0 ? (
              <div className="bg-white/60 backdrop-blur-2xl border border-white/50 rounded-3xl p-8 md:p-12 text-center">
                <p className="text-muted-foreground mb-4 font-semibold">No notes match "{searchQuery}".</p>
                <button
                  onClick={() => setSearchQuery('')}
                  className="px-5 py-2.5 bg-primary/10 text-primary font-semibold rounded-xl hover:bg-primary/20 transition-colors"
                >
                  Clear Search
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredNotes.map(note => (
                  <div 
                    key={note.id}
                    className="bg-white/60 backdrop-blur-2xl border border-white/50 rounded-3xl p-6 hover:shadow-2xl hover:border-primary/50 hover:-translate-y-2 transition-all duration-300 flex flex-col h-full"
                  >
                    <div className="flex items-center text-primary/80 bg-primary/10 px-3 py-1 rounded-full w-fit mb-4">
                      <Calendar className="w-4 h-4 mr-2" />
                      <span className="text-sm font-semibold">{format(new Date(note.createdAt), 'MMM d, yyyy')}</span>
                    </div>
                    
                    <h3 className="text-xl font-bold text-foreground mb-3 line-clamp-2" title={note.title}>
                      {note.title}
                    </h3>
                    
                    <p className="text-muted-foreground line-clamp-3 mb-6 flex-1 text-sm leading-relaxed">
                      {note.preview}
                    </p>
                    
                    <div className="mt-auto space-y-2">
                      {note.summary && (
                        <button
                          onClick={() => {
                            setSelectedNote(note.id);
                            setSummary(note.summary || null);
                          }}
                          className="w-full bg-emerald-50 hover:bg-emerald-500 text-emerald-700 hover:text-white font-semibold py-2.5 rounded-xl transition-colors text-sm"
                        >
                          VIEW SAVED SUMMARY
                        </button>
                      )}
                      <button 
                        onClick={() => handleGenerateSummary(note.id)}
                        disabled={isSummarizing && selectedNote === note.id}
                        className="w-full bg-orange-500/10 hover:bg-orange-500 text-orange-600 hover:text-white font-semibold py-3 rounded-xl transition-colors flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {isSummarizing && selectedNote === note.id ? (
                          <>
                            <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                            Summarizing...
                          </>
                        ) : note.summary ? (
                          'REGENERATE SUMMARY'
                        ) : (
                          'GENERATE SUMMARY'
                        )}
                      </button>
                    </div>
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
