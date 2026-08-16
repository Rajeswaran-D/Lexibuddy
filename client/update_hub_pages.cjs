const fs = require('fs');
const path = require('path');
const dir = path.join(process.cwd(), 'src', 'pages');
const filesToUpdate = ['MyNotes.tsx', 'ChatHub.tsx', 'Summariser.tsx', 'QuizHub.tsx', 'Flashcards.tsx', 'Revision.tsx'];

const animatedMeshBg = `
      {/* Animated Mesh Background */}
      <div className="fixed top-0 -left-4 w-96 h-96 bg-emerald-300/30 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob pointer-events-none z-0"></div>
      <div className="fixed top-0 -right-4 w-96 h-96 bg-teal-300/30 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob animation-delay-2000 pointer-events-none z-0"></div>
      <div className="fixed -bottom-8 left-40 w-96 h-96 bg-cyan-300/30 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-blob animation-delay-4000 pointer-events-none z-0"></div>
      
      <div className="relative max-w-5xl mx-auto pt-4 z-10">
`;

filesToUpdate.forEach(file => {
  const filePath = path.join(dir, file);
  if (fs.existsSync(filePath)) {
    let content = fs.readFileSync(filePath, 'utf8');

    // Add mesh background and relative z-index logic
    // We target `<div className="max-w-5xl mx-auto pt-2 md:pt-4">` or `pt-4`
    content = content.replace(/<div className="max-w-5xl mx-auto pt-([^"]+)">/g, animatedMeshBg.trim());
    content = content.replace(/bg-background/g, 'bg-slate-50 relative overflow-hidden');
    content = content.replace(/bg-emerald-50/g, 'bg-slate-50 relative overflow-hidden');
    
    // Update card styles to glassmorphism
    content = content.replace(/bg-white border-2 border-emerald-100/g, 'bg-white/40 backdrop-blur-xl border border-white/50');
    content = content.replace(/bg-white border border-border/g, 'bg-white/40 backdrop-blur-xl border border-white/50');

    // Add gradient hover buttons
    content = content.replace(/bg-emerald-600 hover:bg-emerald-700/g, 'bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 shadow-[0_0_15px_rgba(16,185,129,0.3)] hover:shadow-[0_0_25px_rgba(16,185,129,0.5)]');

    fs.writeFileSync(filePath, content, 'utf8');
    console.log('Updated hub page ' + file);
  }
});
