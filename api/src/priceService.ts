import WebSocket from 'ws';
import { broadcast } from './websocket';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

interface PriceData {
    symbol: string;
    price: number;
    change5s: number;
    timestamp: number;
}

// In-memory price state
const currentPrices: Map<string, number> = new Map();
const previousPrices: Map<string, number> = new Map();

const SYMBOLS: Record<string, string> = {
    'btcusdt': 'BTC',
    'ethusdt': 'ETH',
    'solusdt': 'SOL',
};

const BINANCE_WS_URL = 'wss://stream.binance.com:9443/stream?streams=btcusdt@trade/ethusdt@trade/solusdt@trade';

let binanceWs: WebSocket | null = null;
let reconnectTimeout: NodeJS.Timeout | null = null;

function connectBinance(): void {
    console.log('[priceService] Connecting to Binance WebSocket...');

    binanceWs = new WebSocket(BINANCE_WS_URL);

    binanceWs.on('open', () => {
        console.log('[priceService] Connected to Binance WebSocket');
        if (reconnectTimeout) {
            clearTimeout(reconnectTimeout);
            reconnectTimeout = null;
        }
    });

    binanceWs.on('message', (data: WebSocket.RawData) => {
        try {
            const msg = JSON.parse(data.toString());
            const streamName: string = msg.stream;
            const symbol = SYMBOLS[streamName.split('@')[0]];

            if (!symbol) return;

            const price = parseFloat(msg.data.p);
            if (isNaN(price)) return;

            currentPrices.set(symbol, price);
        } catch (err) {
            console.error('[priceService] Error parsing Binance message:', err);
        }
    });

    binanceWs.on('error', (err) => {
        console.error('[priceService] Binance WebSocket error:', err.message);
    });

    binanceWs.on('close', () => {
        console.warn('[priceService] Binance WebSocket closed. Reconnecting in 5s...');
        scheduleReconnect();
    });
}

function scheduleReconnect(): void {
    if (!reconnectTimeout) {
        reconnectTimeout = setTimeout(() => {
            reconnectTimeout = null;
            connectBinance();
        }, 5000);
    }
}

export function getCurrentPrices(): PriceData[] {
    const now = Date.now();
    return Array.from(currentPrices.entries()).map(([symbol, price]) => {
        const prev = previousPrices.get(symbol) ?? price;
        return {
            symbol,
            price,
            change5s: parseFloat((price - prev).toFixed(2)),
            timestamp: Math.floor(now / 1000),
        };
    });
}

export function startPriceService(): void {
    connectBinance();

    // Every 5 seconds: snapshot previous prices and broadcast to clients
    setInterval(() => {
        const snapshot = getCurrentPrices();

        // Update previous prices for next delta calculation
        currentPrices.forEach((price, symbol) => {
            previousPrices.set(symbol, price);
        });

        if (snapshot.length > 0) {
            broadcast({ event: 'price_update', data: snapshot });
        }
    }, 5000);

    // Every 1 minute: persist current prices to DB
    setInterval(async () => {
        const snapshot = getCurrentPrices();
        if (snapshot.length === 0) return;

        try {
            await prisma.price.createMany({
                data: snapshot.map((p) => ({
                    symbol: p.symbol,
                    price: p.price,
                    timestamp: new Date(p.timestamp * 1000),
                })),
            });
            console.log(`[priceService] Persisted ${snapshot.length} price records to DB`);
        } catch (err) {
            console.error('[priceService] Failed to persist prices:', err);
        }
    }, 60 * 1000);
}
