'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    Tooltip,
    Filler,
    ChartData,
} from 'chart.js';
import { Line } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Filler);

interface PriceUpdate {
    symbol: string;
    price: number;
    change5s: number;
    timestamp: number;
}

interface HistoryPoint {
    price: number;
    timestamp: number;
}

interface PriceCardProps {
    symbol: string;
    coinName: string;
    icon: string;
    data: PriceUpdate | null;
    auth: string;
}

const COIN_COLORS: Record<string, { from: string; to: string; glow: string }> = {
    BTC: { from: '#f59e0b', to: '#ef4444', glow: 'rgba(245,158,11,0.15)' },
    ETH: { from: '#8b5cf6', to: '#3b82f6', glow: 'rgba(139,92,246,0.15)' },
    SOL: { from: '#10b981', to: '#06b6d4', glow: 'rgba(16,185,129,0.15)' },
};

const RANGES = ['24h', '7d', '30d'] as const;
type Range = typeof RANGES[number];

export default function PriceCard({ symbol, coinName, icon, data, auth }: PriceCardProps) {
    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
    const colors = COIN_COLORS[symbol] || COIN_COLORS.BTC;

    const [range, setRange] = useState<Range>('24h');
    const [history, setHistory] = useState<HistoryPoint[]>([]);
    const [historyLoading, setHistoryLoading] = useState(false);
    const [flashClass, setFlashClass] = useState('');
    const prevPriceRef = useRef<number | null>(null);

    // Flash effect when price changes
    useEffect(() => {
        if (!data) return;
        const prev = prevPriceRef.current;
        if (prev !== null && prev !== data.price) {
            setFlashClass(data.price > prev ? 'flash-green' : 'flash-red');
            const t = setTimeout(() => setFlashClass(''), 700);
            return () => clearTimeout(t);
        }
        prevPriceRef.current = data.price;
    }, [data?.price]);

    // Fetch historical data
    const fetchHistory = useCallback(async () => {
        setHistoryLoading(true);
        try {
            const res = await fetch(`${API_URL}/api/history?symbol=${symbol}&range=${range}`, {
                headers: { Authorization: `Basic ${auth}` },
            });
            if (res.ok) {
                const json: HistoryPoint[] = await res.json();
                setHistory(json);
            }
        } catch (e) {
            console.error('[PriceCard] History fetch error:', e);
        } finally {
            setHistoryLoading(false);
        }
    }, [symbol, range, auth, API_URL]);

    useEffect(() => {
        fetchHistory();
    }, [fetchHistory]);

    // Chart data
    const chartData: ChartData<'line'> = {
        labels: history.map((p) => {
            const d = new Date(p.timestamp * 1000);
            return range === '24h'
                ? d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                : d.toLocaleDateString([], { month: 'short', day: 'numeric' });
        }),
        datasets: [
            {
                data: history.map((p) => p.price),
                borderColor: colors.from,
                backgroundColor: `${colors.from}15`,
                fill: true,
                tension: 0.4,
                pointRadius: 0,
                borderWidth: 2,
            },
        ],
    };

    const chartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { display: false }, tooltip: {
                mode: 'index' as const,
                intersect: false,
                backgroundColor: 'rgba(17,19,24,0.95)',
                borderColor: 'rgba(255,255,255,0.1)',
                borderWidth: 1,
                titleColor: '#94a3b8',
                bodyColor: '#f1f5f9',
                callbacks: {
                    label: (ctx: { raw: unknown }) => ` $${Number(ctx.raw).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
                },
            }
        },
        scales: {
            x: { display: false },
            y: { display: false },
        },
        interaction: { mode: 'index' as const, intersect: false },
    };

    const isPositive = (data?.change5s ?? 0) >= 0;
    const formattedPrice = data ? `$${data.price.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—';
    const formattedDelta = data ? `${isPositive ? '+' : ''}$${data.change5s.toFixed(2)}` : '—';

    return (
        <div
            className={`glass-card gradient-border p-6 flex flex-col gap-5 transition-all duration-300 ${flashClass}`}
            style={{ boxShadow: `0 0 40px ${colors.glow}` }}
        >
            {/* Header */}
            <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                    <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-xl font-bold"
                        style={{ background: `linear-gradient(135deg, ${colors.from}, ${colors.to})` }}
                    >
                        {icon}
                    </div>
                    <div>
                        <div className="font-semibold text-white">{symbol}</div>
                        <div className="text-xs text-slate-500">{coinName}</div>
                    </div>
                </div>
                {/* Live badge */}
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-green-500/10 border border-green-500/20">
                    <span className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
                    <span className="text-green-400 text-xs font-medium">LIVE</span>
                </div>
            </div>

            {/* Price */}
            <div>
                {data ? (
                    <>
                        <div className="font-price text-3xl font-bold text-white tracking-tight">
                            {formattedPrice}
                        </div>
                        <div className={`flex items-center gap-1 mt-1 font-price text-sm font-medium ${isPositive ? 'text-emerald-400' : 'text-red-400'}`}>
                            <span>{isPositive ? '▲' : '▼'}</span>
                            <span>{formattedDelta}</span>
                            <span className="text-slate-500 font-normal ml-1">5s change</span>
                        </div>
                    </>
                ) : (
                    <>
                        <div className="h-9 w-36 bg-white/5 animate-pulse rounded-lg mb-2" />
                        <div className="h-4 w-24 bg-white/5 animate-pulse rounded-lg" />
                    </>
                )}
            </div>

            {/* Range Selector */}
            <div className="flex items-center gap-1 bg-dark-700 rounded-xl p-1">
                {RANGES.map((r) => (
                    <button
                        key={r}
                        onClick={() => setRange(r)}
                        className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-all duration-200 ${range === r
                            ? 'bg-white/10 text-white shadow-sm'
                            : 'text-slate-500 hover:text-slate-300'
                            }`}
                    >
                        {r}
                    </button>
                ))}
            </div>

            {/* Chart */}
            <div className="h-28 relative">
                {historyLoading ? (
                    <div className="absolute inset-0 flex items-center justify-center">
                        <div className="w-5 h-5 border-2 border-white/10 border-t-white/50 rounded-full animate-spin" />
                    </div>
                ) : history.length > 0 ? (
                    <Line data={chartData} options={chartOptions} />
                ) : (
                    <div className="absolute inset-0 flex items-center justify-center">
                        <span className="text-slate-600 text-xs">No history data yet</span>
                    </div>
                )}
            </div>
        </div>
    );
}
