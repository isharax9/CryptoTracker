import { Request, Response, NextFunction } from 'express';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

/**
 * Basic Auth middleware.
 * Parses Authorization: Basic <base64(username:password)> header,
 * looks up user in DB, and validates password with bcrypt.
 */
export async function basicAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Basic ')) {
        res.setHeader('WWW-Authenticate', 'Basic realm="Crypto Tracker"');
        res.status(401).json({ error: 'Authentication required' });
        return;
    }

    try {
        const base64 = authHeader.slice(6);
        const decoded = Buffer.from(base64, 'base64').toString('utf-8');
        const colonIndex = decoded.indexOf(':');

        if (colonIndex < 0) {
            res.status(401).json({ error: 'Invalid credentials format' });
            return;
        }

        const username = decoded.slice(0, colonIndex);
        const password = decoded.slice(colonIndex + 1);

        if (!username || !password) {
            res.status(401).json({ error: 'Invalid credentials' });
            return;
        }

        const user = await prisma.user.findUnique({ where: { username } });

        if (!user) {
            // Constant-time comparison to prevent user enumeration
            await bcrypt.compare(password, '$2b$12$invalidhashfortimingnormalization');
            res.status(401).json({ error: 'Invalid credentials' });
            return;
        }

        const valid = await bcrypt.compare(password, user.passwordHash);

        if (!valid) {
            res.status(401).json({ error: 'Invalid credentials' });
            return;
        }

        // Attach user info to request
        (req as Request & { user: { id: string; username: string } }).user = {
            id: user.id,
            username: user.username,
        };

        next();
    } catch (err) {
        console.error('[auth] Error during authentication:', err);
        res.status(500).json({ error: 'Authentication error' });
    }
}
