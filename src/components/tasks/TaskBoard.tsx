"use client";
import clsx from "clsx";
import { Clock, Flag } from "lucide-react";
import { useApp } from "@/components/AppContext";
import { Avatar, Pill } from "@/components/ui/primitives";
import { firstName, friendlyDate, friendlyTime, todayStr } from "@/lib/format";
import { TASK_STATUSES, priorityMeta, type Task, type TaskStatus } from "@/lib/types";
import { sortTasks } from "./TaskTable";

/** Tablero por estado (columnas Pendiente · En progreso · Hecha) */
export function TaskBoard({
  tasks,
  onEdit,
  onStatus,
}: {
  tasks: Task[];
  onEdit: (t: Task) => void;
  onStatus: (t: Task, s: TaskStatus) => void;
}) {
  const { memberById, me } = useApp();
  const today = todayStr();

  return (
    <div className="grid gap-4 md:grid-cols-3">
      {TASK_STATUSES.map((col) => {
        const items = sortTasks(tasks.filter((t) => t.status === col.value));
        return (
          <section key={col.value} className="flex min-w-0 flex-col rounded-2xl bg-fill/10 p-2.5">
            <div className="mb-2 flex items-center gap-2 px-1.5 pt-1">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: col.color }} />
              <h3 className="text-[16px] font-bold">{col.label}</h3>
              <span className="text-[14px] font-medium text-muted">{items.length}</span>
            </div>
            <div className="space-y-2">
              {items.length === 0 && <p className="px-2 py-6 text-center text-[14px] text-muted">Sin tareas</p>}
              {items.map((t) => {
                const pr = priorityMeta(t.priority);
                const assignee = memberById(t.assignee_id);
                const overdue = t.status !== "hecha" && t.due_date < today;
                return (
                  <div
                    key={t.id}
                    onClick={() => onEdit(t)}
                    className="card cursor-pointer p-3 transition hover:shadow-float active:scale-[0.99]"
                  >
                    <div className="flex items-start gap-2">
                      <p className={clsx("flex-1 text-[15px] font-medium leading-snug", t.status === "hecha" && "text-muted line-through")}>
                        {t.title}
                      </p>
                      <Avatar profile={assignee} size={24} />
                    </div>
                    {t.description && <p className="mt-1 line-clamp-2 text-[13px] text-muted">{t.description}</p>}
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[12px]">
                      <span className={clsx("inline-flex items-center gap-1 font-medium", overdue ? "text-ios-red" : t.due_date === today ? "text-accent" : "text-muted")}>
                        {friendlyDate(t.due_date)}
                        {t.due_time && (
                          <>
                            <Clock size={11} /> {friendlyTime(t.due_time)}
                          </>
                        )}
                      </span>
                      <Pill color={pr.color}>
                        <Flag size={10} fill="currentColor" /> {pr.label}
                      </Pill>
                      <span className="ml-auto text-muted">{assignee ? (assignee.id === me.id ? "Yo" : firstName(assignee)) : "Sin asignar"}</span>
                    </div>
                    <div className="mt-2.5 flex gap-1" onClick={(e) => e.stopPropagation()}>
                      {TASK_STATUSES.filter((s) => s.value !== t.status).map((s) => (
                        <button
                          key={s.value}
                          onClick={() => onStatus(t, s.value)}
                          className="flex-1 rounded-lg py-1.5 text-[12px] font-semibold transition active:scale-95"
                          style={{ color: s.color, background: `${s.color}1A` }}
                        >
                          → {s.label}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
