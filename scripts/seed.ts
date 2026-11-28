/** Regenera data/db.json con los datos de ejemplo y muestra el estado de cada proyecto. */
import { evaluarProyecto } from '@/core/estado';
import { resolveTemplate } from '@/core/templates';
import { resetDb } from '@/data/store';

const now = new Date();
const db = resetDb(now);
for (const ws of db.workspaces) {
  const tpl = resolveTemplate(ws);
  console.log(`\n${ws.nombre} (${tpl.nombre})`);
  for (const p of db.projects.filter((x) => x.workspaceId === ws.id)) {
    const v = evaluarProyecto(p, db.items, tpl, db.progress, db.progressLog, now);
    const estimada = v.estimada ? v.estimada.slice(0, 10) : '—';
    console.log(
      `  ${p.codigo} ${p.nombre.padEnd(28)} ${String(Math.round(v.avance * 100)).padStart(3)}%  esperado ${Math.round(v.esperado * 100)}%  ${v.estado.padEnd(13)} entrega ${p.fechaEntrega.slice(0, 10)} estimada ${estimada}  [${v.banderas.map((b) => b.estado).join(', ')}]`,
    );
  }
}
