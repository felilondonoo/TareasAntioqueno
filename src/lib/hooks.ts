"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { ContentOption, ContentPost, Task } from "@/lib/types";

/** Ejecuta `fn` al cargar, al volver a la pestaña y cada `every` ms. */
export function useLiveQuery<T>(fn: () => Promise<T>, deps: unknown[], every = 45_000) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  const reload = useCallback(async () => {
    try {
      const result = await fnRef.current();
      setData(result);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    reload();
    const onVisible = () => document.visibilityState === "visible" && reload();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    const t = setInterval(() => document.visibilityState === "visible" && reload(), every);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
      clearInterval(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return { data, setData, error, loading, reload };
}

/** Tareas del equipo: abiertas + hechas en los últimos 90 días */
export function useTeamTasks(teamId: string) {
  return useLiveQuery<Task[]>(async () => {
    const since = new Date(Date.now() - 90 * 86400000).toISOString();
    const { data, error } = await supabaseBrowser()
      .from("tasks")
      .select("*")
      .eq("team_id", teamId)
      .or(`status.neq.hecha,completed_at.gte."${since}"`)
      .order("due_date", { ascending: true })
      .order("due_time", { ascending: true, nullsFirst: false })
      .limit(2000);
    if (error) throw error;
    return (data ?? []) as Task[];
  }, [teamId]);
}

/** Contenido del equipo: desde hace 60 días en adelante */
export function useTeamPosts(teamId: string) {
  return useLiveQuery<ContentPost[]>(async () => {
    const since = new Date(Date.now() - 60 * 86400000).toISOString();
    const { data, error } = await supabaseBrowser()
      .from("content_posts")
      .select("*")
      .eq("team_id", teamId)
      .gte("scheduled_at", since)
      .order("scheduled_at", { ascending: true })
      .limit(2000);
    if (error) throw error;
    return (data ?? []) as ContentPost[];
  }, [teamId]);
}

export function useContentOptions(teamId: string) {
  return useLiveQuery<ContentOption[]>(async () => {
    const { data, error } = await supabaseBrowser()
      .from("content_options")
      .select("*")
      .eq("team_id", teamId)
      .order("sort", { ascending: true })
      .order("name", { ascending: true });
    if (error) throw error;
    return (data ?? []) as ContentOption[];
  }, [teamId], 120_000);
}

/** Llama a las rutas /api con JSON y devuelve el resultado o lanza el error en español */
export async function api<T = unknown>(url: string, method: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || `Error ${res.status}`);
  return data as T;
}
