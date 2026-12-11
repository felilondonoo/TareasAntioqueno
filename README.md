# Tablero Digital · Equipo Digital Aguardiente Antioqueño

Tablero web de tareas y programación de contenido, hecho para usarse sobre todo desde el iPhone.

- **Mis tareas**: CRUD de tareas propias (título, descripción, fecha con calendario, hora opcional, prioridad y estado).
- **Equipo**: tareas de todo el equipo, con filtros por persona y vistas por persona, estado (tablero) o fecha.
- **Contenido**: reels, posts e historias con fecha y hora exactas. Crea un evento con aviso en el **Google Calendar del responsable**.
- **Campanita**: notifica los cambios que otras personas hacen a lo tuyo, con historial del equipo.
- **Administración**: aprobación de usuarios nuevos, equipos, roles y restablecimiento de contraseñas.

👉 **Para publicarla, sigue [GUIA_DESPLIEGUE.md](./GUIA_DESPLIEGUE.md).**

## Tecnología
- Next.js 15 (App Router) + React 19 + Tailwind CSS
- Supabase: Auth (correo y contraseña) y Postgres con Row Level Security
- Google Calendar API (permiso `calendar.app.created`: solo el calendario propio de la app)
- Se despliega en Vercel

## Estructura
```
supabase/schema.sql      Base de datos completa: tablas, seguridad, historial y notificaciones
src/app/(auth)           Inicio de sesión y registro
src/app/bienvenida       Elegir equipo la primera vez
src/app/pendiente        Espera de aprobación
src/app/(app)/tareas     Pantalla 1 · Mis tareas
src/app/(app)/equipo     Pantalla 2 · Tareas del equipo
src/app/(app)/contenido  Pantalla 3 · Contenido y avisos
src/app/(app)/admin      Administración
src/app/api              Google Calendar, contenido y administración (servidor)
src/lib/google.ts        Conexión y sincronización con Google Calendar
```

## Correrla en tu computador (opcional)
```bash
cp .env.example .env.local   # y llena los valores
npm install
npm run dev                  # http://localhost:3000
```
Para probar Google Calendar en local, agrega también `http://localhost:3000/api/google/callback` como URI de redireccionamiento en Google Cloud.
