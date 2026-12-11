import { NextResponse } from "next/server";
import { friendlyError } from "@/lib/format";
import { siteUrl, syncPost } from "@/lib/google";
import { cleanPostInput } from "@/lib/posts";
import { jsonError, originOf, requireApproved } from "@/lib/api";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  const auth = await requireApproved();
  if ("error" in auth) return auth.error;
  const body = await req.json().catch(() => null);
  const { data, error } = cleanPostInput(body);
  if (error || !data) return jsonError(error ?? "Datos no válidos");

  const { data: post, error: dbError } = await auth.supabase
    .from("content_posts")
    .insert({ ...data, team_id: auth.profile.team_id })
    .select("id")
    .single();
  if (dbError) return jsonError(friendlyError(dbError));

  await syncPost(post.id, siteUrl(originOf(req)));
  const { data: fresh } = await auth.supabase.from("content_posts").select("*").eq("id", post.id).single();
  return NextResponse.json({ post: fresh });
}
