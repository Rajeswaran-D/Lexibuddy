import express from 'express';
import cors from 'cors';

require('dotenv').config();

import ragRoutes from './routes/rag';
import quizRoutes from './routes/quiz';

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '50mb' })); // Large limit for massive document text

// API Routes
app.use('/api/rag', ragRoutes);
app.use('/api/quiz', quizRoutes);

app.get('/health', (req, res) => {
  res.status(200).json({ status: 'OK', message: 'LexiLens AI Server running' });
});

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
