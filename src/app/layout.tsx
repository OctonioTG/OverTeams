import { ClerkProvider } from '@clerk/nextjs';
import { esMX } from '@clerk/localizations';
import type { Metadata, Viewport } from 'next';
import { loginActivo } from '@/server/config';
// Fuente incluida en el proyecto: el build no depende de descargarla de Google Fonts.
import '@fontsource/ibm-plex-sans/400.css';
import '@fontsource/ibm-plex-sans/500.css';
import '@fontsource/ibm-plex-sans/600.css';
import '@fontsource/ibm-plex-sans/700.css';
import './globals.css';

export const metadata: Metadata = {
  title: 'Over Teams',
  description: 'Seguimiento automático de avances con Súper Inteligencia (SI) para cualquier tipo de equipo.',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

const apariencia = { variables: { colorPrimary: '#1d5a46', fontFamily: 'var(--fuente)' } };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-MX">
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
