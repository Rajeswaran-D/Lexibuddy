import { Router } from 'express';
import { PromptTemplate } from '@langchain/core/prompts';
import { StringOutputParser } from '@langchain/core/output_parsers';
import { RunnableSequence } from '@langchain/core/runnables';
import { pipeline } from '@xenova/transformers';
import { prisma } from '../db';
import { type AuthenticatedRequest } from '../lib/auth';
import { getCollection } from '../lib/chroma';
import { createGeminiModel, extractJson, truncateContent } from '../lib/llm';

const router = Router();

// Lazy load the embedding pipeline (cache in-flight Promise to avoid duplicate cold-start downloads)
let extractorPromise: Promise<any> | null = null;
const getExtractor = () => {
  if (!extractorPromise) {
    extractorPromise = pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2').catch((err) => {
      extractorPromise = null;
      throw err;
    });
  }
  return extractorPromise;
};

// Deduplicate concurrent embedding requests per documentId
const inFlightEmbeds = new Map<string, Promise<{ message: string; chunks?: number }>>();

function isValidId(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 191;
}

// Route: Embed Document
router.post('/embed', async (req: AuthenticatedRequest, res) => {
  try {
    const documentId = req.body?.documentId;
    const content = req.body?.content;

    if (!isValidId(documentId) || typeof content !== 'string' || !content.trim()) {
      res.status(400).json({ error: 'Valid documentId and content are required.' });
      return;
    }

    const ownedNote = await prisma.note.findFirst({
      where: { id: documentId, userId: req.user!.id },
      select: { id: true },
    });
    if (!ownedNote) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }

    const existingPromise = inFlightEmbeds.get(documentId);
    if (existingPromise) {
      const result = await existingPromise;
      res.status(200).json(result);
      return;
    }

    const embedTask = (async () => {
      const collection = await getCollection();
      const existing = await collection.get({ where: { documentId } });
      if (existing && existing.ids && existing.ids.length > 0) {
        return { message: 'Document already embedded' };
      }

      const { RecursiveCharacterTextSplitter } = await import('@langchain/textsplitters');
      const splitter = new RecursiveCharacterTextSplitter({
        chunkSize: 500,
        chunkOverlap: 100,
      });

      const docs = await splitter.createDocuments([truncateContent(content, 200000)]);
      const texts = docs.map((d) => d.pageContent);
      const embedder = await getExtractor();

      const embeddedResults = await Promise.all(
        texts.map((text, i) =>
          embedder(text, { pooling: 'mean', normalize: true }).then((output: any) => ({
            id: `${documentId}-${i}`,
            embedding: Array.from(output.data) as number[],
            metadata: { documentId },
          }))
        )
      );

      await collection.upsert({
        ids: embeddedResults.map((r) => r.id),
        embeddings: embeddedResults.map((r) => r.embedding),
        metadatas: embeddedResults.map((r) => r.metadata),
        documents: texts,
      });

      return { message: 'Document embedded successfully', chunks: texts.length };
    })();

    inFlightEmbeds.set(documentId, embedTask);
    try {
      const result = await embedTask;
      res.status(200).json(result);
    } finally {
      inFlightEmbeds.delete(documentId);
    }
  } catch (error) {
    console.error('Embed error:', error);
    res.status(500).json({ error: 'Failed to embed document.' });
  }
});

// Route: Query Document
router.post('/query', async (req: AuthenticatedRequest, res) => {
  try {
    const documentId = req.body?.documentId;
    const query = req.body?.query;

    if (!isValidId(documentId) || typeof query !== 'string' || !query.trim()) {
      res.status(400).json({ error: 'Valid documentId and query are required.' });
      return;
    }

    const ownedNote = await prisma.note.findFirst({
      where: { id: documentId, userId: req.user!.id },
      select: { id: true },
    });
    if (!ownedNote) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }

    const embedder = await getExtractor();
    const queryOutput = await embedder(truncateContent(query, 4000), { pooling: 'mean', normalize: true });
    const queryEmbedding = Array.from(queryOutput.data) as number[];

    const collection = await getCollection();
    const results = await collection.query({
      queryEmbeddings: [queryEmbedding],
      nResults: 8,
      where: { documentId },
    });

    const relevantDocs = (results.documents[0] as string[]) || [];
    const context = relevantDocs.join('\n\n');

    const model = createGeminiModel(0.2);

    const prompt = PromptTemplate.fromTemplate(`
      You are an expert AI teaching assistant built into LexiBuddy, a professional study platform.
      Your primary goal is to provide highly precise and accurate answers strictly based on the provided Context.
      
      Formatting Rules:
      1. Always use proper Markdown formatting. Use bold text for key terms.
      2. If explaining steps, use numbered lists or bullet points for clear alignment and readability. Break down complex paragraphs.
      3. CRITICAL: For any mathematical notation, formulas, or variables, YOU MUST use LaTeX formatting. 
         Use $...$ for inline math and $$...$$ for block math.
      4. If the user is just saying hello, greeting you (like "hi", "hello"), or asking a casual question, reply politely.
      5. If they ask a factual question and the answer is NOT in the Context, you can say "I couldn't find the exact answer in the document, but here is what I know..." and provide a helpful answer based on your general knowledge.

      Context:
      {context}

      Question: {query}
      Answer:
    `);

    const chain = RunnableSequence.from([prompt, model, new StringOutputParser()]);
    const answer = await chain.invoke({
      context,
      query: truncateContent(query, 4000),
    });

    res.status(200).json({ answer, contextChunks: relevantDocs.length });
  } catch (error) {
    console.error('Query error:', error);
    res.status(500).json({ error: 'Failed to answer question.' });
  }
});

// Route: Summarize Document
router.post('/summarize', async (req, res) => {
  try {
    const content = req.body?.content;

    if (typeof content !== 'string' || !content.trim()) {
      res.status(400).json({ error: 'Content is required.' });
      return;
    }

    const model = createGeminiModel(0.3);

    const prompt = PromptTemplate.fromTemplate(`
      You are an expert AI built into LexiBuddy, tasked with creating a highly effective, structured summary of the provided text.
      
      Formatting Rules:
      1. Always use proper Markdown formatting. Use bold text for key terms.
      2. Start with a brief, high-level overview paragraph.
      3. Follow with bullet points outlining the key concepts, main arguments, or crucial facts.
      4. ONLY use LaTeX formatting ($...$ and $$...$$) for true mathematical formulas or equations. Do NOT use LaTeX for text-based flowcharts, hierarchy diagrams, or plain text arrows.
      5. Keep it concise, professional, and easy to read.

      Text to summarize:
      {content}

      Summary:
    `);

    const chain = RunnableSequence.from([prompt, model, new StringOutputParser()]);
    const summary = await chain.invoke({ content: truncateContent(content) });

    res.status(200).json({ summary });
  } catch (error) {
    console.error('Summarize error:', error);
    res.status(500).json({ error: 'Failed to generate summary.' });
  }
});

// Route: Generate Flashcards
router.post('/flashcards', async (req, res) => {
  try {
    const content = req.body?.content;

    if (typeof content !== 'string' || !content.trim()) {
      res.status(400).json({ error: 'Content is required.' });
      return;
    }

    const model = createGeminiModel(0.3);

    const prompt = PromptTemplate.fromTemplate(`
      You are an expert AI built into LexiBuddy, tasked with creating study flashcards from the provided text.
      
      Extract exactly 10 key concepts or important facts from the text.
      Format the response strictly as a JSON array of objects, where each object has a "question" (string) and an "answer" (string).
      Do not include any other text, markdown blocks, or explanations outside the JSON array.
      
      Example format:
      [
        {{ "question": "What is the mitochondria?", "answer": "The powerhouse of the cell." }}
      ]

      Text to analyze:
      {content}
    `);

    const chain = RunnableSequence.from([prompt, model, new StringOutputParser()]);
    const result = await chain.invoke({ content: truncateContent(content) });
    const parsed = extractJson(result);

    if (
      !Array.isArray(parsed) ||
      parsed.length === 0 ||
      !parsed.every(
        (card: any) =>
          card &&
          typeof card === 'object' &&
          typeof card.question === 'string' &&
          typeof card.answer === 'string'
      )
    ) {
      res.status(502).json({ error: 'AI returned flashcards in an unexpected format.' });
      return;
    }

    res.status(200).json({ flashcards: parsed });
  } catch (error) {
    console.error('Flashcards error:', error);
    res.status(500).json({ error: 'Failed to generate flashcards.' });
  }
});

// Route: Generate Revision Questions
router.post('/revision/generate', async (req, res) => {
  try {
    const content = req.body?.content;

    if (typeof content !== 'string' || !content.trim()) {
      res.status(400).json({ error: 'Content is required.' });
      return;
    }

    const model = createGeminiModel(0.5);

    const prompt = PromptTemplate.fromTemplate(`
      You are an expert AI professor built into LexiBuddy.
      Based on the provided text, generate exactly 3 challenging short-answer questions.
      These questions should test the user's deep understanding of the core concepts, not just trivia.
      
      Return strictly a JSON array of strings (the questions). Do not include markdown blocks or any other text.
      Example: ["What is the main function of the mitochondria?", "Explain how photosynthesis works."]

      Text:
      {content}
    `);

    const chain = RunnableSequence.from([prompt, model, new StringOutputParser()]);
    const result = await chain.invoke({ content: truncateContent(content) });
    const parsed = extractJson(result);

    if (!Array.isArray(parsed) || parsed.length === 0 || !parsed.every((q) => typeof q === 'string' && q.trim())) {
      res.status(502).json({ error: 'AI returned revision questions in an unexpected format.' });
      return;
    }

    res.status(200).json({ questions: parsed });
  } catch (error) {
    console.error('Revision generate error:', error);
    res.status(500).json({ error: 'Failed to generate revision questions.' });
  }
});

// Route: Grade Revision Answers
router.post('/revision/grade', async (req, res) => {
  try {
    const content = req.body?.content;
    const qaPairs = req.body?.qaPairs;

    if (typeof content !== 'string' || !content.trim() || !Array.isArray(qaPairs) || qaPairs.length === 0) {
      res.status(400).json({ error: 'Valid content and non-empty qaPairs array are required.' });
      return;
    }

    if (qaPairs.length > 20) {
      res.status(400).json({ error: 'Too many questions submitted at once.' });
      return;
    }

    const validPairs = qaPairs.filter(
      (qa: any) =>
        qa &&
        typeof qa === 'object' &&
        typeof qa.question === 'string' &&
        typeof qa.answer === 'string'
    );
    if (validPairs.length !== qaPairs.length) {
      res.status(400).json({ error: 'Each qaPair must include string question and answer fields.' });
      return;
    }

    const model = createGeminiModel(0.2);

    const formattedQA = validPairs
      .map((qa: { question: string; answer: string }, i: number) =>
        `Q${i + 1}: ${truncateContent(qa.question, 1000)}\nStudent Answer: ${truncateContent(qa.answer, 4000)}`
      )
      .join('\n\n');

    const prompt = PromptTemplate.fromTemplate(`
      You are an expert AI professor built into LexiBuddy.
      You are grading a student's mock exam based on the source text.
      
      Source Text:
      {content}

      Student's Answers:
      {formattedQA}

      For each question, evaluate the student's answer for accuracy and completeness based ONLY on the Source Text.
      Return strictly a JSON array of objects, with each object containing:
      - "score": A number from 0 to 10 (10 being perfect).
      - "feedback": A short, encouraging sentence explaining what they got right and what they missed.

      Return exactly the same number of objects as there are questions, in the exact same order. Do not include markdown blocks or any other text outside the JSON array.
      
      Example:
      [
        {{ "score": 8, "feedback": "Great job! You identified X, but forgot to mention Y." }}
      ]
    `);

    const chain = RunnableSequence.from([prompt, model, new StringOutputParser()]);
    const result = await chain.invoke({
      content: truncateContent(content),
      formattedQA,
    });
    const parsed = extractJson(result);

    if (
      !Array.isArray(parsed) ||
      parsed.length !== validPairs.length ||
      !parsed.every(
        (g: any) =>
          g &&
          typeof g === 'object' &&
          typeof g.score === 'number' &&
          Number.isFinite(g.score) &&
          typeof g.feedback === 'string'
      )
    ) {
      res.status(502).json({ error: 'AI returned grades in an unexpected format.' });
      return;
    }

    res.status(200).json({ grades: parsed });
  } catch (error) {
    console.error('Revision grade error:', error);
    res.status(500).json({ error: 'Failed to grade revision answers.' });
  }
});

// Route: Companion Chat (Dashboard)
router.post('/companion', async (req: AuthenticatedRequest, res) => {
  try {
    const message = req.body?.message;
    const history = req.body?.history;
    const userContext = req.body?.userContext;

    if (typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'Message is required.' });
      return;
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { name: true, email: true },
    });
    const displayName = dbUser?.name || dbUser?.email?.split('@')[0] || 'Scholar';

    const model = createGeminiModel(0.7);

    const prompt = PromptTemplate.fromTemplate(`
      You are Lexi, a friendly, encouraging, and highly intelligent study companion built into LexiBuddy.
      Your goal is to help the user ({userName}) plan their study sessions, track progress, and stay motivated.
      Keep your answers relatively concise, conversational, and encouraging.

      Here is some context about the user's current study materials and progress:
      {userContext}

      Chat History:
      {history}

      User: {message}
      Lexi:
    `);

    const chain = RunnableSequence.from([prompt, model, new StringOutputParser()]);

    let formattedHistory = '';
    if (Array.isArray(history)) {
      formattedHistory = history
        .filter(
          (h: any) =>
            h &&
            typeof h === 'object' &&
            (h.role === 'user' || h.role === 'assistant') &&
            typeof h.content === 'string'
        )
        .slice(-16)
        .map((h: { role: string; content: string }) =>
          `${h.role === 'user' ? 'User' : 'Lexi'}: ${truncateContent(h.content, 2000)}`
        )
        .join('\n');
    }

    const safeContext =
      typeof userContext === 'string' && userContext.trim()
        ? truncateContent(userContext, 8000)
        : 'No study materials available yet.';

    const answer = await chain.invoke({
      userName: displayName,
      message: truncateContent(message, 4000),
      history: formattedHistory,
      userContext: safeContext,
    });

    res.status(200).json({ answer });
  } catch (error) {
    console.error('Companion chat error:', error);
    res.status(500).json({ error: 'Failed to generate companion response.' });
  }
});

export default router;
