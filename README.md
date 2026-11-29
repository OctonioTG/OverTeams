# Over Teams: seguimiento de avances con Súper Inteligencia (SI)

Demo funcional de un sistema que da seguimiento automático al avance de proyectos de **cualquier tipo de equipo**: talleres, equipos de software, constructoras, agencias, equipos escolares.

Los integrantes reportan como ya lo hacen hoy (WhatsApp, Discord, Teams, Telegram, correo o el repositorio de código), con texto, fotos o audios. La Súper Inteligencia (SI) interpreta cada mensaje o evento, identifica el proyecto, el elemento y la etapa, y actualiza el avance sin que nadie llene formularios. El PM revisa todo en un dashboard y también puede preguntar y dar instrucciones por chat.

> **Estado actual:** login (Clerk), base de datos (MongoDB) y **WhatsApp real** (API oficial de Meta), cada uno activado con variables de entorno. Discord, Teams, Telegram, correo y GitHub tienen su adaptador listo pero todavía sin conectar (comentario `CONECTAR AQUÍ`). Sin ninguna variable de entorno, Over Teams abre con datos de ejemplo locales.

---

## Cómo correrlo

Requisitos: Node.js 20.9 o más reciente.

```bash
npm install
npm run dev
```

Abre <http://localhost:3000>. Sin variables de entorno, Over Teams abre el dashboard con datos de ejemplo guardados en `data/db.json`, sin login y con la SI en reglas locales. Para usarlo de verdad, configura lo de la sección **Modo producción**.

| Comando | Qué hace |
|---|---|
| `npm run dev` | Levanta la app en modo desarrollo |
| `npm test` | Corre las pruebas unitarias (Vitest) |
| `npm run typecheck` | Revisa los tipos de TypeScript |
| `npm run seed` | Regenera los datos de ejemplo locales y muestra el estado de cada proyecto |
| `npm run check:terminologia` | Verifica que todo el repo use "SI" / "Súper Inteligencia" |
| `npm run build` | Compila para producción |
| `npm run db:verificar` | Comprueba la conexión a MongoDB y cuenta los datos |
| `npm run db:ejemplos` | Carga los datos de ejemplo en MongoDB |

### Marca

Los logos, favicons e imagen para compartir vienen del kit de marca: `public/marca/` (logos en SVG) y los íconos web en `public/`. Colores: negro `#0E0E0E` y naranja `#FF6B1A`; tipografía Poppins, incluida en el proyecto (`@fontsource/poppins`). Los colores están en `tailwind.config.ts`.

### Pantallas

- **`/dashboard`**: Resumen (con primeros pasos para un espacio nuevo), detalle de proyecto, equipo, calendario y configuración (incluye *Personas*). En el celular, la navegación está abajo.
- **`/entrar`**, **`/registro`** y **`/bienvenida`**: acceso con Clerk y primer ingreso.
- **`/api/webhooks/whatsapp`** y **`/api/webhooks/greenapi`**: donde Meta o Green-API entregan los mensajes de WhatsApp.

Todo se actualiza en vivo (el dashboard consulta al servidor cada 1.5 s).

---

## Cómo se usa con WhatsApp

1. El PM da de alta a su equipo en *Configuración → Personas* con su número de WhatsApp.
2. Los integrantes le escriben al número del bot como a cualquier contacto: “ya lijé la alacena de los Ramírez”, una foto, una **nota de voz** o “me faltan las bisagras del closet”. La SI transcribe los audios con Gemini.
3. La SI identifica el proyecto, el elemento y la etapa, actualiza el avance y le contesta al integrante. Si no está segura, pregunta con botones (*¿De qué orden es?*).
4. El PM recibe por WhatsApp los avisos importantes (problemas, dudas, etapas terminadas, alertas). Si **responde citando el aviso**, su respuesta le llega al integrante.
5. El PM también le puede preguntar al bot: “¿cómo va la cocina Ramírez?”, “¿qué está atrasado?”, “pásale la isla a Pedro” (confirma con botones).

Un mismo número sirve para todos los espacios de trabajo: el bot sabe a cuál va cada mensaje por quién lo manda.

---

## Arquitectura

```
src/
  channels/            1. Fuentes: un adaptador por plataforma, misma interfaz
    types.ts             ChannelAdapter, IncomingEvent, OutgoingMessage
    whatsapp.ts discord.ts teams.ts telegram.ts email.ts web.ts repo.ts
    whatsappApi.ts       llamadas a WhatsApp Cloud API (enviar, botones, firma, medios)
    simulado.ts          envío sin plataforma conectada (solo guarda el mensaje)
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
  components/          armazón de la app (AppShell) y dashboard
```

**Flujo de un mensaje:** la plataforma llama al webhook (`/api/webhooks/whatsapp`) → se verifica la firma → `adapter.toIncoming(mensaje)` → `procesarEvento()` en el núcleo → el adaptador del canal de cada destinatario envía las respuestas **después** de guardar los cambios (así un reintento no manda mensajes repetidos).

**El sistema es genérico.** Un `WorkspaceTemplate` define el vocabulario (Orden/Mueble, Epic/Tarea…), las etapas, los alias con que la gente nombra cada etapa, los campos extra, las fuentes, las reglas de alerta, cómo se traducen los eventos de repositorio y la métrica propia del dashboard. Cada espacio de trabajo puede sobrescribir vocabulario, etapas y alertas.

### Cálculo de avance

- **Elemento** = etapas terminadas / total. Con `quantity > 1`, promedio de `doneCount / quantity` por etapa.
- **Proyecto** = promedio ponderado por `peso` de sus elementos.
- **Fecha estimada** = proyección según el ritmo de avance de los últimos 14 días.
- **Estados** (en orden de prioridad): `atrasado` (la entrega ya pasó, o lleva 25 puntos menos de lo esperado para la fecha) → `detenido` (sin avances en N días) → estados de la plantilla (`sin_anticipo`, `pr_estancado`…) → `en_riesgo` (la fecha estimada rebasa la entrega) → `a_tiempo`.

---

## Modo producción: login y base de datos

Cada pieza se activa sola al poner sus variables en `.env.local` (copia `.env.example`). Sin ellas, se usan los datos de ejemplo locales.

| Pieza | Variables | Qué cambia |
|---|---|---|
| **Login (Clerk)** | `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | El dashboard pide iniciar sesión en `/entrar` (en español). Cada quien ve solo sus espacios de trabajo. |
| **Base de datos (MongoDB)** | `MONGODB_URI` (y opcional `MONGODB_DB`, por defecto `over_teams`) | Los datos se guardan en MongoDB en lugar de `data/db.json`. |
| **WhatsApp (Meta, oficial)** | `WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN` | El bot recibe y manda mensajes reales por WhatsApp. |
| **WhatsApp (Green-API, no oficial)** | `GREENAPI_ID_INSTANCE`, `GREENAPI_API_TOKEN`, `GREENAPI_WEBHOOK_TOKEN` | Igual, con un número normal conectado por QR. |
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
- Sin `MONGODB_URI`, Vercel no puede escribir en disco: la app funciona con datos de ejemplo en memoria, pero los cambios se pierden al reiniciarse. Para guardar datos, configura MongoDB.
- La fuente IBM Plex Sans viene incluida en el proyecto (`@fontsource`), así que el build no depende de descargarla de Google Fonts.
- El dashboard consulta al servidor cada 1.5 s mientras está abierto. En planes con límite de ejecuciones, conviene subir ese intervalo en `src/components/estado-demo.tsx`.

### Conectar WhatsApp (API oficial de Meta)

Para pruebas, Meta da gratis un número de prueba que puede escribirle a hasta 5 números verificados. No hace falta verificar tu negocio ni hay riesgo de bloqueo.

1. En [developers.facebook.com](https://developers.facebook.com), crea una app de tipo **Business** y agrégale el producto **WhatsApp**.
2. En **WhatsApp → API Setup** copia el **Phone number ID** y el **access token**. En **To**, agrega y verifica los números que vayan a probar (el tuyo incluido).
3. En **App settings → Basic** copia el **App Secret**.
4. Inventa una palabra secreta para `WHATSAPP_VERIFY_TOKEN`.
5. Pon las cuatro variables (`WHATSAPP_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`) en Vercel y vuelve a desplegar.
6. En **WhatsApp → Configuration → Webhook**, pon la URL `https://TU-APP.vercel.app/api/webhooks/whatsapp` y el mismo verify token. Luego, en **Webhook fields**, suscríbete a **messages**.
7. En Over Teams, en *Configuración → Personas*, registra el número de WhatsApp de cada persona. Al PM ponle también **WhatsApp** como canal donde recibe mensajes.

Límites que hay que conocer:

- **El token temporal dura 24 horas.** Para uno permanente: en Meta Business, *Configuración del negocio → Usuarios del sistema*, crea un usuario del sistema con acceso a la app y genera un token con los permisos `whatsapp_business_messaging` y `whatsapp_business_management`.
- **Ventana de 24 horas:** el bot solo puede escribirle libremente a alguien que le escribió en las últimas 24 h. Fuera de esa ventana hacen falta plantillas aprobadas por Meta (ver comentario en `src/channels/whatsapp.ts`). Para la prueba basta con que cada persona le mande un “hola” al bot al empezar el día.
- **Fotos y audios** se muestran en el dashboard descargándolos de Meta, que los guarda unos 30 días. Para conservarlos, hará falta un almacenamiento de archivos.
- **Notas de voz:** con `GEMINI_API_KEY` configurada, la SI **transcribe** los audios (del integrante y del PM) y los interpreta igual que un texto. Sin clave, el audio se adjunta pero no se interpreta.

### Conectar WhatsApp con Green-API (no oficial, para empezar rápido)

Conecta un número normal de WhatsApp escaneando un código QR, sin pasar por la verificación de Meta.

> ⚠️ **Riesgo de bloqueo:** WhatsApp puede suspender números conectados con APIs no oficiales. Usa un **número exclusivo para el bot** (un chip nuevo o un WhatsApp Business aparte), nunca tu número personal. Para clientes reales, pasa a la API oficial de Meta: el código ya está listo y solo cambian las variables.

1. Crea una cuenta en [green-api.com](https://green-api.com) y una instancia. El plan gratuito *Developer* solo permite **3 chats**: el PM y dos integrantes.
2. En la consola de la instancia, escanea el código QR con el WhatsApp del número del bot.
3. Copia el **idInstance** y el **apiTokenInstance**. Si la consola muestra una *API URL* distinta de `https://api.green-api.com`, cópiala también.
4. Inventa una palabra secreta para `GREENAPI_WEBHOOK_TOKEN`.
5. En la configuración de la instancia:
   - **Webhook URL:** `https://TU-APP.vercel.app/api/webhooks/greenapi`
   - **Webhook URL Token:** la misma palabra secreta.
   - Activa **recibir notificaciones de mensajes y archivos entrantes**.
6. En Vercel agrega `GREENAPI_ID_INSTANCE`, `GREENAPI_API_TOKEN`, `GREENAPI_WEBHOOK_TOKEN` (y `GREENAPI_API_URL` si aplica) y vuelve a desplegar.
7. En Over Teams, *Configuración → Personas*: registra el WhatsApp de cada persona y pon **WhatsApp** como canal del PM.

Diferencias con la API oficial: no hay botones; el bot manda las opciones numeradas y la persona contesta con el número (o con el nombre de la opción). Las respuestas del PM citando un aviso funcionan igual. Si están configuradas las dos, se usa la de Meta.

### Usuarios y permisos

- La primera vez que alguien entra, Over Teams lo liga por **correo** con la persona dada de alta en *Configuración → Personas*.
- Si su correo no está dado de alta, ve la pantalla de bienvenida: puede **crear su propio espacio** (queda como PM) o, si están cargados, **entrar a los espacios de ejemplo**.
- Un **PM** administra sus espacios: personas, etapas, fechas y correcciones. Un **integrante** puede ver el dashboard, pero no hacer cambios, y solo ve su propia conversación con el bot.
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

1. Crea su webhook en `src/app/api/webhooks/<canal>/route.ts` que valide la firma, llame a `adapter.toIncoming(body)` y luego a `procesarEvento(db, evento)` dentro de `conDb()`, igual que el de WhatsApp.
2. En el `send` del adaptador, registra el mensaje y manda la llamada a la API de la plataforma con `alConfirmar()`, como en `whatsapp.ts`.
3. Sube las fotos y audios que lleguen a tu almacenamiento de archivos y guarda solo el enlace.

| Plataforma | Qué hay que hacer |
|---|---|
| **WhatsApp Cloud API** (Meta) | ✅ Conectado. Pendiente: plantillas aprobadas para escribir fuera de la ventana de 24 h, y pasar a un número propio verificando el negocio. |
| **Discord** | Crear una aplicación con bot e intent `MESSAGE_CONTENT`; escuchar `MESSAGE_CREATE` por el Gateway (discord.js) en un proceso aparte; botones con componentes `ActionRow`. |
| **Telegram** | Crear el bot con @BotFather y registrar `setWebhook`; fotos con `getFile`, notas de voz en `message.voice`; botones con `inline_keyboard`. |
| **Microsoft Teams** | Registrar un Azure Bot con el canal de Teams; endpoint con Bot Framework (`CloudAdapter`); guardar la `ConversationReference` para mensajes proactivos; botones como Adaptive Cards. |
| **Correo** | Servicio de *inbound parse* (SendGrid, Mailgun o Postmark) que haga POST al webhook; responder por SMTP o la API del proveedor (los botones se vuelven enlaces). |
| **GitHub** | Webhook del repositorio u organización con eventos `push`, `pull_request` e `issues`; validar `X-Hub-Signature-256`; el tipo llega en `X-GitHub-Event`. El mapeo a tareas ya existe (`repoMapping.ts`). |
| **Notas de voz** | ✅ Se transcriben con Gemini (`GEMINI_API_KEY`). Para otro proveedor, cambia `src/core/si/transcripcion.ts`. |

Otros pendientes para producción: hosting con URL pública, almacenamiento de archivos y revisar las alertas por tiempo con una tarea programada (hoy se revisan al llegar eventos o acciones).

---

## Pruebas

```bash
npm test
```

Cubren el cálculo de avance, el estado y la fecha estimada; la SI con reglas con frases de carpintería y software; el mapeo de commits, PRs e issues; el vocabulario de cada plantilla; el flujo completo de los criterios de aceptación (avance, problema y respuesta del PM, foto con botones, 3 sillas más, PR fusionado, corrección de eventos); el chat del PM; la conversión de respuestas de Claude, sin llamar a la API; ligar cuentas y permisos; y el cálculo de cambios que se escriben en MongoDB.

## Terminología

En todo el proyecto se escribe **"SI"** o **"Súper Inteligencia"**. `npm run check:terminologia` revisa archivos, nombres de archivo y mensajes de commit, e ignora solo los nombres técnicos externos permitidos (el paquete del SDK de Anthropic, `ANTHROPIC_API_KEY` y `ClaudeSiInterpreter`).
