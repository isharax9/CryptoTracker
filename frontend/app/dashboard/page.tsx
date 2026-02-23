'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import PriceCard from '@/components/PriceCard';

interface PriceUpdate {
    symbol: string;
    price: number;
    change5s: number;
    timestamp: number;
}

interface PriceMap {
    [symbol: string]: PriceUpdate;
}

const COINS = [
    { symbol: 'BTC', coinName: 'Bitcoin', icon: '₿' },
    { symbol: 'ETH', coinName: 'Ethereum', icon: 'Ξ' },
    { symbol: 'SOL', coinName: 'Solana', icon: '◎' },
];

const WS_RECONNECT_DELAY = 3000;

export default function DashboardPage() {
    const router = useRouter();
    const [auth, setAuth] = useState<string | null>(null);
    const [prices, setPrices] = useState<PriceMap>({});
    const [wsStatus, setWsStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');
    const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
    const wsRef = useRef<WebSocket | null>(null);
    const reconnectRef = useRef<NodeJS.Timeout | null>(null);
    const mountedRef = useRef(true);

    const WS_URL = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:4000';

    // Auth guard
    useEffect(() => {
        const stored = sessionStorage.getItem('auth');
        if (!stored) {
            router.replace('/');
            return;
        }
        setAuth(stored);
    }, [router]);

    // WebSocket connection
    useEffect(() => {
        if (!auth) return;

        mountedRef.current = true;

        function connect() {
            if (!mountedRef.current) return;
            setWsStatus('connecting');

            const ws = new WebSocket(`${WS_URL}/ws`);
            wsRef.current = ws;

            ws.onopen = () => {
                if (!mountedRef.current) { ws.close(); return; }
                setWsStatus('connected');
                if (reconnectRef.current) {
                    clearTimeout(reconnectRef.current);
                    reconnectRef.current = null;
                }
            };

            ws.onmessage = (event) => {
                try {
                    const msg = JSON.parse(event.data);
                    if (msg.event === 'price_update' && Array.isArray(msg.data)) {
                        setPrices((prev) => {
                            const next = { ...prev };
                            msg.data.forEach((p: PriceUpdate) => {
                                next[p.symbol] = p;
                            });
                            return next;
                        });
                        setLastUpdated(new Date());
                    }
                } catch {
                    // ignore parse errors
                }
            };

            ws.onclose = () => {
                if (!mountedRef.current) return;
                setWsStatus('disconnected');
                reconnectRef.current = setTimeout(() => {
                    if (mountedRef.current) connect();
                }, WS_RECONNECT_DELAY);
            };

            ws.onerror = () => {
                ws.close();
            };
        }

        connect();

        return () => {
            mountedRef.current = false;
            if (reconnectRef.current) clearTimeout(reconnectRef.current);
            if (wsRef.current) wsRef.current.close();
        };
    }, [auth, WS_URL]);

    const handleLogout = () => {
        sessionStorage.removeItem('auth');
        router.replace('/');
    };

    if (!auth) return null;

    return (
        <div className="min-h-screen relative">
            {/* Background ambient glow */}
            <div className="fixed inset-0 pointer-events-none overflow-hidden">
                <div className="absolute -top-40 -left-40 w-[600px] h-[600px] rounded-full bg-blue-600/5 blur-3xl" />
                <div className="absolute -bottom-40 -right-40 w-[600px] h-[600px] rounded-full bg-cyan-600/5 blur-3xl" />
            </div>

            <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-8">
                {/* Header */}
                <header className="flex items-center justify-between mb-10">
                    <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center text-lg font-bold">
                            ₿
                        </div>
                        <div>
                            <h1 className="text-xl font-bold gradient-text leading-none">CryptoTracker</h1>
                            <p className="text-slate-500 text-xs mt-0.5">Live market data</p>
                        </div>
                    </div>

                    <div className="flex items-center gap-4">
                        {/* WS status indicator */}
                        <div className="hidden sm:flex items-center gap-1.5">
                            <span className={`w-2 h-2 rounded-full ${wsStatus === 'connected' ? 'bg-emerald-400 animate-pulse' :
                                    wsStatus === 'connecting' ? 'bg-yellow-400 animate-pulse' :
                                        'bg-red-400'
                                }`} />
                            <span className="text-xs text-slate-500 capitalize">{wsStatus}</span>
                        </div>

                        {lastUpdated && (
                            <span className="hidden md:block text-xs text-slate-600">
                                Updated {lastUpdated.toLocaleTimeString()}
                            </span>
                        )}

                        <button
                            onClick={handleLogout}
                            className="px-4 py-2 rounded-xl text-sm font-medium text-slate-400 hover:text-white border border-white/10 hover:border-white/20 hover:bg-white/5 transition-all duration-200"
                        >
                            Sign out
                        </button>
                    </div>
                </header>

                {/* Price Cards Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                    {COINS.map((coin) => (
                        <PriceCard
                            key={coin.symbol}
                            symbol={coin.symbol}
                            coinName={coin.coinName}
                            icon={coin.icon}
                            data={prices[coin.symbol] ?? null}
                            auth={auth}
                        />
                    ))}
                </div>

                {/* Disconnected banner */}
                {wsStatus === 'disconnected' && (
                    <div className="mt-6 flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm animate-fade-in">
                        <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
                        WebSocket disconnected — reconnecting...
                    </div>
                )}

                {/* Footer */}
                <footer className="mt-12 text-center text-slate-700 text-xs">
                    <p>Live prices via Binance · Updates every 5 seconds · 30-day history</p>
                </footer>
            </div>
        </div>
    );
}
