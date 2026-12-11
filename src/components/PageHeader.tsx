"use client";
import clsx from "clsx";
import {
  Bell,
  CalendarCheck,
  CalendarDays,
  CheckCheck,
  LogOut,
  Pencil,
  Share,
  Smartphone,
  SquarePlus,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { useApp } from "@/components/AppContext";
import { Sheet, SheetButton } from "@/components/ui/Sheet";
import { useConfirm, useToast } from "@/components/ui/feedback";
import { Avatar, Group, IconTile, Row, Segmented, Spinner } from "@/components/ui/primitives";
import { APP_NAME } from "@/lib/env";
import { friendlyError, nameOf, timeAgo } from "@/lib/format";
import { api } from "@/lib/hooks";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { ActivityEntry, Notification } from "@/lib/types";

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  const { team } = useApp();
  return (
    <>
      <header className="sticky top-0 z-30 bg-bg/80 pt-safe backdrop-blur-xl">
        <div className="mx-auto flex h-12 max-w-6xl items-center gap-2 px-4 md:px-8">
          <div className="flex min-w-0 flex-1 items-center gap-2 md:invisible">
            <img src="/icon-192.png" alt="" className="h-7 w-7 rounded-[8px]" />
            <span className="truncate text-[13px] font-semibold text-muted">{team.name}</span>
          </div>
          <NotificationBell />
          <AccountButton />
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-4 md:px-8">
        <div className="flex items-end justify-between gap-3 pb-4 pt-1">
          <div className="min-w-0">
            <h1 className="truncate text-[30px] font-bold leading-tight tracking-tight sm:text-[32px]">{title}</h1>
            {subtitle && <div className="mt-0.5 text-[15px] text-muted">{subtitle}</div>}
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2 pb-1">{actions}</div>}
        </div>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Campanita de notificaciones + historial del equipo                  */
/* ------------------------------------------------------------------ */

function NotificationBell() {
  const { me, team, memberById } = useApp();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"mine" | "team">("mine");
  const [items, setItems] = useState<Notification[]>([]);
  const [activity, setActivity] = useState<ActivityEntry[] | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabaseBrowser()
      .from("notifications")
      .select("*")
      .eq("user_id", me.id)
      .order("created_at", { ascending: false })
      .limit(50);
    if (data) setItems(data as Notification[]);
  }, [me.id]);

  const loadActivity = useCallback(async () => {
    const { data } = await supabaseBrowser()
      .from("activity_log")
      .select("*")
      .eq("team_id", team.id)
      .order("created_at", { ascending: false })
      .limit(80);
    setActivity((data ?? []) as ActivityEntry[]);
  }, [team.id]);

  useEffect(() => {
    load();
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    const t = setInterval(() => document.visibilityState === "visible" && load(), 20_000);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(t);
    };
  }, [load]);

  useEffect(() => {
    if (open) {
      load();
      if (tab === "team") loadActivity();
    }
  }, [open, tab, load, loadActivity]);

  const unread = items.filter((n) => !n.read_at).length;

  const markAll = async () => {
    const now = new Date().toISOString();
    setItems((xs) => xs.map((n) => (n.read_at ? n : { ...n, read_at: now })));
    await supabaseBrowser().from("notifications").update({ read_at: now }).eq("user_id", me.id).is("read_at", null);
  };

  const openItem = async (n: { id?: number; entity_type: string; read_at?: string | null }) => {
    if (n.id && !n.read_at) {
      const now = new Date().toISOString();
      setItems((xs) => xs.map((x) => (x.id === n.id ? { ...x, read_at: now } : x)));
      await supabaseBrowser().from("notifications").update({ read_at: now }).eq("id", n.id);
    }
    setOpen(false);
    router.push(n.entity_type === "contenido" ? "/contenido" : "/equipo");
  };

  const list = tab === "mine" ? items : activity;

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="relative flex h-9 w-9 items-center justify-center rounded-full text-accent transition hover:bg-accent/10 active:scale-95"
        aria-label={`Notificaciones${unread ? `: ${unread} sin leer` : ""}`}
      >
        <Bell size={22} strokeWidth={2.2} />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 min-w-[19px] rounded-full border-2 border-bg bg-ios-red px-1 text-center text-[11px] font-bold leading-[15px] text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Notificaciones"
        left={unread > 0 && tab === "mine" ? <SheetButton onClick={markAll}>Leer todo</SheetButton> : undefined}
        right={<SheetButton bold onClick={() => setOpen(false)}>Listo</SheetButton>}
      >
        <Segmented
          className="mb-4"
          value={tab}
          onChange={setTab}
          options={[
            { value: "mine", label: `Para mí${unread ? ` (${unread})` : ""}` },
            { value: "team", label: "Historial del equipo" },
          ]}
        />
        <p className="mb-3 px-1 text-[13px] text-muted">
          {tab === "mine"
            ? "Cambios que otras personas hicieron a tus tareas y contenidos."
            : "Todo lo que se ha creado, editado o eliminado en el equipo."}
        </p>
        {list === null ? (
          <div className="flex justify-center py-10 text-muted">
            <Spinner />
          </div>
        ) : list.length === 0 ? (
          <div className="flex flex-col items-center py-12 text-center">
            <IconTile icon={CheckCheck} color="#34C759" size={48} />
            <p className="mt-3 text-[16px] font-semibold">Todo al día</p>
            <p className="text-[14px] text-muted">No hay cambios para mostrar.</p>
          </div>
        ) : (
          <div className="card divide-y divide-line/10 overflow-hidden">
            {list.map((n) => {
              const actor = memberById(n.actor_id);
              const isUnread = tab === "mine" && !(n as Notification).read_at;
              return (
                <button
                  key={n.id}
                  onClick={() => openItem(tab === "mine" ? (n as Notification) : { entity_type: n.entity_type })}
                  className={clsx("flex w-full gap-3 px-4 py-3 text-left transition active:bg-fill/10", isUnread && "bg-accent/5")}
                >
                  <Avatar profile={actor} size={34} />
                  <div className="min-w-0 flex-1">
                    <p className={clsx("text-[15px] leading-snug", isUnread && "font-semibold")}>{n.summary}</p>
                    <p className="mt-0.5 text-[13px] text-muted">
                      {n.entity_type === "contenido" ? "Contenido" : "Tarea"} · {timeAgo(n.created_at)}
                    </p>
                  </div>
                  {isUnread && <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-accent" />}
                </button>
              );
            })}
          </div>
        )}
      </Sheet>
    </>
  );
}

/* ------------------------------------------------------------------ */
/*  Mi cuenta: nombre, Google Calendar, instalar en iPhone, salir       */
/* ------------------------------------------------------------------ */

function AccountButton() {
  const { me, team, reloadMembers } = useApp();
  const router = useRouter();
  const confirm = useConfirm();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(me.full_name);
  const [busy, setBusy] = useState(false);

  const saveName = async () => {
    const value = name.trim();
    if (!value) return;
    setBusy(true);
    const { error } = await supabaseBrowser().from("profiles").update({ full_name: value }).eq("id", me.id);
    setBusy(false);
    if (error) return toast(friendlyError(error), "error");
    setEditing(false);
    await reloadMembers();
    toast("Nombre actualizado");
  };

  const disconnect = async () => {
    const ok = await confirm({
      title: "¿Desconectar Google Calendar?",
      message: "Se borrarán de tu calendario los recordatorios futuros y dejarás de recibir avisos.",
      confirmLabel: "Desconectar",
      destructive: true,
      secondConfirmLabel: "Sí, desconectar",
      secondMessage: "Podrás volver a conectarlo cuando quieras.",
    });
    if (!ok) return;
    setBusy(true);
    try {
      await api("/api/google/disconnect", "POST");
      await reloadMembers();
      toast("Google Calendar desconectado");
    } catch (e) {
      toast(friendlyError(e), "error");
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    const ok = await confirm({
      title: "¿Cerrar sesión?",
      message: "Tendrás que escribir tu correo y contraseña la próxima vez en este dispositivo.",
      confirmLabel: "Cerrar sesión",
      double: false,
    });
    if (!ok) return;
    await supabaseBrowser().auth.signOut();
    router.replace("/login");
    router.refresh();
  };

  return (
    <>
      <button onClick={() => setOpen(true)} className="rounded-full transition active:scale-95" aria-label="Mi cuenta">
        <Avatar profile={me} size={32} />
      </button>

      <Sheet open={open} onClose={() => setOpen(false)} title="Mi cuenta" right={<SheetButton bold onClick={() => setOpen(false)}>Listo</SheetButton>}>
        <div className="mb-6 flex flex-col items-center pt-2 text-center">
          <Avatar profile={me} size={72} />
          {editing ? (
            <div className="mt-3 flex w-full max-w-xs gap-2">
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus maxLength={60} />
              <button className="btn-primary" onClick={saveName} disabled={busy || !name.trim()}>
                {busy ? <Spinner /> : "Guardar"}
              </button>
            </div>
          ) : (
            <button onClick={() => setEditing(true)} className="mt-3 flex items-center gap-1.5 text-[22px] font-bold">
              {nameOf(me)} <Pencil size={16} className="text-muted" />
            </button>
          )}
          <p className="text-[15px] text-muted">{me.email}</p>
          <p className="mt-1 text-[13px] text-muted">
            {team.name} · {me.role === "admin" ? "Administrador" : "Miembro"}
          </p>
        </div>

        <Group
          title="Recordatorios en el celular"
          footer="Los contenidos que te asignen se crean en tu Google Calendar, en un calendario llamado “Contenido Aguardiente”, con aviso en tu iPhone."
        >
          <Row icon={<IconTile icon={me.google_connected ? CalendarCheck : CalendarDays} color={me.google_connected ? "#34C759" : "#FF9500"} />}>
            <div className="min-w-0 flex-1">
              <p className="text-[16px]">Google Calendar</p>
              <p className="truncate text-[13px] text-muted">
                {me.google_connected ? `Conectado${me.google_email ? ` · ${me.google_email}` : ""}` : "No conectado"}
              </p>
            </div>
            {me.google_connected ? (
              <button className="btn-gray text-ios-red" onClick={disconnect} disabled={busy}>
                {busy ? <Spinner /> : "Desconectar"}
              </button>
            ) : (
              <a className="btn-primary" href="/api/google/connect">
                Conectar
              </a>
            )}
          </Row>
        </Group>

        <Group title="Instalar en tu iPhone" footer={`Así ${APP_NAME} queda como una app más y no tendrás que volver a iniciar sesión.`}>
          <Row icon={<IconTile icon={Smartphone} color="#8E8E93" />} label="1. Abre esta página en Safari" />
          <Row icon={<IconTile icon={Share} color="#007AFF" />} label="2. Toca el botón Compartir" />
          <Row icon={<IconTile icon={SquarePlus} color="#34C759" />} label="3. Elige “Agregar a inicio”" />
        </Group>

        <Group>
          <Row icon={<IconTile icon={LogOut} color="#FF3B30" />} onClick={logout} label={<span className="text-ios-red">Cerrar sesión</span>} />
        </Group>
      </Sheet>
    </>
  );
}
