/** Carga .env y .env.local igual que Next.js, para que los scripts usen la misma configuración. */
import { loadEnvConfig } from '@next/env';

loadEnvConfig(process.cwd());
