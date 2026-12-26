import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, FileText, Image as ImageIcon, Loader2, ArrowLeft } from 'lucide-react';
import { useNotesStore } from '../store/useNotesStore';
import { parseFile } from '../features/notes/documentParser';

export default function UploadNotes() {
  const navigate = useNavigate();
  const addNote = useNotesStore((state) => state.addNote);
  
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    try {
      setIsProcessing(true);
      setError(null);
      
      const content = await parseFile(file);
      
      if (!content || content.trim().length === 0) {
        throw new Error("No readable text found in this file.");
      }
      
      // Use filename as title, strip extension
      const title = file.name.replace(/\.[^/.]+$/, "");
      
      await addNote(title, content);
      navigate('/notes');
      
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Failed to process file.");
    } finally {
      setIsProcessing(false);
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  return (
    <div className="min-h-screen bg-background p-4 md:p-6 animate-fade-in pb-24 md:pb-6">
      <div className="max-w-3xl mx-auto pt-2 md:pt-4">
        
        <button 
          onClick={() => navigate('/dashboard')}
          className="flex items-center text-muted-foreground hover:text-foreground transition-colors mb-8"
        >
          <ArrowLeft className="w-5 h-5 mr-2" />
          Back to Dashboard
        </button>

        <h1 className="text-3xl md:text-4xl font-bold text-foreground mb-2">Upload Notes</h1>
        <p className="text-muted-foreground mb-6 md:mb-10 text-base md:text-lg">
          Upload your PDFs, Images, or Text files to read them in LexiMode.
        </p>
        
        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-xl mb-6">
            <strong>Error:</strong> {error}
          </div>
        )}

        <div 
          className={`border-4 border-dashed rounded-3xl p-8 md:p-16 text-center transition-all ${
            isDragging ? 'border-primary bg-primary/5 scale-[1.02]' : 'border-border bg-white hover:border-primary/50'
          }`}
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={onDrop}
        >
          {isProcessing ? (
            <div className="flex flex-col items-center">
              <Loader2 className="w-16 h-16 text-primary animate-spin mb-6" />
              <h3 className="text-2xl font-semibold text-foreground">Processing Document...</h3>
              <p className="text-muted-foreground mt-2">Extracting text, this might take a moment.</p>
            </div>
          ) : (
            <div className="flex flex-col items-center">
              <div className="flex gap-4 mb-6 text-primary/60">
                <FileText className="w-12 h-12" />
                <ImageIcon className="w-12 h-12" />
              </div>
              <h3 className="text-2xl font-bold text-foreground mb-4">
                Drag and drop your files here
              </h3>
              <p className="text-muted-foreground text-lg mb-8">
                Supported formats: .pdf, .txt, .png, .jpg
              </p>
              
              <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                accept=".txt,.pdf,image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) {
                    handleFile(file);
                  }
                }}
              />
              
              <button 
                onClick={() => fileInputRef.current?.click()}
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-semibold py-4 px-8 rounded-2xl transition-transform hover:scale-105 active:scale-95 shadow-md flex items-center"
              >
                <Upload className="w-5 h-5 mr-3" />
                BROWSE FILES
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
