import './globals.css';
import React from 'react';

export const metadata = {
  title: 'MineID — Regulator Monitoring Dashboard',
  description: 'Live mineral traceability and compliance feed for Nasarawa State solid minerals sector.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-surface text-ink antialiased">
        <header className="bg-mine-green-900 text-white shadow-md border-b border-mine-green-700">
          <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded bg-ochre-500 flex items-center justify-center font-bold text-mine-green-900 text-lg shadow-inner">
                M
              </div>
              <div>
                <h1 className="text-xl font-bold tracking-tight">MineID Regulator Dashboard</h1>
                <p className="text-xs text-emerald-200 font-mono">Pilot Scope: Nasarawa State | UniPod & NSUK</p>
              </div>
            </div>
            <div className="flex items-center gap-4 text-xs font-mono">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-mine-green-700 border border-emerald-600 text-emerald-100">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                Fabric Channel: mineid-channel
              </span>
            </div>
          </div>
        </header>
        <main className="flex-1 max-w-7xl w-full mx-auto p-6">{children}</main>
        <footer className="bg-white border-t border-divider py-4 px-6 text-center text-xs text-ink-muted">
          MineID Digital Mineral Traceability Platform &copy; 2026. Built in accordance with NDPR baseline security standards.
        </footer>
      </body>
    </html>
  );
}
