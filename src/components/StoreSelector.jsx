"use client";

import { useEffect, useState } from "react";

export default function StoreSelector({ value, onChange, disabled = false, required = false }) {
  const [stores, setStores] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;
    fetch("/api/admin/stores")
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "No se pudieron cargar las sucursales.");
        if (!ignore) setStores(data.stores);
      })
      .catch((err) => { if (!ignore) setError(err.message); });
    return () => { ignore = true; };
  }, []);

  return <div className="mb-5 max-w-sm">
    <label className="block text-xs font-black uppercase tracking-wide text-[#636366]">Sucursal
      <select required={required} value={value || ""} onChange={(event) => onChange(event.target.value)} disabled={disabled} className="mt-2 h-12 w-full rounded-xl border border-[#d8d8dd] bg-white px-3 text-sm font-bold text-[#1c1c1e] disabled:opacity-50">
        <option value="">Selecciona una sucursal</option>
        {stores.map((store) => <option key={store.id} value={store.id}>{store.name}</option>)}
      </select>
    </label>
    {error && <p role="alert" className="mt-2 text-sm font-bold text-red-700">{error}</p>}
  </div>;
}
