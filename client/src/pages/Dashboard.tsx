import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, Library, MessageSquare, FileText, HelpCircle, Layers, BookOpenCheck, Lock } from 'lucide-react';
import { cn } from '../lib/utils';

export default function Dashboard() {
  const navigate = useNavigate();
  // Using a hardcoded user for Phase 1 as requested (ignore auth)
  const username = "Scholar";
  
  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 18) return 'Good Afternoon';
    return 'Good Evening';
  };

  const modules = [
    { id: 'upload', title: 'Upload Notes', icon: Upload, path: '/upload', color: 'bg-blue-500', enabled: true },
    { id: 'notes', title: 'My Notes', icon: Library, path: '/notes', color: 'bg-indigo-500', enabled: true },
    { id: 'rag', title: 'RAG Chatbot', icon: MessageSquare, path: '/chathub', color: 'bg-emerald-500', enabled: true },
    { id: 'summariser', title: 'Summariser', icon: FileText, path: '/summariser', color: 'bg-orange-500', enabled: true },
    { id: 'quiz', title: 'Quiz Maker', icon: HelpCircle, path: '/quizhub', color: 'bg-purple-500', enabled: true },
    { id: 'flashcards', title: 'Flashcards', icon: Layers, path: '/flashcards', color: 'bg-pink-500', enabled: true },
    { id: 'revision', title: 'Revision', icon: BookOpenCheck, path: '/revision', color: 'bg-cyan-500', enabled: true },
  ];

  return (
    <div className="min-h-screen bg-background p-6 font-['OpenDyslexic',sans-serif] animate-fade-in">
      <div className="max-w-4xl mx-auto">
        
        <header className="mb-10 pt-6">
          <h1 className="text-4xl font-bold text-foreground opacity-90">
            {getGreeting()},
          </h1>
          <h2 className="text-5xl font-extrabold text-primary mt-2">
            {username}
          </h2>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {modules.map((mod) => (
            <button
              key={mod.id}
              onClick={() => mod.enabled && navigate(mod.path)}
              disabled={!mod.enabled}
              className={cn(
                "relative group flex items-center p-6 rounded-3xl transition-all duration-300 text-left overflow-hidden border",
                mod.enabled 
                  ? "bg-white border-border shadow-sm hover:shadow-md hover:border-primary/30 active:scale-[0.98] cursor-pointer" 
                  : "bg-muted/50 border-transparent opacity-70 cursor-not-allowed"
              )}
            >
              <div className={cn("w-14 h-14 rounded-2xl flex items-center justify-center text-white mr-5 shadow-sm", mod.color, !mod.enabled && "opacity-50 grayscale")}>
                <mod.icon className="w-7 h-7" />
              </div>
              
              <div className="flex-1">
                <h3 className={cn("text-xl font-bold", mod.enabled ? "text-foreground" : "text-muted-foreground")}>
                  {mod.title}
                </h3>
              </div>

              {!mod.enabled && (
                <div className="absolute right-6 flex items-center justify-center text-muted-foreground/50">
                  <Lock className="w-6 h-6" />
                </div>
              )}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
