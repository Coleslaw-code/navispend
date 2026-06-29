import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'NaviSpend — Smart Personal Finance',
  description: 'Track your spending, visualize your budget, and stay on top of your finances.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-gray-50">{children}</body>
    </html>
  );
}
