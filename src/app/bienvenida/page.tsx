import { redirect } from "next/navigation";
import { TeamPicker } from "./TeamPicker";
import { loadSession } from "@/lib/session";
import type { Team } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function WelcomePage() {
  const { supabase, profile } = await loadSession();
  if (profile.team_id) redirect(profile.status === "approved" ? "/tareas" : "/pendiente");
  const { data: teams } = await supabase.from("teams").select("*").order("name");
  return <TeamPicker teams={(teams ?? []) as Team[]} profile={profile} />;
}
