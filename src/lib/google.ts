import "server-only";
import crypto from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { TIME_ZONE } from "@/lib/env";

export const GOOGLE_SCOPES = [
  "openid",
  "email",
  // Solo permite crear calendarios propios de la app y manejar SUS eventos.
  // No da acceso al resto del calendario de la persona.
  "https://www.googleapis.com/auth/calendar.app.created",
];
const CAL_SCOPE = "https://www.googleapis.com/auth/calendar.app.created";
const API = "https://www.googleapis.com/calendar/v3";
const EVENT_MINUTES = 30;

const clientId = () => process.env.GOOGLE_CLIENT_ID ?? "";
const clientSecret = () => process.env.GOOGLE_CLIENT_SECRET ?? "";
const calendarName = () => process.env.GOOGLE_CALENDAR_NAME || "Contenido Aguardiente";

export function siteUrl(fallbackOrigin?: string): string {
  const env = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "");
  return env || fallbackOrigin || "http://localhost:3000";
}

export const redirectUri = (origin?: string) => `${siteUrl(origin)}/api/google/callback`;

export function googleConfigured(): boolean {
  return Boolean(clientId() && clientSecret());
}

/* ------------------------------------------------------------------ */
/*  "state" firmado: permite completar la conexión aunque el iPhone    */
/*  abra Google en otra ventana sin la sesión de la app.               */
/* ------------------------------------------------------------------ */

function hmac(data: string) {
  return crypto.createHmac("sha256", `state:${clientSecret()}`).update(data).digest("base64url");
}

export function makeState(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ u: userId, e: Date.now() + 15 * 60 * 1000, n: crypto.randomBytes(8).toString("hex") }),
  ).toString("base64url");
  return `${payload}.${hmac(payload)}`;
}

export function readState(state: string | null): string | null {
  if (!state) return null;
  const [payload, sig] = state.split(".");
  if (!payload || !sig) return null;
  const expected = hmac(payload);
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString());
    if (typeof data.u !== "string" || Date.now() > data.e) return null;
    return data.u;
  } catch {
    return null;
  }
}

export function authUrl(userId: string, origin?: string): string {
  const params = new URLSearchParams({
    client_id: clientId(),
    redirect_uri: redirectUri(origin),
    response_type: "code",
    scope: GOOGLE_SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state: makeState(userId),
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

/* ------------------------------------------------------------------ */
/*  Tokens                                                              */
/* ------------------------------------------------------------------ */

interface TokenResponse {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  scope?: string;
  id_token?: string;
  error?: string;
  error_description?: string;
}

export async function exchangeCode(code: string, origin?: string): Promise<TokenResponse> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId(),
      client_secret: clientSecret(),
      redirect_uri: redirectUri(origin),
      grant_type: "authorization_code",
    }),
  });
  const data = (await res.json()) as TokenResponse;
  if (!res.ok) throw new Error(data.error_description || data.error || "No se pudo conectar con Google");
  return data;
}

export function emailFromIdToken(idToken?: string): string | null {
  if (!idToken) return null;
  try {
    const payload = JSON.parse(Buffer.from(idToken.split(".")[1], "base64url").toString());
    return payload.email ?? null;
  } catch {
    return null;
  }
}

export function hasCalendarScope(scope?: string): boolean {
  return Boolean(scope && scope.split(" ").includes(CAL_SCOPE));
}

class GoogleDisconnected extends Error {}

/** Devuelve un access token vigente para el usuario, o null si no ha conectado Google. */
async function accessTokenFor(db: SupabaseClient, userId: string): Promise<string | null> {
  const { data: row } = await db.from("google_tokens").select("*").eq("user_id", userId).maybeSingle();
  if (!row) return null;

  const expires = row.access_token_expires_at ? new Date(row.access_token_expires_at).getTime() : 0;
  if (row.access_token && expires - Date.now() > 60_000) return row.access_token;

  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId(),
      client_secret: clientSecret(),
      refresh_token: row.refresh_token,
      grant_type: "refresh_token",
    }),
  });
  const data = (await res.json()) as TokenResponse;
  if (!res.ok) {
    if (data.error === "invalid_grant") {
      // La persona revocó el acceso o el token caducó: se marca como desconectada
      await db.from("google_tokens").delete().eq("user_id", userId);
      await db.from("profiles").update({ google_connected: false }).eq("id", userId);
      return null;
    }
    throw new Error(data.error_description || data.error || "Error renovando el acceso a Google");
  }
  await db
    .from("google_tokens")
    .update({
      access_token: data.access_token,
      access_token_expires_at: new Date(Date.now() + data.expires_in * 1000).toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("user_id", userId);
  return data.access_token;
}

async function gcal(token: string, method: string, path: string, body?: unknown) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  if (res.status === 401) throw new GoogleDisconnected("Google rechazó el acceso");
  let data: any = null;
  if (res.status !== 204) {
    try {
      data = await res.json();
    } catch {
      data = null;
    }
  }
  return { status: res.status, ok: res.ok, data };
}

function gError(r: { status: number; data: any }): Error {
  return new Error(r.data?.error?.message || `Google respondió con error ${r.status}`);
}

/** Garantiza que exista el calendario "Contenido Aguardiente" del usuario y devuelve su id. */
export async function ensureCalendar(db: SupabaseClient, userId: string, token: string): Promise<string> {
  const { data: profile } = await db.from("profiles").select("google_calendar_id").eq("id", userId).single();
  const current = profile?.google_calendar_id as string | null;
  if (current) {
    const r = await gcal(token, "GET", `/calendars/${encodeURIComponent(current)}`);
    if (r.ok) return current;
  }
  const created = await gcal(token, "POST", "/calendars", { summary: calendarName(), timeZone: TIME_ZONE });
  if (!created.ok) throw gError(created);
  const id = created.data.id as string;
  await db.from("profiles").update({ google_calendar_id: id }).eq("id", userId);
  return id;
}

/* ------------------------------------------------------------------ */
/*  Sincronización de un contenido con el calendario de su responsable */
/* ------------------------------------------------------------------ */

async function deleteEvent(db: SupabaseClient, ownerId: string, calendarId: string, eventId: string) {
  const token = await accessTokenFor(db, ownerId);
  if (!token) return;
  const r = await gcal(token, "DELETE", `/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`);
  if (!r.ok && r.status !== 404 && r.status !== 410) throw gError(r);
}

function buildEvent(post: any, category: any, network: any, assigneeName: string, appUrl: string) {
  const start = new Date(post.scheduled_at);
  const end = new Date(start.getTime() + EVENT_MINUTES * 60_000);
  const label = category ? `${category.emoji} ${category.name}` : "📌 Contenido";
  const done = post.status === "publicado" ? "✅ " : "";
  const reminders = Array.from(new Set([post.reminder_minutes, 0])).map((minutes) => ({ method: "popup", minutes }));
  const lines = [
    post.notes?.trim() || "",
    network ? `Red: ${network.emoji} ${network.name}` : "",
    `Responsable: ${assigneeName}`,
    "",
    `Abrir en el tablero: ${appUrl}/contenido`,
  ].filter((l, i) => l !== "" || i === 3);
  return {
    summary: `${done}${label}: ${post.title}`,
    description: lines.join("\n").trim(),
    start: { dateTime: start.toISOString(), timeZone: TIME_ZONE },
    end: { dateTime: end.toISOString(), timeZone: TIME_ZONE },
    reminders: { useDefault: false, overrides: reminders },
    extendedProperties: { private: { tableroPostId: post.id } },
  };
}

/**
 * Crea, actualiza o mueve el evento de Google Calendar de un contenido.
 * Nunca lanza error: guarda el resultado en sync_status / sync_error.
 */
export async function syncPost(postId: string, appUrl: string): Promise<void> {
  const db = supabaseAdmin();
  const { data: post } = await db.from("content_posts").select("*").eq("id", postId).maybeSingle();
  if (!post) return;

  const save = (fields: Record<string, unknown>) => db.from("content_posts").update(fields).eq("id", postId);

  try {
    // Si cambió el responsable, se borra el evento del calendario anterior
    if (post.google_event_id && post.google_owner_id && post.google_owner_id !== post.assignee_id) {
      try {
        await deleteEvent(db, post.google_owner_id, post.google_calendar_id, post.google_event_id);
      } catch {
        /* si falla, se continúa: lo importante es el nuevo responsable */
      }
      post.google_event_id = null;
      post.google_owner_id = null;
      post.google_calendar_id = null;
      await save({ google_event_id: null, google_owner_id: null, google_calendar_id: null });
    }

    if (!post.assignee_id) {
      await save({ sync_status: "sin_conexion", sync_error: "Sin responsable asignado" });
      return;
    }

    const token = await accessTokenFor(db, post.assignee_id);
    if (!token) {
      await save({ sync_status: "sin_conexion", sync_error: null });
      return;
    }

    const [{ data: category }, { data: network }, { data: assignee }] = await Promise.all([
      post.category_id
        ? db.from("content_options").select("name, emoji").eq("id", post.category_id).maybeSingle()
        : Promise.resolve({ data: null }),
      post.network_id
        ? db.from("content_options").select("name, emoji").eq("id", post.network_id).maybeSingle()
        : Promise.resolve({ data: null }),
      db.from("profiles").select("full_name, email").eq("id", post.assignee_id).single(),
    ]);
    const assigneeName = assignee?.full_name?.trim() || assignee?.email || "";
    const event = buildEvent(post, category, network, assigneeName, appUrl);

    let calendarId: string = post.google_calendar_id;
    if (!calendarId) calendarId = await ensureCalendar(db, post.assignee_id, token);
    const cal = encodeURIComponent(calendarId);

    let eventId: string | null = post.google_event_id;
    if (eventId) {
      const r = await gcal(token, "PUT", `/calendars/${cal}/events/${encodeURIComponent(eventId)}`, event);
      if (r.status === 404 || r.status === 410) eventId = null;
      else if (!r.ok) throw gError(r);
    }
    if (!eventId) {
      let r = await gcal(token, "POST", `/calendars/${cal}/events`, event);
      if (r.status === 404) {
        // El calendario fue borrado en Google: se crea de nuevo
        calendarId = await ensureCalendar(db, post.assignee_id, token);
        r = await gcal(token, "POST", `/calendars/${encodeURIComponent(calendarId)}/events`, event);
      }
      if (!r.ok) throw gError(r);
      eventId = r.data.id;
    }

    await save({
      google_event_id: eventId,
      google_owner_id: post.assignee_id,
      google_calendar_id: calendarId,
      sync_status: "sincronizado",
      sync_error: null,
    });
  } catch (e) {
    if (e instanceof GoogleDisconnected) {
      await save({ sync_status: "sin_conexion", sync_error: null });
      return;
    }
    await save({ sync_status: "error", sync_error: (e as Error).message?.slice(0, 300) ?? "Error" });
  }
}

/** Borra el evento de Google de un contenido que se va a eliminar. */
export async function removePostEvent(post: {
  google_event_id: string | null;
  google_owner_id: string | null;
  google_calendar_id: string | null;
}): Promise<void> {
  if (!post.google_event_id || !post.google_owner_id || !post.google_calendar_id) return;
  try {
    await deleteEvent(supabaseAdmin(), post.google_owner_id, post.google_calendar_id, post.google_event_id);
  } catch {
    /* no bloquea el borrado */
  }
}

/** Sincroniza los contenidos futuros de un usuario (al conectar Google). */
export async function syncUpcomingFor(userId: string, appUrl: string): Promise<void> {
  const db = supabaseAdmin();
  const { data } = await db
    .from("content_posts")
    .select("id")
    .eq("assignee_id", userId)
    .gte("scheduled_at", new Date(Date.now() - 60 * 60 * 1000).toISOString())
    .limit(200);
  for (const row of data ?? []) await syncPost(row.id, appUrl);
}

/** Desconecta Google: borra los eventos futuros creados, revoca el acceso y limpia datos. */
export async function disconnectGoogle(userId: string): Promise<void> {
  const db = supabaseAdmin();
  const { data: posts } = await db
    .from("content_posts")
    .select("id, google_event_id, google_owner_id, google_calendar_id")
    .eq("google_owner_id", userId)
    .gte("scheduled_at", new Date().toISOString());
  for (const p of posts ?? []) await removePostEvent(p);

  await db
    .from("content_posts")
    .update({ google_event_id: null, google_owner_id: null, google_calendar_id: null, sync_status: "sin_conexion", sync_error: null })
    .eq("google_owner_id", userId);

  const { data: row } = await db.from("google_tokens").select("refresh_token").eq("user_id", userId).maybeSingle();
  if (row?.refresh_token) {
    try {
      await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(row.refresh_token)}`, { method: "POST" });
    } catch {
      /* ignorar */
    }
  }
  await db.from("google_tokens").delete().eq("user_id", userId);
  await db.from("profiles").update({ google_connected: false, google_email: null }).eq("id", userId);
}
