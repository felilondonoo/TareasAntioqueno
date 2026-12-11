"use client";
import { Mail } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AuthCard } from "@/components/AuthCard";
import { PasswordInput } from "@/components/PasswordInput";
import { Spinner } from "@/components/ui/primitives";
import { friendlyError } from "@/lib/format";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabaseBrowser().auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      setBusy(false);
      return setError(friendlyError(error));
    }
    router.replace("/tareas");
    router.refresh();
  };

  return (
    <AuthCard>
      <form onSubmit={submit} className="card space-y-3 p-5">
        <label className="block">
          <span className="mb-1 block px-1 text-[13px] font-medium text-muted">Correo</span>
          <div className="relative">
            <input
              className="input pl-11"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              placeholder="tu@correo.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Mail size={19} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          </div>
        </label>
        <label className="block">
          <span className="mb-1 block px-1 text-[13px] font-medium text-muted">Contraseña</span>
          <PasswordInput autoComplete="current-password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        {error && <p className="rounded-xl bg-ios-red/10 px-3 py-2 text-[14px] text-ios-red">{error}</p>}
        <button className="btn-primary w-full py-3 text-[17px]" disabled={busy}>
          {busy ? <Spinner /> : "Iniciar sesión"}
        </button>
        <p className="text-center text-[13px] text-muted">Tu sesión queda guardada en este dispositivo.</p>
      </form>

      <div className="mt-5 space-y-3 text-center text-[15px]">
        <p>
          ¿No tienes cuenta?{" "}
          <Link href="/registro" className="font-semibold text-accent">
            Regístrate
          </Link>
        </p>
        <button type="button" onClick={() => setForgot((f) => !f)} className="text-accent">
          ¿Olvidaste tu contraseña?
        </button>
        {forgot && (
          <p className="card px-4 py-3 text-[14px] text-muted animate-fade">
            Pídele al administrador del equipo que te asigne una contraseña nueva desde la sección Administración.
          </p>
        )}
      </div>
    </AuthCard>
  );
}
