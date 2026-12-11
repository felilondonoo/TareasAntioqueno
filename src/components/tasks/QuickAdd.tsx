"use client";
import { ArrowUp, Plus } from "lucide-react";
import { useState } from "react";
import { useApp } from "@/components/AppContext";
import { useToast } from "@/components/ui/feedback";
import { Spinner } from "@/components/ui/primitives";
import { friendlyError, todayStr } from "@/lib/format";
import { supabaseBrowser } from "@/lib/supabase/client";

/** Barra para crear una tarea en un segundo: escribe y presiona Enter */
export function QuickAdd({ onCreated }: { onCreated: () => void }) {
  const { me, team } = useApp();
  const toast = useToast();
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = title.trim();
    if (!value || busy) return;
    setBusy(true);
    const { error } = await supabaseBrowser().from("tasks").insert({
      title: value,
      due_date: todayStr(),
      priority: "media",
      status: "pendiente",
      assignee_id: me.id,
      team_id: team.id,
    });
    setBusy(false);
    if (error) return toast(friendlyError(error), "error");
    setTitle("");
    toast("Tarea creada para hoy");
    onCreated();
  };

  return (
    <form onSubmit={submit} className="card mb-6 flex items-center gap-2 py-1.5 pl-4 pr-1.5">
      <Plus size={20} className="shrink-0 text-accent" />
      <input
        className="min-w-0 flex-1 bg-transparent py-2 text-[16px] outline-none placeholder:text-muted/70"
        placeholder="Agregar tarea rápida para hoy…"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={200}
        enterKeyHint="done"
      />
      <button
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-white transition active:scale-90 disabled:opacity-30"
        disabled={!title.trim() || busy}
        aria-label="Agregar"
      >
        {busy ? <Spinner size={16} /> : <ArrowUp size={19} strokeWidth={2.6} />}
      </button>
    </form>
  );
}
