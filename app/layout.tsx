import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { Providers } from './providers';

const font = Plus_Jakarta_Sans({ subsets: ['latin'], variable: '--font-sans' });

export const metadata: Metadata = {
  title: { default: 'Healora — Your care, one login away', template: '%s · Healora' },
  description: 'Book clinic appointments and view your prescriptions and lab results online.',
  icons: { icon: '/icon.svg' },
};

export const viewport: Viewport = {
  themeColor: '#B0175C',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={font.variable}>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:text-brand-800">
          Skip to content
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
