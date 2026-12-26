import { Router } from 'express';
import { prisma } from '../db';
import {
  hashPassword,
  verifyPassword,
  signToken,
  requireAuth,
  type AuthenticatedRequest,
} from '../lib/auth';
import { createRateLimiter } from '../lib/rateLimit';

const router = Router();

const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 30,
  message: 'Too many authentication attempts. Please try again in a few minutes.',
});

function serializeUser(user: { id: string; email: string; name: string | null; createdAt: Date }) {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    createdAt: user.createdAt.getTime(),
  };
}

router.post('/register', authLimiter, async (req, res) => {
  try {
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';

    if (!rawEmail || !rawEmail.includes('@')) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }

    if (password.length > 128) {
      res.status(400).json({ error: 'Password must be 128 characters or fewer.' });
      return;
    }

    const existing = await prisma.user.findUnique({ where: { email: rawEmail } });
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const user = await prisma.user.create({
      data: {
        email: rawEmail,
        password: await hashPassword(password),
        name: name || rawEmail.split('@')[0],
      },
      select: { id: true, email: true, name: true, createdAt: true },
    });

    const token = signToken({ id: user.id, email: user.email });
    res.status(201).json({ token, user: serializeUser(user) });
  } catch (error: any) {
    console.error('Register error:', error);
    res.status(500).json({ error: 'Failed to create account.' });
  }
});

router.post('/login', authLimiter, async (req, res) => {
  try {
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!rawEmail || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    if (password.length > 128) {
      res.status(400).json({ error: 'Invalid email or password.' });
      return;
    }

    const user = await prisma.user.findUnique({ where: { email: rawEmail } });
    if (!user || !(await verifyPassword(password, user.password))) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signToken({ id: user.id, email: user.email });
    res.status(200).json({ token, user: serializeUser(user) });
  } catch (error: any) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Failed to sign in.' });
  }
});

router.get('/me', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { id: true, email: true, name: true, createdAt: true },
    });

    if (!user) {
      res.status(401).json({ error: 'Account not found.' });
      return;
    }

    res.status(200).json({ user: serializeUser(user) });
  } catch (error: any) {
    console.error('Auth me error:', error);
    res.status(500).json({ error: 'Failed to load profile.' });
  }
});

export default router;
