"use client";
import clsx from "clsx";
import { AlarmClock, CalendarClock, CheckCircle2, Inbox, Plus, Search, Users, X, type LucideIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { useApp } from "@/components/AppContext";
import { PageHeader } from "@/components/PageHeader";
import { TaskBoard } from "@/components/tasks/TaskBoard";
import { TaskForm } from "@/components/tasks/TaskForm";
import { TaskTable, groupByDate, sortTasks, type TaskSection } from "@/components/tasks/TaskTable";
import { useTaskActions } from "@/components/tasks/useTaskActions";
import { Avatar, EmptyState, IconTile, Segmented, Spinner } from "@/components/ui/primitives";
import { addDays, firstName, nameOf, todayStr } from "@/lib/format";
import { useTeamTasks } from "@/lib/hooks";
import type { Task } from "@/lib/types";

type Smart = "abiertas" | "hoy" | "vencidas" | "hechas";
type View = "persona" | "estado" | "fecha";

export default function TeamPage() {
  const { team, members, me } = useApp();
  const { data, setData, loading, reload } = useTeamTasks(team.id);
  const { setStatus } = useTaskActions(setData, reload);
  const [smart, setSmart] = useState<Smart>("abiertas");
  const [view, setView] = useState<View>("persona");
  const [person, setPerson] = useState<string | "all">("all");
  const [query, setQuery] = useState("");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);

  const all = data ?? [];
  const today = todayStr();
  const weekAgo = addDays(today, -7);

  const counts = useMemo(() => {
    const open = all.filter((t) => t.status !== "hecha");
    return {
      abiertas: open.length,
      hoy: open.filter((t) => t.due_date === today).length,
      vencidas: open.filter((t) => t.due_date < today).length,
      hechas: all.filter((t) => t.status === "hecha" && (t.completed_at ?? "").slice(0, 10) >= weekAgo).length,
    };
  }, [all, today, weekAgo]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return all.filter((t) => {
      if (smart === "abiertas" && t.status === "hecha") return false;
      if (smart === "hoy" && (t.status === "hecha" || t.due_date !== today)) return false;
      if (smart === "vencidas" && (t.status === "hecha" || t.due_date >= today)) return false;
      if (smart === "hechas" && t.status !== "hecha") return false;
      if (person !== "all" && (t.assignee_id ?? "none") !== person) return false;
      if (q && !`${t.title} ${t.description ?? ""}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [all, smart, person, query, today]);

  const sections: TaskSection[] = useMemo(() => {
    if (view === "fecha") return groupByDate(filtered);
    // por persona
    const groups: TaskSection[] = members.map((m) => ({
      key: m.id,
      title: m.id === me.id ? `${nameOf(m)} (yo)` : nameOf(m),
      icon: <Avatar profile={m} size={28} />,
      tasks: sortTasks(filtered.filter((t) => t.assignee_id === m.id)),
    }));
    const memberIds = new Set(members.map((m) => m.id));
    const orphan = filtered.filter((t) => !t.assignee_id || !memberIds.has(t.assignee_id));
    if (orphan.length) groups.push({ key: "none", title: "Sin asignar", icon: <Avatar profile={null} size={28} />, tasks: sortTasks(orphan) });
    return groups.filter((g) => g.tasks.length > 0);
  }, [view, filtered, members, me.id]);

  const smartCards: { key: Smart; label: string; icon: LucideIcon; color: string }[] = [
    { key: "abiertas", label: "Abiertas", icon: Inbox, color: "#007AFF" },
    { key: "hoy", label: "Para hoy", icon: CalendarClock, color: "#FF9500" },
    { key: "vencidas", label: "Vencidas", icon: AlarmClock, color: "#FF3B30" },
    { key: "hechas", label: "Hechas (7 días)", icon: CheckCircle2, color: "#34C759" },
  ];

  const edit = (t: Task | null) => {
    setEditing(t);
    setFormOpen(true);
  };

  return (
    <>
      <PageHeader
        title="Equipo"
        subtitle={`${members.length} ${members.length === 1 ? "persona" : "personas"} · ${counts.abiertas} tareas abiertas`}
        actions={
          <button className="btn-primary h-11 w-11 rounded-full p-0 sm:w-auto sm:px-5" onClick={() => edit(null)} aria-label="Nueva">
            <Plus size={22} strokeWidth={2.6} /> <span className="hidden sm:inline">Nueva</span>
          </button>
        }
      />
      <div className="mx-auto max-w-6xl px-4 md:px-8">
        {/* Tarjetas inteligentes, estilo Recordatorios */}
        <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
          {smartCards.map((c) => (
            <button
              key={c.key}
              onClick={() => setSmart(c.key)}
              className={clsx(
                "card flex flex-col items-start gap-2 p-3.5 text-left transition active:scale-[0.98]",
                smart === c.key && "ring-2",
              )}
              style={smart === c.key ? ({ "--tw-ring-color": c.color } as React.CSSProperties) : undefined}
            >
              <div className="flex w-full items-center justify-between">
                <IconTile icon={c.icon} color={c.color} size={34} />
                <span className="text-[28px] font-bold leading-none">{counts[c.key]}</span>
              </div>
              <span className="text-[15px] font-semibold text-muted">{c.label}</span>
            </button>
          ))}
        </div>

        {/* Personas */}
        <div className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4">
          <button
            onClick={() => setPerson("all")}
            className={clsx(
              "flex shrink-0 items-center gap-2 rounded-full py-1 pl-1 pr-3.5 text-[15px] font-medium transition",
              person === "all" ? "bg-ink text-bg" : "bg-card shadow-card",
            )}
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-ios-orange text-white">
              <Users size={15} />
            </span>
            Todos
          </button>
          {members.map((m) => (
            <button
              key={m.id}
              onClick={() => setPerson(m.id)}
              className={clsx(
                "flex shrink-0 items-center gap-2 rounded-full py-1 pl-1 pr-3.5 text-[15px] font-medium transition",
                person === m.id ? "bg-ink text-bg" : "bg-card shadow-card",
              )}
            >
              <Avatar profile={m} size={28} />
              {m.id === me.id ? "Yo" : firstName(m)}
            </button>
          ))}
        </div>

        <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input className="input py-2.5 pl-10 pr-9" placeholder="Buscar tareas" value={query} onChange={(e) => setQuery(e.target.value)} />
            {query && (
              <button onClick={() => setQuery("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full bg-fill/30 p-0.5 text-white" aria-label="Limpiar">
                <X size={14} strokeWidth={3} />
              </button>
            )}
          </div>
          <Segmented
            className="md:w-[340px]"
            value={view}
            onChange={setView}
            options={[
              { value: "persona", label: "Por persona" },
              { value: "estado", label: "Por estado" },
              { value: "fecha", label: "Por fecha" },
            ]}
          />
        </div>

        {loading && !data ? (
          <div className="flex justify-center py-20 text-muted">
            <Spinner size={28} />
          </div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={CheckCircle2} color="#34C759" title="Nada por aquí" text="No hay tareas que coincidan con los filtros." />
        ) : view === "estado" ? (
          <TaskBoard tasks={filtered} onEdit={edit} onStatus={setStatus} />
        ) : (
          <TaskTable sections={sections} showAssignee={view === "fecha"} onEdit={edit} onStatus={setStatus} />
        )}
      </div>

      <TaskForm open={formOpen} task={editing} onClose={() => setFormOpen(false)} onSaved={reload} />
    </>
  );
}
