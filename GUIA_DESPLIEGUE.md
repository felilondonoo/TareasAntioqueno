# Guía para publicar el Tablero Digital

Esta guía está escrita para alguien que nunca ha usado Vercel ni Supabase. Calcula **unos 45 minutos** la primera vez. Hazla en orden y en un computador.

## Qué vas a usar (todo tiene plan gratuito)

| Servicio | Para qué sirve |
|---|---|
| **GitHub** (ya lo tienes) | Guarda el código |
| **Supabase** | Base de datos y login (correo + contraseña) |
| **Vercel** | Publica la app en internet (te da una dirección tipo `tablero-digital.vercel.app`) |
| **Google Cloud** | Permite que la app cree los avisos en el Google Calendar de cada persona |

> En esta guía, cada vez que veas **`TU-APP.vercel.app`**, reemplázalo por la dirección real que te asigne Vercel en el Paso 3.

---

## Paso 1 · Subir el código a GitHub con GitHub Desktop

1. Descomprime el archivo `tareas-aguardiente.zip`. Queda una carpeta `tareas-aguardiente`.
2. Abre **GitHub Desktop** → menú **File → Clone repository…** → pestaña **GitHub.com** → elige el repositorio que creaste → **Choose…** para escoger dónde guardarlo → **Clone**.
3. En GitHub Desktop: **Repository → Show in Finder** (Mac) o **Show in Explorer** (Windows). Se abre la carpeta del repositorio.
4. Copia **todo el contenido** de la carpeta `tareas-aguardiente` (no la carpeta, lo que hay adentro) y pégalo en la carpeta del repositorio. Si te pregunta por reemplazar un `README.md`, di que sí.
   - Hay dos archivos ocultos que también deben copiarse: `.gitignore` y `.env.example`.
   - Para verlos: en **Mac** presiona `Cmd + Shift + .` dentro de la carpeta; en **Windows**, en el Explorador ve a **Vista → Mostrar → Elementos ocultos**.
5. Vuelve a GitHub Desktop. A la izquierda verás la lista de archivos nuevos. Abajo, en **Summary**, escribe `Primera versión del tablero` → **Commit to main** → arriba **Push origin**.

✅ Listo cuando en github.com veas las carpetas `src`, `supabase`, `public` y los archivos `package.json`, `GUIA_DESPLIEGUE.md`.

---

## Paso 2 · Crear la base de datos en Supabase

### 2.1 Crear el proyecto
1. Entra a **https://supabase.com** → **Start your project** → inicia sesión con **GitHub**.
2. **New project**:
   - **Name:** `tablero-digital`
   - **Database Password:** pulsa **Generate a password** y guárdala en un lugar seguro (no la necesitarás en esta guía, pero no la pierdas).
   - **Region:** `South America (São Paulo)` (la más cercana a Colombia).
   - **Create new project** y espera 1–2 minutos.

### 2.2 Crear las tablas (un solo paso)
1. En el menú izquierdo abre **SQL Editor** → **New query**.
2. Abre el archivo `supabase/schema.sql` del proyecto con un editor de texto (Bloc de notas, TextEdit o VS Code), **copia todo** y pégalo en el editor de Supabase.
3. Pulsa **Run** (o `Ctrl/Cmd + Enter`). Debe decir **Success. No rows returned**.
   - Si aparece un aviso de “operación destructiva” o “query has destructive operations”, confirma: el script es seguro y se puede volver a ejecutar sin borrar datos.

### 2.3 Desactivar la confirmación por correo (importante)
El administrador aprueba a cada usuario nuevo dentro de la app, así que no hace falta confirmar el correo. Además, el servicio de correo gratuito de Supabase **solo envía correos a los miembros de tu cuenta de Supabase**, así que el resto del equipo nunca recibiría el correo de confirmación.

1. Menú izquierdo → **Authentication** → **Sign In / Providers** → **Email**.
2. Apaga **Confirm email** → **Save**.

### 2.4 Copiar las llaves
1. Menú izquierdo → **Project Settings** (ícono de engranaje) → **API Keys** → pestaña **Publishable and secret API keys**.
2. Copia y guarda temporalmente (en una nota) estos tres valores:

| Nombre que usarás en Vercel | Dónde está en Supabase |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Botón **Connect** arriba en el proyecto, o **Project Settings → Data API** → *Project URL* (ej. `https://abcd1234.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | **API Keys** → *Publishable key* (empieza por `sb_publishable_`) |
| `SUPABASE_SECRET_KEY` | **API Keys** → *Secret keys* → **Reveal** (empieza por `sb_secret_`) |

> ⚠️ La **Secret key** da acceso total a la base de datos. Solo va en Vercel; nunca la compartas ni la pongas en el código.
>
> Si tu proyecto solo muestra llaves *anon* y *service_role* (pestaña *Legacy*), usa la *anon* como `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` y la *service_role* como `SUPABASE_SECRET_KEY`. Funciona igual.

---

## Paso 3 · Publicar la app en Vercel

1. Entra a **https://vercel.com** → **Sign Up** → **Continue with GitHub**.
2. **Add New… → Project**. En *Import Git Repository* busca tu repositorio y pulsa **Import**.
   - Si no aparece: pulsa **Configure GitHub App** / **Adjust GitHub App Permissions** y dale acceso a ese repositorio.
3. En **Configure Project**:
   - **Project Name:** `tablero-digital` (de este nombre sale la dirección web).
   - **Framework Preset:** debe decir **Next.js** (lo detecta solo). No cambies nada más.
   - Despliega **Environment Variables** y agrega una por una (Key = nombre, Value = valor):
     - `NEXT_PUBLIC_SUPABASE_URL`
     - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
     - `SUPABASE_SECRET_KEY`
4. **Deploy**. Espera 1–2 minutos hasta ver la pantalla de felicitaciones.
5. Pulsa **Continue to Dashboard**. En **Domains** verás tu dirección, por ejemplo `tablero-digital.vercel.app`. **Esa es `TU-APP.vercel.app`.** Anótala.
6. Agrega una variable más: **Settings → Environment Variables**:
   - `NEXT_PUBLIC_SITE_URL` = `https://TU-APP.vercel.app` (con `https://` y **sin** `/` al final).
7. Para que tome la variable nueva: pestaña **Deployments** → en el primer despliegue, menú **⋯ → Redeploy → Redeploy**.

**Opcional:** en Supabase → **Authentication → URL Configuration** → **Site URL** = `https://TU-APP.vercel.app` → **Save**.

---

## Paso 4 · Crear tu cuenta de administrador

1. Abre `https://TU-APP.vercel.app` → **Regístrate**.
2. **La primera persona que se registra queda como administrador automáticamente.** Por eso debes ser tú y debes hacerlo antes de compartir el enlace.
3. Te pedirá crear el primer equipo: escribe `Equipo Digital` → **Crear equipo y entrar**.

Ya puedes usar **Mis tareas** y **Equipo**. Para los avisos de **Contenido** falta el Paso 5.

---

## Paso 5 · Conectar Google Calendar (para los avisos en el iPhone)

Hazlo con tu Gmail en **https://console.cloud.google.com**. Los nombres de los menús pueden aparecer en español o en inglés; aquí van los dos.

### 5.1 Crear el proyecto y activar la API
1. Arriba, en el selector de proyectos → **Proyecto nuevo (New project)** → nombre `Tablero Digital` → **Crear**. Asegúrate de tenerlo seleccionado.
2. Menú ☰ → **APIs y servicios → Biblioteca (Library)** → busca **Google Calendar API** → **Habilitar (Enable)**.

### 5.2 Pantalla de consentimiento
1. Menú ☰ → **Google Auth Platform** (o *APIs y servicios → Pantalla de consentimiento de OAuth*) → **Comenzar (Get started)**.
   - **Nombre de la app:** `Tablero Digital`
   - **Correo de asistencia:** tu Gmail
   - **Público (Audience):** **Externo (External)**
   - **Información de contacto:** tu Gmail → acepta la política → **Crear**.
2. **Desarrollo de la marca (Branding)**:
   - **Página principal de la app:** `https://TU-APP.vercel.app`
   - **Vínculo a la política de privacidad:** `https://TU-APP.vercel.app/privacidad` (la app ya trae esta página)
   - **Dominios autorizados → Agregar dominio:** `TU-APP.vercel.app` (sin `https://`)
   - **Guardar**.
3. **Acceso a los datos (Data Access)** → **Agregar o quitar permisos (Add or remove scopes)**:
   - Marca `openid` y `.../auth/userinfo.email`.
   - Abajo, en **Agregar permisos manualmente (Manually add scopes)**, pega exactamente:
     `https://www.googleapis.com/auth/calendar.app.created`
     → **Agregar a la tabla** → **Actualizar (Update)** → **Guardar (Save)**.
   - Este permiso solo deja que la app cree **su propio calendario** (“Contenido Aguardiente”) y maneje los eventos de ese calendario. **No puede ver ni tocar el resto del calendario de nadie.**

### 5.3 Crear las credenciales
1. **Clientes (Clients)** → **Crear cliente (Create client)**:
   - **Tipo de aplicación:** **Aplicación web (Web application)**
   - **Nombre:** `Tablero Vercel`
   - **Orígenes de JavaScript autorizados:** `https://TU-APP.vercel.app`
   - **URI de redireccionamiento autorizados:** `https://TU-APP.vercel.app/api/google/callback`
   - **Crear**.
2. Aparece el **ID de cliente** y el **Secreto del cliente**. **Cópialos de inmediato** (o descarga el JSON): Google puede no volver a mostrar el secreto.

### 5.4 Publicar la app (no te saltes este paso)
**Público (Audience)** → **Publicar app (Publish app)** → **Confirmar**. Debe quedar **En producción (In production)**.

> ¿Por qué? Si la dejas en *Prueba (Testing)*, Google corta el acceso cada **7 días** y los avisos dejan de llegar. En producción no expira.
> No necesitas pasar la verificación de Google: una app sin verificar funciona hasta para **100 usuarios**, que sobra para el equipo. La única diferencia es la pantalla de advertencia que se describe en el Paso 6.
>
> Si el botón **Publicar app** está gris, revisa que en *Branding* estén llenos la página principal, la política de privacidad y el dominio autorizado.

### 5.5 Poner las credenciales en Vercel
1. Vercel → tu proyecto → **Settings → Environment Variables** → agrega:
   - `GOOGLE_CLIENT_ID` = el ID de cliente (termina en `.apps.googleusercontent.com`)
   - `GOOGLE_CLIENT_SECRET` = el secreto (empieza por `GOCSPX-`)
2. **Deployments → ⋯ → Redeploy**.

---

## Paso 6 · Usarla en el iPhone

1. **Instala la app**: abre `https://TU-APP.vercel.app` en **Safari** → inicia sesión → botón **Compartir** → **Agregar a inicio**. Queda como una app más y **no vuelve a pedir la contraseña** en ese teléfono.
2. **Avisos**: instala **Google Calendar** desde la App Store, entra con tu Gmail y **permite las notificaciones**. Es la forma más confiable de recibir los avisos. Si prefieres el Calendario del iPhone, agrega tu cuenta de Google en *Ajustes → Calendario → Cuentas*.
3. En el tablero: avatar arriba a la derecha → **Mi cuenta** → **Google Calendar → Conectar**.
   - Saldrá **“Google no verificó esta app”**. Toca **Configuración avanzada (Advanced)** → **Ir a Tablero Digital (no seguro)**. Es tu propia app; el aviso sale porque no pasó la verificación de Google.
   - **Marca la casilla** de permiso del calendario → **Continuar**.
   - Verás **“¡Google Calendar conectado!”** → **Volver al tablero**.
4. Prueba: en **Contenido** → **+** → crea un “Reel de prueba” para dentro de 20 minutos con aviso “15 min antes”. En segundos aparece en Google Calendar, en el calendario **“Contenido Aguardiente”**, y te avisa 15 minutos antes y a la hora exacta.

> Si no ves el evento en la app de Google Calendar, abre el menú ☰ de esa app y verifica que el calendario **“Contenido Aguardiente”** esté marcado.

---

## Paso 7 · Invitar al equipo

1. Comparte el enlace `https://TU-APP.vercel.app` con el equipo.
2. Cada persona se registra, elige su equipo y queda **“esperando aprobación”**.
3. Tú entras a **Administración** (verás un número rojo en el menú) → **Aprobar**. Desde ahí también puedes:
   - cambiar a alguien de equipo, hacerlo administrador o desactivar su cuenta;
   - **restablecer contraseñas** (cuando alguien la olvide, se la asignas tú);
   - crear, renombrar y eliminar equipos.
4. Cada persona debe hacer el **Paso 6** en su propio teléfono para recibir sus avisos.

---

## Cómo funciona (resumen)

- **Mis tareas**: tus tareas, agrupadas en Vencidas, Hoy, Mañana, Próximos 7 días y Más adelante. Con la barra rápida, escribes y presionas Enter para crear una tarea para hoy. El círculo de la izquierda la marca como hecha.
- **Equipo**: las tareas de todos, con tarjetas de Abiertas, Para hoy, Vencidas y Hechas; filtros por persona; vista por persona, por estado (tablero) o por fecha. Cualquiera puede editar cualquier tarea.
- **Contenido**: reels, posts e historias con fecha y hora exactas. El aviso le llega a la persona **responsable**. Si esa persona aún no conecta Google, el contenido se guarda con la etiqueta “Sin aviso” y el evento se crea solo cuando la conecte.
- **Campanita**: avisa cuando **otra persona** cambia algo tuyo (te asigna una tarea, cambia una fecha o un estado, borra algo). La pestaña *Historial del equipo* muestra todos los cambios.
- **Doble confirmación**: para borrar cualquier cosa (tareas, contenidos, categorías, equipos, usuarios) y para crear categorías y equipos.
- **Sesión recordada**: la sesión dura hasta un año en ese navegador o dispositivo, salvo que la persona toque *Cerrar sesión*.

---

## Si algo falla

| Síntoma | Solución |
|---|---|
| Al registrarse dice “Revisa tu correo” o “Email address not authorized” | Falta el Paso 2.3: apagar **Confirm email** en Supabase. |
| Google muestra `Error 400: redirect_uri_mismatch` | La URI del Paso 5.3 debe ser exactamente `https://TU-APP.vercel.app/api/google/callback`, y `NEXT_PUBLIC_SITE_URL` debe ser `https://TU-APP.vercel.app` sin `/` final. Después haz **Redeploy**. |
| Google dice “Acceso bloqueado” o `access_denied` | La app sigue en *Prueba*: haz el Paso 5.4 (Publicar app). |
| Los avisos funcionaban y a los 7 días dejaron de llegar | Estaba en *Prueba*. Publica la app (5.4) y cada persona debe **Desconectar** y **Conectar** de nuevo. |
| Un contenido muestra “Sin aviso” | El responsable no ha conectado Google Calendar (Paso 6.3). Después de conectarlo, toca la etiqueta para reintentar. |
| Un contenido muestra “Error” | Toca la etiqueta para reintentar. Si sigue igual, desconecta y vuelve a conectar Google en *Mi cuenta*. |
| “Google Calendar aún no está configurado en el servidor” | Faltan `GOOGLE_CLIENT_ID` o `GOOGLE_CLIENT_SECRET` en Vercel, o no hiciste **Redeploy**. |
| Cambié una variable en Vercel y no pasó nada | Siempre que cambies variables: **Deployments → ⋯ → Redeploy**. |
| La app no carga y Supabase dice *Paused* | En el plan gratuito, Supabase pausa los proyectos tras 7 días sin uso. Entra a Supabase y pulsa **Restore**. Con uso diario no pasa. |
| Alguien olvidó la contraseña | **Administración → Usuarios** → la persona → **Restablecer contraseña**. |

---

## Para futuras mejoras

Cuando Claude (u otra persona) te entregue cambios en el código: reemplaza los archivos en la carpeta del repositorio → GitHub Desktop → **Commit** → **Push origin**. Vercel publica la nueva versión solo en 1–2 minutos.

Si cambias algo en `supabase/schema.sql`, vuelve a ejecutarlo completo en el **SQL Editor** (es seguro repetirlo).

## Nota sobre los planes gratuitos
- **Vercel Hobby** (gratis) está pensado para uso personal y no comercial. Como esta es una herramienta interna de una empresa, según los términos de Vercel lo correcto a largo plazo sería el plan **Pro**. Para arrancar y probar funciona igual.
- **Supabase Free** alcanza de sobra para un equipo de este tamaño (solo ten en cuenta la pausa por inactividad).
