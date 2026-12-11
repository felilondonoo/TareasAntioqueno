"use client";
import clsx from "clsx";
import { Loader2, type LucideIcon } from "lucide-react";
import { colorFor, initials, nameOf } from "@/lib/format";

/** Ícono en cuadrito de color, estilo Ajustes de iPhone */
export function IconTile({
  icon: Icon,
  color,
  size = 30,
  className,
}: {
  icon: LucideIcon;
  color: string;
  size?: number;
  className?: string;
}) {
  return (
    <span
      className={clsx("inline-flex shrink-0 items-center justify-center text-white shadow-sm", className)}
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.27,
        background: `linear-gradient(180deg, ${color}E6, ${color})`,
      }}
    >
      <Icon size={size * 0.58} strokeWidth={2.4} />
    </span>
  );
}

export function Avatar({
  profile,
  size = 28,
  className,
}: {
  profile: { id: string; full_name: string; email: string } | null | undefined;
  size?: number;
  className?: string;
}) {
  const name = nameOf(profile);
  const color = profile ? colorFor(profile.id) : "#C7C7CC";
  return (
    <span
      title={name}
      className={clsx("inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold text-white", className)}
      style={{ width: size, height: size, fontSize: size * 0.38, background: color }}
    >
      {profile ? initials(name) : "?"}
    </span>
  );
}

export function Spinner({ size = 18, className }: { size?: number; className?: string }) {
  return <Loader2 size={size} className={clsx("animate-spin", className)} />;
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
  size = "md",
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: React.ReactNode; color?: string }[];
  className?: string;
  size?: "sm" | "md";
}) {
  return (
    <div className={clsx("flex rounded-[10px] bg-fill/15 p-0.5", className)} role="tablist">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={clsx(
              "flex-1 whitespace-nowrap rounded-[8px] font-medium transition",
              size === "sm" ? "px-2.5 py-1 text-[13px]" : "px-3 py-1.5 text-[14px]",
              active ? "bg-card text-ink shadow-[0_1px_4px_rgba(0,0,0,0.12)]" : "text-ink/70 hover:text-ink",
            )}
            style={active && o.color ? { color: o.color } : undefined}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={clsx(
        "relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-200",
        checked ? "bg-ios-green" : "bg-fill/25",
      )}
    >
      <span
        className={clsx(
          "absolute left-0 top-[2px] h-[27px] w-[27px] rounded-full bg-white shadow-[0_3px_8px_rgba(0,0,0,0.15)] transition-transform duration-200",
          checked ? "translate-x-[22px]" : "translate-x-[2px]",
        )}
      />
    </button>
  );
}

/** Grupo de filas estilo lista agrupada de iOS */
export function Group({ title, children, footer, className }: { title?: string; children: React.ReactNode; footer?: React.ReactNode; className?: string }) {
  return (
    <section className={clsx("mb-6", className)}>
      {title && <h3 className="section-title">{title}</h3>}
      <div className="card divide-y divide-line/10 overflow-hidden">{children}</div>
      {footer && <p className="px-1 pt-1.5 text-[13px] text-muted">{footer}</p>}
    </section>
  );
}

export function Row({
  icon,
  label,
  children,
  onClick,
  className,
}: {
  icon?: React.ReactNode;
  label?: React.ReactNode;
  children?: React.ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  const Comp = onClick ? "button" : "div";
  return (
    <Comp
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={clsx(
        "flex min-h-[48px] w-full items-center gap-3 px-4 py-2.5 text-left",
        onClick && "transition active:bg-fill/10 hover:bg-fill/5",
        className,
      )}
    >
      {icon}
      {label !== undefined && <span className="flex-1 text-[16px]">{label}</span>}
      {children}
    </Comp>
  );
}

export function EmptyState({
  icon: Icon,
  color,
  title,
  text,
  action,
}: {
  icon: LucideIcon;
  color: string;
  title: string;
  text?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center animate-fade">
      <IconTile icon={Icon} color={color} size={56} />
      <h3 className="mt-4 text-[19px] font-semibold">{title}</h3>
      {text && <p className="mt-1 max-w-xs text-[15px] text-muted">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Pill({ color, children, className }: { color: string; children: React.ReactNode; className?: string }) {
  return (
    <span
      className={clsx("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[12px] font-semibold", className)}
      style={{ color, background: `${color}1F` }}
    >
      {children}
    </span>
  );
}
