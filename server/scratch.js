require('dotenv').config();
const { ChatGoogleGenerativeAI } = require('@langchain/google-genai');

try {
  console.log('Key configured:', Boolean(process.env.GEMINI_API_KEY));
  const model = new ChatGoogleGenerativeAI({
    modelName: 'gemini-1.5-flash',
    apiKey: process.env.GEMINI_API_KEY,
    temperature: 0.3,
  });
  console.log('Model instantiated successfully');
} catch (error) {
  console.error('Error:', error);
}
