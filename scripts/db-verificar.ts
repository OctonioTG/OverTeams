/** Comprueba la conexión a MongoDB y muestra cuántos datos hay. Uso: npm run db:verificar */
import './entorno';
import { SEED_VERSION } from '@/data/seed';
import { cerrarConexion, leerDb, probarConexion } from '@/data/mongo';

async function principal() {
  if (!process.env.MONGODB_URI) {
    console.log('Sin MONGODB_URI: la app usa el archivo local data/db.json (modo demo).');
    return;
  }
  const { base } = await probarConexion();
  const { db, revision } = await leerDb(SEED_VERSION);
  console.log(`✔ Conectado a MongoDB, base "${base}" (revisión ${revision}).`);
  console.log(`  ${db.workspaces.length} espacios · ${db.people.length} personas · ${db.projects.length} proyectos · ${db.items.length} elementos · ${db.events.length} eventos`);
}

principal()
  .catch((e) => {
    console.error('✘ No se pudo conectar:', (e as Error).message);
    process.exitCode = 1;
  })
  .finally(cerrarConexion);
