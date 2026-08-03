import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen } from 'lucide-react';

export default function Splash() {
  const navigate = useNavigate();

  useEffect(() => {
    // Simulate loading for 2 seconds then navigate to Welcome
    const timer = setTimeout(() => {
      navigate('/welcome');
    }, 2500);
    return () => clearTimeout(timer);
  }, [navigate]);

  return (
    <div className="min-h-screen bg-primary flex flex-col items-center justify-center text-primary-foreground animate-fade-in">
      <div className="relative flex flex-col items-center">
        <div className="p-6 bg-white/10 rounded-3xl backdrop-blur-sm mb-6 animate-pulse">
          <BookOpen className="w-20 h-20 text-white" strokeWidth={1.5} />
        </div>
        <h1 className="text-5xl font-bold tracking-tight mb-2 font-['OpenDyslexic',sans-serif]">LexiLens</h1>
        <p className="text-primary-foreground/80 text-lg font-medium tracking-wide">
          Your Adaptive Learning OS
        </p>
        
        <div className="mt-12 w-48 h-1.5 bg-primary-foreground/20 rounded-full overflow-hidden">
          <div className="h-full bg-white w-full origin-left animate-[scale-x_2s_ease-in-out]" />
        </div>
      </div>
    </div>
  );
}
