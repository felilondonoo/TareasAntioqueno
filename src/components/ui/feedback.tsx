"use client";
import clsx from "clsx";
import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { createContext, useCallback, useContext, useRef, useState } from "react";

/* ------------------------------------------------------------------ */
/*  Confirmación doble (para crear y borrar sin errores)               */
/* ------------------------------------------------------------------ */

export interface ConfirmOptions {
  title: string;
  message?: string;
  confirmLabel?: string;
  destructive?: boolean;
  /** Segunda confirmación (por defecto: sí) */
  double?: boolean;
  secondTitle?: string;
  secondMessage?: string;
  secondConfirmLabel?: string;
}

type ConfirmFn = (o: ConfirmOptions) => Promise<boolean>;
type ToastFn = (message: string, kind?: "ok" | "error" | "warn") => void;

const ConfirmCtx = createContext<ConfirmFn>(async () => false);
const ToastCtx = createContext<ToastFn>(() => {});

export const useConfirm = () => useContext(ConfirmCtx);
export const useToast = () => useContext(ToastCtx);

export function FeedbackProvider({ children }: { children: React.ReactNode }) {
  const [dialog, setDialog] = useState<(ConfirmOptions & { stage: 1 | 2 }) | null>(null);
  const resolver = useRef<((v: boolean) => void) | null>(null);
  const [toast, setToast] = useState<{ id: number; message: string; kind: "ok" | "error" | "warn" } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const confirm = useCallback<ConfirmFn>((o) => {
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
      setDialog({ double: true, ...o, stage: 1 });
    });
  }, []);

  const close = (v: boolean) => {
    resolver.current?.(v);
    resolver.current = null;
    setDialog(null);
  };

  const accept = () => {
    if (!dialog) return;
    if (dialog.stage === 1 && dialog.double) setDialog({ ...dialog, stage: 2 });
    else close(true);
  };

  const showToast = useCallback<ToastFn>((message, kind = "ok") => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ id: Date.now(), message, kind });
    timer.current = setTimeout(() => setToast(null), kind === "error" ? 4500 : 2600);
  }, []);

  const second = dialog?.stage === 2;
  const title = second ? dialog?.secondTitle ?? "¿Estás completamente seguro?" : dialog?.title;
  const message = second
    ? dialog?.secondMessage ?? (dialog?.destructive ? "Esta acción no se puede deshacer." : "Confirma una vez más para continuar.")
    : dialog?.message;
  const label = second
    ? dialog?.secondConfirmLabel ?? (dialog?.destructive ? "Sí, eliminar definitivamente" : "Sí, confirmar")
    : dialog?.confirmLabel ?? (dialog?.destructive ? "Eliminar" : "Continuar");

  return (
    <ConfirmCtx.Provider value={confirm}>
      <ToastCtx.Provider value={showToast}>
        {children}

        {dialog && (
          <div className="fixed inset-0 z-[70] flex items-center justify-center p-6" role="alertdialog" aria-modal="true">
            <div className="absolute inset-0 bg-black/40 animate-fade" onClick={() => close(false)} />
            <div key={dialog.stage} className="relative w-full max-w-[300px] overflow-hidden rounded-[18px] bg-card/95 text-center shadow-float backdrop-blur-xl animate-pop">
              <div className="px-5 pb-4 pt-5">
                {second && (
                  <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-ios-orange/15 text-ios-orange">
                    <AlertTriangle size={22} />
                  </div>
                )}
                <h3 className="text-[17px] font-semibold leading-snug">{title}</h3>
                {message && <p className="mt-1 text-[13px] leading-snug text-muted">{message}</p>}
                {dialog.double && (
                  <p className="mt-2 text-[11px] font-medium uppercase tracking-wide text-muted/80">Paso {dialog.stage} de 2</p>
                )}
              </div>
              <div className="border-t border-line/15">
                <button
                  onClick={accept}
                  className={clsx(
                    "w-full py-3 text-[17px] transition active:bg-fill/15",
                    dialog.destructive ? "font-semibold text-ios-red" : "font-semibold text-accent",
                  )}
                >
                  {label}
                </button>
                <button onClick={() => close(false)} className="w-full border-t border-line/15 py-3 text-[17px] text-accent transition active:bg-fill/15">
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        )}

        {toast && (
          <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+12px)] z-[80] flex justify-center px-4">
            <div key={toast.id} className="flex max-w-md items-center gap-2 rounded-full bg-card/95 px-4 py-2.5 text-[15px] font-medium shadow-float backdrop-blur-xl animate-pop">
              {toast.kind === "ok" && <CheckCircle2 size={20} className="shrink-0 text-ios-green" />}
              {toast.kind === "error" && <XCircle size={20} className="shrink-0 text-ios-red" />}
              {toast.kind === "warn" && <AlertTriangle size={20} className="shrink-0 text-ios-orange" />}
              <span>{toast.message}</span>
            </div>
          </div>
        )}
      </ToastCtx.Provider>
    </ConfirmCtx.Provider>
  );
}
