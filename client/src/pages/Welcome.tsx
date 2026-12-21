import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, BookOpen } from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';

export default function Welcome() {
  const navigate = useNavigate();
  const token = useAuthStore((s) => s.token);

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 animate-fade-in ">
      <div className="max-w-md w-full bg-white rounded-3xl shadow-xl p-10 flex flex-col items-center text-center border border-border">
        <div className="w-20 h-20 bg-primary/10 text-primary rounded-full flex items-center justify-center mb-6">
          <BookOpen className="w-10 h-10" />
        </div>

        <h1 className="text-3xl font-bold text-foreground mb-4">
          Welcome to LexiBuddy
        </h1>

        <p className="text-muted-foreground mb-10 text-lg leading-relaxed">
          An adaptive reading environment designed to make studying accessible, clear, and distraction-free.
        </p>

        <button
          onClick={() => navigate(token ? '/dashboard' : '/auth')}
          className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold py-4 px-6 rounded-2xl flex items-center justify-center gap-3 transition-transform hover:scale-105 active:scale-95 shadow-md"
        >
          <span>GET STARTED</span>
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
