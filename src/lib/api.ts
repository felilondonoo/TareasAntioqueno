import "server-only";
import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

/** Usuario con sesión y aprobado. Devuelve una respuesta de error si no lo está. */
export async function requireApproved() {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: jsonError("Sesión expirada. Vuelve a iniciar sesión.", 401) } as const;
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).single<Profile>();
  if (!profile || profile.status !== "approved" || !profile.team_id) {
    return { error: jsonError("Tu cuenta aún no está aprobada.", 403) } as const;
  }
  return { supabase, user, profile } as const;
}

export function originOf(req: Request) {
  return new URL(req.url).origin;
}
