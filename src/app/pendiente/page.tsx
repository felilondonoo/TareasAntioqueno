import { redirect } from "next/navigation";
import { PendingView } from "./PendingView";
import { loadSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function PendingPage() {
  const { supabase, profile } = await loadSession();
  if (!profile.team_id) redirect("/bienvenida");
  if (profile.status === "approved") redirect("/tareas");
  const { data: team } = await supabase.from("teams").select("name").eq("id", profile.team_id).maybeSingle();
  return <PendingView disabled={profile.status === "disabled"} teamName={team?.name ?? ""} />;
}
