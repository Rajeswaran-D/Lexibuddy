import { Router } from 'express';
import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import { PromptTemplate } from '@langchain/core/prompts';
import { StringOutputParser } from '@langchain/core/output_parsers';
import { RunnableSequence } from '@langchain/core/runnables';
import { pipeline } from '@xenova/transformers';
import { ChromaClient } from 'chromadb';

const router = Router();

// Initialize Chroma DB Client
const chroma = new ChromaClient({ path: 'http://localhost:8000' });
const COLLECTION_NAME = 'lexilens_documents';

async function getCollection() {
  return await chroma.getOrCreateCollection({
    name: COLLECTION_NAME,
    metadata: { "hnsw:space": "cosine" },
    embeddingFunction: { generate: async (texts: string[]) => texts.map(() => new Array(384).fill(0)) } as any
  });
}

// Lazy load the embedding pipeline
let extractor: any = null;
const getExtractor = async () => {
  if (!extractor) {
    // Xenova/all-MiniLM-L6-v2 is ultra fast and creates 384-dimensional embeddings
    extractor = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
  }
  return extractor;
};

// Route: Embed Document
router.post('/embed', async (req, res) => {
  try {
    const { documentId, content } = req.body;
    
    if (!documentId || !content) {
      return res.status(400).json({ error: 'Missing documentId or content' });
    }

    const collection = await getCollection();
    const existing = await collection.get({ where: { documentId } });
    if (existing && existing.ids && existing.ids.length > 0) {
      return res.status(200).json({ message: 'Document already embedded' });
    }

    // Split text into chunks optimized for general documents
    const splitter = new RecursiveCharacterTextSplitter({
      chunkSize: 1000,
      chunkOverlap: 200,
    });
    
    const docs = await splitter.createDocuments([content]);
    const texts = docs.map(d => d.pageContent);
    
    const embedder = await getExtractor();
    
    const ids = [];
    const embeddings = [];
    const metadatas = [];

    for (let i = 0; i < texts.length; i++) {
      const output = await embedder(texts[i], { pooling: 'mean', normalize: true });
      const embeddingArray = Array.from(output.data) as number[];
      
      ids.push(`${documentId}-${i}`);
      embeddings.push(embeddingArray);
      metadatas.push({ documentId });
    }
    
    await collection.upsert({
      ids,
      embeddings,
      metadatas,
      documents: texts,
    });
    
    res.status(200).json({ message: 'Document embedded successfully', chunks: texts.length });
  } catch (error: any) {
    console.error('Embed error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Route: Query Document
router.post('/query', async (req, res) => {
  try {
    const { documentId, query } = req.body;
    
    if (!documentId || !query) {
      return res.status(400).json({ error: 'Missing documentId or query' });
    }

    const embedder = await getExtractor();
    
    // Get query embedding
    const queryOutput = await embedder(query, { pooling: 'mean', normalize: true });
    const queryEmbedding = Array.from(queryOutput.data) as number[];
    
    // Search ChromaDB
    const collection = await getCollection();
    const results = await collection.query({
      queryEmbeddings: [queryEmbedding],
      nResults: 5,
      where: { documentId }
    });
    
    const relevantDocs = (results.documents[0] as string[]) || [];
    const context = relevantDocs.join('\n\n');

    // Setup Gemini LLM for chatting (this still requires the valid API key)
    const model = new ChatGoogleGenerativeAI({
      model: 'gemini-3.5-flash',
      apiKey: process.env.GEMINI_API_KEY,
      temperature: 0.2, // lowered temperature for more precise academic answers
    });

    const prompt = PromptTemplate.fromTemplate(`
      You are an expert AI teaching assistant built into LexiLens, a professional study platform.
      Your primary goal is to provide highly precise and accurate answers strictly based on the provided Context.
      
      Formatting Rules:
      1. Always use proper Markdown formatting. Use bold text for key terms.
      2. If explaining steps, use numbered lists or bullet points for clear alignment and readability.
      3. CRITICAL: For any mathematical notation, formulas, or variables, YOU MUST use LaTeX formatting. 
         Use $...$ for inline math and $$...$$ for block math.
      4. STRICT RULE: If the answer is not contained within the Context, you MUST say "I couldn't find the exact answer in this document." Do not attempt to guess or hallucinate.
      5. Cite specific parts of the context if applicable.

      Context:
      {context}

      Question: {query}
      Answer:
    `);

    const chain = RunnableSequence.from([
      prompt,
      model,
      new StringOutputParser()
    ]);

    const answer = await chain.invoke({
      context: context,
      query: query
    });

    res.status(200).json({ answer, contextChunks: relevantDocs.length });
  } catch (error: any) {
    console.error('Query error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Route: Summarize Document
router.post('/summarize', async (req, res) => {
  try {
    const { content } = req.body;
    
    if (!content) {
      return res.status(400).json({ error: 'Missing content' });
    }

    const model = new ChatGoogleGenerativeAI({
      model: 'gemini-3.5-flash',
      apiKey: process.env.GEMINI_API_KEY,
      temperature: 0.3,
    });

    const prompt = PromptTemplate.fromTemplate(`
      You are an expert AI built into LexiLens, tasked with creating a highly effective, structured summary of the provided text.
      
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

    const chain = RunnableSequence.from([
      prompt,
      model,
      new StringOutputParser()
    ]);

    const summary = await chain.invoke({ content });

    res.status(200).json({ summary });
  } catch (error: any) {
    console.error('Summarize error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Route: Generate Flashcards
router.post('/flashcards', async (req, res) => {
  try {
    const { content } = req.body;
    
    if (!content) {
      return res.status(400).json({ error: 'Missing content' });
    }

    const model = new ChatGoogleGenerativeAI({
      model: 'gemini-3.5-flash',
      apiKey: process.env.GEMINI_API_KEY,
      temperature: 0.3,
    });

    const prompt = PromptTemplate.fromTemplate(`
      You are an expert AI built into LexiLens, tasked with creating study flashcards from the provided text.
      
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

    const chain = RunnableSequence.from([
      prompt,
      model,
      new StringOutputParser()
    ]);

    const result = await chain.invoke({ content });
    
    // Parse the JSON string (safely handling potential markdown backticks)
    let cleanJsonStr = result.trim();
    if (cleanJsonStr.startsWith('\`\`\`')) {
       cleanJsonStr = cleanJsonStr.replace(/^\`\`\`json\n?/, '').replace(/^\`\`\`\n?/, '').replace(/\`\`\`$/, '').trim();
    }
    
    const flashcards = JSON.parse(cleanJsonStr);

    res.status(200).json({ flashcards });
  } catch (error: any) {
    console.error('Flashcards error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Route: Generate Revision Questions
router.post('/revision/generate', async (req, res) => {
  try {
    const { content } = req.body;
    
    if (!content) {
      return res.status(400).json({ error: 'Missing content' });
    }

    const model = new ChatGoogleGenerativeAI({
      model: 'gemini-3.5-flash',
      apiKey: process.env.GEMINI_API_KEY,
      temperature: 0.5,
    });

    const prompt = PromptTemplate.fromTemplate(`
      You are an expert AI professor built into LexiLens.
      Based on the provided text, generate exactly 3 challenging short-answer questions.
      These questions should test the user's deep understanding of the core concepts, not just trivia.
      
      Return strictly a JSON array of strings (the questions). Do not include markdown blocks or any other text.
      Example: ["What is the main function of the mitochondria?", "Explain how photosynthesis works."]

      Text:
      {content}
    `);

    const chain = RunnableSequence.from([prompt, model, new StringOutputParser()]);
    const result = await chain.invoke({ content });
    
    let cleanJsonStr = result.trim();
    if (cleanJsonStr.startsWith('\`\`\`')) {
       cleanJsonStr = cleanJsonStr.replace(/^\`\`\`json\n?/, '').replace(/^\`\`\`\n?/, '').replace(/\`\`\`$/, '').trim();
    }
    
    const questions = JSON.parse(cleanJsonStr);
    res.status(200).json({ questions });
  } catch (error: any) {
    console.error('Revision generate error:', error);
    res.status(500).json({ error: error.message });
  }
});

// Route: Grade Revision Answers
router.post('/revision/grade', async (req, res) => {
  try {
    const { content, qaPairs } = req.body;
    
    if (!content || !qaPairs) {
      return res.status(400).json({ error: 'Missing content or qaPairs' });
    }

    const model = new ChatGoogleGenerativeAI({
      model: 'gemini-3.5-flash',
      apiKey: process.env.GEMINI_API_KEY,
      temperature: 0.2,
    });

    const formattedQA = qaPairs.map((qa: any, i: number) => `Q${i+1}: ${qa.question}\nStudent Answer: ${qa.answer}`).join('\n\n');

    const prompt = PromptTemplate.fromTemplate(`
      You are an expert AI professor built into LexiLens.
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
    const result = await chain.invoke({ content, formattedQA });
    
    let cleanJsonStr = result.trim();
    if (cleanJsonStr.startsWith('\`\`\`')) {
       cleanJsonStr = cleanJsonStr.replace(/^\`\`\`json\n?/, '').replace(/^\`\`\`\n?/, '').replace(/\`\`\`$/, '').trim();
    }
    
    const grades = JSON.parse(cleanJsonStr);
    res.status(200).json({ grades });
  } catch (error: any) {
    console.error('Revision grade error:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
