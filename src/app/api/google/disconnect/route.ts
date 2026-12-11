import { NextResponse } from "next/server";
import { disconnectGoogle } from "@/lib/google";
import { requireApproved } from "@/lib/api";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST() {
  const auth = await requireApproved();
  if ("error" in auth) return auth.error;
  await disconnectGoogle(auth.user.id);
  return NextResponse.json({ ok: true });
}
