"use client";
import clsx from "clsx";
import { CalendarDays, ChevronDown, Clock, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useApp } from "@/components/AppContext";
import { DatePicker } from "@/components/ui/DatePicker";
import { Sheet, SheetButton } from "@/components/ui/Sheet";
import { useConfirm, useToast } from "@/components/ui/feedback";
import { Avatar, IconTile, Segmented, Spinner, Switch } from "@/components/ui/primitives";
import { dateLabel, firstName, friendlyError, todayStr } from "@/lib/format";
import { supabaseBrowser } from "@/lib/supabase/client";
import { PRIORITIES, TASK_STATUSES, type Priority, type Task, type TaskStatus } from "@/lib/types";

export function TaskForm({
  open,
  task,
  onClose,
  onSaved,
}: {
  open: boolean;
  task: Task | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { me, team, members } = useApp();
  const confirm = useConfirm();
  const toast = useToast();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState(todayStr());
  const [hasTime, setHasTime] = useState(false);
  const [time, setTime] = useState("09:00");
  const [priority, setPriority] = useState<Priority>("media");
  const [status, setStatus] = useState<TaskStatus>("pendiente");
  const [assignee, setAssignee] = useState<string>(me.id);
  const [showCalendar, setShowCalendar] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(task?.title ?? "");
    setDescription(task?.description ?? "");
    setDate(task?.due_date ?? todayStr());
    setHasTime(Boolean(task?.due_time));
    setTime(task?.due_time?.slice(0, 5) ?? "09:00");
    setPriority(task?.priority ?? "media");
    setStatus(task?.status ?? "pendiente");
    setAssignee(task ? task.assignee_id ?? "" : me.id);
    setShowCalendar(!task);
    setBusy(false);
  }, [open, task, me.id]);

  const save = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    const payload = {
      title: title.trim(),
      description: description.trim() || null,
      due_date: date,
      due_time: hasTime ? time : null,
      priority,
      status,
      assignee_id: assignee || null,
    };
    const sb = supabaseBrowser();
    const { error } = task
      ? await sb.from("tasks").update(payload).eq("id", task.id)
      : await sb.from("tasks").insert({ ...payload, team_id: team.id });
    setBusy(false);
    if (error) return toast(friendlyError(error), "error");
    toast(task ? "Cambios guardados" : "Tarea creada");
    onSaved();
    onClose();
  };

  const remove = async () => {
    if (!task) return;
    const ok = await confirm({
      title: "¿Eliminar esta tarea?",
      message: `«${task.title}»`,
      destructive: true,
    });
    if (!ok) return;
    setBusy(true);
    const { error } = await supabaseBrowser().from("tasks").delete().eq("id", task.id);
    setBusy(false);
    if (error) return toast(friendlyError(error), "error");
    toast("Tarea eliminada");
    onSaved();
    onClose();
  };

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={task ? "Editar tarea" : "Nueva tarea"}
      left={<SheetButton onClick={onClose}>Cancelar</SheetButton>}
      right={
        <SheetButton bold type="submit" form="task-form" disabled={!title.trim() || busy}>
          {busy ? <Spinner /> : task ? "Guardar" : "Agregar"}
        </SheetButton>
      }
    >
      <form id="task-form" onSubmit={save} className="space-y-5">
        <div className="card divide-y divide-line/10 overflow-hidden">
          <input
            className="w-full bg-transparent px-4 py-3.5 text-[17px] font-medium outline-none placeholder:text-muted/60"
            placeholder="Título de la tarea"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={200}
            autoFocus={!task}
            required
          />
          <textarea
            className="block min-h-[76px] w-full resize-none bg-transparent px-4 py-3 text-[16px] outline-none placeholder:text-muted/60"
            placeholder="Descripción (opcional)"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
          />
        </div>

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
          <div className="flex items-center gap-3 border-t border-line/10 px-4 py-3">
            <IconTile icon={Clock} color="#007AFF" />
            <div className="flex-1">
              <p className="text-[16px]">Hora</p>
              <p className="text-[13px] text-muted">{hasTime ? "Con hora exacta" : "Opcional"}</p>
            </div>
            {hasTime && (
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="rounded-lg bg-fill/15 px-2.5 py-1.5 text-[16px] font-medium outline-none"
                required
              />
            )}
            <Switch checked={hasTime} onChange={setHasTime} label="Agregar hora" />
          </div>
        </div>

        <div>
          <h3 className="section-title">Prioridad</h3>
          <Segmented
            value={priority}
            onChange={setPriority}
            options={PRIORITIES.map((p) => ({
              value: p.value,
              color: p.color,
              label: (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ background: p.color }} />
                  {p.label}
                </span>
              ),
            }))}
          />
        </div>

        <div>
          <h3 className="section-title">Estado</h3>
          <Segmented value={status} onChange={setStatus} options={TASK_STATUSES.map((s) => ({ value: s.value, label: s.label, color: s.color }))} />
        </div>

        <div>
          <h3 className="section-title">Responsable</h3>
          <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            {members.map((m) => (
              <button
                type="button"
                key={m.id}
                onClick={() => setAssignee(m.id)}
                className={clsx(
                  "flex shrink-0 items-center gap-2 rounded-full py-1 pl-1 pr-3.5 text-[15px] font-medium transition active:scale-95",
                  assignee === m.id ? "bg-accent text-white" : "bg-card text-ink shadow-card",
                )}
              >
                <Avatar profile={m} size={28} />
                {m.id === me.id ? "Yo" : firstName(m)}
              </button>
            ))}
          </div>
        </div>

        {task && (
          <button type="button" onClick={remove} disabled={busy} className="card flex w-full items-center justify-center gap-2 py-3.5 text-[16px] font-medium text-ios-red transition active:bg-fill/10">
            <Trash2 size={18} /> Eliminar tarea
          </button>
        )}
      </form>
    </Sheet>
  );
}
