import type { Metadata } from 'next';
import { Inter, Playfair_Display } from 'next/font/google';
import './globals.css';
import { ThemeProvider } from '@/components/ThemeProvider';

const inter = Inter({ subsets: ['latin'], variable: '--font-sans' });
const playfair = Playfair_Display({ 
  subsets: ['latin'], 
  variable: '--font-serif',
  style: ['normal', 'italic'] 
});

export const metadata: Metadata = {
  title: 'Voyager AI - Smart Travel Explorer',
  description: 'AI-powered travel recommendations and guides for your next adventure.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} ${playfair.variable}`}>
      <body suppressHydrationWarning className="font-sans antialiased bg-[#050505] text-[#EDEDED]">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}

