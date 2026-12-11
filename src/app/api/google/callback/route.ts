import { emailFromIdToken, exchangeCode, hasCalendarScope, readState, siteUrl, syncUpcomingFor, ensureCalendar } from "@/lib/google";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { originOf } from "@/lib/api";
import { APP_NAME } from "@/lib/env";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function page(ok: boolean, title: string, message: string, back: string) {
  const color = ok ? "#34C759" : "#FF3B30";
  const icon = ok ? "✓" : "!";
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>${APP_NAME}</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#F2F2F7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1C1C1E}
.c{background:#fff;border-radius:22px;padding:32px 28px;max-width:360px;margin:16px;text-align:center;box-shadow:0 4px 24px rgba(0,0,0,.06)}
.i{width:64px;height:64px;border-radius:18px;background:${color};color:#fff;font-size:34px;font-weight:700;display:grid;place-items:center;margin:0 auto 16px}
h1{font-size:21px;margin:0 0 8px}p{color:#6C6C70;font-size:15px;line-height:1.45;margin:0 0 22px}
a{display:block;background:#007AFF;color:#fff;text-decoration:none;font-weight:600;padding:14px;border-radius:14px}</style></head>
<body><div class="c"><div class="i">${icon}</div><h1>${title}</h1><p>${message}</p><a href="${back}">Volver al tablero</a></div></body></html>`;
  return new Response(html, { status: ok ? 200 : 400, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const appUrl = siteUrl(originOf(req));
  const back = `${appUrl}/contenido`;

  if (url.searchParams.get("error")) {
    return page(false, "Conexión cancelada", "No se conectó Google Calendar. Puedes intentarlo de nuevo cuando quieras.", back);
  }

  const userId = readState(url.searchParams.get("state"));
  const code = url.searchParams.get("code");
  if (!userId || !code) {
    return page(false, "Enlace vencido", "El enlace de conexión expiró. Vuelve al tablero y toca “Conectar Google Calendar” otra vez.", back);
  }

  try {
    const tokens = await exchangeCode(code, originOf(req));
    if (!hasCalendarScope(tokens.scope)) {
      return page(false, "Falta un permiso", "Para crear los recordatorios debes marcar la casilla de permiso de Google Calendar. Intenta de nuevo y acepta todos los permisos.", back);
    }
    if (!tokens.refresh_token) {
      return page(false, "No se pudo completar", "Google no entregó el acceso permanente. Intenta conectar de nuevo.", back);
    }

    const db = supabaseAdmin();
    const googleEmail = emailFromIdToken(tokens.id_token);
    const { error } = await db.from("google_tokens").upsert({
      user_id: userId,
      google_email: googleEmail,
      refresh_token: tokens.refresh_token,
      access_token: tokens.access_token,
      access_token_expires_at: new Date(Date.now() + tokens.expires_in * 1000).toISOString(),
      scope: tokens.scope,
      updated_at: new Date().toISOString(),
    });
    if (error) throw error;

    await ensureCalendar(db, userId, tokens.access_token);
    await db.from("profiles").update({ google_connected: true, google_email: googleEmail }).eq("id", userId);
    await syncUpcomingFor(userId, appUrl);

    return page(
      true,
      "¡Google Calendar conectado!",
      `Tus contenidos asignados aparecerán en el calendario “${process.env.GOOGLE_CALENDAR_NAME || "Contenido Aguardiente"}” con aviso en tu celular.`,
      back,
    );
  } catch (e) {
    return page(false, "No se pudo conectar", (e as Error).message || "Error desconocido", back);
  }
}
