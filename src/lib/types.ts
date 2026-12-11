export type Role = "admin" | "member";
export type UserStatus = "pending" | "approved" | "disabled";
export type Priority = "alta" | "media" | "baja";
export type TaskStatus = "pendiente" | "en_progreso" | "hecha";
export type PostStatus = "programado" | "publicado";
export type SyncStatus = "pendiente" | "sincronizado" | "sin_conexion" | "error";

export interface Team {
  id: string;
  name: string;
  created_at: string;
}

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: Role;
  status: UserStatus;
  team_id: string | null;
  google_connected: boolean;
  google_email: string | null;
  created_at: string;
}

export interface Task {
  id: string;
  team_id: string;
  title: string;
  description: string | null;
  due_date: string; // YYYY-MM-DD
  due_time: string | null; // HH:MM:SS
  priority: Priority;
  status: TaskStatus;
  assignee_id: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

export interface ContentOption {
  id: string;
  team_id: string;
  kind: "categoria" | "red";
  name: string;
  emoji: string;
  color: string;
  sort: number;
}

export interface ContentPost {
  id: string;
  team_id: string;
  title: string;
  notes: string | null;
  category_id: string | null;
  network_id: string | null;
  scheduled_at: string;
  reminder_minutes: number;
  status: PostStatus;
  assignee_id: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
  google_event_id: string | null;
  google_owner_id: string | null;
  sync_status: SyncStatus;
  sync_error: string | null;
}

export interface Notification {
  id: number;
  user_id: string;
  actor_id: string | null;
  entity_type: "tarea" | "contenido";
  entity_id: string | null;
  summary: string;
  read_at: string | null;
  created_at: string;
}

export interface ActivityEntry {
  id: number;
  team_id: string;
  actor_id: string | null;
  entity_type: "tarea" | "contenido";
  entity_id: string | null;
  action: "create" | "update" | "delete";
  summary: string;
  created_at: string;
}

export const PRIORITIES: { value: Priority; label: string; color: string }[] = [
  { value: "baja", label: "Baja", color: "#34C759" },
  { value: "media", label: "Media", color: "#FF9500" },
  { value: "alta", label: "Alta", color: "#FF3B30" },
];

export const TASK_STATUSES: { value: TaskStatus; label: string; color: string }[] = [
  { value: "pendiente", label: "Pendiente", color: "#8E8E93" },
  { value: "en_progreso", label: "En progreso", color: "#007AFF" },
  { value: "hecha", label: "Hecha", color: "#34C759" },
];

export const REMINDER_OPTIONS: { value: number; label: string }[] = [
  { value: 0, label: "Solo a la hora" },
  { value: 5, label: "5 min antes" },
  { value: 10, label: "10 min antes" },
  { value: 15, label: "15 min antes" },
  { value: 30, label: "30 min antes" },
  { value: 60, label: "1 hora antes" },
  { value: 120, label: "2 horas antes" },
  { value: 1440, label: "1 día antes" },
];

export const priorityMeta = (p: Priority) => PRIORITIES.find((x) => x.value === p)!;
export const statusMeta = (s: TaskStatus) => TASK_STATUSES.find((x) => x.value === s)!;
