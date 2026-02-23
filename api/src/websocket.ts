import { IncomingMessage, Server } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { getCurrentPrices } from './priceService';

const allowedOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:3000').split(',');

let wss: WebSocketServer;

export function initWebSocket(server: Server): void {
    wss = new WebSocketServer({ server, path: '/ws' });

    wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
        const origin = req.headers.origin;

        // Validate origin
        if (origin && !allowedOrigins.includes(origin)) {
            console.warn(`[ws] Rejected connection from origin: ${origin}`);
            ws.close(1008, 'Origin not allowed');
            return;
        }

        const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
        console.log(`[ws] Client connected from ${clientIp}`);

        // Send current prices immediately on connect
        const currentData = getCurrentPrices();
        if (currentData.length > 0) {
            ws.send(JSON.stringify({ event: 'price_update', data: currentData }));
        }

        // Setup ping/pong keep-alive
        let isAlive = true;
        ws.on('pong', () => { isAlive = true; });

        const pingInterval = setInterval(() => {
            if (!isAlive) {
                console.log('[ws] Client ping timeout, terminating');
                ws.terminate();
                clearInterval(pingInterval);
                return;
            }
            isAlive = false;
            ws.ping();
        }, 30000);

        ws.on('close', () => {
            clearInterval(pingInterval);
            console.log(`[ws] Client disconnected from ${clientIp}`);
        });

        ws.on('error', (err) => {
            console.error('[ws] WebSocket error:', err.message);
            clearInterval(pingInterval);
        });
    });

    console.log('[ws] WebSocket server initialized at /ws');
}

export function broadcast(data: object): void {
    if (!wss) return;
    const message = JSON.stringify(data);
    wss.clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(message);
        }
    });
}
