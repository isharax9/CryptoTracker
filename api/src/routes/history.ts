import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { z } from 'zod';
import { basicAuth } from '../auth';

const router = Router();
const prisma = new PrismaClient();

const VALID_SYMBOLS = ['BTC', 'ETH', 'SOL'] as const;
const VALID_RANGES = ['24h', '7d', '30d'] as const;

const querySchema = z.object({
    symbol: z.enum(VALID_SYMBOLS),
    range: z.enum(VALID_RANGES).default('24h'),
});

function getRangeStart(range: string): Date {
    const now = new Date();
    switch (range) {
        case '7d':
            now.setDate(now.getDate() - 7);
            break;
        case '30d':
            now.setDate(now.getDate() - 30);
            break;
        default: // 24h
            now.setHours(now.getHours() - 24);
    }
    return now;
}

router.get('/', basicAuth, async (req, res) => {
    const result = querySchema.safeParse(req.query);

    if (!result.success) {
        return res.status(400).json({
            error: 'Invalid query parameters',
            details: result.error.flatten().fieldErrors,
        });
    }

    const { symbol, range } = result.data;
    const from = getRangeStart(range);

    try {
        const prices = await prisma.price.findMany({
            where: {
                symbol,
                timestamp: { gte: from },
            },
            orderBy: { timestamp: 'asc' },
            select: {
                price: true,
                timestamp: true,
            },
        });

        const formatted = prices.map((p) => ({
            price: parseFloat(p.price.toString()),
            timestamp: Math.floor(p.timestamp.getTime() / 1000),
        }));

        return res.json(formatted);
    } catch (err) {
        console.error('[history] DB error:', err);
        return res.status(500).json({ error: 'Failed to retrieve history' });
    }
});

export default router;
