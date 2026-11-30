"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertCircle, CalendarDays, CheckCircle2, CircleDollarSign, ReceiptText, RotateCcw, TrendingUp } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

const money = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
const dateTime = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short" });

export default function GananciasPage() {
  const user = useAuth();
  const searchParams = useSearchParams();
  const selectedStoreId = searchParams.get("storeId");
  const [sales, setSales] = useState([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [workingId, setWorkingId] = useState(null);
  const [notice, setNotice] = useState(null);

  const fetchSales = async (filters = {}) => {
    const params = new URLSearchParams();
    if (filters.from && filters.to) {
      params.set("from", filters.from);
      params.set("to", filters.to);
    }
    if (selectedStoreId) params.set("storeId", selectedStoreId);
    const response = await fetch(`/api/sales${params.size ? `?${params}` : ""}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "No se pudieron cargar las ventas.");
    setSales(data);
  };

  useEffect(() => {
    let ignore = false;
    fetch(`/api/sales${selectedStoreId ? `?storeId=${encodeURIComponent(selectedStoreId)}` : ""}`)
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then((data) => {
        if (!ignore) setSales(data);
      })
      .catch(() => {
        if (!ignore) setNotice({ type: "error", text: "No se pudieron cargar las ventas." });
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });
    return () => {
      ignore = true;
    };
  }, [selectedStoreId]);

  const filterSales = async () => {
    if ((from && !to) || (!from && to)) {
      setNotice({ type: "error", text: "Selecciona una fecha inicial y una final." });
      return;
    }
    setLoading(true);
    setNotice(null);
    try {
      await fetchSales({ from, to });
    } catch (error) {
      setNotice({ type: "error", text: error.message });
    } finally {
      setLoading(false);
    }
  };

  const cancelSale = async (sale) => {
    if (!window.confirm(`¿Cancelar la venta de ${money.format(sale.total)}? Las existencias regresarán al inventario.`)) return;
    setWorkingId(sale.id);
    setNotice(null);
    try {
      const response = await fetch(`/api/sales${selectedStoreId ? `?storeId=${encodeURIComponent(selectedStoreId)}` : ""}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: sale.id }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo cancelar la venta.");
      await fetchSales({ from, to });
      setNotice({ type: "success", text: "Venta cancelada y existencias repuestas." });
    } catch (error) {
      setNotice({ type: "error", text: error.message });
    } finally {
      setWorkingId(null);
    }
  };

  const resetSales = async () => {
    const confirmation = window.prompt("Esta acción elimina todo el historial de ventas. Escribe REINICIAR para continuar.");
    if (confirmation !== "REINICIAR") return;
    setWorkingId("reset");
    setNotice(null);
    try {
      const response = await fetch("/api/admin/reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ storeId: selectedStoreId }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo reiniciar el historial.");
      await fetchSales();
      setNotice({ type: "success", text: `Historial reiniciado. Se eliminaron ${data.deleted} ventas.` });
    } catch (error) {
      setNotice({ type: "error", text: error.message });
    } finally {
      setWorkingId(null);
    }
  };

  const completedSales = sales.filter((sale) => sale.status === "completed");
  const totalSales = completedSales.reduce((sum, sale) => sum + sale.total, 0);
  const totalCost = completedSales.reduce((sum, sale) => sum + sale.totalCost, 0);
  const totalProfit = completedSales.reduce((sum, sale) => sum + sale.profit, 0);

  return (
    <div className="rise-in">
      <section className="mb-6"><p className="mb-2 text-xs font-black uppercase tracking-[0.2em] text-[#e76532]">Resumen del negocio</p><h1 className="text-3xl font-black tracking-[-0.045em] sm:text-4xl">Ventas y ganancias</h1><p className="mt-2 text-sm text-[#66736b] sm:text-base">Consulta movimientos y controla cancelaciones desde un solo lugar.</p></section>

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Metric icon={CircleDollarSign} label="Ventas netas" value={money.format(totalSales)} tone="orange" />
        <Metric icon={ReceiptText} label="Costo acumulado" value={money.format(totalCost)} />
        <Metric icon={TrendingUp} label="Ganancia" value={money.format(totalProfit)} tone="green" />
      </div>

      {notice && <div className={`mb-5 flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-bold ${notice.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-800"}`} role="status">{notice.type === "success" ? <CheckCircle2 size={19} /> : <AlertCircle size={19} />}{notice.text}</div>}

      <section className="mb-5 rounded-[28px] border border-[#ded9cc] bg-[#fffdf8] p-4 shadow-[0_12px_40px_rgb(23_34_29/6%)] sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div className="grid gap-3 sm:grid-cols-2">
            <DateField label="Desde" value={from} onChange={setFrom} />
            <DateField label="Hasta" value={to} onChange={setTo} />
          </div>
          <div className="flex gap-2"><button type="button" onClick={() => { setFrom(""); setTo(""); setLoading(true); fetchSales().catch((error) => setNotice({ type: "error", text: error.message })).finally(() => setLoading(false)); }} className="h-11 flex-1 rounded-xl px-4 text-sm font-black text-[#66736b] hover:bg-[#f4f1e8] lg:flex-none">Limpiar</button><button type="button" onClick={filterSales} className="h-11 flex-1 rounded-xl bg-[#17221d] px-6 text-sm font-black text-white hover:bg-[#356859] lg:flex-none">Aplicar filtro</button></div>
        </div>
      </section>

      <section className="overflow-hidden rounded-[28px] border border-[#ded9cc] bg-[#fffdf8] shadow-[0_12px_40px_rgb(23_34_29/6%)]">
        <div className="flex items-center justify-between border-b border-[#ded9cc] px-5 py-4 sm:px-6"><div><h2 className="font-black">Historial</h2><p className="mt-0.5 text-xs text-[#66736b]">{sales.length} {sales.length === 1 ? "movimiento" : "movimientos"}</p></div><CalendarDays className="text-[#66736b]" size={21} /></div>
        {loading ? <div className="p-10 text-center text-sm font-bold text-[#66736b]">Cargando ventas...</div> : sales.length === 0 ? <div className="grid min-h-56 place-items-center p-8 text-center"><div><ReceiptText className="mx-auto mb-3 text-[#bbb8af]" size={36} /><p className="font-black">Aún no hay ventas</p><p className="mt-1 text-sm text-[#66736b]">Los cobros aparecerán aquí.</p></div></div> : <div className="divide-y divide-[#e5e0d5]">{sales.map((sale) => <SaleRow key={sale.id} sale={sale} working={workingId === sale.id} onCancel={cancelSale} />)}</div>}
      </section>

      {user.role === "admin" && <section className="mt-8 flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50/70 p-4 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-sm font-black text-red-900">Zona de riesgo</h2><p className="mt-1 text-xs text-red-700">Reiniciar elimina permanentemente el historial de esta sucursal; no modifica productos ni existencias.</p></div><button type="button" disabled={workingId === "reset"} onClick={resetSales} className="flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-red-300 px-4 text-xs font-black text-red-800 hover:bg-red-100 disabled:opacity-50"><RotateCcw size={15} />{workingId === "reset" ? "Reiniciando..." : "Reiniciar historial"}</button></section>}
    </div>
  );
}

function Metric({ icon: Icon, label, value, tone }) { const style = tone === "orange" ? "bg-[#e76532]/10 text-[#bd4520]" : tone === "green" ? "bg-[#356859]/10 text-[#356859]" : "bg-[#17221d]/5 text-[#17221d]"; return <div className="rounded-3xl border border-[#ded9cc] bg-[#fffdf8] p-5"><span className={`mb-5 grid size-10 place-items-center rounded-2xl ${style}`}><Icon size={20} /></span><p className="text-2xl font-black tracking-[-0.035em] sm:text-3xl">{value}</p><p className="mt-1 text-xs font-bold text-[#66736b]">{label}</p></div>; }

function DateField({ label, value, onChange }) { return <label className="text-xs font-black uppercase tracking-wide text-[#66736b]"><span className="mb-2 block">{label}</span><input name={`date-${label.toLowerCase()}`} type="date" value={value} onChange={(event) => onChange(event.target.value)} className="h-11 w-full rounded-xl border border-[#ded9cc] bg-white px-3 text-sm font-bold outline-none focus:border-[#e76532] focus:ring-4 focus:ring-[#e76532]/10 sm:w-48" /></label>; }

function SaleRow({ sale, working, onCancel }) {
  const cancelled = sale.status === "cancelled";
  const units = sale.items?.reduce((sum, item) => sum + item.quantity, 0) || 0;
  const names = sale.items?.map((item) => item.product?.name || item.customName).filter(Boolean).join(", ");
  const customDetails = sale.items?.filter((item) => item.customName).map((item) => `${item.customName}: ${item.description}`).join(" · ");

  return <article className={`grid gap-4 p-5 sm:grid-cols-[minmax(0,1fr)_120px_130px_auto] sm:items-center sm:px-6 ${cancelled ? "bg-[#f4f1e8]/60 text-[#737a75]" : "hover:bg-white"}`}><div><div className="flex flex-wrap items-center gap-2"><p className="font-black">{dateTime.format(new Date(sale.createdAt))}</p><span className={`rounded-lg px-2 py-1 text-[10px] font-black uppercase tracking-wide ${cancelled ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-700"}`}>{cancelled ? "Cancelada" : "Completada"}</span>{customDetails && <span className="rounded-lg bg-[#e76532]/10 px-2 py-1 text-[10px] font-black uppercase tracking-wide text-[#bd4520]">Venta libre</span>}</div><p className="mt-1 line-clamp-1 text-xs font-semibold text-[#5f6b64]">{names || `${units} artículos`}</p>{customDetails && <p className="mt-1 line-clamp-2 text-[11px] text-[#5f6b64]">{customDetails}</p>}</div><div><p className="text-[10px] font-black uppercase tracking-wide text-[#5f6b64]">Total</p><p className="mt-1 font-black">{money.format(sale.total)}</p></div><div><p className="text-[10px] font-black uppercase tracking-wide text-[#5f6b64]">Ganancia</p><p className={`mt-1 font-black ${cancelled ? "" : "text-[#356859]"}`}>{cancelled ? "—" : money.format(sale.profit)}</p></div><div className="sm:text-right">{!cancelled && <button type="button" disabled={working} onClick={() => onCancel(sale)} className="h-10 w-full rounded-xl border border-red-200 px-4 text-xs font-black text-[#9b4b3b] hover:bg-red-50 disabled:opacity-50 sm:w-auto">{working ? "Cancelando..." : "Cancelar venta"}</button>}</div></article>;
}
