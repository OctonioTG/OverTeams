import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Sans } from 'next/font/google';
import './globals.css';

const plex = IBM_Plex_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--fuente', display: 'swap' });

export const metadata: Metadata = {
  title: 'Rastreador de avances',
  description: 'Seguimiento automático de avances con Súper Inteligencia (SI) para cualquier tipo de equipo.',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-MX" className={plex.variable}>
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  );
}
