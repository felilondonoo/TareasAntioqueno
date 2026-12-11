"use client";
import { useToast } from "@/components/ui/feedback";
import { friendlyError } from "@/lib/format";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Task, TaskStatus } from "@/lib/types";

/** Cambio rápido de estado con actualización optimista */
export function useTaskActions(
  setData: React.Dispatch<React.SetStateAction<Task[] | null>>,
  reload: () => Promise<void>,
) {
  const toast = useToast();

  const setStatus = async (task: Task, status: TaskStatus) => {
    if (task.status === status) return;
    const now = new Date().toISOString();
    setData((xs) =>
      (xs ?? []).map((t) => (t.id === task.id ? { ...t, status, completed_at: status === "hecha" ? now : null } : t)),
    );
    const { error } = await supabaseBrowser().from("tasks").update({ status }).eq("id", task.id);
    if (error) {
      toast(friendlyError(error), "error");
    } else if (status === "hecha") {
      toast("¡Tarea completada! 🎉");
    }
    reload();
  };

  return { setStatus };
}
