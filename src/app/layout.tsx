import { ClerkProvider } from '@clerk/nextjs';
import { esMX } from '@clerk/localizations';
import type { Metadata, Viewport } from 'next';
import { IBM_Plex_Sans } from 'next/font/google';
import { loginActivo } from '@/server/config';
import './globals.css';

const plex = IBM_Plex_Sans({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--fuente', display: 'swap' });

export const metadata: Metadata = {
  title: 'Over Teams',
  description: 'Seguimiento automático de avances con Súper Inteligencia (SI) para cualquier tipo de equipo.',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

const apariencia = { variables: { colorPrimary: '#1d5a46', fontFamily: 'var(--fuente)' } };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-MX" className={plex.variable}>
      <body className="min-h-screen font-sans antialiased">
        {loginActivo() ? (
          <ClerkProvider localization={esMX} appearance={apariencia}>
            {children}
          </ClerkProvider>
        ) : (
          children
        )}
      </body>
    </html>
  );
}
