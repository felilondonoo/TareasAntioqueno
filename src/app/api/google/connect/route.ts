import { NextResponse } from "next/server";
import { authUrl, googleConfigured } from "@/lib/google";
import { originOf, requireApproved } from "@/lib/api";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireApproved();
  if ("error" in auth) return NextResponse.redirect(new URL("/login", req.url));
  if (!googleConfigured()) {
    return NextResponse.redirect(new URL("/contenido?google=no-config", req.url));
  }
  return NextResponse.redirect(authUrl(auth.user.id, originOf(req)));
}
