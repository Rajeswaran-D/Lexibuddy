const fs = require('fs');
const path = require('path');
const dir = path.join(process.cwd(), 'src', 'pages');
const filesToUpdate = ['MyNotes.tsx', 'ChatHub.tsx', 'Summariser.tsx', 'QuizHub.tsx', 'Flashcards.tsx', 'Revision.tsx'];

filesToUpdate.forEach(file => {
  const filePath = path.join(dir, file);
  if (fs.existsSync(filePath)) {
    let content = fs.readFileSync(filePath, 'utf8');

    // Upgrade card hover states for attractiveness/interactivity
    content = content.replace(/hover:shadow-xl hover:border-[a-z]+-300 hover:-translate-y-1/g, 'hover:shadow-2xl hover:border-primary/50 hover:-translate-y-2');
    content = content.replace(/hover:shadow-lg transition-shadow/g, 'hover:shadow-2xl hover:border-primary/50 hover:-translate-y-2 transition-all duration-300');
    
    fs.writeFileSync(filePath, content, 'utf8');
    console.log('Updated cards in ' + file);
  }
});
