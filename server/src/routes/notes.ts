import crypto from 'crypto';
import { Router } from 'express';
import { prisma } from '../db';
import { requireAuth, type AuthenticatedRequest } from '../lib/auth';
import { deleteDocumentEmbeddings } from '../lib/chroma';

const router = Router();

router.use(requireAuth);

const MAX_IMPORT_NOTES = 100;
const MAX_SUMMARY_CHARS = 200000;
const MAX_FLASHCARDS = 100;

function makePreview(content: string): string {
  const snippet = content.slice(0, 400).replace(/\s+/g, ' ').trim();
  return snippet.length > 150 ? snippet.slice(0, 150).trimEnd() + '...' : snippet;
}

function serializeNote(note: {
  id: string;
  title: string;
  content: string;
  preview: string;
  summary: string | null;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: note.id,
    title: note.title,
    content: note.content,
    preview: note.preview,
    summary: note.summary,
    createdAt: note.createdAt.getTime(),
    updatedAt: note.updatedAt.getTime(),
  };
}

// List all notes for the authenticated user
router.get('/', async (req: AuthenticatedRequest, res) => {
  try {
    const notes = await prisma.note.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
    });
    res.status(200).json({ notes: notes.map(serializeNote) });
  } catch (error: any) {
    console.error('List notes error:', error);
    res.status(500).json({ error: 'Failed to load notes.' });
  }
});

// Import legacy notes from browser IndexedDB (idempotent, bounded batch, preserves IDs when free)
router.post('/import', async (req: AuthenticatedRequest, res) => {
  try {
    const incoming = req.body?.notes;
    if (!Array.isArray(incoming)) {
      res.status(400).json({ error: 'notes must be an array.' });
      return;
    }

    if (incoming.length > MAX_IMPORT_NOTES) {
      res.status(400).json({ error: `Cannot import more than ${MAX_IMPORT_NOTES} notes per request.` });
      return;
    }

    const candidates: Array<{
      requestedId: string;
      title: string;
      content: string;
      createdAt: Date;
    }> = [];
    let skipped = 0;

    for (const item of incoming) {
      const title = typeof item?.title === 'string' ? item.title.trim().slice(0, 255) : '';
      const content = typeof item?.content === 'string' ? item.content : '';
      if (!title || !content.trim()) {
        skipped++;
        continue;
      }

      const requestedId =
        typeof item?.id === 'string' && item.id.trim().length > 0 && item.id.length <= 191
          ? item.id.trim()
          : crypto.randomUUID();
      const createdAt =
        typeof item?.createdAt === 'number' && Number.isFinite(item.createdAt)
          ? new Date(item.createdAt)
          : new Date();

      candidates.push({ requestedId, title, content, createdAt });
    }

    const importedIds: string[] = [];
    let imported = 0;

    if (candidates.length > 0) {
      const existingRows = await prisma.note.findMany({
        where: { id: { in: candidates.map((c) => c.requestedId) } },
        select: { id: true, userId: true },
      });
      const ownerById = new Map(existingRows.map((row) => [row.id, row.userId]));
      const seenBatchIds = new Set<string>();
      const toCreate: Array<{
        id: string;
        userId: string;
        title: string;
        content: string;
        preview: string;
        createdAt: Date;
      }> = [];

      for (const c of candidates) {
        const existingOwner = ownerById.get(c.requestedId);
        if (existingOwner === req.user!.id || seenBatchIds.has(c.requestedId)) {
          importedIds.push(c.requestedId);
          skipped++;
          continue;
        }

        const finalId = existingOwner ? crypto.randomUUID() : c.requestedId;
        seenBatchIds.add(c.requestedId);
        toCreate.push({
          id: finalId,
          userId: req.user!.id,
          title: c.title,
          content: c.content,
          preview: makePreview(c.content),
          createdAt: c.createdAt,
        });
        importedIds.push(c.requestedId);
      }

      if (toCreate.length > 0) {
        const created = await prisma.note.createMany({
          data: toCreate,
          skipDuplicates: true,
        });
        imported = created.count;
      }
    }

    const notes = await prisma.note.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
    });

    res.status(200).json({
      imported,
      skipped,
      importedIds,
      notes: notes.map(serializeNote),
    });
  } catch (error: any) {
    console.error('Import notes error:', error);
    res.status(500).json({ error: 'Failed to import notes.' });
  }
});

// Get a single note
router.get('/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const id = String(req.params.id);
    const note = await prisma.note.findFirst({
      where: { id, userId: req.user!.id },
    });
    if (!note) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }
    res.status(200).json({ note: serializeNote(note) });
  } catch (error: any) {
    console.error('Get note error:', error);
    res.status(500).json({ error: 'Failed to load note.' });
  }
});

// Create a note
router.post('/', async (req: AuthenticatedRequest, res) => {
  try {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 255) : '';
    const content = typeof req.body?.content === 'string' ? req.body.content : '';

    if (!title || !content.trim()) {
      res.status(400).json({ error: 'Title and content are required.' });
      return;
    }

    const note = await prisma.note.create({
      data: {
        userId: req.user!.id,
        title,
        content,
        preview: makePreview(content),
      },
    });

    res.status(201).json({ note: serializeNote(note) });
  } catch (error: any) {
    console.error('Create note error:', error);
    res.status(500).json({ error: 'Failed to save note.' });
  }
});

// Update note title and/or cached summary
router.patch('/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.note.findFirst({
      where: { id, userId: req.user!.id },
    });
    if (!existing) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }

    const data: { title?: string; summary?: string | null } = {};
    if (typeof req.body?.title === 'string') {
      const trimmed = req.body.title.trim().slice(0, 255);
      if (!trimmed) {
        res.status(400).json({ error: 'Title cannot be empty.' });
        return;
      }
      data.title = trimmed;
    }
    if (typeof req.body?.summary === 'string' || req.body?.summary === null) {
      if (typeof req.body.summary === 'string' && req.body.summary.length > MAX_SUMMARY_CHARS) {
        res.status(400).json({ error: 'Summary exceeds maximum allowed length.' });
        return;
      }
      data.summary = req.body.summary;
    }

    const updated = await prisma.note.update({
      where: { id },
      data,
    });

    res.status(200).json({ note: serializeNote(updated) });
  } catch (error: any) {
    console.error('Update note error:', error);
    res.status(500).json({ error: 'Failed to update note.' });
  }
});

// Delete a note (cascades chat, quizzes, flashcards; best-effort removes ChromaDB vectors)
router.delete('/:id', async (req: AuthenticatedRequest, res) => {
  try {
    const id = String(req.params.id);
    const existing = await prisma.note.findFirst({
      where: { id, userId: req.user!.id },
    });
    if (!existing) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }

    await prisma.note.delete({ where: { id } });
    await deleteDocumentEmbeddings(id);

    res.status(200).json({ deleted: true, id });
  } catch (error: any) {
    console.error('Delete note error:', error);
    res.status(500).json({ error: 'Failed to delete note.' });
  }
});

// Chat message history for a note
router.get('/:id/chat', async (req: AuthenticatedRequest, res) => {
  try {
    const noteId = String(req.params.id);
    const note = await prisma.note.findFirst({ where: { id: noteId, userId: req.user!.id } });
    if (!note) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }

    const messages = await prisma.chatMessage.findMany({
      where: { noteId, userId: req.user!.id },
      orderBy: { createdAt: 'asc' },
    });

    res.status(200).json({
      messages: messages.map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        createdAt: m.createdAt.getTime(),
      })),
    });
  } catch (error: any) {
    console.error('Load chat history error:', error);
    res.status(500).json({ error: 'Failed to load chat history.' });
  }
});

router.post('/:id/chat', async (req: AuthenticatedRequest, res) => {
  try {
    const noteId = String(req.params.id);
    const role = req.body?.role;
    const content = typeof req.body?.content === 'string' ? req.body.content : '';

    if ((role !== 'user' && role !== 'assistant') || !content.trim()) {
      res.status(400).json({ error: 'Valid role and content are required.' });
      return;
    }

    const note = await prisma.note.findFirst({ where: { id: noteId, userId: req.user!.id } });
    if (!note) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }

    const message = await prisma.chatMessage.create({
      data: { noteId, userId: req.user!.id, role, content },
    });

    res.status(201).json({
      message: {
        id: message.id,
        role: message.role,
        content: message.content,
        createdAt: message.createdAt.getTime(),
      },
    });
  } catch (error: any) {
    console.error('Save chat message error:', error);
    res.status(500).json({ error: 'Failed to save chat message.' });
  }
});

router.delete('/:id/chat', async (req: AuthenticatedRequest, res) => {
  try {
    const noteId = String(req.params.id);
    const note = await prisma.note.findFirst({ where: { id: noteId, userId: req.user!.id } });
    if (!note) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }

    await prisma.chatMessage.deleteMany({ where: { noteId, userId: req.user!.id } });
    res.status(200).json({ cleared: true });
  } catch (error: any) {
    console.error('Clear chat history error:', error);
    res.status(500).json({ error: 'Failed to clear chat history.' });
  }
});

// Flashcard deck persistence for a note
router.get('/:id/flashcards', async (req: AuthenticatedRequest, res) => {
  try {
    const noteId = String(req.params.id);
    const note = await prisma.note.findFirst({ where: { id: noteId, userId: req.user!.id } });
    if (!note) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }

    const deck = await prisma.flashcardSet.findUnique({ where: { noteId } });
    res.status(200).json({ flashcards: deck ? deck.cards : null });
  } catch (error: any) {
    console.error('Load flashcards error:', error);
    res.status(500).json({ error: 'Failed to load flashcards.' });
  }
});

router.put('/:id/flashcards', async (req: AuthenticatedRequest, res) => {
  try {
    const noteId = String(req.params.id);
    const flashcards = req.body?.flashcards;
    if (!Array.isArray(flashcards) || flashcards.length === 0 || flashcards.length > MAX_FLASHCARDS) {
      res.status(400).json({ error: `flashcards must be an array of 1 to ${MAX_FLASHCARDS} cards.` });
      return;
    }

    const sanitizedCards: Array<{ question: string; answer: string }> = [];
    for (const card of flashcards) {
      if (
        !card ||
        typeof card !== 'object' ||
        typeof card.question !== 'string' ||
        typeof card.answer !== 'string' ||
        !card.question.trim() ||
        !card.answer.trim()
      ) {
        res.status(400).json({ error: 'Each flashcard must include non-empty string question and answer fields.' });
        return;
      }
      sanitizedCards.push({
        question: card.question.trim().slice(0, 4000),
        answer: card.answer.trim().slice(0, 4000),
      });
    }

    const note = await prisma.note.findFirst({ where: { id: noteId, userId: req.user!.id } });
    if (!note) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }

    const deck = await prisma.flashcardSet.upsert({
      where: { noteId },
      update: { cards: sanitizedCards },
      create: { noteId, userId: req.user!.id, cards: sanitizedCards },
    });

    res.status(200).json({ flashcards: deck.cards });
  } catch (error: any) {
    console.error('Save flashcards error:', error);
    res.status(500).json({ error: 'Failed to save flashcards.' });
  }
});

// Quiz results history for a note
router.get('/:id/quiz-results', async (req: AuthenticatedRequest, res) => {
  try {
    const noteId = String(req.params.id);
    const note = await prisma.note.findFirst({ where: { id: noteId, userId: req.user!.id } });
    if (!note) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }

    const results = await prisma.quizResult.findMany({
      where: { noteId, userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
    });

    res.status(200).json({
      results: results.map((r) => ({
        id: r.id,
        score: r.score,
        total: r.total,
        createdAt: r.createdAt.getTime(),
      })),
    });
  } catch (error: any) {
    console.error('Load quiz results error:', error);
    res.status(500).json({ error: 'Failed to load quiz results.' });
  }
});

router.post('/:id/quiz-results', async (req: AuthenticatedRequest, res) => {
  try {
    const noteId = String(req.params.id);
    const score = Number(req.body?.score);
    const total = Number(req.body?.total);

    if (
      !Number.isInteger(score) ||
      !Number.isInteger(total) ||
      total <= 0 ||
      score < 0 ||
      score > total
    ) {
      res.status(400).json({ error: 'Valid integer score and total are required.' });
      return;
    }

    const note = await prisma.note.findFirst({ where: { id: noteId, userId: req.user!.id } });
    if (!note) {
      res.status(404).json({ error: 'Note not found.' });
      return;
    }

    const result = await prisma.quizResult.create({
      data: { noteId, userId: req.user!.id, score, total },
    });

    res.status(201).json({
      result: {
        id: result.id,
        score: result.score,
        total: result.total,
        createdAt: result.createdAt.getTime(),
      },
    });
  } catch (error: any) {
    console.error('Save quiz result error:', error);
    res.status(500).json({ error: 'Failed to save quiz result.' });
  }
});

export default router;
