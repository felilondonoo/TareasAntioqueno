import { TIME_ZONE } from "@/lib/env";

/* Colombia no tiene horario de verano: siempre UTC-5. */
const OFFSET = "-05:00";

const pad = (n: number) => String(n).padStart(2, "0");

/** Fecha de hoy en Bogotá como YYYY-MM-DD */
export function todayStr(): string {
  return dateStrInBogota(new Date());
}

export function dateStrInBogota(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

export function timeStrInBogota(d: Date): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TIME_ZONE,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(d);
  return parts;
}

/** YYYY-MM-DD → Date a medianoche UTC (solo para cálculos de calendario) */
export function parseDateStr(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function toDateStr(d: Date): string {
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function addDays(s: string, n: number): string {
  const d = parseDateStr(s);
  d.setUTCDate(d.getUTCDate() + n);
  return toDateStr(d);
}

export function diffDays(a: string, b: string): number {
  return Math.round((parseDateStr(a).getTime() - parseDateStr(b).getTime()) / 86400000);
}

/** Próximo día de la semana (0=domingo … 6=sábado), nunca hoy */
export function nextWeekday(from: string, weekday: number): string {
  const d = parseDateStr(from);
  const delta = ((weekday - d.getUTCDay() + 7) % 7) || 7;
  return addDays(from, delta);
}

const WEEKDAY_SHORT = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const WEEKDAY_LONG = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MONTH_SHORT = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
export const MONTH_LONG = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

/** "Hoy", "Mañana", "Ayer", "vie 12 dic", "12 dic 2027" */
export function friendlyDate(s: string, opts: { long?: boolean } = {}): string {
  const today = todayStr();
  const diff = diffDays(s, today);
  if (diff === 0) return "Hoy";
  if (diff === 1) return "Mañana";
  if (diff === -1) return "Ayer";
  const d = parseDateStr(s);
  const sameYear = d.getUTCFullYear() === parseDateStr(today).getUTCFullYear();
  const wd = opts.long ? WEEKDAY_LONG[d.getUTCDay()] : WEEKDAY_SHORT[d.getUTCDay()];
  const base = `${wd} ${d.getUTCDate()} ${MONTH_SHORT[d.getUTCMonth()]}`;
  return sameYear ? base : `${base} ${d.getUTCFullYear()}`;
}

export function longDate(s: string): string {
  const d = parseDateStr(s);
  return `${WEEKDAY_LONG[d.getUTCDay()]} ${d.getUTCDate()} de ${MONTH_LONG[d.getUTCMonth()]}`;
}

/** "11:00:00" → "11:00 a. m." */
export function friendlyTime(t: string | null | undefined): string {
  if (!t) return "";
  const [h, m] = t.split(":").map(Number);
  const suffix = h < 12 ? "a. m." : "p. m.";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${pad(m)} ${suffix}`;
}

/** Fecha + hora local de Bogotá → ISO con zona horaria */
export function bogotaToISO(date: string, time: string): string {
  const t = time.length === 5 ? `${time}:00` : time;
  return `${date}T${t}${OFFSET}`;
}

export function isoToBogota(iso: string): { date: string; time: string } {
  const d = new Date(iso);
  return { date: dateStrInBogota(d), time: timeStrInBogota(d) };
}

/** "hace 5 min", "hace 2 h", "ayer", "12 dic" */
export function timeAgo(iso: string): string {
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "ahora";
  if (diff < 3600) return `hace ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `hace ${Math.floor(diff / 3600)} h`;
  const ds = dateStrInBogota(new Date(iso));
  const days = diffDays(todayStr(), ds);
  if (days === 1) return "ayer";
  if (days < 7) return `hace ${days} días`;
  return friendlyDate(ds);
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const AVATAR_COLORS = ["#FF2D55", "#FF9500", "#34C759", "#007AFF", "#5856D6", "#AF52DE", "#30B0C7", "#FF3B30"];
export function colorFor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

export function nameOf(p: { full_name: string; email: string } | null | undefined): string {
  if (!p) return "Sin asignar";
  return p.full_name?.trim() || p.email;
}

export function firstName(p: { full_name: string; email: string } | null | undefined): string {
  return nameOf(p).split(/\s+/)[0];
}

/** Traduce mensajes de error frecuentes */
export function friendlyError(e: unknown): string {
  const msg = (e as { message?: string })?.message ?? String(e ?? "");
  if (/Invalid login credentials/i.test(msg)) return "Correo o contraseña incorrectos.";
  if (/User already registered/i.test(msg)) return "Ya existe una cuenta con ese correo.";
  if (/Password should be at least/i.test(msg)) return "La contraseña debe tener al menos 8 caracteres.";
  if (/Email not confirmed/i.test(msg)) return "Tu correo aún no está confirmado.";
  if (/row-level security/i.test(msg)) return "No tienes permiso para hacer esto.";
  if (/duplicate key/i.test(msg)) return "Ya existe un elemento con ese nombre.";
  if (/violates RESTRICT|foreign key/i.test(msg)) return "No se puede eliminar porque tiene información asociada.";
  if (/Failed to fetch|NetworkError/i.test(msg)) return "Sin conexión. Revisa tu internet e intenta de nuevo.";
  return msg || "Ocurrió un error inesperado.";
}

export const capitalize = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

/** "Hoy · jueves 11 de diciembre" o "Viernes 19 de diciembre" */
export function dateLabel(s: string): string {
  const rel = friendlyDate(s);
  const long = longDate(s);
  return ["Hoy", "Mañana", "Ayer"].includes(rel) ? `${rel} · ${long}` : capitalize(long);
}
