import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, XCircle, BrainCircuit } from 'lucide-react';
import { useNotesStore } from '../store/useNotesStore';
import { apiFetch, readJsonSafe } from '../lib/api';
import { cn } from '../lib/utils';

interface Question {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export default function QuizMode() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { notes, loadNotes, isInitialized, isLoading } = useNotesStore();

  const transientNote = (location.state as { transientNote?: { id: string; title: string; content: string } } | null)?.transientNote;
  const isTransient = Boolean(transientNote);

  const [note, setNote] = useState<any>(transientNote || notes.find(n => n.id === id));
  
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentQIndex, setCurrentQIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [score, setScore] = useState(0);
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [quizFinished, setQuizFinished] = useState(false);
  const generatedForRef = useRef<string | null>(null);
  const resultSavedRef = useRef(false);

  useEffect(() => {
    if (!isInitialized) loadNotes();
  }, [isInitialized, loadNotes]);

  const generateQuiz = useCallback(async (content: string) => {
    try {
      setError('');
      setLoading(true);
      const res = await apiFetch('/api/quiz/generate', {
        method: 'POST',
        body: JSON.stringify({ documentId: id, content })
      });

      const data = await readJsonSafe(res);
      if (!res.ok) throw new Error(data.error || 'Failed to generate quiz.');
      if (data.error) throw new Error(data.error);

      if (data.questions && Array.isArray(data.questions)) {
        setQuestions(data.questions);
      } else {
        throw new Error('Invalid format received from AI.');
      }
    } catch (err: any) {
      console.error(err);
      setError('Failed to generate quiz. ' + (err.message || 'Please try again.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    const n = transientNote || notes.find(item => item.id === id);
    if (n) {
      setNote(n);
      if (generatedForRef.current !== n.id) {
        generatedForRef.current = n.id;
        generateQuiz(n.content);
      }
    }
  }, [notes, id, transientNote, generateQuiz]);

  useEffect(() => {
    if (quizFinished && !isTransient && !resultSavedRef.current && id && questions.length > 0) {
      resultSavedRef.current = true;
      apiFetch(`/api/notes/${encodeURIComponent(id)}/quiz-results`, {
        method: 'POST',
        body: JSON.stringify({ score, total: questions.length })
      }).catch((err) => console.warn('Failed to persist quiz result:', err));
    }
  }, [quizFinished, isTransient, id, score, questions.length]);

  const handleOptionClick = (idx: number) => {
    if (selectedOption !== null) return; // prevent multiple clicks
    setSelectedOption(idx);
    
    if (idx === questions[currentQIndex].correctIndex) {
      setScore(prev => prev + 1);
    }
  };

  const handleNext = () => {
    if (currentQIndex < questions.length - 1) {
      setCurrentQIndex(prev => prev + 1);
      setSelectedOption(null);
    } else {
      setQuizFinished(true);
    }
  };

  if (!note) {
    if (isInitialized && !isLoading) {
      return (
        <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-center">
          <XCircle className="w-16 h-16 text-red-500 mb-4" />
          <h1 className="text-2xl font-bold text-foreground mb-2">Document not found</h1>
          <p className="text-muted-foreground mb-6">This note may have been deleted or cannot be loaded.</p>
          <button
            onClick={() => navigate('/quizhub')}
            className="px-6 py-3 bg-primary text-primary-foreground font-bold rounded-xl"
          >
            Back to Quiz Maker
          </button>
        </div>
      );
    }
    return <div className="p-10 text-center text-foreground">Loading document...</div>;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-center">
        <BrainCircuit className="w-20 h-20 text-primary animate-pulse mb-6" />
        <h1 className="text-3xl font-bold text-foreground mb-4">Generating Your Custom Quiz...</h1>
        <p className="text-muted-foreground text-lg max-w-md">
          LexiBuddy AI is reading "{note.title}" and crafting 5 tricky questions to test your knowledge!
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-center">
        <XCircle className="w-20 h-20 text-red-500 mb-6" />
        <h1 className="text-3xl font-bold text-foreground mb-4">Oops!</h1>
        <p className="text-muted-foreground text-lg max-w-md">{error}</p>
        <div className="flex gap-3 mt-8">
          <button
            onClick={() => {
              generatedForRef.current = note.id;
              generateQuiz(note.content);
            }}
            className="px-6 py-3 border-2 border-primary text-primary font-bold rounded-xl hover:bg-primary/10 transition-colors"
          >
            Try Again
          </button>
          <button 
            onClick={() => navigate('/quizhub')}
            className="px-6 py-3 bg-primary text-primary-foreground font-bold rounded-xl"
          >
            Back to Quiz Maker
          </button>
        </div>
      </div>
    );
  }

  if (quizFinished) {
    const percentage = score / questions.length;
    let message = "Keep Studying!";
    let emoji = "📚";
    if (percentage === 1) { message = "Perfect Score!"; emoji = "🏆"; }
    else if (percentage >= 0.8) { message = "Awesome Job!"; emoji = "🌟"; }
    
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 text-center animate-fade-in">
        <div className="text-7xl mb-6">{emoji}</div>
        <h1 className="text-4xl font-extrabold text-foreground mb-2">{message}</h1>
        <p className="text-2xl font-bold text-primary mb-8">You scored {score} out of {questions.length}</p>
        
        <div className="flex gap-4">
          <button 
            onClick={() => {
              resultSavedRef.current = false;
              setQuizFinished(false);
              setCurrentQIndex(0);
              setSelectedOption(null);
              setScore(0);
            }}
            className="px-6 py-3 border-2 border-primary text-primary font-bold rounded-xl hover:bg-primary/10 transition-colors"
          >
            Retry Quiz
          </button>
          <button 
            onClick={() => navigate('/quizhub')}
            className="px-6 py-3 bg-primary text-primary-foreground font-bold rounded-xl hover:bg-primary/90 transition-colors shadow-lg shadow-primary/30"
          >
            Back to Quiz Maker
          </button>
        </div>
      </div>
    );
  }

  const currentQ = questions[currentQIndex];

  return (
    <div className="min-h-screen bg-background text-foreground transition-colors pb-20 font-['Comic_Sans_MS',sans-serif]">
      {/* Header */}
      <div className="p-4 flex items-center border-b border-border bg-background/80 backdrop-blur-md sticky top-0 z-10">
        <button onClick={() => navigate('/quizhub')} className="p-2 hover:bg-muted rounded-full mr-4 transition-colors">
          <ArrowLeft className="w-6 h-6 text-muted-foreground" />
        </button>
        <div className="flex-1">
          <h1 className="font-bold text-lg">Quiz: {note.title}</h1>
          <div className="w-full bg-muted h-2 rounded-full mt-2 overflow-hidden">
            <div 
              className="bg-primary h-full transition-all duration-500 ease-out" 
              style={{ width: `${((currentQIndex) / questions.length) * 100}%` }}
            />
          </div>
        </div>
        <div className="ml-6 font-bold text-xl text-primary bg-primary/10 px-4 py-2 rounded-xl">
          {currentQIndex + 1} / {questions.length}
        </div>
      </div>

      {/* Question Container */}
      <div className="max-w-3xl mx-auto pt-12 px-6">
        <h2 className="text-3xl md:text-4xl font-extrabold text-foreground mb-10 leading-tight">
          {currentQ.question}
        </h2>

        {/* Options */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {currentQ.options.map((opt, idx) => {
            const isSelected = selectedOption === idx;
            const isCorrect = idx === currentQ.correctIndex;
            const isWrongSelected = isSelected && !isCorrect;
            
            // Determine styling based on state
            let optionStyles = "border-border hover:border-primary/50 hover:bg-muted bg-background text-foreground";
            
            if (selectedOption !== null) {
              if (isCorrect) {
                optionStyles = "border-green-500 bg-green-50 text-green-900 ring-4 ring-green-200 shadow-lg scale-[1.02]";
              } else if (isWrongSelected) {
                optionStyles = "border-red-500 bg-red-50 text-red-900 ring-4 ring-red-200 scale-95 opacity-70";
              } else {
                optionStyles = "border-border opacity-50 grayscale";
              }
            }

            return (
              <button
                key={idx}
                onClick={() => handleOptionClick(idx)}
                disabled={selectedOption !== null}
                className={cn(
                  "p-6 rounded-2xl border-2 text-left text-lg font-semibold transition-all duration-300 ease-out flex items-center justify-between",
                  optionStyles
                )}
              >
                <span>{opt}</span>
                {selectedOption !== null && isCorrect && <CheckCircle2 className="w-6 h-6 text-green-600 shrink-0 ml-4" />}
                {selectedOption !== null && isWrongSelected && <XCircle className="w-6 h-6 text-red-600 shrink-0 ml-4" />}
              </button>
            );
          })}
        </div>

        {/* Explanation & Next Button */}
        {selectedOption !== null && (
          <div className="mt-12 p-6 bg-blue-50 border-2 border-blue-200 rounded-3xl animate-fade-in flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex-1">
              <h3 className="font-extrabold text-blue-900 text-xl mb-2">
                {selectedOption === currentQ.correctIndex ? "Spot on! 🎉" : "Not quite! 💡"}
              </h3>
              <p className="text-blue-800 text-lg leading-relaxed">{currentQ.explanation}</p>
            </div>
            
            <button 
              onClick={handleNext}
              className="px-8 py-4 bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xl rounded-2xl transition-transform hover:scale-105 active:scale-95 shadow-xl shadow-blue-600/20 shrink-0"
            >
              {currentQIndex < questions.length - 1 ? 'Next Question →' : 'See Results 🏆'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
