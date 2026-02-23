/**
 * Seed script: creates a default admin user.
 * Run: npm run db:seed
 */
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
    const username = process.env.SEED_USERNAME || 'admin';
    const password = process.env.SEED_PASSWORD || 'changeme123';

    const existing = await prisma.user.findUnique({ where: { username } });
    if (existing) {
        console.log(`[seed] User "${username}" already exists. Skipping.`);
        return;
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await prisma.user.create({
        data: { username, passwordHash },
    });

    console.log(`[seed] Created user: ${user.username} (id: ${user.id})`);
}

main()
    .catch((e) => {
        console.error('[seed] Error:', e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
