"use client";
import clsx from "clsx";
import {
  CalendarCheck,
  Check,
  ChevronRight,
  Crown,
  KeyRound,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  UserX,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useApp } from "@/components/AppContext";
import { PageHeader } from "@/components/PageHeader";
import { PasswordInput } from "@/components/PasswordInput";
import { Sheet, SheetButton } from "@/components/ui/Sheet";
import { useConfirm, useToast } from "@/components/ui/feedback";
import { Avatar, EmptyState, Group, IconTile, Row, Segmented, Spinner, Switch } from "@/components/ui/primitives";
import { colorFor, friendlyError, nameOf, timeAgo } from "@/lib/format";
import { api, useLiveQuery } from "@/lib/hooks";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Profile, Team } from "@/lib/types";

export default function AdminPage() {
  const { me } = useApp();
  const router = useRouter();
  const confirm = useConfirm();
  const toast = useToast();

  const { data, loading, reload } = useLiveQuery(async () => {
    const sb = supabaseBrowser();
    const [p, t] = await Promise.all([
      sb.from("profiles").select("*").order("created_at", { ascending: true }),
      sb.from("teams").select("*").order("name"),
    ]);
    if (p.error) throw p.error;
    if (t.error) throw t.error;
    return { profiles: (p.data ?? []) as Profile[], teams: (t.data ?? []) as Team[] };
  }, [], 30_000);

  const profiles = data?.profiles ?? [];
  const teams = data?.teams ?? [];
  const teamName = (id: string | null) => teams.find((t) => t.id === id)?.name ?? "Sin equipo";
  const pending = profiles.filter((p) => p.status === "pending");
  const users = profiles.filter((p) => p.status !== "pending");
  const membersPerTeam = useMemo(() => {
    const m: Record<string, number> = {};
    for (const p of profiles) if (p.team_id && p.status === "approved") m[p.team_id] = (m[p.team_id] ?? 0) + 1;
    return m;
  }, [profiles]);

  const [selected, setSelected] = useState<Profile | null>(null);
  const [teamDraft, setTeamDraft] = useState<{ id?: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);

  if (me.role !== "admin") {
    return (
      <>
        <PageHeader title="Administración" />
        <EmptyState icon={ShieldCheck} color="#5856D6" title="Solo para administradores" />
      </>
    );
  }

  const updateProfile = async (p: Profile, fields: Partial<Profile>, msg: string) => {
    setBusy(true);
    const { error } = await supabaseBrowser().from("profiles").update(fields).eq("id", p.id);
    setBusy(false);
    if (error) {
      toast(friendlyError(error), "error");
      return false;
    }
    toast(msg);
    if (p.id === me.id) {
      // cambió mi propio equipo/rol: recargar toda la app
      router.refresh();
      setTimeout(() => window.location.reload(), 400);
    }
    await reload();
    return true;
  };

  const approve = async (p: Profile) => {
    const ok = await confirm({
      title: `¿Aprobar a ${nameOf(p)}?`,
      message: `Entrará al equipo ${teamName(p.team_id)} y podrá ver y gestionar sus tareas.`,
      confirmLabel: "Aprobar",
      double: false,
    });
    if (ok) await updateProfile(p, { status: "approved" }, `${nameOf(p)} fue aprobado`);
  };

  const deleteUser = async (p: Profile, rejecting = false) => {
    const ok = await confirm({
      title: rejecting ? `¿Rechazar a ${nameOf(p)}?` : `¿Eliminar a ${nameOf(p)}?`,
      message: rejecting
        ? "Se borrará su solicitud y su cuenta. Podrá registrarse de nuevo si lo necesita."
        : "Se borrará su cuenta. Sus tareas y contenidos quedarán sin responsable.",
      confirmLabel: rejecting ? "Rechazar" : "Eliminar",
      destructive: true,
    });
    if (!ok) return;
    setBusy(true);
    try {
      await api(`/api/admin/users/${p.id}`, "DELETE");
      toast(rejecting ? "Solicitud rechazada" : "Usuario eliminado");
      setSelected(null);
      await reload();
    } catch (e) {
      toast(friendlyError(e), "error");
    } finally {
      setBusy(false);
    }
  };

  const saveTeam = async () => {
    if (!teamDraft) return;
    const name = teamDraft.name.trim();
    if (!name) return;
    const sb = supabaseBrowser();
    if (!teamDraft.id) {
      const ok = await confirm({
        title: `¿Crear el equipo «${name}»?`,
        confirmLabel: "Crear",
        secondTitle: "Confirma la creación",
        secondMessage: `Los usuarios nuevos podrán elegir «${name}» al registrarse.`,
        secondConfirmLabel: "Sí, crear equipo",
      });
      if (!ok) return;
      setBusy(true);
      const { error } = await sb.from("teams").insert({ name });
      setBusy(false);
      if (error) return toast(friendlyError(error), "error");
      toast("Equipo creado");
    } else {
      setBusy(true);
      const { error } = await sb.from("teams").update({ name }).eq("id", teamDraft.id);
      setBusy(false);
      if (error) return toast(friendlyError(error), "error");
      toast("Nombre actualizado");
      if (teamDraft.id === me.team_id) router.refresh();
    }
    setTeamDraft(null);
    await reload();
  };

  const deleteTeam = async (t: Team) => {
    const ok = await confirm({
      title: `¿Eliminar el equipo «${t.name}»?`,
      message: "Solo se puede eliminar si no tiene tareas ni contenidos. Sus integrantes tendrán que elegir otro equipo.",
      destructive: true,
    });
    if (!ok) return;
    setBusy(true);
    const { error } = await supabaseBrowser().from("teams").delete().eq("id", t.id);
    setBusy(false);
    if (error) {
      return toast(
        /restrict|foreign key/i.test(error.message)
          ? "Este equipo tiene tareas o contenidos; no se puede eliminar."
          : friendlyError(error),
        "error",
      );
    }
    toast("Equipo eliminado");
    await reload();
  };

  return (
    <>
      <PageHeader title="Administración" subtitle={`${users.length} usuarios · ${teams.length} ${teams.length === 1 ? "equipo" : "equipos"}`} />
      <div className="mx-auto max-w-3xl px-4 md:px-8">
        {loading && !data ? (
          <div className="flex justify-center py-20 text-muted">
            <Spinner size={28} />
          </div>
        ) : (
          <>
            {/* Solicitudes */}
            <section className="mb-7">
              <div className="mb-1.5 flex items-center gap-2 px-1">
                <IconTile icon={UserPlus} color="#FF9500" size={26} />
                <h3 className="text-[20px] font-bold">Solicitudes</h3>
                {pending.length > 0 && <span className="rounded-full bg-ios-red px-2 text-[13px] font-bold text-white">{pending.length}</span>}
              </div>
              {pending.length === 0 ? (
                <p className="card px-4 py-5 text-center text-[15px] text-muted">No hay solicitudes pendientes.</p>
              ) : (
                <div className="card divide-y divide-line/10 overflow-hidden">
                  {pending.map((p) => (
                    <div key={p.id} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center">
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <Avatar profile={p} size={40} />
                        <div className="min-w-0">
                          <p className="truncate text-[16px] font-semibold">{nameOf(p)}</p>
                          <p className="truncate text-[13px] text-muted">
                            {p.email} · {timeAgo(p.created_at)}
                          </p>
                          <select
                            value={p.team_id ?? ""}
                            onChange={(e) => updateProfile(p, { team_id: e.target.value || null }, "Equipo actualizado")}
                            className="mt-1 rounded-lg bg-fill/15 px-2 py-1 text-[13px] font-medium outline-none"
                            aria-label="Equipo"
                          >
                            <option value="">Sin equipo</option>
                            {teams.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button className="btn-gray flex-1 text-ios-red sm:flex-none" onClick={() => deleteUser(p, true)} disabled={busy}>
                          <UserX size={17} /> Rechazar
                        </button>
                        <button className="btn-primary flex-1 bg-ios-green sm:flex-none" onClick={() => approve(p)} disabled={busy || !p.team_id}>
                          <UserCheck size={17} /> Aprobar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Equipos */}
            <section className="mb-7">
              <div className="mb-1.5 flex items-center gap-2 px-1">
                <IconTile icon={Users} color="#007AFF" size={26} />
                <h3 className="flex-1 text-[20px] font-bold">Equipos</h3>
                {!teamDraft && (
                  <button className="btn-tinted py-1.5" onClick={() => setTeamDraft({ name: "" })}>
                    <Plus size={17} /> Nuevo
                  </button>
                )}
              </div>
              <div className="card divide-y divide-line/10 overflow-hidden">
                {teams.map((t) =>
                  teamDraft?.id === t.id ? (
                    <TeamEditor key={t.id} draft={teamDraft} setDraft={setTeamDraft} onSave={saveTeam} busy={busy} />
                  ) : (
                    <div key={t.id} className="flex items-center gap-3 px-4 py-3">
                      <IconTile icon={Users} color={colorFor(t.id)} size={32} />
                      <div className="flex-1">
                        <p className="text-[16px] font-medium">{t.name}</p>
                        <p className="text-[13px] text-muted">
                          {membersPerTeam[t.id] ?? 0} {(membersPerTeam[t.id] ?? 0) === 1 ? "integrante" : "integrantes"}
                          {t.id === me.team_id && " · tu equipo"}
                        </p>
                      </div>
                      <button onClick={() => setTeamDraft({ id: t.id, name: t.name })} className="rounded-full p-2 text-accent hover:bg-accent/10" aria-label="Renombrar">
                        <Pencil size={18} />
                      </button>
                      <button onClick={() => deleteTeam(t)} className="rounded-full p-2 text-ios-red hover:bg-ios-red/10" aria-label="Eliminar">
                        <Trash2 size={18} />
                      </button>
                    </div>
                  ),
                )}
                {teamDraft && !teamDraft.id && <TeamEditor draft={teamDraft} setDraft={setTeamDraft} onSave={saveTeam} busy={busy} />}
              </div>
            </section>

            {/* Usuarios */}
            <section className="mb-7">
              <div className="mb-1.5 flex items-center gap-2 px-1">
                <IconTile icon={UserCheck} color="#34C759" size={26} />
                <h3 className="text-[20px] font-bold">Usuarios</h3>
              </div>
              <div className="card divide-y divide-line/10 overflow-hidden">
                {users.map((p) => (
                  <button key={p.id} onClick={() => setSelected(p)} className="flex w-full items-center gap-3 px-4 py-3 text-left transition active:bg-fill/10 hover:bg-fill/5">
                    <Avatar profile={p} size={38} />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1.5 truncate text-[16px] font-medium">
                        {nameOf(p)}
                        {p.id === me.id && <span className="text-muted">(tú)</span>}
                        {p.role === "admin" && <Crown size={14} className="shrink-0 text-ios-orange" />}
                        {p.google_connected && <CalendarCheck size={14} className="shrink-0 text-ios-green" />}
                      </p>
                      <p className="truncate text-[13px] text-muted">
                        {teamName(p.team_id)} · {p.email}
                      </p>
                    </div>
                    {p.status === "disabled" && <span className="rounded-full bg-ios-red/10 px-2 py-0.5 text-[12px] font-semibold text-ios-red">Desactivado</span>}
                    <ChevronRight size={18} className="text-muted/60" />
                  </button>
                ))}
              </div>
            </section>
          </>
        )}
      </div>

      <UserSheet
        user={selected}
        teams={teams}
        isMe={selected?.id === me.id}
        busy={busy}
        onClose={() => setSelected(null)}
        onUpdate={async (fields, msg) => {
          if (!selected) return;
          const ok = await updateProfile(selected, fields, msg);
          if (ok) setSelected({ ...selected, ...fields });
        }}
        onDelete={() => selected && deleteUser(selected)}
      />
    </>
  );
}

function TeamEditor({
  draft,
  setDraft,
  onSave,
  busy,
}: {
  draft: { id?: string; name: string };
  setDraft: (d: { id?: string; name: string } | null) => void;
  onSave: () => void;
  busy: boolean;
}) {
  return (
    <div className="flex gap-2 bg-accent/5 p-3 animate-fade">
      <input
        className="input flex-1 py-2"
        placeholder="Nombre del equipo"
        value={draft.name}
        onChange={(e) => setDraft({ ...draft, name: e.target.value })}
        maxLength={60}
        autoFocus
        onKeyDown={(e) => e.key === "Enter" && onSave()}
      />
      <button className="btn-gray" onClick={() => setDraft(null)} disabled={busy}>
        Cancelar
      </button>
      <button className="btn-primary" onClick={onSave} disabled={busy || !draft.name.trim()}>
        {busy ? <Spinner /> : draft.id ? "Guardar" : "Crear"}
      </button>
    </div>
  );
}

function UserSheet({
  user,
  teams,
  isMe,
  busy,
  onClose,
  onUpdate,
  onDelete,
}: {
  user: Profile | null;
  teams: Team[];
  isMe: boolean;
  busy: boolean;
  onClose: () => void;
  onUpdate: (fields: Partial<Profile>, msg: string) => Promise<void>;
  onDelete: () => void;
}) {
  const confirm = useConfirm();
  const toast = useToast();
  const [password, setPassword] = useState("");
  const [savingPw, setSavingPw] = useState(false);

  const resetPassword = async () => {
    if (!user || password.length < 8) return;
    const ok = await confirm({
      title: `¿Cambiar la contraseña de ${nameOf(user)}?`,
      message: "Comparte la nueva contraseña con la persona por un medio seguro.",
      confirmLabel: "Cambiar",
      double: false,
    });
    if (!ok) return;
    setSavingPw(true);
    try {
      await api(`/api/admin/users/${user.id}`, "PATCH", { password });
      toast("Contraseña actualizada");
      setPassword("");
    } catch (e) {
      toast(friendlyError(e), "error");
    } finally {
      setSavingPw(false);
    }
  };

  const changeTeam = async (teamId: string) => {
    if (!user) return;
    const target = teams.find((t) => t.id === teamId)?.name ?? "Sin equipo";
    const ok = await confirm({
      title: `¿Mover a ${nameOf(user)} a «${target}»?`,
      message: "Dejará de ver las tareas de su equipo actual. Las tareas ya asignadas se quedan en el equipo anterior.",
      confirmLabel: "Mover",
      double: false,
    });
    if (ok) await onUpdate({ team_id: teamId || null }, "Equipo actualizado");
  };

  return (
    <Sheet open={!!user} onClose={onClose} title="Usuario" right={<SheetButton bold onClick={onClose}>Listo</SheetButton>}>
      {user && (
        <>
          <div className="mb-6 flex flex-col items-center text-center">
            <Avatar profile={user} size={64} />
            <p className="mt-2 text-[20px] font-bold">{nameOf(user)}</p>
            <p className="text-[14px] text-muted">{user.email}</p>
            <p className="mt-1 flex items-center gap-1 text-[13px] text-muted">
              <CalendarCheck size={13} className={user.google_connected ? "text-ios-green" : ""} />
              Google Calendar {user.google_connected ? "conectado" : "no conectado"}
            </p>
          </div>

          <Group title="Equipo">
            <Row icon={<IconTile icon={Users} color="#007AFF" />} label="Equipo">
              <select
                value={user.team_id ?? ""}
                onChange={(e) => changeTeam(e.target.value)}
                disabled={busy}
                className="max-w-[180px] rounded-lg bg-fill/15 px-2.5 py-1.5 text-[15px] font-medium outline-none"
              >
                <option value="">Sin equipo</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </Row>
          </Group>

          <Group title="Permisos" footer="Los administradores aprueban usuarios y gestionan equipos.">
            <div className="px-4 py-3">
              <Segmented
                value={user.role}
                onChange={(role) => onUpdate({ role }, role === "admin" ? "Ahora es administrador" : "Ahora es miembro")}
                options={[
                  { value: "member", label: "Miembro" },
                  { value: "admin", label: "Administrador" },
                ]}
              />
            </div>
            <Row icon={<IconTile icon={Check} color="#34C759" />} label="Cuenta activa">
              <Switch
                checked={user.status === "approved"}
                onChange={(v) => onUpdate({ status: v ? "approved" : "disabled" }, v ? "Cuenta activada" : "Cuenta desactivada")}
                label="Cuenta activa"
              />
            </Row>
          </Group>

          <Group title="Restablecer contraseña" footer="Úsalo cuando alguien olvide su contraseña.">
            <div className="flex gap-2 p-3">
              <div className="flex-1">
                <PasswordInput placeholder="Nueva contraseña (mín. 8)" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
              </div>
              <button className="btn-primary" onClick={resetPassword} disabled={password.length < 8 || savingPw}>
                {savingPw ? <Spinner /> : <KeyRound size={18} />}
              </button>
            </div>
          </Group>

          {!isMe && (
            <button
              onClick={onDelete}
              disabled={busy}
              className={clsx("card flex w-full items-center justify-center gap-2 py-3.5 text-[16px] font-medium text-ios-red transition active:bg-fill/10")}
            >
              <Trash2 size={18} /> Eliminar usuario
            </button>
          )}
        </>
      )}
    </Sheet>
  );
}
