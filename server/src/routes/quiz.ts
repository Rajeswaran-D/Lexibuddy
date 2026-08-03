import { Router } from 'express';
import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import { PromptTemplate } from '@langchain/core/prompts';
import { StringOutputParser } from '@langchain/core/output_parsers';
import { RunnableSequence } from '@langchain/core/runnables';

const router = Router();

router.post('/generate', async (req, res) => {
  try {
    const { documentId, content } = req.body;
    
    if (!documentId || !content) {
      return res.status(400).json({ error: 'Missing documentId or content' });
    }

    // Since we are sending the whole document or a large chunk, we rely on Gemini's large context.
    const model = new ChatGoogleGenerativeAI({
      model: 'gemini-3.5-flash',
      apiKey: process.env.GEMINI_API_KEY,
      temperature: 0.7, // higher temperature for creative quiz questions
    });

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

    const chain = RunnableSequence.from([
      prompt,
      model,
      new StringOutputParser()
    ]);

    const rawResponse = await chain.invoke({
      context: content.substring(0, 50000) // Pass up to 50k chars of content
    });

    // Clean up potential markdown formatting in the response (e.g., if it still returns ```json)
    let jsonString = rawResponse.trim();
    if (jsonString.startsWith('\`\`\`json')) {
      jsonString = jsonString.substring(7);
    }
    if (jsonString.startsWith('\`\`\`')) {
      jsonString = jsonString.substring(3);
    }
    if (jsonString.endsWith('\`\`\`')) {
      jsonString = jsonString.substring(0, jsonString.length - 3);
    }

    const parsedQuiz = JSON.parse(jsonString);

    res.status(200).json(parsedQuiz);
  } catch (error: any) {
    console.error('Quiz generation error:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
