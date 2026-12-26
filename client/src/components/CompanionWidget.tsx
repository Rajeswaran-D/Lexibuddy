import { useState, useRef, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { X, Send, Bot, Sparkles, Loader2 } from 'lucide-react';
import { cn } from '../lib/utils';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { useNotesStore } from '../store/useNotesStore';
import { useLexiModeStore } from '../store/useLexiModeStore';
import { useAuthStore } from '../store/useAuthStore';
import { useChatStore } from '../store/useChatStore';
import { apiFetch, readJsonSafe } from '../lib/api';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

const INITIAL_MESSAGE: ChatMessage = {
  id: 'init',
  role: 'assistant',
  content: "Hi! I'm Lexi, your study companion. How's your progress today? Ready to plan your next session?",
};

export default function CompanionWidget() {
  const { pathname } = useLocation();
  const { user } = useAuthStore();
  const { notes } = useNotesStore();
  const { theme } = useLexiModeStore();
  const isSidebarOpen = useChatStore((s) => s.isOpen);
  const setSidebarOpen = useChatStore((s) => s.setIsOpen);

  const isLexiMode = pathname.startsWith('/leximode/');

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_MESSAGE]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Prevent horizontal drawer overlap with Ask AI sidebar in LexiMode
  useEffect(() => {
    if (isSidebarOpen && isOpen) {
      setIsOpen(false);
    }
  }, [isSidebarOpen, isOpen]);

  // Reset conversation when switching signed-in user
  useEffect(() => {
    setMessages([INITIAL_MESSAGE]);
    setIsOpen(false);
  }, [user?.id]);
  
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    if (isOpen) {
      scrollToBottom();
    }
  }, [messages, isOpen]);

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;
    
    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      role: 'user',
      content: input.trim(),
    };
    
    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    try {
      // Cap context size to recent notes and recent turns to avoid unbounded token growth
      const notesContext = notes
        .slice(0, 20)
        .map(n => `- ${n.title}: ${n.preview.slice(0, 160)}`)
        .join('\n');
      const userContext = `User Settings: Theme is ${theme}\n\nRecent Notes in Library (${notes.length} total):\n${notesContext}`;

      const recentHistory = messages
        .filter(m => m.id !== 'init')
        .slice(-16)
        .map(m => ({ role: m.role, content: m.content }));

      const response = await apiFetch('/api/rag/companion', {
        method: 'POST',
        body: JSON.stringify({
          message: userMsg.content,
          history: recentHistory,
          userContext,
        }),
      });

      const data = await readJsonSafe(response);
      if (!response.ok) throw new Error(data.error || 'Failed to get response');
      
      const aiMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: data.answer,
      };
      
      setMessages(prev => [...prev, aiMsg]);
    } catch (error) {
      console.error("Chat error:", error);
      const errorMsg: ChatMessage = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: 'Oops, I had trouble connecting. Let\'s try again in a moment!',
      };
      setMessages(prev => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {/* Floating Action Button */}
      <button
        onClick={() => {
          if (isLexiMode) setSidebarOpen(false);
          setIsOpen(true);
        }}
        aria-label="Open Lexi AI Study Companion"
        className={cn(
          "fixed bottom-4 md:bottom-6 px-4 py-3.5 rounded-full bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-lg shadow-purple-500/30 hover:shadow-xl hover:scale-105 transition-all duration-300 z-40 group flex items-center gap-2 font-semibold text-sm",
          isLexiMode ? "left-4 md:left-6" : "right-4 md:right-6",
          isOpen ? "scale-0 opacity-0 pointer-events-none" : "scale-100 opacity-100"
        )}
      >
        <Sparkles className="w-5 h-5 absolute left-4 opacity-0 group-hover:opacity-100 group-hover:animate-ping text-yellow-300" />
        <Bot className="w-6 h-6 relative z-10" />
        <span className="hidden sm:inline relative z-10">Ask Lexi</span>
      </button>

      {/* Chat Window */}
      <div 
        className={cn(
          "fixed bottom-4 md:bottom-6 w-[calc(100vw-2rem)] md:w-[380px] h-[550px] max-h-[85vh] bg-white rounded-3xl shadow-2xl shadow-indigo-900/20 flex flex-col overflow-hidden transition-all duration-300 transform z-50 border border-indigo-100",
          isLexiMode ? "left-4 md:left-6 origin-bottom-left" : "right-4 md:right-6 origin-bottom-right",
          isOpen ? "scale-100 opacity-100" : "scale-90 opacity-0 pointer-events-none"
        )}
      >
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-600 to-purple-600 p-4 flex items-center justify-between text-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-white/20 rounded-full flex items-center justify-center backdrop-blur-sm">
              <Bot className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-lg leading-tight">Lexi</h3>
              <p className="text-indigo-100 text-xs">Your Study Companion</p>
            </div>
          </div>
          <button 
            onClick={() => setIsOpen(false)}
            className="p-2 hover:bg-white/20 rounded-full transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/50">
          {messages.map((msg) => (
            <div 
              key={msg.id} 
              className={cn(
                "flex",
                msg.role === 'user' ? "justify-end" : "justify-start"
              )}
            >
              <div 
                className={cn(
                  "max-w-[85%] rounded-2xl px-4 py-3 text-sm shadow-sm",
                  msg.role === 'user' 
                    ? "bg-indigo-600 text-white rounded-tr-none" 
                    : "bg-white border border-slate-100 text-slate-700 rounded-tl-none"
                )}
              >
                {msg.role === 'assistant' ? (
                  <div className="prose prose-sm max-w-none prose-p:leading-relaxed prose-headings:text-slate-800">
                    <ReactMarkdown remarkPlugins={[remarkMath]} rehypePlugins={[rehypeKatex]}>
                      {msg.content}
                    </ReactMarkdown>
                  </div>
                ) : (
                  msg.content
                )}
              </div>
            </div>
          ))}
          {isLoading && (
            <div className="flex justify-start">
              <div className="bg-white border border-slate-100 rounded-2xl rounded-tl-none px-4 py-3 shadow-sm">
                <Loader2 className="w-5 h-5 text-indigo-400 animate-spin" />
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="p-3 bg-white border-t border-slate-100 shrink-0">
          <div className="relative flex items-center">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSend();
              }}
              placeholder="Ask about your progress or plans..."
              className="w-full bg-slate-50 border border-slate-200 text-slate-800 rounded-full pl-4 pr-12 py-3 focus:outline-none focus:ring-2 focus:ring-indigo-500/50 focus:bg-white transition-all text-sm"
            />
            <button
              onClick={handleSend}
              disabled={!input.trim() || isLoading}
              className="absolute right-2 p-2 bg-indigo-600 text-white rounded-full hover:bg-indigo-700 disabled:opacity-50 disabled:hover:bg-indigo-600 transition-colors shadow-sm"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
