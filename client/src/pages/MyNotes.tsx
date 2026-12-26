import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Search, Trash2, FileText, Calendar, Loader2 } from 'lucide-react';
import { useNotesStore } from '../store/useNotesStore';
import { format } from 'date-fns';

export default function MyNotes() {
  const navigate = useNavigate();
  const { notes, loadNotes, isInitialized, isLoading, deleteNote } = useNotesStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleDelete = async (id: string, title: string) => {
    if (!window.confirm(`Delete "${title}"? This will also remove its saved chat, flashcards, and quiz history.`)) {
      return;
    }
    setDeleteError(null);
    try {
      await deleteNote(id);
    } catch (err: any) {
      setDeleteError(err.message || 'Failed to delete note.');
    }
  };

  useEffect(() => {
    if (!isInitialized) {
      loadNotes();
    }
  }, [isInitialized, loadNotes]);

  const filteredNotes = notes.filter(note => 
    note.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-slate-50 relative overflow-hidden p-4 md:p-6 pb-24 md:pb-6  animate-fade-in">
      {/* Animated Mesh Background */}
      <div className="fixed top-0 -left-4 w-96 h-96 bg-indigo-400/40 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob pointer-events-none z-0"></div>
      <div className="fixed top-0 -right-4 w-96 h-96 bg-violet-400/40 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob animation-delay-2000 pointer-events-none z-0"></div>
      <div className="fixed -bottom-8 left-40 w-96 h-96 bg-fuchsia-400/40 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob animation-delay-4000 pointer-events-none z-0"></div>
      
      <div className="relative max-w-5xl mx-auto pt-4 z-10">
        
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-8 gap-4">
          <button 
            onClick={() => navigate('/dashboard')}
            className="flex items-center text-muted-foreground hover:text-foreground transition-colors w-fit"
          >
            <ArrowLeft className="w-5 h-5 mr-2" />
            Back to Dashboard
          </button>
          
          <div className="relative flex-1 max-w-md">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
              <Search className="w-5 h-5 text-muted-foreground" />
            </div>
            <input
              type="text"
              placeholder="Search your notes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-11 pr-4 py-3 bg-white/60 backdrop-blur-2xl border border-white/50 rounded-2xl focus:outline-none focus:ring-2 focus:ring-primary shadow-sm text-foreground placeholder:text-muted-foreground"
            />
          </div>
        </div>

        <h1 className="text-4xl font-bold text-foreground mb-2">My Notes</h1>
        <p className="text-muted-foreground mb-10 text-lg">
          {notes.length} {notes.length === 1 ? 'document' : 'documents'} available for reading.
        </p>

        {deleteError && (
          <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-6">
            {deleteError}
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
            <h3 className="text-2xl font-bold text-foreground mb-4">No notes yet</h3>
            <p className="text-muted-foreground mb-8">Upload some study materials to get started.</p>
            <button 
              onClick={() => navigate('/upload')}
              className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold py-3 px-8 rounded-2xl shadow-md inline-flex items-center"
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
                className="bg-white/60 backdrop-blur-2xl border border-white/50 rounded-3xl p-6 hover:shadow-2xl hover:border-primary/50 hover:-translate-y-2 transition-all duration-300 group flex flex-col h-full"
              >
                <div className="flex justify-between items-start mb-4">
                  <div className="flex items-center text-primary/80 bg-primary/10 px-3 py-1 rounded-full">
                    <Calendar className="w-4 h-4 mr-2" />
                    <span className="text-sm font-semibold">{format(new Date(note.createdAt), 'MMM d, yyyy')}</span>
                  </div>
                  <button 
                    onClick={() => handleDelete(note.id, note.title)}
                    className="text-muted-foreground hover:text-red-500 transition-colors p-2 rounded-full hover:bg-red-50"
                    title="Delete Note"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
                
                <h3 className="text-2xl font-bold text-foreground mb-3 line-clamp-2" title={note.title}>
                  {note.title}
                </h3>
                
                <p className="text-muted-foreground line-clamp-3 mb-6 flex-1 text-sm leading-relaxed">
                  {note.preview}
                </p>
                
                <button 
                  onClick={() => navigate(`/leximode/${note.id}`)}
                  className="w-full bg-primary/10 hover:bg-primary text-primary hover:text-primary-foreground font-semibold py-3 rounded-xl transition-colors mt-auto"
                >
                  READ IN LEXIMODE
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
