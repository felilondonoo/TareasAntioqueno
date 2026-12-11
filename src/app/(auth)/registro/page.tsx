"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { AuthCard } from "@/components/AuthCard";
import { PasswordInput } from "@/components/PasswordInput";
import { Spinner } from "@/components/ui/primitives";
import { friendlyError } from "@/lib/format";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [password2, setPassword2] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password.length < 8) return setError("La contraseña debe tener al menos 8 caracteres.");
    if (password !== password2) return setError("Las contraseñas no coinciden.");
    setBusy(true);
    const { data, error } = await supabaseBrowser().auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: name.trim() } },
    });
    if (error) {
      setBusy(false);
      return setError(friendlyError(error));
    }
    if (!data.session) {
      setBusy(false);
      return setInfo("Revisa tu correo para confirmar la cuenta y luego inicia sesión.");
    }
    router.replace("/bienvenida");
    router.refresh();
  };

  return (
    <AuthCard title="Crear cuenta" subtitle="El administrador aprobará tu acceso">
      <form onSubmit={submit} className="card space-y-3 p-5">
        <label className="block">
          <span className="mb-1 block px-1 text-[13px] font-medium text-muted">Nombre y apellido</span>
          <input className="input" autoComplete="name" placeholder="Ej: Laura Gómez" value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} />
        </label>
        <label className="block">
          <span className="mb-1 block px-1 text-[13px] font-medium text-muted">Correo</span>
          <input
            className="input"
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            placeholder="tu@correo.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label className="block">
          <span className="mb-1 block px-1 text-[13px] font-medium text-muted">Contraseña (mínimo 8 caracteres)</span>
          <PasswordInput autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} />
        </label>
        <label className="block">
          <span className="mb-1 block px-1 text-[13px] font-medium text-muted">Repite la contraseña</span>
          <PasswordInput autoComplete="new-password" value={password2} onChange={(e) => setPassword2(e.target.value)} required minLength={8} />
        </label>
        {error && <p className="rounded-xl bg-ios-red/10 px-3 py-2 text-[14px] text-ios-red">{error}</p>}
        {info && <p className="rounded-xl bg-ios-green/10 px-3 py-2 text-[14px] text-ios-green">{info}</p>}
        <button className="btn-primary w-full py-3 text-[17px]" disabled={busy}>
          {busy ? <Spinner /> : "Crear cuenta"}
        </button>
      </form>
      <p className="mt-5 text-center text-[15px]">
        ¿Ya tienes cuenta?{" "}
        <Link href="/login" className="font-semibold text-accent">
          Inicia sesión
        </Link>
      </p>
    </AuthCard>
  );
}
