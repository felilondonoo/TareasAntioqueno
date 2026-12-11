"use client";
import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Profile, Team } from "@/lib/types";

interface AppState {
  me: Profile;
  team: Team;
  members: Profile[];
  memberById: (id: string | null | undefined) => Profile | undefined;
  reloadMembers: () => Promise<void>;
  setMe: (p: Profile) => void;
}

const Ctx = createContext<AppState | null>(null);

export function AppProvider({
  me: initialMe,
  team,
  members: initialMembers,
  children,
}: {
  me: Profile;
  team: Team;
  members: Profile[];
  children: React.ReactNode;
}) {
  const [me, setMe] = useState(initialMe);
  const [members, setMembers] = useState(initialMembers);

  const reloadMembers = useCallback(async () => {
    const sb = supabaseBrowser();
    const { data } = await sb
      .from("profiles")
      .select("*")
      .eq("team_id", team.id)
      .eq("status", "approved")
      .order("full_name");
    if (data) setMembers(data as Profile[]);
    const { data: mine } = await sb.from("profiles").select("*").eq("id", me.id).single();
    if (mine) setMe(mine as Profile);
  }, [team.id, me.id]);

  const value = useMemo<AppState>(
    () => ({
      me,
      team,
      members,
      memberById: (id) => (id ? members.find((m) => m.id === id) : undefined),
      reloadMembers,
      setMe,
    }),
    [me, team, members, reloadMembers],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useApp fuera de AppProvider");
  return v;
}
