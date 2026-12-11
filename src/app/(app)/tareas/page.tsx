"use client";
import { ListTodo, PartyPopper, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useApp } from "@/components/AppContext";
import { PageHeader } from "@/components/PageHeader";
import { QuickAdd } from "@/components/tasks/QuickAdd";
import { TaskForm } from "@/components/tasks/TaskForm";
import { TaskTable, groupByDate } from "@/components/tasks/TaskTable";
import { useTaskActions } from "@/components/tasks/useTaskActions";
import { EmptyState, Segmented, Spinner } from "@/components/ui/primitives";
import { todayStr } from "@/lib/format";
import { useTeamTasks } from "@/lib/hooks";
import type { Task } from "@/lib/types";

type Filter = "abiertas" | "hechas" | "todas";

export default function MyTasksPage() {
  const { me, team } = useApp();
  const { data, setData, loading, reload } = useTeamTasks(team.id);
  const { setStatus } = useTaskActions(setData, reload);
  const [filter, setFilter] = useState<Filter>("abiertas");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);

  const mine = useMemo(() => (data ?? []).filter((t) => t.assignee_id === me.id), [data, me.id]);
  const today = todayStr();
  const open = mine.filter((t) => t.status !== "hecha");
  const overdue = open.filter((t) => t.due_date < today).length;
  const forToday = open.filter((t) => t.due_date === today).length;

  const visible = mine.filter((t) =>
    filter === "abiertas" ? t.status !== "hecha" : filter === "hechas" ? t.status === "hecha" : true,
  );
  const sections = groupByDate(visible);

  const newTask = () => {
    setEditing(null);
    setFormOpen(true);
  };

  return (
    <>
      <PageHeader
        title="Mis tareas"
        subtitle={
          <span>
            {open.length} {open.length === 1 ? "pendiente" : "pendientes"}
            {forToday > 0 && <> · <span className="font-medium text-accent">{forToday} para hoy</span></>}
            {overdue > 0 && <> · <span className="font-medium text-ios-red">{overdue} {overdue === 1 ? "vencida" : "vencidas"}</span></>}
          </span>
        }
        actions={
          <button className="btn-primary h-11 w-11 rounded-full p-0 sm:w-auto sm:px-5" onClick={newTask} aria-label="Nueva">
            <Plus size={22} strokeWidth={2.6} /> <span className="hidden sm:inline">Nueva</span>
          </button>
        }
      />
      <div className="mx-auto max-w-6xl px-4 md:px-8">
        <QuickAdd onCreated={reload} />
        <Segmented
          className="mb-6 max-w-sm"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "abiertas", label: "Por hacer" },
            { value: "hechas", label: "Hechas" },
            { value: "todas", label: "Todas" },
          ]}
        />

        {loading && !data ? (
          <div className="flex justify-center py-20 text-muted">
            <Spinner size={28} />
          </div>
        ) : sections.length === 0 ? (
          filter === "abiertas" && mine.length > 0 ? (
            <EmptyState icon={PartyPopper} color="#34C759" title="¡Todo al día!" text="No tienes tareas pendientes. Buen trabajo." />
          ) : (
            <EmptyState
              icon={ListTodo}
              color="#007AFF"
              title="Sin tareas aquí"
              text="Crea tu primera tarea con el botón Nueva o escribiéndola arriba."
              action={
                <button className="btn-primary" onClick={newTask}>
                  <Plus size={18} /> Nueva tarea
                </button>
              }
            />
          )
        ) : (
          <TaskTable
            sections={sections}
            onEdit={(t) => {
              setEditing(t);
              setFormOpen(true);
            }}
            onStatus={setStatus}
          />
        )}
      </div>

      <TaskForm open={formOpen} task={editing} onClose={() => setFormOpen(false)} onSaved={reload} />
    </>
  );
}
