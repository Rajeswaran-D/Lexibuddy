import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import CompanionWidget from './components/CompanionWidget';
import Splash from './pages/Splash';
import Welcome from './pages/Welcome';
import Auth from './pages/Auth';
import Dashboard from './pages/Dashboard';
import UploadNotes from './pages/UploadNotes';
import MyNotes from './pages/MyNotes';
import LexiMode from './pages/LexiMode';
import QuizMode from './pages/QuizMode';
import QuizHub from './pages/QuizHub';
import ChatHub from './pages/ChatHub';
import Summariser from './pages/Summariser';
import Flashcards from './pages/Flashcards';
import Revision from './pages/Revision';
import { useAuthStore } from './store/useAuthStore';

function RequireAuth({ children }: { children: React.ReactElement }) {
  const { token, checkSession } = useAuthStore();
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let active = true;
    const verify = async () => {
      if (token) {
        await checkSession();
      }
      if (active) setChecked(true);
    };
    verify();
    return () => {
      active = false;
    };
  }, []);

  if (!token) {
    return <Navigate to="/auth" replace />;
  }

  if (!checked) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
      </div>
    );
  }

  return children;
}

function GlobalCompanion() {
  const token = useAuthStore((s) => s.token);
  const { pathname } = useLocation();
  const isPublicRoute = pathname === '/' || pathname === '/welcome' || pathname === '/auth';
  if (!token || isPublicRoute) return null;
  return <CompanionWidget />;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Splash />} />
        <Route path="/welcome" element={<Welcome />} />
        <Route path="/auth" element={<Auth />} />
        <Route path="/dashboard" element={<RequireAuth><Dashboard /></RequireAuth>} />
        <Route path="/upload" element={<RequireAuth><UploadNotes /></RequireAuth>} />
        <Route path="/notes" element={<RequireAuth><MyNotes /></RequireAuth>} />
        <Route path="/quizhub" element={<RequireAuth><QuizHub /></RequireAuth>} />
        <Route path="/chathub" element={<RequireAuth><ChatHub /></RequireAuth>} />
        <Route path="/summariser" element={<RequireAuth><Summariser /></RequireAuth>} />
        <Route path="/flashcards" element={<RequireAuth><Flashcards /></RequireAuth>} />
        <Route path="/revision" element={<RequireAuth><Revision /></RequireAuth>} />
        <Route path="/leximode/:id" element={<RequireAuth><LexiMode /></RequireAuth>} />
        <Route path="/quiz/:id" element={<RequireAuth><QuizMode /></RequireAuth>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <GlobalCompanion />
    </BrowserRouter>
  );
}

export default App;
