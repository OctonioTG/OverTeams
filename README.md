# Over Teams: seguimiento de avances con Súper Inteligencia (SI)

Demo funcional de un sistema que da seguimiento automático al avance de proyectos de **cualquier tipo de equipo**: talleres, equipos de software, constructoras, agencias, equipos escolares.

Los integrantes reportan como ya lo hacen hoy (WhatsApp, Discord, Teams, Telegram, correo o el repositorio de código), con texto, fotos o audios. La Súper Inteligencia (SI) interpreta cada mensaje o evento, identifica el proyecto, el elemento y la etapa, y actualiza el avance sin que nadie llene formularios. El PM revisa todo en un dashboard y también puede preguntar y dar instrucciones por chat.

> **Estado actual:** ya tiene login (Clerk) y base de datos (MongoDB), que se activan con variables de entorno. Los canales de chat todavía son simulados: cada uno tiene un adaptador con la interfaz definitiva y un comentario `CONECTAR AQUÍ` que marca dónde va la integración real. Sin ninguna variable de entorno, Over Teams funciona como demo abierta.

---

## Cómo correr la demo

Requisitos: Node.js 20 o más reciente.

```bash
npm install
npm run dev
```

Abre <http://localhost:3000/demo>. No necesitas ninguna clave: la SI funciona con reglas locales.

| Comando | Qué hace |
|---|---|
| `npm run dev` | Levanta la demo en modo desarrollo |
| `npm test` | Corre las pruebas unitarias (Vitest) |
| `npm run typecheck` | Revisa los tipos de TypeScript |
| `npm run seed` | Regenera los datos de ejemplo y muestra el estado de cada proyecto |
| `npm run check:terminologia` | Verifica que todo el repo use "SI" / "Súper Inteligencia" |
| `npm run build` | Compila para producción |
| `npm run db:verificar` | Comprueba la conexión a MongoDB y cuenta los datos |
| `npm run db:ejemplos` | Carga los datos de ejemplo en MongoDB |

En modo demo, los datos viven en memoria y se guardan en `data/db.json`. Con el botón ↺ del encabezado (o borrando ese archivo) se restauran los datos de ejemplo, con fechas relativas al día de hoy.

### Pantallas

- **`/demo`**: pantalla dividida. A la izquierda, los simuladores de WhatsApp, Discord, Teams y Repositorio. A la derecha, el dashboard del PM y su chat con el bot. En el celular se muestra un lado a la vez.
- **`/dashboard`**: el dashboard completo (General, detalle de proyecto, por integrante, calendario y configuración). En pantallas anchas incluye el chat del PM al lado.

Arriba están el selector de **espacio de trabajo** y, en la demo abierta, el de **usuario actual**. Con login, el usuario actual es quien inició sesión. Todo se actualiza en vivo (consulta al servidor cada 1.5 s).

---

## Guion de presentación (2–3 minutos)

1. **Panorama.** Abre `/demo` en *Carpintería El Roble*. Muestra el dashboard: 5 órdenes, la Cocina Ramírez **detenida**, el Closet López **atrasado**, la Mesa Herrera **sin anticipo** y las 12 sillas con avance por pieza.
2. **Un avance sin formularios.** Toca el mensaje de ejemplo **“Juan: lijé la alacena”**. El bot le responde a Juan por WhatsApp, la alacena pasa de Lijado a Barniz y la Cocina Ramírez deja de estar detenida. El evento aparece en la actividad reciente con su icono de canal y la confianza de la SI.
3. **Un problema y la respuesta del PM.** Toca **“Juan: faltan bisagras”**. Aparece la alerta y Martha recibe la notificación al instante. En la pestaña *Chat del PM con el bot*, toca **Responder**, escribe “Mañana te las llevo” y envía: la respuesta le llega a Juan por su WhatsApp.
4. **Cuando la SI no está segura, pregunta.** Toca **“Juan: foto sin texto”**. El bot pregunta *¿De qué orden es?* con botones, luego *¿Qué mueble?*. Al elegir, la foto queda en la línea de tiempo correcta.
5. **Elementos iguales.** Toca **“Pedro: 3 sillas más”** (llega por Discord). En el detalle de la orden #018, Armado sube de 8/12 a 11/12.
6. **Mismo sistema, otro equipo.** Cambia el espacio a *Equipo Dev Campus*. Toda la interfaz cambia: “Epics”, “Tareas”, “Por desarrollador”, “PRs abiertos”. En **Repositorio**, elige *Integrar pasarela* y pulsa **PR fusionado**: la tarea pasa a Hecho y la epic *Pagos en línea* sube de 20% a 40% y deja de marcar *PR estancado*.
7. **Preguntarle al bot.** En el chat del PM toca **“¿cómo va la epic de pagos?”** o, en carpintería, **“¿cómo va la cocina Ramírez?”**, **“pásale la isla a Pedro”** (pide confirmación con botones) y **“resumen del día”**.

---

## Arquitectura

```
src/
  channels/            1. Fuentes: un adaptador por plataforma, misma interfaz
    types.ts             ChannelAdapter, IncomingEvent, OutgoingMessage
    whatsapp.ts discord.ts teams.ts telegram.ts email.ts web.ts repo.ts
    simulado.ts          "envío" simulado (guarda el mensaje para los simuladores)
  core/                2. Núcleo: no sabe de plataformas ni de tipos de equipo
    templates/           plantillas de espacio de trabajo (todo lo específico vive aquí)
    pipeline.ts          evento → persona → SI → avance → respuesta → notificaciones
    identity.ts          perfiles con varias cuentas ligadas
    progress.ts          avance, ritmo y fecha estimada (funciones puras)
    estado.ts            estados y reglas de alerta
    etapas.ts            cambios de etapa reversibles
    notificaciones.ts    instantáneas, resumen del día, respuesta del PM
    alertas.ts           avisa una sola vez de cada alerta nueva
    pmChat.ts            consultas y acciones del PM por chat
    si/                  Súper Inteligencia (SI)
      interpreter.ts       interfaz SiInterpreter
      mockSiInterpreter.ts reglas locales (por defecto)
      claudeSiInterpreter.ts  con la API de Anthropic
      repoMapping.ts       commits/PRs/issues → tarea y etapa
      pmAssistant.ts       intención del PM (reglas) · claudePmAssistant.ts (Claude)
  data/                store en memoria + data/db.json, y datos de ejemplo
  server/estado.ts     arma lo que necesita la interfaz
  app/                 3. Salidas: páginas y API (Next.js App Router)
  components/          dashboard, simuladores y chat
```

**Flujo de un mensaje:** el simulador construye el mensaje "crudo" tal como lo mandaría la plataforma (`src/lib/raw.ts`) → `POST /api/simular` → `adapter.toIncoming(raw)` → `procesarEvento()` en el núcleo → el adaptador del canal del destinatario envía las respuestas.

**El sistema es genérico.** Un `WorkspaceTemplate` define el vocabulario (Orden/Mueble, Epic/Tarea…), las etapas, los alias con que la gente nombra cada etapa, los campos extra, las fuentes, las reglas de alerta, cómo se traducen los eventos de repositorio y la métrica propia del dashboard. Cada espacio de trabajo puede sobrescribir vocabulario, etapas y alertas.

### Cálculo de avance

- **Elemento** = etapas terminadas / total. Con `quantity > 1`, promedio de `doneCount / quantity` por etapa.
- **Proyecto** = promedio ponderado por `peso` de sus elementos.
- **Fecha estimada** = proyección según el ritmo de avance de los últimos 14 días.
- **Estados** (en orden de prioridad): `atrasado` (la entrega ya pasó, o lleva 25 puntos menos de lo esperado para la fecha) → `detenido` (sin avances en N días) → estados de la plantilla (`sin_anticipo`, `pr_estancado`…) → `en_riesgo` (la fecha estimada rebasa la entrega) → `a_tiempo`.

---

## Modo producción: login y base de datos

Cada pieza se activa sola al poner sus variables en `.env.local` (copia `.env.example`). Sin ellas, todo sigue funcionando como demo.

| Pieza | Variables | Qué cambia |
|---|---|---|
| **Login (Clerk)** | `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | El dashboard pide iniciar sesión en `/entrar` (en español). Cada quien ve solo sus espacios de trabajo. |
| **Base de datos (MongoDB)** | `MONGODB_URI` (y opcional `MONGODB_DB`, por defecto `over_teams`) | Los datos se guardan en MongoDB en lugar de `data/db.json`. |
| **SI con Claude** | `ANTHROPIC_API_KEY` | Ver la sección siguiente. |

### Configurar MongoDB Atlas

1. Crea una cuenta en [MongoDB Atlas](https://www.mongodb.com/atlas) y un cluster gratuito (M0).
2. En *Database Access*, crea un usuario con contraseña. En *Network Access*, permite la IP de tu máquina y la de tu hosting.
3. En *Connect → Drivers*, copia la cadena de conexión y ponla en `.env.local` como `MONGODB_URI=...` (con la contraseña del usuario).
4. Comprueba la conexión con `npm run db:verificar`.
5. Opcional: `npm run db:ejemplos` carga los espacios de ejemplo para presentarlos con login.

MongoDB necesita un *replica set* para las transacciones; Atlas siempre lo tiene. Cada petición lee la base, aplica la lógica del núcleo sobre esa copia y escribe solo los documentos que cambiaron, en una transacción. Si dos peticiones escriben al mismo tiempo, la segunda se repite con los datos frescos.

Las fotos y audios **no** se guardan en la base, solo su enlace. Al conectar WhatsApp u otros canales hará falta un almacenamiento de archivos (Cloudflare R2, Amazon S3, Vercel Blob o Cloudinary), porque los enlaces de las plataformas caducan.

### Publicar en Vercel

1. Sube el repositorio a GitHub y, en [vercel.com](https://vercel.com), importa el proyecto. Vercel detecta Next.js solo; no hay que cambiar comandos.
2. En *Settings → Environment Variables*, agrega las mismas variables de tu `.env.local`: `MONGODB_URI`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `NEXT_PUBLIC_CLERK_SIGN_IN_URL=/entrar`, `NEXT_PUBLIC_CLERK_SIGN_UP_URL=/registro` y, si la usas, `ANTHROPIC_API_KEY`. Vuelve a desplegar después de agregarlas.
3. En MongoDB Atlas, *Network Access*: Vercel no tiene IP fija, así que hay que permitir `0.0.0.0/0`. La protección queda en el usuario y la contraseña de la base: usa una contraseña larga y cámbiala si alguna vez se compartió.
4. Clerk: las claves de desarrollo (`pk_test_…`) funcionan en el dominio `*.vercel.app` para probar. Para clientes reales, crea la instancia de producción de Clerk con un dominio propio y cambia a las claves `pk_live_…`.

Notas:
- Sin `MONGODB_URI`, Vercel no puede escribir en disco: la app funciona como demo, pero los cambios se pierden al reiniciarse. Para guardar datos, configura MongoDB.
- La fuente IBM Plex Sans viene incluida en el proyecto (`@fontsource`), así que el build no depende de descargarla de Google Fonts.
- El dashboard consulta al servidor cada 1.5 s mientras está abierto. En planes con límite de ejecuciones, conviene subir ese intervalo en `src/components/estado-demo.tsx`.

### Usuarios y permisos

- La primera vez que alguien entra, Over Teams lo liga por **correo** con la persona dada de alta en *Configuración → Personas*.
- Si su correo no está dado de alta, ve la pantalla de bienvenida: puede **crear su propio espacio** (queda como PM) o, si están cargados, **entrar a los espacios de ejemplo**.
- Un **PM** administra sus espacios: personas, etapas, fechas, correcciones y simuladores. Un **integrante** puede ver el dashboard, pero no hacer cambios, y solo ve su propia conversación con el bot.
- En *Configuración → Personas* se registra el correo de cada persona y sus cuentas en cada canal (número de WhatsApp, usuario de Discord, etc.), que es como la SI sabe quién escribe.

**Límite conocido:** cada petición lee la base completa. Funciona bien para equipos chicos; con mucho historial habrá que leer solo el espacio de trabajo de la petición.

---

## Activar la SI con Claude

Sin configuración, la SI usa reglas locales (palabras clave, alias y verbos). Para usar Claude:

1. Copia `.env.example` a `.env`.
2. Escribe tu clave en `ANTHROPIC_API_KEY=...`.
3. Reinicia `npm run dev`. El encabezado mostrará **SI: Claude**.

Detalles:

- Modelo por defecto: `claude-opus-5-5`. Puedes cambiarlo con `SI_MODELO` en `.env` (por ejemplo, un modelo más económico para volúmenes altos).
- La respuesta se pide como JSON validado contra un esquema (salida estructurada). Los ids, etapas y tipos posibles se restringen a los del espacio de trabajo.
- El prompt incluye el vocabulario, las etapas, los proyectos, los elementos y lo que tiene asignado el remitente.
- Los eventos de repositorio se siguen mapeando con reglas (rama y `#referencia`), porque son exactas.
- Si la API falla o declina responder, el evento se procesa con las reglas locales, así que nunca se pierde.
- Si el modelo declina por políticas, la API puede reintentar con otro modelo (`fallbacks: "default"`).

---

## Crear una plantilla nueva

**Desde la interfaz (sin código):** en *Dashboard → Configuración*, crea un espacio con la plantilla **Personalizado** y define el vocabulario, las etapas (una por línea) y los días de las alertas. Ahí mismo puedes crear proyectos y elementos. La SI reconoce las etapas por su nombre.

**En código** (para incluir alias, campos extra y métricas):

1. Crea `src/core/templates/agencia.ts` exportando un `WorkspaceTemplate`, por ejemplo:

   ```ts
   export const agencia: WorkspaceTemplate = {
     id: 'agencia',
     nombre: 'Agencia creativa',
     descripcion: 'Campañas con piezas que pasan por revisión del cliente.',
     vocabulario: { proyecto: 'Campaña', proyectos: 'Campañas', generoProyecto: 'f',
       elemento: 'Pieza', elementos: 'Piezas', generoElemento: 'f',
       integrante: 'Creativo', integrantes: 'Creativos' },
     etapasDefault: ['Brief', 'Boceto', 'Revisión del cliente', 'Ajustes', 'Publicada'],
     aliasEtapas: {
       Boceto: { completar: ['termine el boceto'], iniciar: ['bocetando'] },
       'Revisión del cliente': { iniciar: ['se lo mande al cliente'], completar: ['el cliente aprobo'] },
     },
     camposExtra: [{ key: 'presupuesto', label: 'Presupuesto', tipo: 'moneda', nivel: 'proyecto' }],
     fuentes: [{ channel: 'whatsapp', etiqueta: 'WhatsApp' }],
     reglasAlerta: [{ id: 'detenido', tipo: 'detenido', dias: 2, etiqueta: 'Detenido' }],
     metrica: { tipo: 'elementos_en_etapa', etiqueta: 'Esperando al cliente', etapa: 'Revisión del cliente' },
     mensajesRapidos: [],
     consultasPm: ['¿qué está atrasado?'],
   };
   ```

2. Agrégala a `TEMPLATES` en `src/core/templates/index.ts`.
3. Si quieres datos de ejemplo, agrega un espacio y sus proyectos en `src/data/seed.ts` y sube `SEED_VERSION`.

Las reglas de alerta disponibles son genéricas: `detenido` (sin avances en N días), `campo_requerido` (un campo vacío después de cierta etapa, como el anticipo) y `etapa_estancada` (más de N días en una etapa, como un PR en revisión).

---

## Siguientes pasos: conectar las plataformas reales

Cada adaptador en `src/channels/` ya implementa `toIncoming(raw)` y `send(to, msg)`. Para conectar una plataforma:

1. Crea su webhook en `src/app/api/webhooks/<canal>/route.ts` que valide la firma, llame a `adapter.toIncoming(body)` y luego a `procesarEvento(db, evento)`, igual que hoy hace `/api/simular`.
2. Reemplaza `envioSimulado(...)` en el `send` del adaptador por la llamada a la API de la plataforma.
3. Sube las fotos y audios que lleguen a tu almacenamiento de archivos y guarda solo el enlace.

| Plataforma | Qué hay que hacer |
|---|---|
| **WhatsApp Cloud API** (Meta) | Registrar el número y el webhook; validar `X-Hub-Signature-256`; descargar medios con el `media id`; enviar con `/{phone-number-id}/messages` (botones con mensajes `interactive`, máx. 3). Fuera de la **ventana de 24 h** solo se pueden mandar **plantillas aprobadas**: las notificaciones al PM y el resumen del día necesitan plantillas (ver comentario en `whatsapp.ts`). |
| **Discord** | Crear una aplicación con bot e intent `MESSAGE_CONTENT`; escuchar `MESSAGE_CREATE` por el Gateway (discord.js) en un proceso aparte; botones con componentes `ActionRow`. |
| **Telegram** | Crear el bot con @BotFather y registrar `setWebhook`; fotos con `getFile`, notas de voz en `message.voice`; botones con `inline_keyboard`. |
| **Microsoft Teams** | Registrar un Azure Bot con el canal de Teams; endpoint con Bot Framework (`CloudAdapter`); guardar la `ConversationReference` para mensajes proactivos; botones como Adaptive Cards. |
| **Correo** | Servicio de *inbound parse* (SendGrid, Mailgun o Postmark) que haga POST al webhook; responder por SMTP o la API del proveedor (los botones se vuelven enlaces). |
| **GitHub** | Webhook del repositorio u organización con eventos `push`, `pull_request` e `issues`; validar `X-Hub-Signature-256`; el tipo llega en `X-GitHub-Event`. El mapeo a tareas ya existe (`repoMapping.ts`). |
| **Audios** | Reemplazar `transcribirAudio()` en `src/core/si/transcripcion.ts` por un servicio de voz a texto. |

Otros pendientes para producción: hosting con URL pública, almacenamiento de archivos y revisar las alertas por tiempo con una tarea programada (hoy se revisan al llegar eventos o acciones).

---

## Pruebas

```bash
npm test
```

Cubren el cálculo de avance, el estado y la fecha estimada; la SI con reglas con frases de carpintería y software; el mapeo de commits, PRs e issues; el vocabulario de cada plantilla; el flujo completo de los criterios de aceptación (avance, problema y respuesta del PM, foto con botones, 3 sillas más, PR fusionado, corrección de eventos); el chat del PM; la conversión de respuestas de Claude, sin llamar a la API; ligar cuentas y permisos; y el cálculo de cambios que se escriben en MongoDB.

## Terminología

En todo el proyecto se escribe **"SI"** o **"Súper Inteligencia"**. `npm run check:terminologia` revisa archivos, nombres de archivo y mensajes de commit, e ignora solo los nombres técnicos externos permitidos (el paquete del SDK de Anthropic, `ANTHROPIC_API_KEY` y `ClaudeSiInterpreter`).
