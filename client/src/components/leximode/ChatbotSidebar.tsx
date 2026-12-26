import React, { useState, useRef, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Send, X, Bot, User, Loader2, Trash2 } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { useChatStore } from '../../store/useChatStore';
import { useNotesStore } from '../../store/useNotesStore';
import { apiFetch, readJsonSafe } from '../../lib/api';
import { cn } from '../../lib/utils';
import { v4 as uuidv4 } from 'uuid';

interface ChatbotSidebarProps {
  documentId: string;
}

export default function ChatbotSidebar({ documentId }: ChatbotSidebarProps) {
  const { isOpen, setIsOpen, messages, setActiveNote, setMessages, addMessage, isLoading, setLoading } = useChatStore();
  const { notes } = useNotesStore();
  const location = useLocation();
  const [input, setInput] = useState('');
  const [isEmbedding, setIsEmbedding] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatGenerationRef = useRef(0);

  const isTransient = Boolean(location.state?.transientNote);
  const currentNote = location.state?.transientNote || notes.find(n => n.id === documentId);

  // Switch active note chat context and load persisted history from MySQL
  useEffect(() => {
    chatGenerationRef.current += 1;
    setActiveNote(documentId);
    if (!isOpen || !documentId || isTransient) return;

    const gen = chatGenerationRef.current;
    let cancelled = false;
    const loadHistory = async () => {
      try {
        const res = await apiFetch(`/api/notes/${encodeURIComponent(documentId)}/chat`);
        if (!res.ok) return;
        const data = await readJsonSafe(res);
        if (!cancelled && chatGenerationRef.current === gen && Array.isArray(data.messages)) {
          setMessages(data.messages.map((m: any) => ({ id: m.id, role: m.role, content: m.content })));
        }
      } catch (error) {
        console.error('Failed to load chat history', error);
      }
    };
    loadHistory();
    return () => {
      cancelled = true;
    };
  }, [isOpen, documentId, isTransient, setActiveNote, setMessages]);

  // Auto-scroll to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Embed document when opened if not embedded yet (skip transient views)
  useEffect(() => {
    if (!isOpen || !currentNote || isTransient) {
      setIsEmbedding(false);
      return;
    }

    let cancelled = false;
    const embedNote = async () => {
      try {
        setIsEmbedding(true);
        await apiFetch('/api/rag/embed', {
          method: 'POST',
          body: JSON.stringify({ documentId, content: currentNote.content })
        });
      } catch (error) {
        console.error('Embedding failed', error);
      } finally {
        if (!cancelled) {
          setIsEmbedding(false);
        }
      }
    };
    embedNote();
    return () => {
      cancelled = true;
    };
  }, [isOpen, documentId, currentNote, isTransient]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    const gen = chatGenerationRef.current;
    const userMessage = input.trim();
    setInput('');
    addMessage({ id: uuidv4(), role: 'user', content: userMessage });
    setLoading(true);

    if (!isTransient && documentId) {
      apiFetch(`/api/notes/${encodeURIComponent(documentId)}/chat`, {
        method: 'POST',
        body: JSON.stringify({ role: 'user', content: userMessage })
      })
        .then((res) => { if (!res.ok) throw new Error('save failed'); })
        .catch(() => {
          if (chatGenerationRef.current === gen) setSyncError('Could not save chat history to MySQL.');
        });
    }

    try {
      const response = await apiFetch('/api/rag/query', {
        method: 'POST',
        body: JSON.stringify({ documentId, query: userMessage })
      });

      const data = await readJsonSafe(response);
      if (chatGenerationRef.current !== gen) return;

      if (response.ok) {
        addMessage({ id: uuidv4(), role: 'assistant', content: data.answer });
        if (!isTransient && documentId) {
          apiFetch(`/api/notes/${encodeURIComponent(documentId)}/chat`, {
            method: 'POST',
            body: JSON.stringify({ role: 'assistant', content: data.answer })
          })
            .then((res) => { if (!res.ok) throw new Error('save failed'); })
            .catch(() => {
              if (chatGenerationRef.current === gen) setSyncError('Could not save chat history to MySQL.');
            });
        }
      } else {
        addMessage({ id: uuidv4(), role: 'assistant', content: data.error || "Sorry, I ran into an error processing that." });
      }
    } catch {
      if (chatGenerationRef.current === gen) {
        addMessage({ id: uuidv4(), role: 'assistant', content: "Network error connecting to AI engine." });
      }
    } finally {
      if (chatGenerationRef.current === gen) {
        setLoading(false);
      }
    }
  };

  const handleClearChat = async () => {
    chatGenerationRef.current += 1;
    setLoading(false);
    setMessages([]);
    setSyncError(null);
    if (!isTransient && documentId) {
      apiFetch(`/api/notes/${encodeURIComponent(documentId)}/chat`, {
        method: 'DELETE'
      })
        .then((res) => { if (!res.ok) throw new Error('clear failed'); })
        .catch(() => setSyncError('Could not clear saved chat history.'));
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed top-0 right-0 bottom-0 w-full md:w-[450px] bg-background text-foreground border-l border-border shadow-2xl z-50 flex flex-col animate-fade-in font-sans">
      {/* Header */}
      <div className="p-4 border-b border-border flex justify-between items-center bg-primary/5">
        <div className="flex items-center">
          <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center mr-3">
            <Bot className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="font-bold text-foreground">Lexi AI</h2>
            <p className="text-xs text-muted-foreground">
              {isEmbedding ? 'Reading document...' : 'Ready to help'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {messages.length > 0 && (
            <button onClick={handleClearChat} title="Clear chat history" className="p-2 hover:bg-muted rounded-full text-muted-foreground hover:text-red-500 transition-colors">
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          <button onClick={() => setIsOpen(false)} className="p-2 hover:bg-muted rounded-full text-muted-foreground transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-6 bg-muted/40">
        {syncError && (
          <div className="text-xs bg-amber-500/15 border border-amber-500/30 text-amber-700 rounded-xl px-3 py-2">
            {syncError}
          </div>
        )}
        {messages.length === 0 && (
          <div className="text-center text-muted-foreground mt-10">
            <Bot className="w-12 h-12 mx-auto mb-4 opacity-20" />
            <p className="text-sm">Ask me to summarize, clarify, or explain anything in this document!</p>
          </div>
        )}
        
        {messages.map(msg => (
          <div key={msg.id} className={cn("flex", msg.role === 'user' ? "justify-end" : "justify-start")}>
            <div className={cn("flex max-w-[90%]", msg.role === 'user' ? "flex-row-reverse" : "flex-row")}>
              
              <div className={cn("w-6 h-6 rounded-full flex shrink-0 items-center justify-center mt-1", 
                msg.role === 'user' ? "bg-primary text-primary-foreground ml-2 mr-2" : "bg-primary/20 text-primary mr-2"
              )}>
                {msg.role === 'user' ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
              </div>

              <div className={cn(
                "py-3 px-5 rounded-2xl text-lg leading-relaxed shadow-sm flex items-center",
                msg.role === 'user' 
                  ? "bg-primary text-primary-foreground rounded-tr-none text-left" 
                  : "bg-background text-foreground rounded-tl-none border border-border text-left"
              )}>
                <div className={cn(
                  "markdown-body w-full", 
                  msg.role === 'user' ? "text-primary-foreground" : ""
                )}>
                  <ReactMarkdown 
                    remarkPlugins={[remarkMath]}
                    rehypePlugins={[rehypeKatex]}
                    components={{
                      p: (props) => <p className="mb-2 last:mb-0" {...props} />,
                      ul: (props) => <ul className="list-disc pl-4 mb-2 space-y-1" {...props} />,
                      ol: (props) => <ol className="list-decimal pl-4 mb-2 space-y-1" {...props} />,
                      li: (props) => <li className="pl-1" {...props} />,
                      strong: (props) => <strong className="font-semibold" {...props} />
                    }}
                  >
                    {msg.content}
                  </ReactMarkdown>
                </div>
              </div>

            </div>
          </div>
        ))}
        
        {isLoading && (
          <div className="flex justify-start">
            <div className="flex flex-row max-w-[85%]">
              <div className="w-6 h-6 rounded-full bg-primary/20 text-primary mr-2 flex shrink-0 items-center justify-center mt-1">
                <Bot className="w-4 h-4" />
              </div>
              <div className="p-4 rounded-2xl bg-muted text-foreground rounded-tl-none border border-border">
                <Loader2 className="w-4 h-4 animate-spin text-primary" />
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-4 border-t border-border bg-background">
        <form onSubmit={handleSubmit} className="relative">
          <input 
            type="text" 
            placeholder="Ask a question..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={isLoading || isEmbedding}
            className="w-full pl-4 pr-12 py-3 bg-muted text-foreground border-transparent focus:bg-background border rounded-full focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 text-base transition-all disabled:opacity-50"
          />
          <button 
            type="submit"
            disabled={!input.trim() || isLoading || isEmbedding}
            className="absolute right-1 top-1 bottom-1 w-10 h-10 flex items-center justify-center bg-primary text-primary-foreground rounded-full hover:bg-primary/90 disabled:opacity-50 disabled:hover:bg-primary transition-colors"
          >
            <Send className="w-4 h-4 ml-0.5" />
          </button>
        </form>
      </div>
    </div>
  );
}
