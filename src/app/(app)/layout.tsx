import { redirect } from "next/navigation";
import { AppProvider } from "@/components/AppContext";
import { Shell } from "@/components/Shell";
import { FeedbackProvider } from "@/components/ui/feedback";
import { loadSession } from "@/lib/session";
import type { Profile, Team } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, profile } = await loadSession();
  if (!profile.team_id) redirect("/bienvenida");
  if (profile.status !== "approved") redirect("/pendiente");

  const [{ data: team }, { data: members }] = await Promise.all([
    supabase.from("teams").select("*").eq("id", profile.team_id).single<Team>(),
    supabase.from("profiles").select("*").eq("team_id", profile.team_id).eq("status", "approved").order("full_name"),
  ]);
  if (!team) redirect("/bienvenida");

  return (
    <FeedbackProvider>
      <AppProvider me={profile} team={team} members={(members ?? []) as Profile[]}>
        <Shell>{children}</Shell>
      </AppProvider>
    </FeedbackProvider>
  );
}
