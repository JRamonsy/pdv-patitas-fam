"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft, PackageOpen, Search } from "lucide-react";
import PublicAccessLink from "@/components/PublicAccessLink";

const categories = { kg: "Por kilogramo", bulk: "Bultos", accessory: "Accesorios", health: "Salud", habitat: "Hábitat", treats: "Premios" };
const statusLabels = { available: "Disponible", out_of_stock: "Agotado", unknown: "Sin información" };
const normalize = (text) => text.toLocaleLowerCase("es-MX").normalize("NFD").replace(/\p{M}/gu, "").trim();

function ProductImage({ src, name }) {
  const [failed, setFailed] = useState(false);
  return <div className="grid aspect-[4/3] place-items-center overflow-hidden rounded-2xl bg-[#f2f2f7]">{src && !failed ?
    // External URLs are entered by staff and cannot be enumerated in next/image configuration.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={name} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} className="h-full w-full object-contain" /> : <PackageOpen size={44} className="text-[#aeaeb2]" aria-hidden="true" />}</div>;
}

export default function CatalogPage() {
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/catalog", { cache: "no-store", signal: controller.signal }).then(async (response) => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo cargar el catálogo.");
      setProducts(data.products);
    }).catch((err) => { if (err.name !== "AbortError") setError(err.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, []);
  const filtered = products.filter((product) => normalize(product.name).includes(normalize(search)) && (category === "all" || product.category === category));
  return <div className="landing-page min-h-screen">
    <header className="fixed inset-x-0 top-0 z-40 border-b border-[#d8d8dd]/70 bg-white/90 backdrop-blur-xl"><nav aria-label="Navegación principal" className="mx-auto flex h-20 max-w-7xl items-center justify-between gap-3 px-5 sm:px-8"><Link href="/" className="flex items-center gap-3"><Image src="/huella-logo-patitas-fam.png" alt="" width={44} height={44} className="size-11 rounded-2xl bg-black object-contain p-1" /><span className="text-lg font-black tracking-tight">Patitas FAM</span></Link><PublicAccessLink /></nav></header>
    <main className="mx-auto max-w-7xl px-5 pb-10 pt-[120px] sm:px-8 sm:pb-16 sm:pt-36">
      <Link href="/" className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-[#636366] hover:text-[#1c1c1e]"><ArrowLeft size={17} /> Volver al inicio</Link>
      <div className="mt-6"><p className="text-xs font-bold uppercase tracking-[0.18em] text-[#636366]">Para quienes hacen familia</p><h1 className="mt-3 text-4xl font-black tracking-[-0.05em] sm:text-5xl">Nuestros productos</h1><p className="mt-4 max-w-xl text-sm leading-relaxed text-[#636366] sm:text-base">Consulta la disponibilidad en la sucursal Tercera Grande.</p></div>
      <div className="mt-8 grid gap-3 sm:grid-cols-[1fr_230px]"><label className="relative"><span className="sr-only">Buscar por nombre</span><Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#636366]" size={19} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar productos" className="h-12 w-full rounded-2xl border border-[#d8d8dd] bg-white pl-12 pr-4 text-sm outline-none focus:ring-4 focus:ring-[#303034]/10" /></label><label><span className="sr-only">Filtrar por categoría</span><select value={category} onChange={(event) => setCategory(event.target.value)} className="h-12 w-full rounded-2xl border border-[#d8d8dd] bg-white px-4 text-sm font-semibold"><option value="all">Todas las categorías</option>{Object.entries(categories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label></div>
      {loading ? <p role="status" className="py-16 text-center text-sm text-[#636366]">Cargando productos...</p> : error ? <p role="alert" className="mt-8 rounded-2xl bg-red-50 p-4 text-sm font-bold text-red-700">{error}</p> : filtered.length === 0 ? <p role="status" className="py-16 text-center text-sm text-[#636366]">No encontramos productos con esos filtros.</p> : <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{filtered.map((product, index) => <article key={`${product.name}-${product.category}-${index}`} className="rounded-[28px] border border-[#d8d8dd] bg-white p-4 shadow-[0_10px_35px_rgb(28_28_30/5%)]"><ProductImage src={product.imageUrl} name={product.name} /><div className="px-1 pb-1 pt-5"><p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#636366]">{categories[product.category] || "Producto"} · {product.presentation}</p><h2 className="mt-2 text-lg font-black tracking-tight">{product.name}</h2><div className="mt-4 space-y-2 border-t border-[#e5e5ea] pt-4">{product.stores.map((store) => <div key={store.name} className="flex items-center justify-between gap-2 text-xs"><span className="font-semibold text-[#636366]">{store.name}</span><span className={`rounded-full px-2.5 py-1 font-bold ${store.status === "available" ? "bg-emerald-50 text-emerald-800" : store.status === "out_of_stock" ? "bg-red-50 text-red-700" : "bg-[#f2f2f7] text-[#636366]"}`}>{statusLabels[store.status]}</span></div>)}</div></div></article>)}</div>}
    </main>
  </div>;
}
