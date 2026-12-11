"use client";
import clsx from "clsx";
import { AlertTriangle, CalendarCheck, CalendarPlus, CalendarX, Check, Megaphone, Plus, RefreshCw, Settings2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useApp } from "@/components/AppContext";
import { PageHeader } from "@/components/PageHeader";
import { OptionsManager } from "@/components/content/OptionsManager";
import { PostForm } from "@/components/content/PostForm";
import { useToast } from "@/components/ui/feedback";
import { Avatar, EmptyState, IconTile, Segmented, Spinner } from "@/components/ui/primitives";
import { dateLabel, firstName, friendlyError, friendlyTime, isoToBogota } from "@/lib/format";
import { api, useContentOptions, useTeamPosts } from "@/lib/hooks";
import type { ContentOption, ContentPost } from "@/lib/types";

type When = "proximos" | "pasados";
type Who = "todos" | "mios";

export default function ContentPage() {
  const { me, team, memberById, reloadMembers } = useApp();
  const toast = useToast();
  const { data, setData, loading, reload } = useTeamPosts(team.id);
  const { data: optionsData, reload: reloadOptions } = useContentOptions(team.id);
  const options = optionsData ?? [];
  const optionById = (id: string | null) => options.find((o) => o.id === id);

  const [when, setWhen] = useState<When>("proximos");
  const [who, setWho] = useState<Who>("todos");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ContentPost | null>(null);
  const [manageOpen, setManageOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Refresca el estado de conexión de Google del equipo y muestra mensajes de retorno
  useEffect(() => {
    reloadMembers();
    const params = new URLSearchParams(window.location.search);
    if (params.get("google") === "no-config") {
      toast("Google Calendar aún no está configurado en el servidor (faltan las variables de Google).", "error");
      window.history.replaceState(null, "", "/contenido");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const now = Date.now();
  const posts = useMemo(() => {
    const list = (data ?? []).filter((p) => {
      const t = new Date(p.scheduled_at).getTime();
      // "Próximos" incluye lo de la última hora que aún no se marca como publicado
      const upcoming = t >= now - 60 * 60 * 1000 && !(p.status === "publicado" && t < now);
      if (when === "proximos" ? !upcoming : upcoming) return false;
      if (who === "mios" && p.assignee_id !== me.id) return false;
      return true;
    });
    return when === "pasados" ? list.reverse() : list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, when, who, me.id]);

  const days = useMemo(() => {
    const groups: { date: string; items: ContentPost[] }[] = [];
    for (const p of posts) {
      const d = isoToBogota(p.scheduled_at).date;
      const last = groups[groups.length - 1];
      if (last && last.date === d) last.items.push(p);
      else groups.push({ date: d, items: [p] });
    }
    return groups;
  }, [posts]);

  const upcomingMine = (data ?? []).filter((p) => p.assignee_id === me.id && p.status === "programado" && new Date(p.scheduled_at).getTime() >= now).length;

  const openForm = (p: ContentPost | null) => {
    setEditing(p);
    setFormOpen(true);
  };

  const togglePublished = async (p: ContentPost) => {
    const status = p.status === "publicado" ? "programado" : "publicado";
    setData((xs) => (xs ?? []).map((x) => (x.id === p.id ? { ...x, status } : x)));
    try {
      await api(`/api/posts/${p.id}`, "PATCH", { status });
      if (status === "publicado") toast("¡Marcado como publicado! 🎉");
    } catch (e) {
      toast(friendlyError(e), "error");
    }
    reload();
  };

  const retry = async (p: ContentPost) => {
    setBusyId(p.id);
    try {
      const { post } = await api<{ post: ContentPost }>(`/api/posts/${p.id}/sync`, "POST");
      if (post.sync_status === "sincronizado") toast("Agregado al calendario 📅");
      else if (post.sync_status === "sin_conexion") toast("El responsable aún no conecta Google Calendar", "warn");
      else toast(post.sync_error ?? "No se pudo sincronizar", "error");
    } catch (e) {
      toast(friendlyError(e), "error");
    }
    setBusyId(null);
    reload();
  };

  return (
    <>
      <PageHeader
        title="Contenido"
        subtitle={`${upcomingMine} ${upcomingMine === 1 ? "publicación programada" : "publicaciones programadas"} para ti`}
        actions={
          <>
            <button className="btn-gray h-11 w-11 rounded-full p-0" onClick={() => setManageOpen(true)} aria-label="Categorías y redes" title="Categorías y redes">
              <Settings2 size={20} />
            </button>
            <button className="btn-primary h-11 w-11 rounded-full p-0 sm:w-auto sm:px-5" onClick={() => openForm(null)} aria-label="Nuevo">
            <Plus size={22} strokeWidth={2.6} /> <span className="hidden sm:inline">Nuevo</span>
            </button>
          </>
        }
      />
      <div className="mx-auto max-w-6xl px-4 md:px-8">
        {!me.google_connected && (
          <div className="card mb-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
            <div className="flex flex-1 items-center gap-3">
              <IconTile icon={CalendarPlus} color="#FF9500" size={44} />
              <div>
                <p className="text-[16px] font-semibold">Recibe los avisos en tu iPhone</p>
                <p className="text-[14px] text-muted">Conecta tu Google Calendar y cada contenido que te asignen te avisará a la hora exacta.</p>
              </div>
            </div>
            <a href="/api/google/connect" className="btn-primary">
              Conectar Google Calendar
            </a>
          </div>
        )}

        <div className="mb-6 flex flex-col gap-3 sm:flex-row">
          <Segmented
            className="sm:w-72"
            value={when}
            onChange={setWhen}
            options={[
              { value: "proximos", label: "Próximos" },
              { value: "pasados", label: "Pasados" },
            ]}
          />
          <Segmented
            className="sm:w-60"
            value={who}
            onChange={setWho}
            options={[
              { value: "todos", label: "Todo el equipo" },
              { value: "mios", label: "Solo míos" },
            ]}
          />
        </div>

        {loading && !data ? (
          <div className="flex justify-center py-20 text-muted">
            <Spinner size={28} />
          </div>
        ) : days.length === 0 ? (
          <EmptyState
            icon={Megaphone}
            color="#FF2D55"
            title={when === "proximos" ? "Nada programado" : "Sin publicaciones pasadas"}
            text={when === "proximos" ? "Programa un reel, post o historia y te avisaremos en el celular." : "Aquí verás lo de los últimos 60 días."}
            action={
              when === "proximos" && (
                <button className="btn-primary" onClick={() => openForm(null)}>
                  <Plus size={18} /> Programar contenido
                </button>
              )
            }
          />
        ) : (
          <div className="space-y-6">
            {days.map((day) => (
              <section key={day.date}>
                <h3 className="mb-1.5 px-1 text-[20px] font-bold">{dateLabel(day.date)}</h3>
                <div className="card divide-y divide-line/10 overflow-hidden">
                  {day.items.map((p) => (
                    <PostRow
                      key={p.id}
                      post={p}
                      category={optionById(p.category_id)}
                      network={optionById(p.network_id)}
                      assigneeName={p.assignee_id === me.id ? "Yo" : firstName(memberById(p.assignee_id))}
                      assignee={memberById(p.assignee_id)}
                      busy={busyId === p.id}
                      onOpen={() => openForm(p)}
                      onToggle={() => togglePublished(p)}
                      onRetry={() => retry(p)}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      <PostForm
        open={formOpen}
        post={editing}
        options={options}
        onClose={() => setFormOpen(false)}
        onSaved={reload}
        onManageOptions={() => setManageOpen(true)}
      />
      <OptionsManager
        open={manageOpen}
        onClose={() => setManageOpen(false)}
        options={options}
        onChanged={() => {
          reloadOptions();
          reload();
        }}
      />
    </>
  );
}

function PostRow({
  post,
  category,
  network,
  assignee,
  assigneeName,
  busy,
  onOpen,
  onToggle,
  onRetry,
}: {
  post: ContentPost;
  category?: ContentOption;
  network?: ContentOption;
  assignee?: { id: string; full_name: string; email: string };
  assigneeName: string;
  busy: boolean;
  onOpen: () => void;
  onToggle: () => void;
  onRetry: () => void;
}) {
  const { time } = isoToBogota(post.scheduled_at);
  const label = friendlyTime(time);
  const cut = label.indexOf(" ");
  const hm = label.slice(0, cut);
  const suffix = label.slice(cut + 1);
  const published = post.status === "publicado";
  const color = category?.color ?? "#8E8E93";

  return (
    <div onClick={onOpen} className="flex cursor-pointer items-center gap-2.5 px-3 py-3 transition hover:bg-fill/5 active:bg-fill/10 sm:gap-3 sm:px-4">
      <div className="w-[50px] shrink-0 text-center sm:w-[58px]">
        <p className={clsx("text-[19px] font-bold leading-tight", published && "text-muted")}>{hm}</p>
        <p className="text-[12px] font-medium text-muted">{suffix}</p>
      </div>
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] text-[20px] sm:h-11 sm:w-11 sm:text-[22px]"
        style={{ background: `${color}26`, boxShadow: `inset 0 0 0 1.5px ${color}40` }}
      >
        {category?.emoji ?? "📌"}
      </span>
      <div className="min-w-0 flex-1">
        <p className={clsx("line-clamp-2 text-[16px] font-semibold leading-snug", published && "text-muted line-through")}>{post.title}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] text-muted">
          {category && <span style={{ color }} className="font-semibold">{category.name}</span>}
          {network && (
            <span>
              {network.emoji} {network.name}
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <Avatar profile={assignee} size={16} /> {assignee ? assigneeName : "Sin asignar"}
          </span>
        </div>
      </div>
      <SyncBadge post={post} busy={busy} onRetry={onRetry} />
      <button
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
        className={clsx(
          "flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full border-2 transition active:scale-90",
          published ? "border-ios-green bg-ios-green text-white" : "border-line/30 hover:bg-fill/10",
        )}
        aria-label={published ? "Marcar como no publicado" : "Marcar como publicado"}
        title={published ? "Publicado" : "Marcar como publicado"}
      >
        {published && <Check size={17} strokeWidth={3.2} />}
      </button>
    </div>
  );
}

function SyncBadge({ post, busy, onRetry }: { post: ContentPost; busy: boolean; onRetry: () => void }) {
  if (busy) return <Spinner size={18} className="text-muted" />;
  if (post.sync_status === "sincronizado")
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-ios-green/10 px-2 py-1 text-[12px] font-semibold text-ios-green" title="Aviso creado en Google Calendar">
        <CalendarCheck size={14} /> <span className="hidden sm:inline">En calendario</span>
      </span>
    );
  const isError = post.sync_status === "error";
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onRetry();
      }}
      title={isError ? post.sync_error ?? "Error con Google" : "Sin aviso: el responsable no ha conectado Google Calendar. Toca para reintentar."}
      className={clsx(
        "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[12px] font-semibold transition active:scale-95",
        isError ? "bg-ios-red/10 text-ios-red" : "bg-ios-orange/10 text-ios-orange",
      )}
    >
      {isError ? <AlertTriangle size={14} /> : <CalendarX size={14} />}
      <span className="hidden sm:inline">{isError ? "Error" : "Sin aviso"}</span>
      <RefreshCw size={12} />
    </button>
  );
}
