"use client";

import { useCallback, useEffect, useState } from "react";
import ConfirmActionModal from "@/components/ConfirmActionModal";

export default function CatalogLinks() {
  const [products, setProducts] = useState([]);
  const [primaryId, setPrimaryId] = useState("");
  const [secondaryId, setSecondaryId] = useState("");
  const [pending, setPending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState(null);
  const [unlink, setUnlink] = useState(null);
  const load = useCallback(async () => {
    const response = await fetch("/api/admin/catalog-links", { cache: "no-store" });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "No se pudieron cargar los productos.");
    setProducts(data.products);
  }, []);
  useEffect(() => {
    let alive = true;
    fetch("/api/admin/catalog-links", { cache: "no-store" }).then(async (response) => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudieron cargar los productos.");
      if (alive) setProducts(data.products);
    }).catch((error) => { if (alive) setMessage({ error: true, text: error.message }); }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, []);
  const unlinked = products.filter((product) => product.active && !product.catalogGroupId);
  const primary = unlinked.find((product) => product.id === primaryId);
  const candidates = unlinked.filter((product) => primary && product.storeId !== primary.storeId && product.sellType === primary.sellType);
  const groups = Object.values(products.filter((product) => product.catalogGroupId).reduce((result, product) => {
    (result[product.catalogGroupId] ||= []).push(product);
    return result;
  }, {}));
  const update = async (method, body) => {
    setPending(true); setMessage(null);
    try {
      const response = await fetch("/api/admin/catalog-links", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo actualizar la vinculación.");
      setUnlink(null); setPrimaryId(""); setSecondaryId("");
      try { await load(); setMessage({ error: false, text: method === "POST" ? "Productos vinculados." : "Productos desvinculados." }); }
      catch { setMessage({ error: true, text: "El cambio se guardó, pero no se pudo actualizar la lista. Recarga la página." }); }
    } catch (error) { setMessage({ error: true, text: error.message }); }
    finally { setPending(false); }
  };
  const field = "min-h-11 w-full rounded-xl border border-[#d8d8dd] bg-white px-3 text-sm font-semibold";
  return <section className="mb-6 rounded-[28px] border border-[#d8d8dd] bg-white p-5 sm:p-6" aria-labelledby="catalog-links-title">
    <h2 id="catalog-links-title" className="text-lg font-black">Catálogo público</h2>
    <p className="mt-1 text-sm text-[#636366]">Vincula el mismo producto entre sucursales. El primero aporta el nombre y la imagen del catálogo.</p>
    {message && <p role={message.error ? "alert" : "status"} className={`mt-3 text-sm font-bold ${message.error ? "text-red-700" : "text-emerald-700"}`}>{message.text}</p>}
    {loading ? <p className="mt-4 text-sm text-[#636366]">Cargando productos...</p> : <>
      <div className="mt-4 grid gap-3 md:grid-cols-[1fr_1fr_auto] md:items-end">
        <label className="text-xs font-bold text-[#636366]">Producto principal<select className={`${field} mt-1`} value={primaryId} disabled={pending} onChange={(event) => { setPrimaryId(event.target.value); setSecondaryId(""); }}><option value="">Selecciona un producto</option>{unlinked.map((product) => <option key={product.id} value={product.id}>{product.name} · {product.store.name}</option>)}</select></label>
        <label className="text-xs font-bold text-[#636366]">Mismo producto en otra sucursal<select className={`${field} mt-1`} value={secondaryId} disabled={!primary || pending} onChange={(event) => setSecondaryId(event.target.value)}><option value="">Selecciona un producto</option>{candidates.map((product) => <option key={product.id} value={product.id}>{product.name} · {product.store.name}</option>)}</select></label>
        <button type="button" disabled={!secondaryId || pending} onClick={() => update("POST", { primaryId, secondaryId })} className="min-h-11 rounded-xl bg-[#1c1c1e] px-5 text-sm font-bold text-white disabled:opacity-50">{pending ? "Guardando..." : "Vincular"}</button>
      </div>
      {groups.length > 0 && <div className="mt-5 space-y-2"><p className="text-xs font-bold uppercase tracking-wide text-[#636366]">Productos vinculados</p>{groups.map((group) => <div key={group[0].catalogGroupId} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#f2f2f7] p-3"><p className="text-sm font-semibold">{group.map((product) => `${product.name} · ${product.store.name}${product.id === product.catalogGroup.primaryProductId ? " (principal)" : ""}${product.active ? "" : " (inactivo)"}`).join(" / ")}</p><button type="button" onClick={() => setUnlink(group[0].catalogGroupId)} disabled={pending} className="min-h-10 rounded-lg px-3 text-xs font-bold text-red-700 hover:bg-red-50">Desvincular</button></div>)}</div>}
    </>}
    {unlink && <ConfirmActionModal title="Desvincular productos" description="Cada producto aparecerá en una tarjeta independiente. No se modifica el inventario." confirmLabel="Desvincular" pendingLabel="Desvinculando..." pending={pending} error={message?.error ? message.text : null} onClose={() => setUnlink(null)} onConfirm={() => update("DELETE", { groupId: unlink })} />}
  </section>;
}
