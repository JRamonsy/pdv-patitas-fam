"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { BarChart3, LayoutDashboard, LogOut, Package, ShoppingBasket } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

const sellerLinks = [
  { href: "/pdv", label: "Vender", icon: ShoppingBasket },
  { href: "/productos", label: "Productos", icon: Package },
  { href: "/ganancias", label: "Ventas", icon: BarChart3 },
];

const storeNames = {
  store_julian_carrillo: "Patitas FAM Julian Carrillo",
  store_tercera_grande: "Patitas FAM Tercera Grande",
};

export default function Navbar() {
  const user = useAuth();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();
  const storeId = user.role === "admin" ? searchParams.get("storeId") : null;
  const storeSuffix = storeId ? `?storeId=${encodeURIComponent(storeId)}` : "";
  const brandName = user.role === "admin" && storeId ? storeNames[storeId] : user.store?.name || "Patitas FAM";
  const links = user.role === "admin"
    ? [{ href: "/admin", label: "Administrar", icon: LayoutDashboard }, ...sellerLinks.map((link) => ({ ...link, href: `${link.href}${storeSuffix}` }))]
    : sellerLinks;

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  };

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-40 border-b border-[#d8d8dd]/80 bg-[#ffffff]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1480px] items-center justify-between gap-4 px-4 sm:h-[72px] sm:px-6 lg:px-8">
          <Link href={user.role === "admin" ? "/admin" : "/pdv"} className="flex min-w-0 items-center gap-3">
            <Image src="/huella-logo-patitas-fam.png" alt="" width={40} height={40} priority className="size-10 shrink-0 rounded-2xl bg-black object-contain p-1 shadow-[0_8px_20px_rgb(28_28_30/22%)]" />
            <span className="min-w-0"><span className="block text-[9px] font-bold uppercase tracking-[0.2em] text-[#636366]">{user.role === "admin" ? (storeId ? "Vista administrativa" : "Administración general") : "Punto de venta"}</span><span className="block truncate text-base font-black leading-tight tracking-[-0.03em] text-[#1c1c1e] sm:text-lg">{brandName}</span></span>
          </Link>

          <nav className="hidden items-center gap-1 rounded-2xl border border-[#d8d8dd] bg-white/70 p-1 md:flex" aria-label="Navegación principal">
            {links.map(({ href, label, icon: Icon }) => {
              const path = href.split("?")[0];
              const active = pathname === path;
              return <Link key={href} href={href} className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold transition ${active ? "bg-[#1c1c1e] text-white shadow-sm" : "text-[#636366] hover:bg-[#f2f2f7] hover:text-[#1c1c1e]"}`}><Icon size={17} />{label}</Link>;
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <Link href="/" className="flex min-h-10 items-center rounded-xl border border-[#d8d8dd] bg-white px-3 text-xs font-bold text-[#1c1c1e] hover:bg-[#f2f2f7]">Ir a landingpage</Link>
            <div className="hidden text-right lg:block"><p className="max-w-40 truncate text-xs font-black">{user.displayName}</p><p className="text-[10px] font-semibold uppercase tracking-wide text-[#636366]">{user.role === "admin" ? "Administrador" : "Vendedor"}</p></div>
            <button type="button" onClick={logout} aria-label="Cerrar sesión" className="grid size-10 place-items-center rounded-xl border border-[#d8d8dd] bg-white text-[#636366] hover:bg-red-50 hover:text-red-700"><LogOut size={17} /></button>
          </div>
        </div>
      </header>

      <nav className={`fixed inset-x-3 bottom-3 z-50 grid ${links.length === 4 ? "grid-cols-4" : "grid-cols-3"} rounded-[24px] border border-white/80 bg-white/90 p-1.5 shadow-[0_12px_40px_rgb(28_28_30/14%)] backdrop-blur-xl md:hidden`} aria-label="Navegación móvil">
        {links.map(({ href, label, icon: Icon }) => {
          const path = href.split("?")[0];
          const active = pathname === path;
          return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 text-center text-[10px] font-bold transition ${active ? "bg-[#1c1c1e] text-white shadow-sm" : "text-[#636366] hover:bg-[#f2f2f7]"}`}><Icon size={18} />{label}</Link>;
        })}
      </nav>
    </>
  );
}
