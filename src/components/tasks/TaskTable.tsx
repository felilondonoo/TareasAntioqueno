"use client";
import clsx from "clsx";
import { Check, ChevronRight, Clock, Flag } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { Avatar, Pill } from "@/components/ui/primitives";
import { addDays, firstName, friendlyDate, friendlyTime, todayStr } from "@/lib/format";
import { TASK_STATUSES, priorityMeta, statusMeta, type Task, type TaskStatus } from "@/lib/types";

const PRIORITY_ORDER = { alta: 0, media: 1, baja: 2 } as const;

export function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort(
    (a, b) =>
      a.due_date.localeCompare(b.due_date) ||
      (a.due_time ?? "99").localeCompare(b.due_time ?? "99") ||
      PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] ||
      a.created_at.localeCompare(b.created_at),
  );
}

export interface TaskSection {
  key: string;
  title: string;
  color?: string;
  icon?: React.ReactNode;
  tasks: Task[];
}

/** Agrupa: Vencidas · Hoy · Mañana · Esta semana · Más adelante · Hechas */
export function groupByDate(tasks: Task[]): TaskSection[] {
  const today = todayStr();
  const tomorrow = addDays(today, 1);
  const week = addDays(today, 7);
  const sections: TaskSection[] = [
    { key: "overdue", title: "Vencidas", color: "#FF3B30", tasks: [] },
    { key: "today", title: "Hoy", color: "#007AFF", tasks: [] },
    { key: "tomorrow", title: "Mañana", tasks: [] },
    { key: "week", title: "Próximos 7 días", tasks: [] },
    { key: "later", title: "Más adelante", tasks: [] },
    { key: "done", title: "Hechas", color: "#34C759", tasks: [] },
  ];
  const by = Object.fromEntries(sections.map((s) => [s.key, s]));
  for (const t of sortTasks(tasks)) {
    if (t.status === "hecha") by.done.tasks.push(t);
    else if (t.due_date < today) by.overdue.tasks.push(t);
    else if (t.due_date === today) by.today.tasks.push(t);
    else if (t.due_date === tomorrow) by.tomorrow.tasks.push(t);
    else if (t.due_date <= week) by.week.tasks.push(t);
    else by.later.tasks.push(t);
  }
  by.done.tasks.reverse(); // las hechas más recientes primero
  return sections.filter((s) => s.tasks.length > 0);
}

export function TaskTable({
  sections,
  showAssignee,
  onEdit,
  onStatus,
}: {
  sections: TaskSection[];
  showAssignee?: boolean;
  onEdit: (t: Task) => void;
  onStatus: (t: Task, s: TaskStatus) => void;
}) {
  return (
    <div className="space-y-6">
      {sections.map((section) => (
        <section key={section.key}>
          <div className="mb-1.5 flex items-center gap-2 px-1">
            {section.icon}
            <h3 className="text-[20px] font-bold" style={section.color ? { color: section.color } : undefined}>
              {section.title}
            </h3>
            <span className="text-[15px] font-medium text-muted">{section.tasks.length}</span>
          </div>
          <div className="card overflow-hidden">
            {/* Encabezado de tabla (computador) */}
            <div
              className={clsx(
                "hidden border-b border-line/10 px-4 py-2 text-[12px] font-semibold uppercase tracking-wide text-muted md:grid md:items-center md:gap-3",
                showAssignee ? "md:grid-cols-[28px_minmax(0,1fr)_130px_96px_140px_150px_20px]" : "md:grid-cols-[28px_minmax(0,1fr)_130px_96px_140px_20px]",
              )}
            >
              <span />
              <span>Tarea</span>
              <span>Fecha</span>
              <span>Prioridad</span>
              <span>Estado</span>
              {showAssignee && <span>Responsable</span>}
              <span />
            </div>
            <div className="divide-y divide-line/10">
              {section.tasks.map((t) => (
                <TaskRow key={t.id} task={t} showAssignee={showAssignee} onEdit={onEdit} onStatus={onStatus} />
              ))}
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}

function TaskRow({
  task,
  showAssignee,
  onEdit,
  onStatus,
}: {
  task: Task;
  showAssignee?: boolean;
  onEdit: (t: Task) => void;
  onStatus: (t: Task, s: TaskStatus) => void;
}) {
  const { memberById, me } = useApp();
  const done = task.status === "hecha";
  const today = todayStr();
  const overdue = !done && task.due_date < today;
  const isToday = task.due_date === today;
  const pr = priorityMeta(task.priority);
  const st = statusMeta(task.status);
  const assignee = memberById(task.assignee_id);
  const dateColor = overdue ? "text-ios-red" : isToday && !done ? "text-accent" : "text-muted";

  return (
    <div
      className={clsx(
        "group flex cursor-pointer items-start gap-3 px-4 py-3 transition hover:bg-fill/5 active:bg-fill/10 md:grid md:items-center",
        showAssignee ? "md:grid-cols-[28px_minmax(0,1fr)_130px_96px_140px_150px_20px]" : "md:grid-cols-[28px_minmax(0,1fr)_130px_96px_140px_20px]",
      )}
      onClick={() => onEdit(task)}
    >
      {/* Círculo para marcar como hecha */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onStatus(task, done ? "pendiente" : "hecha");
        }}
        className={clsx(
          "mt-0.5 flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full border-2 transition active:scale-90 md:mt-0",
          done ? "border-ios-green bg-ios-green text-white" : "hover:bg-fill/10",
        )}
        style={done ? undefined : { borderColor: pr.color }}
        aria-label={done ? "Marcar como pendiente" : "Marcar como hecha"}
      >
        {done && <Check size={16} strokeWidth={3.2} />}
      </button>

      {/* Título + descripción (+ metadatos en celular) */}
      <div className="min-w-0 flex-1">
        <p className={clsx("text-[16px] leading-snug", done && "text-muted line-through")}>{task.title}</p>
        {task.description && <p className="mt-0.5 line-clamp-1 text-[14px] text-muted">{task.description}</p>}
        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] md:hidden">
          <span className={clsx("font-medium", dateColor)}>
            {friendlyDate(task.due_date)}
            {task.due_time && ` · ${friendlyTime(task.due_time)}`}
          </span>
          {!done && task.priority !== "media" && (
            <span className="inline-flex items-center gap-0.5 font-medium" style={{ color: pr.color }}>
              <Flag size={12} fill="currentColor" /> {pr.label}
            </span>
          )}
          {task.status === "en_progreso" && <Pill color={st.color}>{st.label}</Pill>}
          {showAssignee && (
            <span className="inline-flex items-center gap-1 text-muted">
              <Avatar profile={assignee} size={16} />
              {assignee ? (assignee.id === me.id ? "Yo" : firstName(assignee)) : "Sin asignar"}
            </span>
          )}
        </div>
      </div>

      {/* Columnas de tabla (computador) */}
      <span className={clsx("hidden text-[14px] font-medium md:block", dateColor)}>
        {friendlyDate(task.due_date)}
        {task.due_time && (
          <span className="flex items-center gap-1 text-[13px] font-normal text-muted">
            <Clock size={12} /> {friendlyTime(task.due_time)}
          </span>
        )}
      </span>
      <span className="hidden md:block">
        <Pill color={pr.color}>
          <Flag size={11} fill="currentColor" /> {pr.label}
        </Pill>
      </span>
      <span className="hidden md:block" onClick={(e) => e.stopPropagation()}>
        <select
          value={task.status}
          onChange={(e) => onStatus(task, e.target.value as TaskStatus)}
          className="cursor-pointer appearance-none rounded-full border-0 py-1 pl-3 pr-3 text-[13px] font-semibold outline-none"
          style={{ color: st.color, background: `${st.color}1F` }}
          aria-label="Cambiar estado"
        >
          {TASK_STATUSES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
      </span>
      {showAssignee && (
        <span className="hidden min-w-0 items-center gap-2 text-[14px] md:flex">
          <Avatar profile={assignee} size={24} />
          <span className="truncate">{assignee ? (assignee.id === me.id ? "Yo" : firstName(assignee)) : "Sin asignar"}</span>
        </span>
      )}
      <ChevronRight size={18} className="hidden text-muted/60 md:block" />
    </div>
  );
}
