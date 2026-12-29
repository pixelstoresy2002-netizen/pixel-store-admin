import type { Metadata } from 'next';
import './globals.css';
import { LoginTransitionProvider } from '@/providers/login-transition';

export const metadata: Metadata = { title: 'Pixel Store Admin', description: 'Pixel Store administration dashboard' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><LoginTransitionProvider>{children}</LoginTransitionProvider></body></html>;
}
