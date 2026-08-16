const fs = require('fs');
const path = require('path');
const dir = path.join(process.cwd(), 'src', 'pages');
const filesToUpdate = ['MyNotes.tsx', 'ChatHub.tsx', 'Summariser.tsx', 'QuizHub.tsx', 'Flashcards.tsx', 'Revision.tsx'];

filesToUpdate.forEach(file => {
  const filePath = path.join(dir, file);
  if (fs.existsSync(filePath)) {
    let content = fs.readFileSync(filePath, 'utf8');

    // Make outer wrapper responsive and add padding for widget overlap
    content = content.replace(/className="min-h-screen ([^"]+) p-6(.*)"/g, 'className="min-h-screen $1 p-4 md:p-6 pb-24 md:pb-6$2"');
    
    // Scale down headers
    content = content.replace(/text-5xl/g, 'text-3xl md:text-5xl');
    
    // Scale down empty state boxes
    content = content.replace(/p-16/g, 'p-8 md:p-16');

    fs.writeFileSync(filePath, content, 'utf8');
    console.log('Updated ' + file);
  }
});
