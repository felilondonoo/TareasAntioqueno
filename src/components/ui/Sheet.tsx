"use client";
import clsx from "clsx";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Hoja modal: sube desde abajo en el celular y aparece centrada en el computador.
 * Encabezado estilo iOS: [Cancelar]  Título  [Guardar]
 */
export function Sheet({
  open,
  onClose,
  title,
  left,
  right,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  left?: React.ReactNode;
  right?: React.ReactNode;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open || !mounted) return null;

  // Se monta directamente en <body> para que ningún contenedor lo recorte
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/40 animate-fade" onClick={onClose} />
      <div
        className={clsx(
          "relative flex max-h-[94dvh] w-full flex-col overflow-hidden bg-bg shadow-float sm:max-h-[86dvh]",
          "rounded-t-[22px] animate-sheetUp sm:rounded-[22px] sm:animate-pop",
          wide ? "sm:max-w-2xl" : "sm:max-w-lg",
        )}
      >
        <div className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-fill/30 sm:hidden" />
        {(title || left || right) && (
          <div className="grid shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 pb-2 pt-2 sm:pt-4">
            <div className="justify-self-start">{left}</div>
            <h2 className="max-w-[56vw] truncate text-center text-[17px] font-semibold sm:max-w-xs">{title}</h2>
            <div className="justify-self-end">{right}</div>
          </div>
        )}
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-[calc(env(safe-area-inset-bottom)+20px)] pt-2">
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function SheetButton({
  children,
  onClick,
  bold,
  disabled,
  type = "button",
  form,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  bold?: boolean;
  disabled?: boolean;
  type?: "button" | "submit";
  form?: string;
}) {
  return (
    <button
      type={type}
      form={form}
      onClick={onClick}
      disabled={disabled}
      className={clsx(
        "rounded-lg px-1 py-1 text-[17px] text-accent transition active:opacity-50 disabled:opacity-40",
        bold && "font-semibold",
      )}
    >
      {children}
    </button>
  );
}
