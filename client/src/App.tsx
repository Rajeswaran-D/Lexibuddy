import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Splash from './pages/Splash';
import Welcome from './pages/Welcome';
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

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Splash />} />
        <Route path="/welcome" element={<Welcome />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/upload" element={<UploadNotes />} />
        <Route path="/notes" element={<MyNotes />} />
        <Route path="/quizhub" element={<QuizHub />} />
        <Route path="/chathub" element={<ChatHub />} />
        <Route path="/summariser" element={<Summariser />} />
        <Route path="/flashcards" element={<Flashcards />} />
        <Route path="/revision" element={<Revision />} />
        <Route path="/leximode/:id" element={<LexiMode />} />
        <Route path="/quiz/:id" element={<QuizMode />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
