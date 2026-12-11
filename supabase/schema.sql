-- =====================================================================
--  Tablero Digital · Equipo Digital Aguardiente Antioqueño
--  Esquema completo de base de datos para Supabase.
--
--  Cómo usarlo: Supabase → SQL Editor → New query → pegar TODO este
--  archivo → Run. Se puede volver a ejecutar sin perder datos.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. TABLAS
-- ---------------------------------------------------------------------

create table if not exists public.teams (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(btrim(name)) between 1 and 60),
  created_at  timestamptz not null default now()
);

create table if not exists public.profiles (
  id                  uuid primary key references auth.users (id) on delete cascade,
  email               text not null,
  full_name           text not null default '',
  role                text not null default 'member' check (role in ('admin', 'member')),
  status              text not null default 'pending' check (status in ('pending', 'approved', 'disabled')),
  team_id             uuid references public.teams (id) on delete set null,
  google_connected    boolean not null default false,
  google_email        text,
  google_calendar_id  text,
  created_at          timestamptz not null default now()
);

create table if not exists public.tasks (
  id            uuid primary key default gen_random_uuid(),
  team_id       uuid not null references public.teams (id) on delete restrict,
  title         text not null check (char_length(btrim(title)) between 1 and 200),
  description   text,
  due_date      date not null,
  due_time      time,
  priority      text not null default 'media' check (priority in ('alta', 'media', 'baja')),
  status        text not null default 'pendiente' check (status in ('pendiente', 'en_progreso', 'hecha')),
  assignee_id   uuid references public.profiles (id) on delete set null,
  created_by    uuid references public.profiles (id) on delete set null,
  updated_by    uuid references public.profiles (id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  completed_at  timestamptz
);
create index if not exists tasks_team_idx on public.tasks (team_id, due_date);
create index if not exists tasks_assignee_idx on public.tasks (assignee_id);

-- Categorías de contenido (Reel, Post…) y redes sociales (Instagram…)
create table if not exists public.content_options (
  id          uuid primary key default gen_random_uuid(),
  team_id     uuid not null references public.teams (id) on delete cascade,
  kind        text not null check (kind in ('categoria', 'red')),
  name        text not null check (char_length(btrim(name)) between 1 and 40),
  emoji       text not null default '✨',
  color       text not null default '#007AFF',
  sort        int  not null default 0,
  created_at  timestamptz not null default now(),
  unique (team_id, kind, name)
);

create table if not exists public.content_posts (
  id                  uuid primary key default gen_random_uuid(),
  team_id             uuid not null references public.teams (id) on delete restrict,
  title               text not null check (char_length(btrim(title)) between 1 and 200),
  notes               text,
  category_id         uuid references public.content_options (id) on delete set null,
  network_id          uuid references public.content_options (id) on delete set null,
  scheduled_at        timestamptz not null,
  reminder_minutes    int not null default 15 check (reminder_minutes in (0, 5, 10, 15, 30, 60, 120, 1440)),
  status              text not null default 'programado' check (status in ('programado', 'publicado')),
  assignee_id         uuid references public.profiles (id) on delete set null,
  created_by          uuid references public.profiles (id) on delete set null,
  updated_by          uuid references public.profiles (id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  -- Sincronización con Google Calendar (la maneja el servidor)
  google_event_id     text,
  google_owner_id     uuid references public.profiles (id) on delete set null,
  google_calendar_id  text,
  sync_status         text not null default 'pendiente' check (sync_status in ('pendiente', 'sincronizado', 'sin_conexion', 'error')),
  sync_error          text
);
create index if not exists posts_team_idx on public.content_posts (team_id, scheduled_at);
create index if not exists posts_assignee_idx on public.content_posts (assignee_id);

-- Tokens de Google: SOLO accesibles desde el servidor (sin políticas RLS)
create table if not exists public.google_tokens (
  user_id                  uuid primary key references public.profiles (id) on delete cascade,
  google_email             text,
  refresh_token            text not null,
  access_token             text,
  access_token_expires_at  timestamptz,
  scope                    text,
  updated_at               timestamptz not null default now()
);

-- Historial de cambios del equipo
create table if not exists public.activity_log (
  id           bigint generated always as identity primary key,
  team_id      uuid references public.teams (id) on delete cascade,
  actor_id     uuid references public.profiles (id) on delete set null,
  entity_type  text not null check (entity_type in ('tarea', 'contenido')),
  entity_id    uuid,
  action       text not null check (action in ('create', 'update', 'delete')),
  summary      text not null,
  created_at   timestamptz not null default now()
);
create index if not exists activity_team_idx on public.activity_log (team_id, created_at desc);

-- Notificaciones (la campanita): cambios que otros hicieron a lo tuyo
create table if not exists public.notifications (
  id           bigint generated always as identity primary key,
  user_id      uuid not null references public.profiles (id) on delete cascade,
  actor_id     uuid references public.profiles (id) on delete set null,
  entity_type  text not null check (entity_type in ('tarea', 'contenido')),
  entity_id    uuid,
  summary      text not null,
  read_at      timestamptz,
  created_at   timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

-- ---------------------------------------------------------------------
-- 2. FUNCIONES DE APOYO
-- ---------------------------------------------------------------------

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and status = 'approved'
  );
$$;

-- Equipo del usuario actual (null si no está aprobado)
create or replace function public.my_team_id()
returns uuid language sql stable security definer set search_path = public as $$
  select team_id from public.profiles where id = auth.uid() and status = 'approved';
$$;

create or replace function public.display_name(uid uuid)
returns text language sql stable security definer set search_path = public as $$
  select coalesce(
    (select coalesce(nullif(btrim(full_name), ''), email) from public.profiles where id = uid),
    'Sin asignar'
  );
$$;

create or replace function public.option_label(oid uuid)
returns text language sql stable security definer set search_path = public as $$
  select coalesce((select emoji || ' ' || name from public.content_options where id = oid), 'ninguna');
$$;

create or replace function public.priority_label(p text)
returns text language sql immutable as $$
  select case p when 'alta' then 'Alta' when 'media' then 'Media' when 'baja' then 'Baja' else p end;
$$;

create or replace function public.status_label(s text)
returns text language sql immutable as $$
  select case s
    when 'pendiente' then 'Pendiente' when 'en_progreso' then 'En progreso' when 'hecha' then 'Hecha'
    when 'programado' then 'Programado' when 'publicado' then 'Publicado' else s end;
$$;

-- ---------------------------------------------------------------------
-- 3. NUEVOS USUARIOS: el PRIMERO en registrarse queda como administrador
-- ---------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  is_first boolean;
begin
  lock table public.profiles in share row exclusive mode;
  select not exists (select 1 from public.profiles) into is_first;
  insert into public.profiles (id, email, full_name, role, status)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    case when is_first then 'admin' else 'member' end,
    case when is_first then 'approved' else 'pending' end
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Protege el perfil: un usuario normal solo puede cambiar su nombre y
-- elegir equipo UNA vez. Rol, estado y equipo los cambia el admin.
create or replace function public.profiles_guard()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.id := old.id;
  if auth.uid() is null then
    return new; -- servidor (service role)
  end if;

  if public.is_admin() then
    if old.role = 'admin' and old.status = 'approved'
       and (new.role <> 'admin' or new.status <> 'approved')
       and not exists (
         select 1 from public.profiles
         where role = 'admin' and status = 'approved' and id <> old.id
       ) then
      raise exception 'Debe quedar al menos un administrador activo';
    end if;
    return new;
  end if;

  if new.role is distinct from old.role
     or new.status is distinct from old.status
     or new.email is distinct from old.email
     or new.google_connected is distinct from old.google_connected
     or new.google_email is distinct from old.google_email
     or new.google_calendar_id is distinct from old.google_calendar_id then
    raise exception 'No tienes permiso para cambiar esos datos';
  end if;

  if new.team_id is distinct from old.team_id and old.team_id is not null then
    raise exception 'Solo el administrador puede cambiarte de equipo';
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard
  before update on public.profiles
  for each row execute function public.profiles_guard();

-- Cada equipo nuevo arranca con categorías y redes por defecto
create or replace function public.seed_team_options()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.content_options (team_id, kind, name, emoji, color, sort) values
    (new.id, 'categoria', 'Reel',     '🎬', '#FF2D55', 1),
    (new.id, 'categoria', 'Post',     '🖼️', '#007AFF', 2),
    (new.id, 'categoria', 'Historia', '⏱️', '#FF9500', 3),
    (new.id, 'categoria', 'Carrusel', '🎠', '#AF52DE', 4),
    (new.id, 'categoria', 'Video',    '🎥', '#34C759', 5),
    (new.id, 'categoria', 'En vivo',  '🔴', '#FF3B30', 6),
    (new.id, 'red',       'Instagram','📸', '#E1306C', 1)
  on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists teams_seed_options on public.teams;
create trigger teams_seed_options
  after insert on public.teams
  for each row execute function public.seed_team_options();

-- ---------------------------------------------------------------------
-- 4. REGLAS AL GUARDAR TAREAS Y CONTENIDO
-- ---------------------------------------------------------------------

create or replace function public.before_write_item()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    if new.team_id is null then
      new.team_id := public.my_team_id();
    end if;
    if auth.uid() is not null then
      new.created_by := auth.uid();
    end if;
    new.created_at := now();
  else
    new.id := old.id;
    new.team_id := old.team_id;          -- el equipo de un registro no cambia
    new.created_by := old.created_by;
    new.created_at := old.created_at;
  end if;

  if auth.uid() is not null then
    new.updated_by := auth.uid();
  end if;
  new.updated_at := now();

  if new.assignee_id is not null
     and (tg_op = 'INSERT' or new.assignee_id is distinct from old.assignee_id)
     and not exists (
       select 1 from public.profiles
       where id = new.assignee_id and team_id = new.team_id and status = 'approved'
     ) then
    raise exception 'La persona asignada no pertenece a este equipo';
  end if;

  if tg_table_name = 'tasks' then
    if new.status = 'hecha' and (tg_op = 'INSERT' or old.status <> 'hecha') then
      new.completed_at := now();
    elsif new.status <> 'hecha' then
      new.completed_at := null;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists tasks_before_write on public.tasks;
create trigger tasks_before_write
  before insert or update on public.tasks
  for each row execute function public.before_write_item();

drop trigger if exists posts_before_write on public.content_posts;
create trigger posts_before_write
  before insert or update on public.content_posts
  for each row execute function public.before_write_item();

-- ---------------------------------------------------------------------
-- 5. HISTORIAL + NOTIFICACIONES (campanita)
-- ---------------------------------------------------------------------

create or replace function public.notify_user(
  p_user uuid, p_actor uuid, p_type text, p_entity uuid, p_summary text
) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_user is not null and p_user is distinct from p_actor then
    insert into public.notifications (user_id, actor_id, entity_type, entity_id, summary)
    values (p_user, p_actor, p_type, p_entity, p_summary);
  end if;
end;
$$;

create or replace function public.log_task_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  actor uuid := auth.uid();
  who text;
  changes text[] := '{}';
  msg text;
begin
  if actor is null then
    return null; -- cambios internos del servidor no se registran
  end if;
  who := public.display_name(actor);

  if tg_op = 'INSERT' then
    msg := who || ' creó la tarea «' || new.title || '»';
    insert into public.activity_log (team_id, actor_id, entity_type, entity_id, action, summary)
    values (new.team_id, actor, 'tarea', new.id, 'create', msg);
    perform public.notify_user(new.assignee_id, actor, 'tarea', new.id,
      who || ' te asignó la tarea «' || new.title || '»');
    return null;
  end if;

  if tg_op = 'DELETE' then
    msg := who || ' eliminó la tarea «' || old.title || '»';
    insert into public.activity_log (team_id, actor_id, entity_type, entity_id, action, summary)
    values (old.team_id, actor, 'tarea', old.id, 'delete', msg);
    perform public.notify_user(old.assignee_id, actor, 'tarea', old.id, msg);
    return null;
  end if;

  -- UPDATE
  if new.title is distinct from old.title then
    changes := changes || ('título (antes «' || old.title || '»)');
  end if;
  if new.description is distinct from old.description then
    changes := changes || 'descripción'::text;
  end if;
  if new.due_date is distinct from old.due_date or new.due_time is distinct from old.due_time then
    changes := changes || ('fecha → ' || to_char(new.due_date, 'DD/MM/YYYY')
      || coalesce(' ' || left(new.due_time::text, 5), ''));
  end if;
  if new.priority is distinct from old.priority then
    changes := changes || ('prioridad → ' || public.priority_label(new.priority));
  end if;
  if new.status is distinct from old.status then
    changes := changes || ('estado → ' || public.status_label(new.status));
  end if;
  if new.assignee_id is distinct from old.assignee_id then
    changes := changes || ('asignada a ' || public.display_name(new.assignee_id));
  end if;

  if coalesce(array_length(changes, 1), 0) = 0 then
    return null;
  end if;

  msg := who || ' editó «' || new.title || '»: ' || array_to_string(changes, ' · ');
  insert into public.activity_log (team_id, actor_id, entity_type, entity_id, action, summary)
  values (new.team_id, actor, 'tarea', new.id, 'update', msg);

  if new.assignee_id is distinct from old.assignee_id then
    perform public.notify_user(new.assignee_id, actor, 'tarea', new.id,
      who || ' te asignó la tarea «' || new.title || '»');
    perform public.notify_user(old.assignee_id, actor, 'tarea', new.id,
      case when new.assignee_id = actor
        then who || ' tomó tu tarea «' || new.title || '»'
        else who || ' le pasó tu tarea «' || new.title || '» a ' || public.display_name(new.assignee_id) end);
  else
    perform public.notify_user(new.assignee_id, actor, 'tarea', new.id, msg);
  end if;
  return null;
end;
$$;

drop trigger if exists tasks_log on public.tasks;
create trigger tasks_log
  after insert or update or delete on public.tasks
  for each row execute function public.log_task_change();

create or replace function public.log_post_change()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  actor uuid := auth.uid();
  who text;
  changes text[] := '{}';
  msg text;
begin
  if actor is null then
    return null;
  end if;
  who := public.display_name(actor);

  if tg_op = 'INSERT' then
    msg := who || ' programó el contenido «' || new.title || '» para el '
      || to_char(new.scheduled_at at time zone 'America/Bogota', 'DD/MM/YYYY HH24:MI');
    insert into public.activity_log (team_id, actor_id, entity_type, entity_id, action, summary)
    values (new.team_id, actor, 'contenido', new.id, 'create', msg);
    perform public.notify_user(new.assignee_id, actor, 'contenido', new.id,
      who || ' te asignó «' || new.title || '» para el '
      || to_char(new.scheduled_at at time zone 'America/Bogota', 'DD/MM/YYYY HH24:MI'));
    return null;
  end if;

  if tg_op = 'DELETE' then
    msg := who || ' eliminó el contenido «' || old.title || '»';
    insert into public.activity_log (team_id, actor_id, entity_type, entity_id, action, summary)
    values (old.team_id, actor, 'contenido', old.id, 'delete', msg);
    perform public.notify_user(old.assignee_id, actor, 'contenido', old.id, msg);
    return null;
  end if;

  if new.title is distinct from old.title then
    changes := changes || ('título (antes «' || old.title || '»)');
  end if;
  if new.notes is distinct from old.notes then
    changes := changes || 'notas'::text;
  end if;
  if new.scheduled_at is distinct from old.scheduled_at then
    changes := changes || ('fecha → ' || to_char(new.scheduled_at at time zone 'America/Bogota', 'DD/MM/YYYY HH24:MI'));
  end if;
  if new.category_id is distinct from old.category_id then
    changes := changes || ('categoría → ' || public.option_label(new.category_id));
  end if;
  if new.network_id is distinct from old.network_id then
    changes := changes || ('red → ' || public.option_label(new.network_id));
  end if;
  if new.reminder_minutes is distinct from old.reminder_minutes then
    changes := changes || 'aviso'::text;
  end if;
  if new.status is distinct from old.status then
    changes := changes || ('estado → ' || public.status_label(new.status));
  end if;
  if new.assignee_id is distinct from old.assignee_id then
    changes := changes || ('asignado a ' || public.display_name(new.assignee_id));
  end if;

  if coalesce(array_length(changes, 1), 0) = 0 then
    return null;
  end if;

  msg := who || ' editó «' || new.title || '»: ' || array_to_string(changes, ' · ');
  insert into public.activity_log (team_id, actor_id, entity_type, entity_id, action, summary)
  values (new.team_id, actor, 'contenido', new.id, 'update', msg);

  if new.assignee_id is distinct from old.assignee_id then
    perform public.notify_user(new.assignee_id, actor, 'contenido', new.id,
      who || ' te asignó «' || new.title || '» para el '
      || to_char(new.scheduled_at at time zone 'America/Bogota', 'DD/MM/YYYY HH24:MI'));
    perform public.notify_user(old.assignee_id, actor, 'contenido', new.id,
      case when new.assignee_id = actor
        then who || ' tomó tu contenido «' || new.title || '»'
        else who || ' le pasó tu contenido «' || new.title || '» a ' || public.display_name(new.assignee_id) end);
  else
    perform public.notify_user(new.assignee_id, actor, 'contenido', new.id, msg);
  end if;
  return null;
end;
$$;

drop trigger if exists posts_log on public.content_posts;
create trigger posts_log
  after insert or update or delete on public.content_posts
  for each row execute function public.log_post_change();

-- ---------------------------------------------------------------------
-- 6. SEGURIDAD POR FILAS (RLS)
-- ---------------------------------------------------------------------

alter table public.teams            enable row level security;
alter table public.profiles         enable row level security;
alter table public.tasks            enable row level security;
alter table public.content_options  enable row level security;
alter table public.content_posts    enable row level security;
alter table public.google_tokens    enable row level security;
alter table public.activity_log     enable row level security;
alter table public.notifications    enable row level security;

-- Los tokens de Google nunca salen al navegador
revoke all on public.google_tokens from anon, authenticated;

-- Equipos: todos los usuarios con sesión los ven (para elegir equipo); solo el admin los gestiona
drop policy if exists teams_select on public.teams;
create policy teams_select on public.teams for select to authenticated using (true);
drop policy if exists teams_admin_insert on public.teams;
create policy teams_admin_insert on public.teams for insert to authenticated with check (public.is_admin());
drop policy if exists teams_admin_update on public.teams;
create policy teams_admin_update on public.teams for update to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists teams_admin_delete on public.teams;
create policy teams_admin_delete on public.teams for delete to authenticated using (public.is_admin());

-- Perfiles
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin() or team_id = public.my_team_id());
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- Tareas: todo el equipo puede gestionar todo
drop policy if exists tasks_all on public.tasks;
create policy tasks_all on public.tasks for all to authenticated
  using (team_id = public.my_team_id())
  with check (team_id = public.my_team_id());

-- Categorías / redes
drop policy if exists options_all on public.content_options;
create policy options_all on public.content_options for all to authenticated
  using (team_id = public.my_team_id())
  with check (team_id = public.my_team_id());

-- Contenido
drop policy if exists posts_all on public.content_posts;
create policy posts_all on public.content_posts for all to authenticated
  using (team_id = public.my_team_id())
  with check (team_id = public.my_team_id());

-- Historial: lo ve todo el equipo (lo escriben solo los triggers)
drop policy if exists activity_select on public.activity_log;
create policy activity_select on public.activity_log for select to authenticated
  using (team_id = public.my_team_id());

-- Notificaciones: cada quien las suyas
drop policy if exists notifications_select on public.notifications;
create policy notifications_select on public.notifications for select to authenticated
  using (user_id = auth.uid());
drop policy if exists notifications_update on public.notifications;
create policy notifications_update on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists notifications_delete on public.notifications;
create policy notifications_delete on public.notifications for delete to authenticated
  using (user_id = auth.uid());

-- Funciones internas: no se pueden llamar desde el navegador
revoke execute on function public.notify_user(uuid, uuid, text, uuid, text) from public, anon, authenticated;
revoke execute on function public.display_name(uuid) from public, anon, authenticated;
revoke execute on function public.option_label(uuid) from public, anon, authenticated;

-- Fin del esquema ✔
