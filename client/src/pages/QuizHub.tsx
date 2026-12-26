import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, BrainCircuit, PlayCircle, FileText, Calendar, Loader2 } from 'lucide-react';
import { useNotesStore } from '../store/useNotesStore';
import { format } from 'date-fns';

export default function QuizHub() {
  const navigate = useNavigate();
  const { notes, loadNotes, isInitialized, isLoading } = useNotesStore();

  useEffect(() => {
    if (!isInitialized) loadNotes();
  }, [isInitialized, loadNotes]);

  return (
    <div className="min-h-screen bg-purple-50 p-4 md:p-6 pb-24 md:pb-6  animate-fade-in">
      {/* Animated Mesh Background */}
      <div className="fixed top-0 -left-4 w-96 h-96 bg-purple-400/40 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob pointer-events-none z-0"></div>
      <div className="fixed top-0 -right-4 w-96 h-96 bg-fuchsia-400/40 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob animation-delay-2000 pointer-events-none z-0"></div>
      <div className="fixed -bottom-8 left-40 w-96 h-96 bg-pink-400/40 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob animation-delay-4000 pointer-events-none z-0"></div>
      
      <div className="relative max-w-5xl mx-auto pt-4 z-10">
        
        <div className="flex mb-8">
          <button 
            onClick={() => navigate('/dashboard')}
            className="flex items-center text-purple-700 hover:text-purple-900 transition-colors bg-white px-4 py-2 rounded-full shadow-sm font-bold border border-purple-200"
          >
            <ArrowLeft className="w-5 h-5 mr-2" />
            Back to Dashboard
          </button>
        </div>

        <div className="text-center mb-12">
          <div className="w-24 h-24 bg-purple-600 rounded-3xl flex items-center justify-center text-white mx-auto mb-6 shadow-xl shadow-purple-500/30">
            <BrainCircuit className="w-12 h-12" />
          </div>
          <h1 className="text-3xl md:text-5xl font-extrabold text-purple-900 mb-4 tracking-tight">Quiz Maker</h1>
          <p className="text-purple-700/80 text-xl font-semibold max-w-2xl mx-auto">
            Ready to test your knowledge? Select one of your documents below and Lexi AI will instantly craft a custom challenge for you!
          </p>
        </div>

        {(!isInitialized || isLoading) && notes.length === 0 ? (
          <div className="bg-white border-2 border-purple-200 rounded-3xl p-8 md:p-16 text-center shadow-lg flex flex-col items-center">
            <Loader2 className="w-12 h-12 text-purple-600 animate-spin mb-4" />
            <p className="text-purple-700 font-semibold">Loading your notes...</p>
          </div>
        ) : notes.length === 0 ? (
          <div className="bg-white border-2 border-purple-200 rounded-3xl p-8 md:p-16 text-center shadow-lg">
            <FileText className="w-16 h-16 text-purple-200 mx-auto mb-6" />
            <h3 className="text-2xl font-bold text-purple-900 mb-4">No notes found!</h3>
            <p className="text-purple-600 mb-8 font-semibold">Upload some study materials first to generate quizzes.</p>
            <button 
              onClick={() => navigate('/upload')}
              className="bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 px-8 rounded-2xl shadow-xl hover:scale-105 transition-transform inline-flex items-center"
            >
              Upload Notes
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {notes.map(note => (
              <div 
                key={note.id}
                className="bg-white border-2 border-purple-100 rounded-3xl p-6 hover:shadow-2xl hover:border-primary/50 hover:-translate-y-2 transition-all group flex flex-col h-full shadow-md relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/10 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none" />
                
                <div className="flex justify-between items-start mb-4 relative z-10">
                  <div className="flex items-center text-purple-800 bg-purple-100 px-3 py-1.5 rounded-full">
                    <Calendar className="w-4 h-4 mr-2" />
                    <span className="text-sm font-bold">{format(new Date(note.createdAt), 'MMM d, yyyy')}</span>
                  </div>
                </div>
                
                <h3 className="text-2xl font-extrabold text-slate-800 mb-3 line-clamp-2 relative z-10" title={note.title}>
                  {note.title}
                </h3>
                
                <p className="text-slate-500 line-clamp-3 mb-6 flex-1 text-sm font-semibold relative z-10">
                  {note.preview}
                </p>
                
                <button 
                  onClick={() => navigate(`/quiz/${note.id}`)}
                  className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-4 rounded-xl transition-colors mt-auto flex items-center justify-center shadow-lg shadow-purple-600/20 relative z-10 group-hover:shadow-purple-600/40"
                >
                  <PlayCircle className="w-5 h-5 mr-2" /> GENERATE QUIZ
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
