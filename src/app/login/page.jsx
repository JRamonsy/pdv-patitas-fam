import { redirect } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import LoginForm from "@/components/LoginForm";
import { getCurrentUser } from "@/lib/auth";

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect(user.role === "admin" ? "/admin" : "/pdv");

  return (
    <main className="grid min-h-screen lg:grid-cols-[1.05fr_.95fr]">
      <section className="relative hidden overflow-hidden bg-[#1c1c1e] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgb(255_255_255/12%),transparent_40%),radial-gradient(circle_at_90%_85%,rgb(142_142_147/18%),transparent_42%)]" />
        <div className="relative flex items-center gap-3"><Image src="/huella-logo-patitas-fam.png" alt="" width={48} height={48} priority className="size-12 rounded-2xl bg-black object-contain p-1 shadow-lg" /><div><p className="text-xs font-black uppercase tracking-[0.22em] text-white/60">Punto de venta</p><p className="text-xl font-black">Patitas FAM</p></div></div>
        <div className="relative max-w-xl"><p className="mb-5 text-xs font-black uppercase tracking-[0.24em] text-[#c7c7cc]">Dos sucursales, un mismo control</p><h1 className="text-5xl font-black leading-[1.04] tracking-[-0.055em]">Ventas claras.<br />Inventarios separados.</h1><p className="mt-6 max-w-md text-base leading-relaxed text-white/65">Accede al espacio de tu sucursal para vender, controlar existencias y consultar resultados.</p></div>
        <p className="relative text-xs font-semibold text-white/40">Acceso exclusivo para personal autorizado.</p>
      </section>
      <section className="flex items-center justify-center px-5 py-12 sm:px-10">
        <div className="w-full max-w-md">
          <Link href="/" className="mb-6 inline-flex min-h-11 items-center gap-2 rounded-xl text-sm font-bold text-[#636366] hover:text-[#1c1c1e]"><ArrowLeft size={17} aria-hidden="true" /> Regresar</Link>
          <div className="mb-8 flex items-center gap-3 lg:hidden"><Image src="/huella-logo-patitas-fam.png" alt="" width={44} height={44} priority className="size-11 rounded-2xl bg-black object-contain p-1 shadow-md" /><div><p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#636366]">Punto de venta</p><p className="text-lg font-black">Patitas FAM</p></div></div>
          <p className="text-xs font-black uppercase tracking-[0.2em] text-[#242426]">Bienvenido</p>
          <h1 className="mt-2 text-4xl font-black tracking-[-0.045em]">Iniciar sesión</h1>
          <p className="mt-3 text-sm leading-relaxed text-[#636366]">Ingresa las credenciales asignadas a tu sucursal.</p>
          <LoginForm />
        </div>
      </section>
    </main>
  );
}
