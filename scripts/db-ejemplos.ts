/**
 * Carga los datos de ejemplo (carpintería, software y escolar) en MongoDB.
 * Uso: npm run db:ejemplos            (solo si la base está vacía)
 *      npm run db:ejemplos -- --reemplazar   (borra lo que haya)
 */
import './entorno';
import { buildSeed, SEED_VERSION } from '@/data/seed';
import { cerrarConexion, leerDb, reemplazarTodo } from '@/data/mongo';

async function principal() {
  if (!process.env.MONGODB_URI) {
    console.error('Falta MONGODB_URI en .env.local');
    process.exit(1);
  }
  const { db } = await leerDb(SEED_VERSION);
  const ocupada = db.workspaces.length > 0;
  if (ocupada && !process.argv.includes('--reemplazar')) {
    console.error(`La base ya tiene ${db.workspaces.length} espacios de trabajo. Si quieres borrarlos y cargar los ejemplos, usa: npm run db:ejemplos -- --reemplazar`);
    process.exit(1);
  }
  await reemplazarTodo(buildSeed(new Date()));
  console.log('✔ Datos de ejemplo cargados. Entra al dashboard y elige “Ver los espacios de ejemplo”.');
}

principal()
  .catch((e) => {
    console.error('✘', (e as Error).message);
    process.exitCode = 1;
  })
  .finally(cerrarConexion);
