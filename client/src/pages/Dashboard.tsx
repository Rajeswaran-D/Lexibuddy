import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, Library, MessageCircle, Layers, Lock, Sparkles, Zap, BrainCircuit, GraduationCap, LogOut, X } from 'lucide-react';
import { cn } from '../lib/utils';
import CompanionWidget from '../components/CompanionWidget';
import { useAuthStore } from '../store/useAuthStore';
import { useNotesStore } from '../store/useNotesStore';

export default function Dashboard() {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const { isInitialized, loadNotes, legacyMigrationCount, clearLegacyMigrationNotice } = useNotesStore();
  const username = user?.name || user?.email?.split('@')[0] || 'Scholar';

  useEffect(() => {
    if (!isInitialized) {
      loadNotes();
    }
  }, [isInitialized, loadNotes]);
  
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 18) return 'Good Afternoon';
    return 'Good Evening';
  };

  const modules = [
    { id: 'upload', title: 'Add Materials', description: 'Upload your PDFs and documents', icon: Upload, path: '/upload', color: 'bg-gradient-to-br from-blue-500 to-indigo-500 shadow-blue-500/30', enabled: true },
    { id: 'notes', title: 'My Library', description: 'Access all your saved notes', icon: Library, path: '/notes', color: 'bg-gradient-to-br from-indigo-500 to-purple-500 shadow-indigo-500/30', enabled: true },
    { id: 'rag', title: 'Study Buddy', description: 'Chat with your notes using AI', icon: MessageCircle, path: '/chathub', color: 'bg-gradient-to-br from-emerald-500 to-teal-500 shadow-emerald-500/30', enabled: true },
    { id: 'summariser', title: 'Quick Summary', description: 'Get the gist of long documents', icon: Zap, path: '/summariser', color: 'bg-gradient-to-br from-orange-500 to-amber-500 shadow-orange-500/30', enabled: true },
    { id: 'quiz', title: 'Practice Quizzes', description: 'Test your knowledge', icon: BrainCircuit, path: '/quizhub', color: 'bg-gradient-to-br from-purple-500 to-fuchsia-500 shadow-purple-500/30', enabled: true },
    { id: 'flashcards', title: 'Smart Flashcards', description: 'Memorize key concepts', icon: Layers, path: '/flashcards', color: 'bg-gradient-to-br from-pink-500 to-rose-500 shadow-pink-500/30', enabled: true },
    { id: 'revision', title: 'Review Room', description: 'Brush up before your exams', icon: GraduationCap, path: '/revision', color: 'bg-gradient-to-br from-cyan-500 to-blue-500 shadow-cyan-500/30', enabled: true },
  ];

  return (
    <div className="min-h-screen bg-slate-50 relative overflow-hidden animate-fade-in pb-24 md:pb-6">
      {/* Animated Mesh Background */}
      <div className="absolute top-0 -left-4 w-96 h-96 bg-purple-300 rounded-full mix-blend-multiply filter blur-3xl opacity-50 animate-blob pointer-events-none"></div>
      <div className="absolute top-0 -right-4 w-96 h-96 bg-yellow-300 rounded-full mix-blend-multiply filter blur-3xl opacity-50 animate-blob animation-delay-2000 pointer-events-none"></div>
      <div className="absolute -bottom-8 left-20 w-96 h-96 bg-indigo-300 rounded-full mix-blend-multiply filter blur-3xl opacity-50 animate-blob animation-delay-4000 pointer-events-none"></div>
      
      <div className="relative max-w-5xl mx-auto p-4 md:p-6 z-10">
        
        <header className="mb-8 md:mb-12 pt-4 md:pt-8 flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl md:text-3xl font-medium text-slate-600">
              {getGreeting()},
            </h1>
            <h2 className="text-4xl md:text-5xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-purple-600 mt-1 md:mt-2 flex items-center gap-2 md:gap-3">
              {username} <Sparkles className="w-6 h-6 md:w-8 md:h-8 text-yellow-400" />
            </h2>
            <p className="text-slate-500 mt-3 text-lg">What would you like to learn today?</p>
          </div>
          <button
            onClick={() => {
              logout();
              navigate('/auth', { replace: true });
            }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/80 hover:bg-white text-slate-600 hover:text-red-600 border border-slate-200 shadow-sm text-sm font-semibold transition-colors shrink-0"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </header>

        {legacyMigrationCount > 0 && (
          <div className="mb-6 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl px-5 py-3.5 flex items-center justify-between gap-3 shadow-sm">
            <span className="text-sm font-semibold">
              Migrated {legacyMigrationCount} local {legacyMigrationCount === 1 ? 'note' : 'notes'} from your browser into your MySQL account.
            </span>
            <button
              onClick={clearLegacyMigrationNotice}
              className="p-1 rounded-full hover:bg-emerald-100 transition-colors"
              aria-label="Dismiss notice"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {modules.map((mod) => (
            <button
              key={mod.id}
              onClick={() => mod.enabled && navigate(mod.path)}
              disabled={!mod.enabled}
              className={cn(
                "relative group flex flex-col p-6 rounded-3xl transition-all duration-500 text-left overflow-hidden border",
                mod.enabled 
                  ? "bg-white border-slate-100 hover:border-indigo-100 shadow-xl hover:shadow-2xl hover:-translate-y-2 cursor-pointer" 
                  : "bg-slate-50 border-slate-100 opacity-70 cursor-not-allowed"
              )}
            >
              <div className={cn("w-16 h-16 rounded-2xl flex items-center justify-center mb-6 shadow-lg transition-transform duration-500 group-hover:scale-110 group-hover:rotate-3", mod.enabled ? `${mod.color} text-white` : "bg-slate-200 text-slate-400")}>
                <mod.icon className="w-8 h-8" strokeWidth={2} />
              </div>
              
              <div className="flex-1 z-10">
                <h3 className={cn("text-xl font-bold mb-1", mod.enabled ? "text-slate-800 group-hover:text-indigo-600 transition-colors" : "text-slate-400")}>
                  {mod.title}
                </h3>
                <p className={cn("text-sm leading-relaxed", mod.enabled ? "text-slate-500" : "text-slate-400")}>
                  {mod.description}
                </p>
              </div>

              {!mod.enabled && (
                <div className="absolute top-6 right-6 flex items-center justify-center text-slate-400">
                  <Lock className="w-5 h-5" />
                </div>
              )}
              
              {/* Decorative background element on hover */}
              {mod.enabled && (
                <>
                  <div className="absolute -bottom-10 -right-10 w-40 h-40 bg-gradient-to-tl from-indigo-500/20 to-transparent rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-700 blur-xl" />
                  <mod.icon className="absolute -bottom-4 -right-4 w-32 h-32 text-indigo-500/5 group-hover:text-indigo-500/10 transition-colors duration-500 transform -rotate-12 group-hover:rotate-0" />
                </>
              )}
            </button>
          ))}
        </div>
      </div>
      <CompanionWidget />
    </div>
  );
}
