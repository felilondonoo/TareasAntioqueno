"use client";
import clsx from "clsx";
import { AlertTriangle, BellRing, CalendarCheck, CalendarDays, ChevronDown, Clock, Settings2, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useApp } from "@/components/AppContext";
import { DatePicker } from "@/components/ui/DatePicker";
import { Sheet, SheetButton } from "@/components/ui/Sheet";
import { useConfirm, useToast } from "@/components/ui/feedback";
import { Avatar, IconTile, Spinner, Switch } from "@/components/ui/primitives";
import { bogotaToISO, dateLabel, firstName, friendlyError, friendlyTime, isoToBogota, longDate, nameOf, todayStr } from "@/lib/format";
import { api } from "@/lib/hooks";
import { REMINDER_OPTIONS, type ContentOption, type ContentPost } from "@/lib/types";

export function PostForm({
  open,
  post,
  options,
  onClose,
  onSaved,
  onManageOptions,
}: {
  open: boolean;
  post: ContentPost | null;
  options: ContentOption[];
  onClose: () => void;
  onSaved: () => void;
  onManageOptions: () => void;
}) {
  const { me, members, memberById } = useApp();
  const confirm = useConfirm();
  const toast = useToast();

  const categories = options.filter((o) => o.kind === "categoria");
  const networks = options.filter((o) => o.kind === "red");

  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [networkId, setNetworkId] = useState<string | null>(null);
  const [date, setDate] = useState(todayStr());
  const [time, setTime] = useState("11:00");
  const [reminder, setReminder] = useState(15);
  const [assignee, setAssignee] = useState(me.id);
  const [published, setPublished] = useState(false);
  const [showCalendar, setShowCalendar] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (post) {
      const local = isoToBogota(post.scheduled_at);
      setTitle(post.title);
      setNotes(post.notes ?? "");
      setCategoryId(post.category_id);
      setNetworkId(post.network_id);
      setDate(local.date);
      setTime(local.time);
      setReminder(post.reminder_minutes);
      setAssignee(post.assignee_id ?? "");
      setPublished(post.status === "publicado");
      setShowCalendar(false);
    } else {
      setTitle("");
      setNotes("");
      setCategoryId(categories[0]?.id ?? null);
      setNetworkId(networks[0]?.id ?? null);
      setDate(todayStr());
      setTime("11:00");
      setReminder(15);
      setAssignee(me.id);
      setPublished(false);
      setShowCalendar(true);
    }
    setBusy(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, post]);

  const target = memberById(assignee);
  const scheduledISO = bogotaToISO(date, time || "00:00");
  const inPast = new Date(scheduledISO).getTime() < Date.now();
  const reminderLabel = REMINDER_OPTIONS.find((r) => r.value === reminder)?.label ?? "";

  const save = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!title.trim() || !time || busy) return;
    setBusy(true);
    const payload = {
      title: title.trim(),
      notes: notes.trim() || null,
      category_id: categoryId,
      network_id: networkId,
      scheduled_at: scheduledISO,
      reminder_minutes: reminder,
      assignee_id: assignee || null,
      status: published ? "publicado" : "programado",
    };
    try {
      const { post: saved } = await api<{ post: ContentPost }>(post ? `/api/posts/${post.id}` : "/api/posts", post ? "PATCH" : "POST", payload);
      const owner = saved.assignee_id && saved.assignee_id !== me.id ? firstName(memberById(saved.assignee_id)) : null;
      if (saved.sync_status === "sincronizado") toast(owner ? `Guardado en el calendario de ${owner} 📅` : "Guardado en tu calendario 📅");
      else if (saved.sync_status === "sin_conexion")
        toast(
          !saved.assignee_id
            ? "Guardado sin responsable."
            : owner
              ? `Guardado. ${owner} debe conectar su Google Calendar para el aviso.`
              : "Guardado. Conecta tu Google Calendar para recibir el aviso.",
          "warn",
        );
      else if (saved.sync_status === "error") toast(`Guardado, pero Google respondió: ${saved.sync_error ?? "error"}`, "warn");
      else toast("Guardado");
      onSaved();
      onClose();
    } catch (err) {
      toast(friendlyError(err), "error");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!post) return;
    const ok = await confirm({
      title: "¿Eliminar este contenido?",
      message: `«${post.title}». También se borrará el recordatorio del calendario.`,
      destructive: true,
    });
    if (!ok) return;
    setBusy(true);
    try {
      await api(`/api/posts/${post.id}`, "DELETE");
      toast("Contenido eliminado");
      onSaved();
      onClose();
    } catch (err) {
      toast(friendlyError(err), "error");
    } finally {
      setBusy(false);
    }
  };

  const Chip = ({ o, selected, onClick }: { o: ContentOption; selected: boolean; onClick: () => void }) => (
    <button
      type="button"
      onClick={onClick}
      className={clsx(
        "flex items-center gap-1.5 rounded-full border-2 px-3 py-1.5 text-[15px] font-medium transition active:scale-95",
        selected ? "text-white" : "border-transparent bg-card shadow-card",
      )}
      style={selected ? { background: o.color, borderColor: o.color } : undefined}
    >
      <span className="text-[17px]">{o.emoji}</span> {o.name}
    </button>
  );

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={post ? "Editar contenido" : "Nuevo contenido"}
      left={<SheetButton onClick={onClose}>Cancelar</SheetButton>}
      right={
        <SheetButton bold type="submit" form="post-form" disabled={!title.trim() || !time || busy}>
          {busy ? <Spinner /> : post ? "Guardar" : "Programar"}
        </SheetButton>
      }
    >
      <form id="post-form" onSubmit={save} className="space-y-5">
        <div className="card divide-y divide-line/10 overflow-hidden">
          <input
            className="w-full bg-transparent px-4 py-3.5 text-[17px] font-medium outline-none placeholder:text-muted/60"
            placeholder="¿Qué hay que publicar? Ej: Reel de Navidad"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={200}
            autoFocus={!post}
            required
          />
          <textarea
            className="block min-h-[64px] w-full resize-none bg-transparent px-4 py-3 text-[16px] outline-none placeholder:text-muted/60"
            placeholder="Notas: copy, hashtags, enlace al material… (opcional)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
          />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <h3 className="section-title">Categoría</h3>
            <button type="button" onClick={onManageOptions} className="mb-1.5 flex items-center gap-1 text-[14px] font-medium text-accent">
              <Settings2 size={15} /> Editar lista
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {categories.map((o) => (
              <Chip key={o.id} o={o} selected={categoryId === o.id} onClick={() => setCategoryId(categoryId === o.id ? null : o.id)} />
            ))}
            {categories.length === 0 && <p className="text-[14px] text-muted">No hay categorías. Toca “Editar lista”.</p>}
          </div>
        </div>

        {networks.length > 0 && (
          <div>
            <h3 className="section-title">Red social</h3>
            <div className="flex flex-wrap gap-2">
              {networks.map((o) => (
                <Chip key={o.id} o={o} selected={networkId === o.id} onClick={() => setNetworkId(networkId === o.id ? null : o.id)} />
              ))}
            </div>
          </div>
        )}

        <div className="card overflow-hidden">
          <button type="button" onClick={() => setShowCalendar((s) => !s)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
            <IconTile icon={CalendarDays} color="#FF3B30" />
            <div className="flex-1">
              <p className="text-[16px]">Fecha</p>
              <p className="text-[13px] font-medium text-accent">{dateLabel(date)}</p>
            </div>
            <ChevronDown size={20} className={clsx("text-muted transition", showCalendar && "rotate-180")} />
          </button>
          {showCalendar && (
            <div className="border-t border-line/10 px-3 pb-3 pt-3 animate-fade">
              <DatePicker value={date} onChange={setDate} />
            </div>
          )}
          <label className="flex items-center gap-3 border-t border-line/10 px-4 py-3">
            <IconTile icon={Clock} color="#007AFF" />
            <span className="flex-1 text-[16px]">Hora exacta</span>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className="rounded-lg bg-fill/15 px-2.5 py-1.5 text-[16px] font-medium outline-none"
              required
            />
          </label>
          <label className="flex items-center gap-3 border-t border-line/10 px-4 py-3">
            <IconTile icon={BellRing} color="#FF9500" />
            <span className="flex-1 text-[16px]">Aviso</span>
            <select
              value={reminder}
              onChange={(e) => setReminder(Number(e.target.value))}
              className="max-w-[170px] rounded-lg bg-fill/15 px-2.5 py-1.5 text-[15px] font-medium outline-none"
            >
              {REMINDER_OPTIONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
          {post && (
            <div className="flex items-center gap-3 border-t border-line/10 px-4 py-3">
              <IconTile icon={CalendarCheck} color="#34C759" />
              <span className="flex-1 text-[16px]">Ya se publicó</span>
              <Switch checked={published} onChange={setPublished} label="Publicado" />
            </div>
          )}
        </div>
        {inPast && !published && (
          <p className="-mt-3 flex items-center gap-1.5 px-1 text-[13px] font-medium text-ios-orange">
            <AlertTriangle size={14} /> Esa fecha y hora ya pasaron; no llegará aviso.
          </p>
        )}

        <div>
          <h3 className="section-title">Responsable (recibe el aviso)</h3>
          <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {members.map((m) => (
              <button
                type="button"
                key={m.id}
                onClick={() => setAssignee(m.id)}
                className={clsx(
                  "relative flex shrink-0 items-center gap-2 rounded-full py-1 pl-1 pr-3.5 text-[15px] font-medium transition active:scale-95",
                  assignee === m.id ? "bg-accent text-white" : "bg-card text-ink shadow-card",
                )}
              >
                <Avatar profile={m} size={28} />
                {m.id === me.id ? "Yo" : firstName(m)}
                {m.google_connected && <CalendarCheck size={14} className={assignee === m.id ? "text-white" : "text-ios-green"} />}
              </button>
            ))}
          </div>
        </div>

        <div
          className={clsx(
            "flex gap-3 rounded-2xl p-3.5 text-[14px] leading-snug",
            target?.google_connected ? "bg-ios-green/10" : "bg-ios-orange/10",
          )}
        >
          {target?.google_connected ? (
            <CalendarCheck size={20} className="shrink-0 text-ios-green" />
          ) : (
            <AlertTriangle size={20} className="shrink-0 text-ios-orange" />
          )}
          <p>
            {target ? (
              target.google_connected ? (
                <>
                  Se creará un evento en el Google Calendar de <b>{target.id === me.id ? "ti" : nameOf(target)}</b> el {longDate(date)} a las{" "}
                  <b>{friendlyTime(time)}</b>, con aviso <b>{reminder === 0 ? "a la hora exacta" : `${reminderLabel.toLowerCase()} y a la hora exacta`}</b>.
                </>
              ) : (
                <>
                  <b>{target.id === me.id ? "Aún no conectas" : `${nameOf(target)} aún no conecta`}</b> Google Calendar. El contenido se guarda igual y el aviso se crea
                  automáticamente cuando {target.id === me.id ? "lo conectes (Mi cuenta → Conectar)" : "lo conecte"}.
                </>
              )
            ) : (
              "Elige un responsable para que reciba el aviso."
            )}
          </p>
        </div>

        {post && (
          <button type="button" onClick={remove} disabled={busy} className="card flex w-full items-center justify-center gap-2 py-3.5 text-[16px] font-medium text-ios-red transition active:bg-fill/10">
            <Trash2 size={18} /> Eliminar contenido
          </button>
        )}
      </form>
    </Sheet>
  );
}
