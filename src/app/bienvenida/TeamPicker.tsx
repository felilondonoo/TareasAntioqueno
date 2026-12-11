"use client";
import clsx from "clsx";
import { Check, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AuthCard } from "@/components/AuthCard";
import { IconTile, Spinner } from "@/components/ui/primitives";
import { colorFor, firstName, friendlyError } from "@/lib/format";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Profile, Team } from "@/lib/types";

export function TeamPicker({ teams, profile }: { teams: Team[]; profile: Profile }) {
  const router = useRouter();
  const [selected, setSelected] = useState<string | null>(teams.length === 1 ? teams[0].id : null);
  const [newTeam, setNewTeam] = useState("Equipo Digital");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isAdmin = profile.role === "admin" && profile.status === "approved";
  const sb = supabaseBrowser();

  const finish = () => {
    router.replace(profile.status === "approved" ? "/tareas" : "/pendiente");
    router.refresh();
  };

  const join = async () => {
    if (!selected) return;
    setBusy(true);
    setError(null);
    const { error } = await sb.from("profiles").update({ team_id: selected }).eq("id", profile.id);
    if (error) {
      setBusy(false);
      return setError(friendlyError(error));
    }
    finish();
  };

  const createFirst = async () => {
    const name = newTeam.trim();
    if (!name) return;
    setBusy(true);
    setError(null);
    const { data, error } = await sb.from("teams").insert({ name }).select("id").single();
    if (error || !data) {
      setBusy(false);
      return setError(friendlyError(error));
    }
    const { error: e2 } = await sb.from("profiles").update({ team_id: data.id }).eq("id", profile.id);
    if (e2) {
      setBusy(false);
      return setError(friendlyError(e2));
    }
    finish();
  };

  const signOut = async () => {
    await sb.auth.signOut();
    router.replace("/login");
    router.refresh();
  };

  return (
    <AuthCard title={`¡Hola, ${firstName(profile)}!`} subtitle={teams.length ? "¿De qué equipo eres?" : "Configuremos tu primer equipo"}>
      {teams.length > 0 ? (
        <>
          <div className="card divide-y divide-line/10 overflow-hidden">
            {teams.map((t) => (
              <button
                key={t.id}
                onClick={() => setSelected(t.id)}
                className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition active:bg-fill/10"
              >
                <IconTile icon={Users} color={colorFor(t.id)} size={34} />
                <span className="flex-1 text-[17px] font-medium">{t.name}</span>
                <span
                  className={clsx(
                    "flex h-6 w-6 items-center justify-center rounded-full border-2 transition",
                    selected === t.id ? "border-accent bg-accent text-white" : "border-line/30",
                  )}
                >
                  {selected === t.id && <Check size={15} strokeWidth={3} />}
                </span>
              </button>
            ))}
          </div>
          <p className="px-1 pt-2 text-[13px] text-muted">Si te equivocas, el administrador puede cambiarte de equipo.</p>
          {error && <p className="mt-3 rounded-xl bg-ios-red/10 px-3 py-2 text-[14px] text-ios-red">{error}</p>}
          <button className="btn-primary mt-5 w-full py-3 text-[17px]" disabled={!selected || busy} onClick={join}>
            {busy ? <Spinner /> : "Continuar"}
          </button>
        </>
      ) : isAdmin ? (
        <div className="card space-y-3 p-5">
          <p className="text-[15px] text-muted">Eres el administrador. Crea el equipo con el que van a trabajar; después podrás crear más.</p>
          <input className="input" value={newTeam} onChange={(e) => setNewTeam(e.target.value)} maxLength={60} placeholder="Nombre del equipo" />
          {error && <p className="rounded-xl bg-ios-red/10 px-3 py-2 text-[14px] text-ios-red">{error}</p>}
          <button className="btn-primary w-full py-3 text-[17px]" disabled={!newTeam.trim() || busy} onClick={createFirst}>
            {busy ? <Spinner /> : "Crear equipo y entrar"}
          </button>
        </div>
      ) : (
        <div className="card p-5 text-center text-[15px] text-muted">
          Todavía no hay equipos creados. Pídele al administrador que cree uno y vuelve a entrar.
        </div>
      )}
      <button onClick={signOut} className="mt-5 w-full text-center text-[15px] text-accent">
        Cerrar sesión
      </button>
    </AuthCard>
  );
}
