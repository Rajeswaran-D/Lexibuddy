import React, { useState } from 'react';
import { Settings, Type, Layout, Palette, X, Eye, MousePointer2 } from 'lucide-react';
import { useLexiModeStore, type ThemeMode } from '../../store/useLexiModeStore';
import { cn } from '../../lib/utils';

export default function LexiToolbar() {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'typography' | 'theme' | 'aids'>('typography');
  
  const s = useLexiModeStore();

  const themes: { id: ThemeMode, label: string, bg: string, border: string }[] = [
    { id: 'light', label: 'Light', bg: 'bg-white', border: 'border-gray-200' },
    { id: 'dark', label: 'Dark', bg: 'bg-gray-900', border: 'border-gray-700' },
    { id: 'sepia', label: 'Sepia', bg: 'bg-[#E3DAC9]', border: 'border-[#C2B280]' },
    { id: 'soft', label: 'Soft Blue', bg: 'bg-[#F0F8FF]', border: 'border-[#B0C4DE]' },
    { id: 'high-contrast', label: 'High Contrast', bg: 'bg-black', border: 'border-yellow-400' },
  ];

  if (!isOpen) {
    return (
      <button 
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 bg-primary text-primary-foreground p-4 rounded-full shadow-lg hover:scale-110 active:scale-95 transition-transform z-50"
      >
        <Settings className="w-6 h-6" />
      </button>
    );
  }

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-background border-t border-border shadow-2xl z-50 animate-fade-in pb-safe rounded-t-3xl md:w-[500px] md:left-auto md:right-6 md:bottom-6 md:rounded-3xl max-h-[80vh] overflow-y-auto">
      
      {/* Header */}
      <div className="flex justify-between items-center p-4 border-b border-border sticky top-0 bg-background/95 backdrop-blur-sm z-10">
        <h2 className="font-bold text-lg text-foreground ml-2">LexiMode Settings</h2>
        <button onClick={() => setIsOpen(false)} className="p-2 hover:bg-muted rounded-full text-muted-foreground transition-colors">
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-border p-2 gap-2">
        <button 
          onClick={() => setActiveTab('typography')}
          className={cn("flex-1 py-2 rounded-xl text-sm font-semibold transition-colors flex items-center justify-center gap-2", activeTab === 'typography' ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted")}
        >
          <Type className="w-4 h-4" /> Text
        </button>
        <button 
          onClick={() => setActiveTab('theme')}
          className={cn("flex-1 py-2 rounded-xl text-sm font-semibold transition-colors flex items-center justify-center gap-2", activeTab === 'theme' ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted")}
        >
          <Palette className="w-4 h-4" /> Theme
        </button>
        <button 
          onClick={() => setActiveTab('aids')}
          className={cn("flex-1 py-2 rounded-xl text-sm font-semibold transition-colors flex items-center justify-center gap-2", activeTab === 'aids' ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted")}
        >
          <Eye className="w-4 h-4" /> Aids
        </button>
      </div>

      {/* Content */}
      <div className="p-6 space-y-6">
        
        {/* TYPOGRAPHY TAB */}
        {activeTab === 'typography' && (
          <>
            <div className="space-y-3">
              <label className="text-sm font-bold text-foreground">Font</label>
              <div className="grid grid-cols-2 gap-2">
                <button 
                  onClick={() => s.setFontFamily('OpenDyslexic')}
                  className={cn("py-3 rounded-xl border text-sm font-['OpenDyslexic'] transition-colors", s.fontFamily === 'OpenDyslexic' ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-muted")}
                >
                  OpenDyslexic
                </button>
                <button 
                  onClick={() => s.setFontFamily('sans-serif')}
                  className={cn("py-3 rounded-xl border text-sm font-sans transition-colors", s.fontFamily === 'sans-serif' ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:bg-muted")}
                >
                  Standard Sans
                </button>
              </div>
            </div>

            <div className="space-y-4">
              <SliderControl label="Font Size" value={s.fontSize} min={12} max={48} step={1} unit="px" onChange={s.setFontSize} />
              <SliderControl label="Line Spacing" value={s.lineHeight} min={1} max={3} step={0.1} unit="x" onChange={s.setLineHeight} />
              <SliderControl label="Letter Spacing" value={s.letterSpacing} min={0} max={10} step={0.5} unit="px" onChange={s.setLetterSpacing} />
              <SliderControl label="Word Spacing" value={s.wordSpacing} min={0} max={20} step={1} unit="px" onChange={s.setWordSpacing} />
              <SliderControl label="Paragraph Spacing" value={s.paragraphSpacing} min={0} max={60} step={2} unit="px" onChange={s.setParagraphSpacing} />
            </div>
            
            <div className="space-y-3">
              <label className="text-sm font-bold text-foreground">Text Alignment</label>
              <div className="grid grid-cols-3 gap-2">
                {['left', 'center', 'justify'].map((align) => (
                  <button 
                    key={align}
                    onClick={() => s.setTextAlign(align as any)}
                    className={cn("py-2 rounded-xl border text-sm capitalize transition-colors", s.textAlign === align ? "border-primary bg-primary/10 text-primary font-bold" : "border-border text-muted-foreground hover:bg-muted")}
                  >
                    {align}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {/* THEME TAB */}
        {activeTab === 'theme' && (
          <div className="space-y-4">
            <label className="text-sm font-bold text-foreground">Color Theme</label>
            <div className="grid grid-cols-2 gap-3">
              {themes.map((t) => (
                <button 
                  key={t.id}
                  onClick={() => s.setTheme(t.id)}
                  className={cn("flex items-center p-3 rounded-2xl border-2 transition-all", s.theme === t.id ? "border-primary" : "border-transparent bg-muted hover:bg-muted/80")}
                >
                  <div className={cn("w-6 h-6 rounded-full border mr-3 shadow-sm", t.bg, t.border)} />
                  <span className={cn("text-sm font-semibold", s.theme === t.id ? "text-primary" : "text-foreground")}>{t.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* AIDS TAB */}
        {activeTab === 'aids' && (
          <div className="space-y-4">
            <ToggleCard 
              title="Reading Ruler" 
              description="A crisp colored underline that smoothly follows your mouse."
              icon={MousePointer2}
              enabled={s.readingRulerEnabled} 
              onToggle={() => s.setReadingRuler(!s.readingRulerEnabled)} 
            />
            <ToggleCard 
              title="Reading Mask (Letterbox)" 
              description="Darkens the top and bottom of the screen to isolate a few lines of text."
              icon={Layout}
              enabled={s.readingMaskEnabled} 
              onToggle={() => s.setReadingMask(!s.readingMaskEnabled)} 
            />
            <ToggleCard 
              title="Reading Focus" 
              description="Highlights the paragraph you're hovering over and gracefully dims the rest."
              icon={Eye}
              enabled={s.readingFocusEnabled} 
              onToggle={() => s.setReadingFocus(!s.readingFocusEnabled)} 
            />
            
            <div className="pt-4 border-t border-border space-y-4">
              <h3 className="text-sm font-bold text-foreground">Read Aloud Voice Speed</h3>
              <SliderControl 
                label="Voice Speed" 
                value={s.ttsRate} 
                min={0.5} max={2.5} step={0.1} 
                unit="x" 
                onChange={s.setTtsRate} 
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// Helper Components

function SliderControl({ label, value, min, max, step, unit, onChange }: any) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between">
        <label className="text-sm font-bold text-foreground">{label}</label>
        <span className="text-sm font-mono text-muted-foreground">{value}{unit}</span>
      </div>
      <input 
        type="range" 
        min={min} max={max} step={step} 
        value={value} 
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full accent-primary h-2 bg-muted rounded-lg appearance-none cursor-pointer"
      />
    </div>
  );
}

function ToggleCard({ title, description, icon: Icon, enabled, onToggle }: any) {
  return (
    <button 
      onClick={onToggle}
      className={cn("w-full flex items-start p-4 rounded-2xl border-2 transition-all text-left", enabled ? "border-primary bg-primary/5" : "border-border bg-transparent hover:border-primary/30")}
    >
      <div className={cn("p-2 rounded-full mr-4 shrink-0", enabled ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground")}>
        <Icon className="w-5 h-5" />
      </div>
      <div className="flex-1">
        <h3 className={cn("font-bold", enabled ? "text-primary" : "text-foreground")}>{title}</h3>
        <p className="text-sm text-muted-foreground mt-1">{description}</p>
      </div>
    </button>
  );
}
