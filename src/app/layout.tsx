import { ClerkProvider } from '@clerk/nextjs';
import { esMX } from '@clerk/localizations';
import type { Metadata, Viewport } from 'next';
import { loginActivo } from '@/server/config';
// Poppins incluida en el proyecto (tipografía de la marca): el build no depende de Google Fonts.
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/500.css';
import '@fontsource/poppins/600.css';
import '@fontsource/poppins/700.css';
import './globals.css';

const dominio = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'https://si-for-teams.vercel.app';
const descripcion = 'El avance de tu equipo, en un solo lugar.';

export const metadata: Metadata = {
  metadataBase: new URL(dominio),
  title: { default: 'Over Teams', template: '%s · Over Teams' },
  description: descripcion,
  manifest: '/site.webmanifest',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '48x48' },
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
    ],
    apple: '/apple-touch-icon.png',
  },
  openGraph: { title: 'Over Teams', description: descripcion, images: ['/og-image.png'], type: 'website', locale: 'es_MX' },
  twitter: { card: 'summary_large_image', title: 'Over Teams', description: descripcion, images: ['/og-image.png'] },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0E0E0E' };

/** Pantallas de Clerk con los colores de la marca. */
const apariencia = {
  variables: {
    colorPrimary: '#FF6B1A',
    colorText: '#0E0E0E',
    fontFamily: 'Poppins, system-ui, sans-serif',
    borderRadius: '0.625rem',
  },
};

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
