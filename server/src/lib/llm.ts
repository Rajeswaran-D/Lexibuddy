import { ChatGoogleGenerativeAI } from '@langchain/google-genai';

export const MAX_LLM_CONTENT_CHARS = 50000;

export function truncateContent(content: string, maxChars = MAX_LLM_CONTENT_CHARS): string {
  return content.length > maxChars ? content.slice(0, maxChars) : content;
}

export function createGeminiModel(temperature: number): ChatGoogleGenerativeAI {
  return new ChatGoogleGenerativeAI({
    model: process.env.GEMINI_MODEL || 'gemini-3.5-flash',
    apiKey: process.env.GEMINI_API_KEY,
    temperature,
  });
}

export function extractJson(raw: string): unknown {
  let cleaned = raw.trim();
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    cleaned = fenceMatch[1].trim();
  }

  try {
    return JSON.parse(cleaned);
  } catch {
    const startObj = cleaned.indexOf('{');
    const startArr = cleaned.indexOf('[');
    let start = -1;
    let end = -1;

    if (startArr !== -1 && (startObj === -1 || startArr < startObj)) {
      start = startArr;
      end = cleaned.lastIndexOf(']');
    } else if (startObj !== -1) {
      start = startObj;
      end = cleaned.lastIndexOf('}');
    }

    if (start === -1 || end <= start) {
      throw new Error('Model response did not contain valid JSON.');
    }

    return JSON.parse(cleaned.slice(start, end + 1));
  }
}
