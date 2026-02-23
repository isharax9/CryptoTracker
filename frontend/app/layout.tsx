import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
    title: 'Crypto Tracker — Live BTC / ETH / SOL',
    description: 'Real-time cryptocurrency price tracker streaming live BTC, ETH, and SOL prices with historical charts.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
    return (
        <html lang="en">
            <body className="min-h-screen bg-[#0a0b0e] text-slate-100 antialiased">
                {children}
            </body>
        </html>
    );
}
