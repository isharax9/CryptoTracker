import 'dotenv/config';
import http from 'http';
import app from './app';
import { initWebSocket } from './websocket';
import { startPriceService } from './priceService';
import { startCleanupCron } from './cron';

const PORT = parseInt(process.env.PORT || '4000', 10);

const server = http.createServer(app);

// Attach WebSocket server
initWebSocket(server);

// Start Binance price stream + DB persistence
startPriceService();

// Start daily cleanup cron
startCleanupCron();

server.listen(PORT, () => {
    console.log(`[server] API running on port ${PORT}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('[server] SIGTERM received. Shutting down gracefully...');
    server.close(() => {
        console.log('[server] HTTP server closed');
        process.exit(0);
    });
});
