"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Eye, EyeOff, LockKeyhole, UserRound } from "lucide-react";

export default function LoginForm() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    const form = new FormData(event.currentTarget);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: form.get("username"), password: form.get("password") }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo iniciar sesión.");
      router.replace(data.user.role === "admin" ? "/admin" : "/pdv");
      router.refresh();
    } catch (loginError) {
      setError(loginError.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="mt-8 space-y-5">
      {error && <div role="alert" className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-800"><AlertCircle size={18} />{error}</div>}
      <label className="block"><span className="mb-2 block text-xs font-black uppercase tracking-wide text-[#636366]">Usuario</span><span className="relative block"><UserRound className="absolute left-4 top-1/2 -translate-y-1/2 text-[#636366]" size={19} /><input name="username" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="next" required autoFocus className="h-13 w-full rounded-2xl border border-[#d8d8dd] bg-white pl-12 pr-4 font-semibold outline-none focus:border-[#242426] focus:ring-4 focus:ring-[#242426]/10" placeholder="nombre.usuario" /></span></label>
      <label className="block"><span className="mb-2 block text-xs font-black uppercase tracking-wide text-[#636366]">Contraseña</span><span className="relative block"><LockKeyhole className="absolute left-4 top-1/2 -translate-y-1/2 text-[#636366]" size={19} /><input name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="go" required className="h-13 w-full rounded-2xl border border-[#d8d8dd] bg-white pl-12 pr-12 font-semibold outline-none focus:border-[#242426] focus:ring-4 focus:ring-[#242426]/10" placeholder="Tu contraseña" /><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"} className="absolute right-3 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-xl text-[#636366] hover:bg-[#f2f2f7]">{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></span></label>
      <button disabled={loading} className="h-13 w-full rounded-2xl bg-[#356859] text-sm font-black text-white shadow-[0_12px_25px_rgb(28_28_30/18%)] hover:bg-[#274e43] disabled:opacity-60">{loading ? "Verificando..." : "Entrar al sistema"}</button>
    </form>
  );
}
