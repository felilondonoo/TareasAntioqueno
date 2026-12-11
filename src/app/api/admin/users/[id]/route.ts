import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";
import { jsonError } from "@/lib/api";
import { disconnectGoogle } from "@/lib/google";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Ctx = { params: Promise<{ id: string }> };

async function requireAdmin() {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from("profiles").select("role, status").eq("id", user.id).single();
  if (data?.role !== "admin" || data?.status !== "approved") return null;
  return user;
}

/** Restablecer contraseña de un usuario */
export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params;
  const admin = await requireAdmin();
  if (!admin) return jsonError("Solo el administrador puede hacer esto", 403);
  const body = await req.json().catch(() => ({}));
  const password = String(body?.password ?? "");
  if (password.length < 8) return jsonError("La contraseña debe tener al menos 8 caracteres");
  const { error } = await supabaseAdmin().auth.admin.updateUserById(id, { password });
  if (error) return jsonError(error.message);
  return NextResponse.json({ ok: true });
}

/** Eliminar (o rechazar) un usuario */
export async function DELETE(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const admin = await requireAdmin();
  if (!admin) return jsonError("Solo el administrador puede hacer esto", 403);
  if (id === admin.id) return jsonError("No puedes eliminar tu propia cuenta");

  const db = supabaseAdmin();
  const { data: target } = await db.from("profiles").select("role, status").eq("id", id).maybeSingle();
  if (!target) return jsonError("El usuario no existe", 404);
  if (target.role === "admin" && target.status === "approved") {
    const { count } = await db
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "admin")
      .eq("status", "approved");
    if ((count ?? 0) <= 1) return jsonError("Debe quedar al menos un administrador activo");
  }
  try {
    await disconnectGoogle(id); // quita sus recordatorios futuros de Google
  } catch {
    /* no bloquea el borrado */
  }
  const { error } = await db.auth.admin.deleteUser(id);
  if (error) return jsonError(error.message);
  return NextResponse.json({ ok: true });
}
