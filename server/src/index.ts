import 'dotenv/config';
import express from 'express';
import cors from 'cors';

import { prisma } from './db';
import authRoutes from './routes/auth';
import notesRoutes from './routes/notes';
import ragRoutes from './routes/rag';
import quizRoutes from './routes/quiz';

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '50mb' })); // Large limit for massive document text

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/notes', notesRoutes);
app.use('/api/rag', ragRoutes);
app.use('/api/quiz', quizRoutes);

app.get('/health', async (req, res) => {
  let database = 'disconnected';
  try {
    await prisma.$queryRaw`SELECT 1`;
    database = 'connected';
  } catch {
    database = 'disconnected';
  }
  res.status(200).json({ status: 'OK', message: 'LexiLens AI Server running', database });
});

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
