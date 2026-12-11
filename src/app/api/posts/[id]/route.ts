import { NextResponse } from "next/server";
import { friendlyError } from "@/lib/format";
import { removePostEvent, siteUrl, syncPost } from "@/lib/google";
import { cleanPostInput } from "@/lib/posts";
import { jsonError, originOf, requireApproved } from "@/lib/api";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params;
  const auth = await requireApproved();
  if ("error" in auth) return auth.error;
  const body = await req.json().catch(() => null);
  const { data, error } = cleanPostInput(body, true);
  if (error || !data) return jsonError(error ?? "Datos no válidos");

  const { data: updated, error: dbError } = await auth.supabase
    .from("content_posts")
    .update(data)
    .eq("id", id)
    .select("id")
    .maybeSingle();
  if (dbError) return jsonError(friendlyError(dbError));
  if (!updated) return jsonError("Este contenido ya no existe", 404);

  await syncPost(id, siteUrl(originOf(req)));
  const { data: fresh } = await auth.supabase.from("content_posts").select("*").eq("id", id).single();
  return NextResponse.json({ post: fresh });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const auth = await requireApproved();
  if ("error" in auth) return auth.error;

  const { data: post } = await auth.supabase
    .from("content_posts")
    .select("google_event_id, google_owner_id, google_calendar_id")
    .eq("id", id)
    .maybeSingle();
  if (!post) return jsonError("Este contenido ya no existe", 404);

  const { error } = await auth.supabase.from("content_posts").delete().eq("id", id);
  if (error) return jsonError(friendlyError(error));
  await removePostEvent(post);
  return NextResponse.json({ ok: true });
}
