import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { basicAuth } from '../auth';

const router = Router();
const prisma = new PrismaClient();

const registerSchema = z.object({
    username: z.string().min(3).max(32).regex(/^[a-zA-Z0-9_]+$/, 'Only letters, numbers, underscores'),
    password: z.string().min(8).max(128),
});

// GET /api/auth/me — verify credentials (used for login)
router.get('/me', basicAuth, (req, res) => {
    const user = (req as typeof req & { user: { id: string; username: string } }).user;
    res.json({ id: user.id, username: user.username });
});

// POST /api/auth/register — create a new user
router.post('/register', async (req, res) => {
    const result = registerSchema.safeParse(req.body);

    if (!result.success) {
        return res.status(400).json({
            error: 'Validation failed',
            details: result.error.flatten().fieldErrors,
        });
    }

    const { username, password } = result.data;

    try {
        const existing = await prisma.user.findUnique({ where: { username } });
        if (existing) {
            return res.status(409).json({ error: 'Username already taken' });
        }

        const passwordHash = await bcrypt.hash(password, 12);
        const user = await prisma.user.create({
            data: { username, passwordHash },
            select: { id: true, username: true, createdAt: true },
        });

        return res.status(201).json(user);
    } catch (err) {
        console.error('[auth/register] Error:', err);
        return res.status(500).json({ error: 'Registration failed' });
    }
});

export default router;
