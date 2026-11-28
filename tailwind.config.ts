import type { Config } from 'tailwindcss';

export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        fondo: '#eef0ec',
        superficie: '#ffffff',
        tinta: '#18221e',
        tenue: '#5b6862',
        linea: '#d9ded8',
        pino: { DEFAULT: '#1d5a46', suave: '#e1ede7', fuerte: '#123d30' },
        ambar: { DEFAULT: '#a86a0c', suave: '#fbefd6' },
        rojo: { DEFAULT: '#b3392b', suave: '#f8e2dd' },
        verde: { DEFAULT: '#2c7a4b', suave: '#e0f0e5' },
      },
      fontFamily: { sans: ['var(--fuente)', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
} satisfies Config;
