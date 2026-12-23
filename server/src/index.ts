import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import cors from 'cors';

import { prisma } from './db';
import { requireAuth } from './lib/auth';
import authRoutes from './routes/auth';
import notesRoutes from './routes/notes';
import ragRoutes from './routes/rag';
import quizRoutes from './routes/quiz';

if (!process.env.AUTH_SECRET) {
  console.error('Fatal: AUTH_SECRET environment variable is required.');
  process.exit(1);
}

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());

// Scope body size limits tightly on public auth routes while keeping large document uploads working
app.use('/api/auth', express.json({ limit: '16kb' }), authRoutes);
app.use('/api/notes', express.json({ limit: '50mb' }), notesRoutes);
app.use('/api/rag', express.json({ limit: '50mb' }), requireAuth, ragRoutes);
app.use('/api/quiz', express.json({ limit: '50mb' }), requireAuth, quizRoutes);

app.get('/health', async (_req, res) => {
  let database = 'disconnected';
  try {
    await prisma.$queryRaw`SELECT 1`;
    database = 'connected';
  } catch {
    database = 'disconnected';
  }
  const statusCode = database === 'connected' ? 200 : 503;
  res.status(statusCode).json({
    status: database === 'connected' ? 'OK' : 'DEGRADED',
    message: 'LexiBuddy AI Server running',
    database,
  });
});

// Return clean JSON for body-parser errors (413 payload too large, 400 invalid JSON)
app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
  if (err?.type === 'entity.too.large') {
    res.status(413).json({ error: 'Request payload too large.' });
    return;
  }
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ error: 'Invalid JSON request body.' });
    return;
  }
  next(err);
});

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
