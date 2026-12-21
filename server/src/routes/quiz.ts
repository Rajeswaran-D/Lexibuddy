import { Router } from 'express';
import { PromptTemplate } from '@langchain/core/prompts';
import { StringOutputParser } from '@langchain/core/output_parsers';
import { RunnableSequence } from '@langchain/core/runnables';
import { createGeminiModel, extractJson, truncateContent } from '../lib/llm';

const router = Router();

interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

function isValidQuizPayload(data: unknown): data is { questions: QuizQuestion[] } {
  if (!data || typeof data !== 'object') return false;
  const questions = (data as { questions?: unknown }).questions;
  if (!Array.isArray(questions) || questions.length === 0) return false;
  return questions.every(
    (q: any) =>
      q &&
      typeof q === 'object' &&
      typeof q.question === 'string' &&
      Array.isArray(q.options) &&
      q.options.length === 4 &&
      q.options.every((opt: unknown) => typeof opt === 'string') &&
      Number.isInteger(q.correctIndex) &&
      q.correctIndex >= 0 &&
      q.correctIndex <= 3 &&
      typeof q.explanation === 'string'
  );
}

router.post('/generate', async (req, res) => {
  try {
    const documentId = req.body?.documentId;
    const content = req.body?.content;

    if (typeof documentId !== 'string' || !documentId.trim() || typeof content !== 'string' || !content.trim()) {
      res.status(400).json({ error: 'Valid documentId and content are required.' });
      return;
    }

    const model = createGeminiModel(0.7);

    const prompt = PromptTemplate.fromTemplate(`
      You are an expert educator. Based on the following document context, generate exactly 5 multiple-choice questions to test a student's understanding.

      Formatting Rules:
      1. You MUST respond with ONLY a valid JSON object. Do not include markdown code blocks like \`\`\`json or any other text outside the JSON.
      2. The JSON object must strictly match this schema:
      {{
        "questions": [
          {{
            "question": "The question text here?",
            "options": ["Option A", "Option B", "Option C", "Option D"],
            "correctIndex": 0,
            "explanation": "Brief explanation of why this answer is correct."
          }}
        ]
      }}
      3. Use exactly 4 options per question.
      4. Ensure correctIndex is an integer between 0 and 3 matching the correct option.
      5. The questions should be engaging and test core concepts, not trivial details.

      Context:
      {context}
    `);

    const chain = RunnableSequence.from([prompt, model, new StringOutputParser()]);
    const rawResponse = await chain.invoke({
      context: truncateContent(content),
    });

    const parsedQuiz = extractJson(rawResponse);
    if (!isValidQuizPayload(parsedQuiz)) {
      res.status(502).json({ error: 'AI returned quiz questions in an unexpected format.' });
      return;
    }

    res.status(200).json(parsedQuiz);
  } catch (error) {
    console.error('Quiz generation error:', error);
    res.status(500).json({ error: 'Failed to generate quiz.' });
  }
});

export default router;
