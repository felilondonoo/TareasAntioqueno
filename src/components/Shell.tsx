"use client";
import clsx from "clsx";
import { ListTodo, Megaphone, ShieldCheck, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useApp } from "@/components/AppContext";
import { Avatar, IconTile } from "@/components/ui/primitives";
import { APP_NAME } from "@/lib/env";
import { nameOf } from "@/lib/format";
import { supabaseBrowser } from "@/lib/supabase/client";

interface NavItem {
  href: string;
  label: string;
  short: string;
  icon: LucideIcon;
  color: string;
  adminOnly?: boolean;
}

export const NAV: NavItem[] = [
  { href: "/tareas", label: "Mis tareas", short: "Mis tareas", icon: ListTodo, color: "#007AFF" },
  { href: "/equipo", label: "Tareas del equipo", short: "Equipo", icon: Users, color: "#FF9500" },
  { href: "/contenido", label: "Contenido", short: "Contenido", icon: Megaphone, color: "#FF2D55" },
  { href: "/admin", label: "Administración", short: "Admin", icon: ShieldCheck, color: "#5856D6", adminOnly: true },
];

function usePendingCount(enabled: boolean) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    const load = async () => {
      const { count } = await supabaseBrowser()
        .from("profiles")
        .select("id", { count: "exact", head: true })
        .eq("status", "pending");
      setCount(count ?? 0);
    };
    load();
    const t = setInterval(load, 60_000);
    return () => clearInterval(t);
  }, [enabled]);
  return count;
}

export function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { me, team } = useApp();
  const isAdmin = me.role === "admin";
  const pending = usePendingCount(isAdmin);
  const items = NAV.filter((i) => !i.adminOnly || isAdmin);

  return (
    <div className="min-h-screen md:flex">
      {/* Barra lateral (computador) */}
      <aside className="sticky top-0 hidden h-screen w-[250px] shrink-0 flex-col border-r border-line/10 bg-card/60 px-3 py-5 backdrop-blur-xl md:flex">
        <div className="mb-6 flex items-center gap-2.5 px-2">
          <img src="/icon-192.png" alt="" className="h-9 w-9 rounded-[10px]" />
          <div className="min-w-0">
            <p className="truncate text-[15px] font-bold leading-tight">{APP_NAME}</p>
            <p className="truncate text-[12px] text-muted">{team.name}</p>
          </div>
        </div>
        <nav className="flex flex-col gap-1">
          {items.map((item) => {
            const active = pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={clsx(
                  "flex items-center gap-3 rounded-xl px-2.5 py-2 text-[15px] font-medium transition",
                  active ? "bg-accent/10 text-ink" : "text-ink/80 hover:bg-fill/10",
                )}
              >
                <IconTile icon={item.icon} color={item.color} size={28} />
                <span className="flex-1">{item.label}</span>
                {item.adminOnly && pending > 0 && (
                  <span className="rounded-full bg-ios-red px-1.5 text-[12px] font-bold text-white">{pending}</span>
                )}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto flex items-center gap-2.5 rounded-xl px-2 py-2">
          <Avatar profile={me} size={34} />
          <div className="min-w-0">
            <p className="truncate text-[14px] font-semibold">{nameOf(me)}</p>
            <p className="truncate text-[12px] text-muted">{me.email}</p>
          </div>
        </div>
      </aside>

      <main className="min-w-0 flex-1 pb-[calc(env(safe-area-inset-bottom)+84px)] md:pb-10">{children}</main>

      {/* Barra inferior (celular) */}
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line/15 bg-card/80 pb-safe backdrop-blur-xl md:hidden">
        <div className="flex">
          {items.map((item) => {
            const active = pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className="relative flex flex-1 flex-col items-center gap-0.5 pb-1.5 pt-2 transition active:scale-95"
              >
                <span
                  className={clsx(
                    "flex h-8 w-12 items-center justify-center rounded-full transition",
                    active ? "text-white" : "text-muted",
                  )}
                  style={active ? { background: item.color } : undefined}
                >
                  <Icon size={21} strokeWidth={2.3} />
                </span>
                <span className={clsx("text-[11px] font-medium", active ? "text-ink" : "text-muted")}>{item.short}</span>
                {item.adminOnly && pending > 0 && (
                  <span className="absolute right-[calc(50%-24px)] top-1 min-w-[18px] rounded-full bg-ios-red px-1 text-center text-[11px] font-bold text-white">
                    {pending}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
