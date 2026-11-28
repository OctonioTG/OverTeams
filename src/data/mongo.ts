/**
 * Lectura y escritura en MongoDB (Atlas u otro con replica set, necesario para transacciones).
 * Cada escritura verifica la revisión leída: si otra petición escribió antes,
 * se lanza ConflictoDeRevision y quien llamó vuelve a intentar con datos frescos.
 */
import { MongoClient, MongoServerError, type Db as MongoDb } from 'mongodb';
import type { Db } from '@/core/types';
import { armarDb, COLECCIONES, COLECCION_META, ID_META, type Cambios, type Meta } from './colecciones';

type Documento = Record<string, unknown> & { _id: string };
type DocMeta = { _id: string; revision?: number; version?: number; creadoEn?: string; alertasNotificadas?: string[] };

const g = globalThis as unknown as { __overTeamsMongo?: Promise<MongoClient> };

export class ConflictoDeRevision extends Error {
  constructor() {
    super('Otra petición modificó los datos al mismo tiempo');
  }
}

function base(): Promise<MongoDb> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('Falta MONGODB_URI');
  g.__overTeamsMongo ??= new MongoClient(uri, { appName: 'over-teams' }).connect().catch((e) => {
    g.__overTeamsMongo = undefined; // permite reintentar la conexión en la siguiente petición
    throw e;
  });
  return g.__overTeamsMongo.then((c) => c.db(process.env.MONGODB_DB || 'over_teams'));
}

async function cliente(): Promise<MongoClient> {
  await base();
  return g.__overTeamsMongo!;
}

/** Lee toda la base. Devuelve también la revisión para detectar escrituras simultáneas. */
export async function leerDb(versionEsperada: number): Promise<{ db: Db; revision: number }> {
  const mdb = await base();
  const [meta, ...listas] = await Promise.all([
    mdb.collection<DocMeta>(COLECCION_META).findOne({ _id: ID_META }),
    ...COLECCIONES.map((d) => mdb.collection<Documento>(d.coleccion).find().toArray()),
  ]);
  const docs = Object.fromEntries(COLECCIONES.map((d, i) => [d.coleccion, listas[i]]));
  return { db: armarDb(meta as Partial<Meta> | null, docs, versionEsperada), revision: Number(meta?.revision ?? 0) };
}

/** Escribe solo lo que cambió, en una transacción y solo si nadie escribió desde la lectura. */
export async function escribirCambios(c: Cambios, revision: number): Promise<void> {
  const mdb = await base();
  const session = (await cliente()).startSession();
  try {
    await session.withTransaction(async () => {
      const meta = mdb.collection<DocMeta>(COLECCION_META);
      try {
        const r = await meta.updateOne({ _id: ID_META, revision }, { $set: { ...(c.meta ?? {}) }, $inc: { revision: 1 } }, { session, upsert: revision === 0 });
        if (r.matchedCount === 0 && r.upsertedCount === 0) throw new ConflictoDeRevision();
      } catch (e) {
        // Dos peticiones creando el documento de control a la vez.
        if (e instanceof MongoServerError && e.code === 11000) throw new ConflictoDeRevision();
        throw e;
      }
      for (const col of c.colecciones) {
        await mdb.collection<Documento>(col.coleccion).bulkWrite(
          [
            ...col.upserts.map((u) => ({ replaceOne: { filter: { _id: u._id }, replacement: u.doc as Documento, upsert: true } })),
            ...col.borrados.map((id) => ({ deleteOne: { filter: { _id: id } } })),
          ],
          { session, ordered: false },
        );
      }
    });
  } finally {
    await session.endSession();
  }
}

/** Guarda el id que la plataforma asignó a cada mensaje enviado (para reconocer respuestas). */
export async function marcarExternos(externos: { chatId: string; externoId: string }[]): Promise<void> {
  const mdb = await base();
  await mdb.collection<Documento>('mensajes').bulkWrite(
    externos.map((x) => ({ updateOne: { filter: { _id: x.chatId }, update: { $set: { externoId: x.externoId } } } })),
    { ordered: false },
  );
}

/** Reemplaza todo el contenido (lo usa el script de datos de ejemplo). */
export async function reemplazarTodo(db: Db): Promise<void> {
  const mdb = await base();
  for (const d of COLECCIONES) {
    const col = mdb.collection<Documento>(d.coleccion);
    await col.deleteMany({});
    const docs = (db[d.lista] as unknown[]).map((doc) => ({ _id: d.clave(doc as never), ...(doc as object) }));
    if (docs.length) await col.insertMany(docs);
  }
  const meta: Meta & { _id?: string } = { version: db.version, creadoEn: db.creadoEn, alertasNotificadas: db.alertasNotificadas, revision: 1 };
  await mdb.collection<DocMeta>(COLECCION_META).replaceOne({ _id: ID_META }, meta, { upsert: true });
}

/** Comprueba la conexión (lo usa el script de verificación). */
export async function probarConexion(): Promise<{ base: string; colecciones: number }> {
  const mdb = await base();
  await mdb.command({ ping: 1 });
  return { base: mdb.databaseName, colecciones: (await mdb.listCollections().toArray()).length };
}

export async function cerrarConexion(): Promise<void> {
  const c = await g.__overTeamsMongo;
  g.__overTeamsMongo = undefined;
  await c?.close();
}
