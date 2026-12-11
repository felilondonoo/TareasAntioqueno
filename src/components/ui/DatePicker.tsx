"use client";
import clsx from "clsx";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { MONTH_LONG, addDays, nextWeekday, parseDateStr, toDateStr, todayStr } from "@/lib/format";

const WEEK = ["L", "M", "M", "J", "V", "S", "D"];

/** Calendario mensual con accesos rápidos (Hoy, Mañana, Lunes…) */
export function DatePicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const today = todayStr();
  const [cursor, setCursor] = useState(() => (value || today).slice(0, 7));

  useEffect(() => {
    if (value) setCursor(value.slice(0, 7));
  }, [value]);

  const days = useMemo(() => {
    const first = parseDateStr(`${cursor}-01`);
    const offset = (first.getUTCDay() + 6) % 7; // semana inicia el lunes
    const start = addDays(toDateStr(first), -offset);
    return Array.from({ length: 42 }, (_, i) => addDays(start, i));
  }, [cursor]);

  const [y, m] = cursor.split("-").map(Number);
  const move = (delta: number) => {
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    setCursor(toDateStr(d).slice(0, 7));
  };

  const quick = [
    { label: "Hoy", date: today },
    { label: "Mañana", date: addDays(today, 1) },
    { label: "Viernes", date: nextWeekday(today, 5) },
    { label: "Lunes", date: nextWeekday(today, 1) },
  ];

  // si la última fila está toda en el mes siguiente, se oculta
  const visible = days[35].slice(0, 7) !== cursor ? days.slice(0, 35) : days;

  return (
    <div>
      <div className="no-scrollbar mb-3 flex gap-2 overflow-x-auto">
        {quick.map((q) => (
          <button
            key={q.label}
            type="button"
            onClick={() => onChange(q.date)}
            className={clsx(
              "shrink-0 rounded-full px-3.5 py-1.5 text-[14px] font-medium transition active:scale-95",
              value === q.date ? "bg-accent text-white" : "bg-accent/10 text-accent",
            )}
          >
            {q.label}
          </button>
        ))}
      </div>

      <div className="mb-1 flex items-center justify-between px-1">
        <span className="text-[17px] font-semibold capitalize">
          {MONTH_LONG[m - 1]} {y}
        </span>
        <div className="flex gap-1">
          <button type="button" onClick={() => move(-1)} className="rounded-full p-1.5 text-accent transition hover:bg-accent/10" aria-label="Mes anterior">
            <ChevronLeft size={22} />
          </button>
          <button type="button" onClick={() => move(1)} className="rounded-full p-1.5 text-accent transition hover:bg-accent/10" aria-label="Mes siguiente">
            <ChevronRight size={22} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 text-center text-[12px] font-semibold uppercase text-muted/80">
        {WEEK.map((d, i) => (
          <div key={i} className="py-1">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-0.5 text-center">
        {visible.map((d) => {
          const inMonth = d.slice(0, 7) === cursor;
          const selected = d === value;
          const isToday = d === today;
          return (
            <button
              key={d}
              type="button"
              onClick={() => onChange(d)}
              className="flex items-center justify-center py-0.5"
              aria-label={d}
              aria-pressed={selected}
            >
              <span
                className={clsx(
                  "flex h-10 w-10 items-center justify-center rounded-full text-[17px] transition",
                  selected && "bg-accent font-semibold text-white",
                  !selected && isToday && "font-semibold text-accent",
                  !selected && !isToday && (inMonth ? "text-ink hover:bg-fill/15" : "text-muted/40 hover:bg-fill/10"),
                )}
              >
                {parseDateStr(d).getUTCDate()}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
