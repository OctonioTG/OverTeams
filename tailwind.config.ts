import type { Config } from 'tailwindcss';

/** Colores de la marca Over Teams (ver kit de marca) y colores de estado. */
export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        tinta: '#0E0E0E',
        noche: { DEFAULT: '#0E0E0E', 2: '#1A1A1A', 3: '#262626', linea: '#2E2E2E', tenue: '#A3A3A3' },
        fondo: '#F5F5F4',
        superficie: '#FFFFFF',
        tenue: '#5F5F5F',
        linea: '#E6E4E1',
        marca: { DEFAULT: '#FF6B1A', oscuro: '#E0560A', claro: '#FF9A5C', suave: '#FFF1E8', texto: '#B3470A' },
        rojo: { DEFAULT: '#C2311F', suave: '#FCE6E2' },
        ambar: { DEFAULT: '#8A6A00', suave: '#FBF1CF', punto: '#E0A800' },
        verde: { DEFAULT: '#1D7A45', suave: '#E2F3E8' },
      },
      fontFamily: { sans: ['Poppins', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
} satisfies Config;
