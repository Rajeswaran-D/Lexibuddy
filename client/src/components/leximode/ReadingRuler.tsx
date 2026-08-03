import React, { useEffect, useRef } from 'react';
import { useLexiModeStore } from '../../store/useLexiModeStore';

export default function ReadingRuler() {
  const { readingRulerEnabled, readingMaskEnabled } = useLexiModeStore();
  const rulerRef = useRef<HTMLDivElement>(null);
  const maskRefTop = useRef<HTMLDivElement>(null);
  const maskRefBottom = useRef<HTMLDivElement>(null);
  
  useEffect(() => {
    if (!readingRulerEnabled && !readingMaskEnabled) return;

    let animationFrameId: number;
    let targetY = window.innerHeight / 2;
    const windowHeight = window.innerHeight;
    const gapHeight = 120; // Height of the readable slot

    const handleMouseMove = (e: MouseEvent) => {
      targetY = e.clientY;
      if (!animationFrameId) {
        animationFrameId = requestAnimationFrame(updatePosition);
      }
    };

    const updatePosition = () => {
      if (rulerRef.current) {
        // Offset by 24px so the ruler naturally underlines the text under the cursor
        rulerRef.current.style.transform = `translateY(${targetY + 24}px)`;
      }
      
      if (maskRefTop.current && maskRefBottom.current) {
        maskRefTop.current.style.height = `${Math.max(0, targetY - gapHeight/2)}px`;
        maskRefBottom.current.style.top = `${targetY + gapHeight/2}px`;
      }
      
      animationFrameId = 0;
    };

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    
    // Initial position setup
    updatePosition();

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
    };
  }, [readingRulerEnabled, readingMaskEnabled]);

  return (
    <>
      {readingRulerEnabled && (
        <div 
          ref={rulerRef}
          className="fixed left-0 right-0 h-1 bg-primary z-30 pointer-events-none shadow-[0_0_15px_rgba(var(--primary),0.8)] opacity-75"
          style={{ top: 0, willChange: 'transform' }}
        >
          {/* Subtle tinted area above the ruler line */}
          <div className="absolute bottom-full left-0 right-0 h-16 bg-gradient-to-t from-primary/10 to-transparent" />
        </div>
      )}
      
      {readingMaskEnabled && (
        <div className="fixed inset-0 pointer-events-none z-20">
          <div ref={maskRefTop} className="absolute left-0 right-0 top-0 bg-black/80 backdrop-blur-sm transition-none will-change-[height]" />
          <div ref={maskRefBottom} className="absolute left-0 right-0 bottom-0 bg-black/80 backdrop-blur-sm transition-none will-change-[top]" />
        </div>
      )}
    </>
  );
}
