import cron from 'node-cron';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export function startCleanupCron(): void {
    // Run daily at midnight
    cron.schedule('0 0 * * *', async () => {
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        try {
            const result = await prisma.price.deleteMany({
                where: {
                    timestamp: { lt: thirtyDaysAgo },
                },
            });
            console.log(`[cron] Cleanup: deleted ${result.count} price records older than 30 days`);
        } catch (err) {
            console.error('[cron] Cleanup job failed:', err);
        }
    });

    console.log('[cron] Daily cleanup job scheduled (runs at midnight)');
}
