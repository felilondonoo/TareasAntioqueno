import "server-only";

const REMINDERS = [0, 5, 10, 15, 30, 60, 120, 1440];

/** Valida y limpia los campos de un contenido enviados desde el navegador. */
export function cleanPostInput(body: any, partial = false): { data?: Record<string, unknown>; error?: string } {
  const out: Record<string, unknown> = {};
  const has = (k: string) => Object.prototype.hasOwnProperty.call(body ?? {}, k);

  if (!partial || has("title")) {
    const title = String(body?.title ?? "").trim();
    if (!title) return { error: "El título es obligatorio" };
    if (title.length > 200) return { error: "El título es muy largo" };
    out.title = title;
  }
  if (has("notes")) out.notes = String(body.notes ?? "").trim() || null;
  if (has("category_id")) out.category_id = body.category_id || null;
  if (has("network_id")) out.network_id = body.network_id || null;
  if (!partial || has("scheduled_at")) {
    const d = new Date(body?.scheduled_at);
    if (isNaN(d.getTime())) return { error: "La fecha y hora no son válidas" };
    out.scheduled_at = d.toISOString();
  }
  if (has("reminder_minutes")) {
    const r = Number(body.reminder_minutes);
    if (!REMINDERS.includes(r)) return { error: "Aviso no válido" };
    out.reminder_minutes = r;
  }
  if (has("status")) {
    if (!["programado", "publicado"].includes(body.status)) return { error: "Estado no válido" };
    out.status = body.status;
  }
  if (has("assignee_id")) out.assignee_id = body.assignee_id || null;
  return { data: out };
}
