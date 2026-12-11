"use client";
import { Hourglass, UserX } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthCard } from "@/components/AuthCard";
import { IconTile, Spinner } from "@/components/ui/primitives";
import { supabaseBrowser } from "@/lib/supabase/client";

export function PendingView({ disabled, teamName }: { disabled: boolean; teamName: string }) {
  const router = useRouter();
  const [checking, setChecking] = useState(false);

  // Revisa automáticamente cada 20 segundos si ya fue aprobado
  useEffect(() => {
    if (disabled) return;
    const t = setInterval(() => router.refresh(), 20_000);
    return () => clearInterval(t);
  }, [disabled, router]);

  const check = () => {
    setChecking(true);
    router.refresh();
    setTimeout(() => setChecking(false), 1200);
  };

  const signOut = async () => {
    await supabaseBrowser().auth.signOut();
    router.replace("/login");
    router.refresh();
  };

  return (
    <AuthCard title={disabled ? "Cuenta desactivada" : "Casi listo"} subtitle={teamName ? `Equipo: ${teamName}` : undefined}>
      <div className="card flex flex-col items-center p-6 text-center">
        <IconTile icon={disabled ? UserX : Hourglass} color={disabled ? "#FF3B30" : "#FF9500"} size={56} />
        <p className="mt-4 text-[16px] leading-relaxed">
          {disabled
            ? "El administrador desactivó tu cuenta. Si crees que es un error, comunícate con él."
            : "Tu cuenta está esperando la aprobación del administrador. Esta pantalla se actualizará sola cuando te aprueben."}
        </p>
        {!disabled && (
          <button className="btn-tinted mt-5 w-full py-3" onClick={check} disabled={checking}>
            {checking ? <Spinner /> : "Revisar de nuevo"}
          </button>
        )}
      </div>
      <button onClick={signOut} className="mt-5 w-full text-center text-[15px] text-accent">
        Cerrar sesión
      </button>
    </AuthCard>
  );
}
