const fs = require('fs');
const path = require('path');
const dir = path.join(process.cwd(), 'src', 'pages');

const themes = {
  'MyNotes.tsx': {
    mesh1: 'bg-indigo-400/40', mesh2: 'bg-violet-400/40', mesh3: 'bg-fuchsia-400/40',
    btnFrom: 'from-indigo-500', btnTo: 'to-violet-500', btnHoverFrom: 'hover:from-indigo-400', btnHoverTo: 'hover:to-violet-400',
    shadowColor: 'rgba(99,102,241,0.3)', hoverShadowColor: 'rgba(99,102,241,0.5)'
  },
  'ChatHub.tsx': {
    mesh1: 'bg-emerald-400/40', mesh2: 'bg-teal-400/40', mesh3: 'bg-cyan-400/40',
    btnFrom: 'from-emerald-500', btnTo: 'to-teal-500', btnHoverFrom: 'hover:from-emerald-400', btnHoverTo: 'hover:to-teal-400',
    shadowColor: 'rgba(16,185,129,0.3)', hoverShadowColor: 'rgba(16,185,129,0.5)'
  },
  'Summariser.tsx': {
    mesh1: 'bg-orange-400/40', mesh2: 'bg-amber-400/40', mesh3: 'bg-yellow-400/40',
    btnFrom: 'from-orange-500', btnTo: 'to-amber-500', btnHoverFrom: 'hover:from-orange-400', btnHoverTo: 'hover:to-amber-400',
    shadowColor: 'rgba(249,115,22,0.3)', hoverShadowColor: 'rgba(249,115,22,0.5)'
  },
  'QuizHub.tsx': {
    mesh1: 'bg-purple-400/40', mesh2: 'bg-fuchsia-400/40', mesh3: 'bg-pink-400/40',
    btnFrom: 'from-purple-500', btnTo: 'to-fuchsia-500', btnHoverFrom: 'hover:from-purple-400', btnHoverTo: 'hover:to-fuchsia-400',
    shadowColor: 'rgba(168,85,247,0.3)', hoverShadowColor: 'rgba(168,85,247,0.5)'
  },
  'Flashcards.tsx': {
    mesh1: 'bg-pink-400/40', mesh2: 'bg-rose-400/40', mesh3: 'bg-red-400/40',
    btnFrom: 'from-pink-500', btnTo: 'to-rose-500', btnHoverFrom: 'hover:from-pink-400', btnHoverTo: 'hover:to-rose-400',
    shadowColor: 'rgba(236,72,153,0.3)', hoverShadowColor: 'rgba(236,72,153,0.5)'
  },
  'Revision.tsx': {
    mesh1: 'bg-cyan-400/40', mesh2: 'bg-sky-400/40', mesh3: 'bg-blue-400/40',
    btnFrom: 'from-cyan-500', btnTo: 'to-blue-500', btnHoverFrom: 'hover:from-cyan-400', btnHoverTo: 'hover:to-blue-400',
    shadowColor: 'rgba(6,182,212,0.3)', hoverShadowColor: 'rgba(6,182,212,0.5)'
  }
};

Object.entries(themes).forEach(([file, theme]) => {
  const filePath = path.join(dir, file);
  if (fs.existsSync(filePath)) {
    let content = fs.readFileSync(filePath, 'utf8');

    // Replace the mesh backgrounds
    content = content.replace(/bg-emerald-300\/30/g, theme.mesh1);
    content = content.replace(/bg-teal-300\/30/g, theme.mesh2);
    content = content.replace(/bg-cyan-300\/30/g, theme.mesh3);

    // Replace the buttons
    content = content.replace(/from-emerald-500 to-teal-500/g, `${theme.btnFrom} ${theme.btnTo}`);
    content = content.replace(/hover:from-emerald-400 hover:to-teal-400/g, `${theme.btnHoverFrom} ${theme.btnHoverTo}`);
    content = content.replace(/rgba\(16,185,129,0\.3\)/g, theme.shadowColor);
    content = content.replace(/rgba\(16,185,129,0\.5\)/g, theme.hoverShadowColor);

    // Fix the glassmorphism blur and opacity for better contrast
    content = content.replace(/bg-white\/40 backdrop-blur-xl/g, 'bg-white/60 backdrop-blur-2xl');

    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`Updated colors for ${file}`);
  }
});
