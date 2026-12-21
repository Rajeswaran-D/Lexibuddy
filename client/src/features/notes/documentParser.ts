import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.mjs?url';
import Tesseract from 'tesseract.js';

// Use local worker bundled by Vite
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

export const parseTxt = async (file: File): Promise<string> => {
  return await file.text();
};

export const parsePdf = async (file: File): Promise<string> => {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  
  let fullText = '';
  
  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    
    const items = [...(textContent.items as any[])];
    
    // Sort items top-to-bottom (highest Y first), then left-to-right
    items.sort((a, b) => {
      const yDiff = b.transform[5] - a.transform[5];
      if (Math.abs(yDiff) > 5) return yDiff; 
      return a.transform[4] - b.transform[4];
    });

    const getFontSize = (item: any) =>
      Math.hypot(item.transform?.[0] || 0, item.transform?.[1] || 0) || item.height || 0;

    // Estimate base font size for the page to detect headings
    const fontSizes = items.map(getFontSize).filter(size => size > 0);
    fontSizes.sort((a, b) => a - b);
    const medianFontSize = fontSizes[Math.floor(fontSizes.length / 2)] || 12;

    let pageText = '';
    let lastY: number | null = null;
    let lineText = '';
    let maxFontSize = 0;

    for (const item of items) {
      if (item.str.trim() === '') {
        lineText += ' '; // Preserve intentional spaces
        continue;
      }
      
      const currentY = item.transform[5];
      const currentFontSize = getFontSize(item);
      
      // If we jumped to a new line
      if (lastY !== null && Math.abs(currentY - lastY) > 5) {
        const trimmed = lineText.trim();
        if (trimmed.length > 0) {
          if (maxFontSize > medianFontSize + 3) {
            pageText += '\n\n## ' + trimmed + '\n\n';
          } else if (maxFontSize > medianFontSize + 1) {
            pageText += '\n\n### ' + trimmed + '\n\n';
          } else {
            // Detect if line is a bullet point
            if (/^[•○\-–*]\s/.test(trimmed)) {
               pageText += '\n' + trimmed;
            } else {
               // Normal paragraph continuation or start
               pageText += (pageText.endsWith('\n') ? '' : ' ') + trimmed;
               // Heuristic: if line ends with a period and has a big gap, or ends a thought, maybe start new paragraph
               // We tighten this rule: only break if it ends with punctuation AND the next word starts with a capital (handled implicitly by the gap)
               if (trimmed.match(/[.:!?]$/)) {
                 pageText += '\n\n';
               }
            }
          }
        }
        lineText = '';
        maxFontSize = 0;
      }
      
      lineText += item.str;
      lastY = currentY;
      maxFontSize = Math.max(maxFontSize, currentFontSize);
    }
    
    // Flush last line
    if (lineText.trim()) {
      if (maxFontSize > medianFontSize + 2) {
        pageText += '\n\n## ' + lineText.trim() + '\n\n';
      } else {
        pageText += lineText.trim() + '\n\n';
      }
    }

    // Clean up excessive newlines
    pageText = pageText.replace(/\n{3,}/g, '\n\n');
    fullText += pageText + '\n\n---\n\n';
  }
  
  return fullText.trim();
};

export const parseImage = async (file: File): Promise<string> => {
  const result = await Tesseract.recognize(file, 'eng', {
    logger: m => console.log(m)
  });
  return result.data.text;
};

export const parseFile = async (file: File): Promise<string> => {
  const type = (file.type || '').toLowerCase();
  const ext = file.name.split('.').pop()?.toLowerCase() || '';

  if (type === 'text/plain' || (!type && ext === 'txt') || ext === 'txt') {
    return parseTxt(file);
  } else if (type === 'application/pdf' || (!type && ext === 'pdf') || ext === 'pdf') {
    return parsePdf(file);
  } else if (type.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'].includes(ext)) {
    return parseImage(file);
  } else {
    throw new Error(`Unsupported file type: ${type || ext || 'unknown'}`);
  }
};
