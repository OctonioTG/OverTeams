import { describe, expect, it } from 'vitest';
import { getTemplate, resolveTemplate, TEMPLATES } from '@/core/templates';
import { conArticulo, nombreProyecto, preguntaElemento, preguntaProyecto, todos } from '@/core/vocab';

describe('vocabulario por plantilla', () => {
  it('carpintería habla de órdenes y muebles', () => {
    const v = getTemplate('carpinteria').vocabulario;
    expect(preguntaProyecto(v)).toBe('¿De qué orden es?');
    expect(preguntaElemento(v)).toBe('¿Qué mueble?');
    expect(conArticulo(v, 'proyecto')).toBe('la Orden');
    expect(todos(v)).toBe('Todos');
    expect(nombreProyecto(v, { codigo: '#014', nombre: 'Cocina Ramírez' })).toBe('Orden #014 Cocina Ramírez');
  });

  it('software habla de epics y tareas', () => {
    const v = getTemplate('software').vocabulario;
    expect(preguntaProyecto(v)).toBe('¿De qué epic es?');
    expect(preguntaElemento(v)).toBe('¿Qué tarea?');
    expect(todos(v)).toBe('Todas');
    expect(conArticulo(v, 'elemento', true)).toBe('las Tareas');
  });

  it('el espacio puede sobrescribir vocabulario y etapas', () => {
    const tpl = resolveTemplate({
      id: 'w',
      nombre: 'Agencia',
      templateId: 'personalizado',
      config: { vocabulario: { proyecto: 'Campaña', generoProyecto: 'f' }, etapas: ['Brief', 'Arte', 'Publicado'] },
    });
    expect(tpl.vocabulario.proyecto).toBe('Campaña');
    expect(tpl.vocabulario.elemento).toBe('Elemento');
    expect(tpl.etapasDefault).toEqual(['Brief', 'Arte', 'Publicado']);
  });

  it('todas las plantillas tienen alias solo para etapas existentes', () => {
    for (const t of TEMPLATES) {
      for (const etapa of Object.keys(t.aliasEtapas)) expect(t.etapasDefault).toContain(etapa);
    }
  });
});
