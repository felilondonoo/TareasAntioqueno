import { NextResponse } from "next/server";
import { siteUrl, syncPost } from "@/lib/google";
import { jsonError, originOf, requireApproved } from "@/lib/api";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const auth = await requireApproved();
  if ("error" in auth) return auth.error;
  const { data: exists } = await auth.supabase.from("content_posts").select("id").eq("id", id).maybeSingle();
  if (!exists) return jsonError("Este contenido ya no existe", 404);
  await syncPost(id, siteUrl(originOf(req)));
  const { data: fresh } = await auth.supabase.from("content_posts").select("*").eq("id", id).single();
  return NextResponse.json({ post: fresh });
}
