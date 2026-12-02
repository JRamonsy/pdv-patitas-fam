"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, CircleDollarSign, MessageSquareWarning, ReceiptText, RotateCcw, Store, TrendingUp, X } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";

const money = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
const dateTime = new Intl.DateTimeFormat("es-MX", { dateStyle: "medium", timeStyle: "short" });
const monthFormatter = new Intl.DateTimeFormat("es-MX", { month: "long", year: "numeric" });

function monthKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function shiftMonth(month, delta) {
  const [year, monthNumber] = month.split("-").map(Number);
  return monthKey(new Date(year, monthNumber - 1 + delta, 1));
}

function monthRange(month) {
  const [year, monthNumber] = month.split("-").map(Number);
  const start = new Date(year, monthNumber - 1, 1, 0, 0, 0, 0);
  const end = new Date(year, monthNumber, 0, 23, 59, 59, 999);
  return { from: start.toISOString(), to: end.toISOString() };
}

function monthLabel(month) {
  const [year, monthNumber] = month.split("-").map(Number);
  const label = monthFormatter.format(new Date(year, monthNumber - 1, 1));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function buildSalesUrl(month, storeId, role) {
  const { from, to } = monthRange(month);
  const params = new URLSearchParams({ from, to });
  if (storeId) params.set("storeId", storeId);
  else if (role === "admin") params.set("allStores", "1");
  return `/api/sales?${params.toString()}`;
}

function normalizeSales(data) {
  if (Array.isArray(data)) return { sales: data, stores: [], totals: null };
  return { sales: data.sales || [], stores: data.stores || [], totals: data.totals || null };
}

export default function GananciasPage() {
  const user = useAuth();
  const searchParams = useSearchParams();
  const selectedStoreId = searchParams.get("storeId");
  const currentMonth = monthKey();
  const [month, setMonth] = useState(currentMonth);
  const [loadedKey, setLoadedKey] = useState(null);
  const [sales, setSales] = useState([]);
  const [stores, setStores] = useState([]);
  const [totals, setTotals] = useState(null);
  const [workingId, setWorkingId] = useState(null);
  const [notice, setNotice] = useState(null);
  const [saleToCancel, setSaleToCancel] = useState(null);
  const dataKey = `${selectedStoreId || "all"}:${month}:${user.role}`;
  const isLoading = loadedKey !== dataKey;

  const requestSales = useCallback(async (targetMonth) => {
    const response = await fetch(buildSalesUrl(targetMonth, selectedStoreId, user.role));
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "No se pudieron cargar las ventas.");
    return normalizeSales(data);
  }, [selectedStoreId, user.role]);

  useEffect(() => {
    let ignore = false;
    requestSales(month)
      .then((data) => {
        if (ignore) return;
        setSales(data.sales);
        setStores(data.stores);
        setTotals(data.totals);
        setLoadedKey(dataKey);
      })
      .catch((error) => {
        if (ignore) return;
        setSales([]);
        setStores([]);
        setTotals(null);
        setLoadedKey(dataKey);
        setNotice({ type: "error", text: error.message });
      });
    return () => {
      ignore = true;
    };
  }, [month, requestSales, dataKey]);

  const changeMonth = (value) => {
    if (!value || value > currentMonth) return;
    setNotice(null);
    setMonth(value);
  };

  const refresh = async () => {
    const data = await requestSales(month);
    setSales(data.sales);
    setStores(data.stores);
    setTotals(data.totals);
    setLoadedKey(dataKey);
  };

  const cancelSale = async (sale, cancellationReason) => {
    setWorkingId(sale.id);
    setNotice(null);
    try {
      const response = await fetch("/api/sales", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: sale.id, storeId: selectedStoreId || sale.storeId, cancellationReason }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo cancelar la venta.");
      await refresh();
      setSaleToCancel(null);
      setNotice({ type: "success", text: "Venta cancelada y existencias repuestas." });
    } catch (error) {
      setNotice({ type: "error", text: error.message });
    } finally {
      setWorkingId(null);
    }
  };

  const resetSales = async () => {
    const confirmation = window.prompt("Esta acción elimina todo el historial de ventas de esta sucursal. Escribe REINICIAR para continuar.");
    if (confirmation !== "REINICIAR") return;
    setWorkingId("reset");
    setNotice(null);
    try {
      const response = await fetch("/api/admin/reset", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ storeId: selectedStoreId }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo reiniciar el historial.");
      await refresh();
      setNotice({ type: "success", text: `Historial reiniciado. Se eliminaron ${data.deleted} ventas.` });
    } catch (error) {
      setNotice({ type: "error", text: error.message });
    } finally {
      setWorkingId(null);
    }
  };

  const isGlobalAdmin = user?.role === "admin" && !selectedStoreId;
  const isBranchAdmin = user?.role === "admin" && Boolean(selectedStoreId);
  const visibleSales = isLoading ? [] : sales;
  const branchName = user?.role === "seller" ? user.store?.name : visibleSales[0]?.store?.name;
  const monthTitle = monthLabel(month);
  const completedSales = visibleSales.filter((sale) => sale.status === "completed");
  const branchTotals = {
    total: completedSales.reduce((sum, sale) => sum + sale.total, 0),
    totalCost: completedSales.reduce((sum, sale) => sum + sale.totalCost, 0),
    profit: completedSales.reduce((sum, sale) => sum + sale.profit, 0),
  };
  const visibleTotals = isGlobalAdmin ? (isLoading ? { total: 0, totalCost: 0, profit: 0 } : totals ?? { total: 0, totalCost: 0, profit: 0 }) : branchTotals;
  const canGoNext = month < currentMonth;
  const canCancelSales = user.role === "admin" || user.store?.sellerCanCancelSales !== false;

  return (
    <div className="rise-in">
      <section className="mb-6">
        <p className="mb-2 text-xs font-black uppercase tracking-[0.2em] text-[#e76532]">Resumen del negocio</p>
        <h1 className="text-3xl font-black tracking-[-0.045em] sm:text-4xl">Ventas y ganancias</h1>
        <p className="mt-2 text-sm text-[#66736b] sm:text-base">{isGlobalAdmin ? "Total general y detalle por sucursal." : branchName ? `Sucursal ${branchName}.` : "Consulta tus movimientos y controla cancelaciones desde un solo lugar."}</p>
      </section>

      <section className="mb-5 rounded-[28px] border border-[#ded9cc] bg-[#fffdf8] p-4 shadow-[0_12px_40px_rgb(23_34_29/6%)] sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-black uppercase tracking-wide text-[#66736b]">Mes</p>
            <div className="mt-2 flex items-center gap-2">
              <button type="button" onClick={() => changeMonth(shiftMonth(month, -1))} aria-label="Mes anterior" className="grid size-11 shrink-0 place-items-center rounded-xl border border-[#ded9cc] bg-white text-[#66736b] hover:bg-[#f4f1e8]"><ChevronLeft size={19} /></button>
              <input type="month" value={month} max={currentMonth} onChange={(event) => changeMonth(event.target.value)} aria-label="Seleccionar mes" className="h-11 min-w-0 flex-1 rounded-xl border border-[#ded9cc] bg-white px-3 text-sm font-bold outline-none focus:border-[#e76532] focus:ring-4 focus:ring-[#e76532]/10 sm:w-56 sm:flex-none" />
              <button type="button" onClick={() => canGoNext && changeMonth(shiftMonth(month, 1))} disabled={!canGoNext} aria-label="Mes siguiente" className="grid size-11 shrink-0 place-items-center rounded-xl border border-[#ded9cc] bg-white text-[#66736b] hover:bg-[#f4f1e8] disabled:cursor-not-allowed disabled:opacity-40"><ChevronRight size={19} /></button>
            </div>
            <p className="mt-2 text-xs font-semibold text-[#66736b]">Mostrando ventas de {monthTitle}.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {month !== currentMonth && <button type="button" onClick={() => changeMonth(currentMonth)} className="h-11 rounded-xl border border-[#ded9cc] bg-white px-4 text-sm font-black text-[#66736b] hover:bg-[#f4f1e8]">Mes actual</button>}
            {isBranchAdmin && <Link href="/ganancias" className="flex h-11 items-center rounded-xl border border-[#ded9cc] bg-white px-4 text-sm font-black text-[#356859] hover:bg-[#f4f1e8]">Ver todas las sucursales</Link>}
          </div>
        </div>
      </section>

      {notice && <div className={`mb-5 flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm font-bold ${notice.type === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-800"}`} role="status">{notice.type === "success" ? <CheckCircle2 size={19} /> : <AlertCircle size={19} />}{notice.text}</div>}
      {!canCancelSales && <div className="mb-5 flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-900"><AlertCircle size={19} /><span>El administrador desactivó las cancelaciones de ventas para esta sucursal.</span></div>}

      <div className="mb-3 flex items-end justify-between gap-3">
        <div><p className="text-xs font-black uppercase tracking-wide text-[#66736b]">{isGlobalAdmin ? "Total general" : "Resumen del mes"}</p><h2 className="text-xl font-black">{monthTitle}</h2></div>
        {isGlobalAdmin && <p className="text-xs font-bold text-[#66736b]">Suma de sucursales</p>}
      </div>
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Metric icon={CircleDollarSign} label="Ventas netas" value={money.format(visibleTotals.total)} tone="orange" />
        <Metric icon={ReceiptText} label="Costo acumulado" value={money.format(visibleTotals.totalCost)} />
        <Metric icon={TrendingUp} label="Ganancia" value={money.format(visibleTotals.profit)} tone="green" />
      </div>

      {isGlobalAdmin && !isLoading && (
        <section className="mb-6">
          <div className="mb-3 flex items-center justify-between gap-3"><h2 className="font-black">Por sucursal</h2><p className="text-xs font-bold text-[#66736b]">{stores.length} {stores.length === 1 ? "sucursal" : "sucursales"}</p></div>
          {stores.length === 0 ? <div className="rounded-2xl border border-[#ded9cc] bg-[#fffdf8] p-6 text-center text-sm font-bold text-[#66736b]">No hay sucursales activas.</div> : <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{stores.map((store) => <StoreCard key={store.id} store={store} />)}</div>}
        </section>
      )}

      {isGlobalAdmin ? (
        isLoading ? (
          <SalesHistory title="Historial" subtitle="Cargando ventas..." sales={[]} loading workingId={workingId} onCancel={setSaleToCancel} canCancelSales={canCancelSales} emptyText="" />
        ) : stores.length === 0 ? (
          <SalesHistory title="Historial" subtitle="Sin sucursales activas" sales={[]} loading={false} workingId={workingId} onCancel={setSaleToCancel} canCancelSales={canCancelSales} emptyText="No hay sucursales activas para mostrar." />
        ) : (
          stores.map((store) => {
            const storeSales = sales.filter((sale) => sale.storeId === store.id);
            return <SalesHistory key={store.id} title={store.name} subtitle={`${store.salesCount} ${store.salesCount === 1 ? "venta completada" : "ventas completadas"} · ${money.format(store.total)}`} sales={storeSales} loading={false} workingId={workingId} onCancel={setSaleToCancel} canCancelSales={canCancelSales} emptyText={`Sin movimientos en ${monthTitle}.`} icon={Store} action={<Link href={`/ganancias?storeId=${encodeURIComponent(store.id)}`} className="text-xs font-black text-[#356859] hover:underline">Ver sucursal</Link>} />;
          })
        )
      ) : (
        <SalesHistory title={branchName || "Historial"} subtitle={`${visibleSales.length} ${visibleSales.length === 1 ? "movimiento" : "movimientos"}`} sales={visibleSales} loading={isLoading} workingId={workingId} onCancel={setSaleToCancel} canCancelSales={canCancelSales} emptyText={`Aún no hay ventas en ${monthTitle}.`} />
      )}

      {isBranchAdmin && <section className="mt-8 flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50/70 p-4 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-sm font-black text-red-900">Zona de riesgo</h2><p className="mt-1 text-xs text-red-700">Reiniciar elimina permanentemente el historial de esta sucursal; no modifica productos ni existencias.</p></div><button type="button" disabled={workingId === "reset"} onClick={resetSales} className="flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-red-300 px-4 text-xs font-black text-red-800 hover:bg-red-100 disabled:opacity-50"><RotateCcw size={15} />{workingId === "reset" ? "Reiniciando..." : "Reiniciar historial"}</button></section>}
      {saleToCancel && <CancellationModal sale={saleToCancel} saving={workingId === saleToCancel.id} onClose={() => { if (!workingId) setSaleToCancel(null); }} onConfirm={cancelSale} />}
    </div>
  );
}

function Metric({ icon: Icon, label, value, tone }) {
  const style = tone === "orange" ? "bg-[#e76532]/10 text-[#bd4520]" : tone === "green" ? "bg-[#356859]/10 text-[#356859]" : "bg-[#17221d]/5 text-[#17221d]";
  return <div className="rounded-3xl border border-[#ded9cc] bg-[#fffdf8] p-5"><span className={`mb-5 grid size-10 place-items-center rounded-2xl ${style}`}><Icon size={20} /></span><p className="text-2xl font-black tracking-[-0.035em] sm:text-3xl">{value}</p><p className="mt-1 text-xs font-bold text-[#66736b]">{label}</p></div>;
}

function StoreCard({ store }) {
  return <article className="rounded-3xl border border-[#ded9cc] bg-[#fffdf8] p-5"><div className="flex items-start justify-between gap-3"><div><p className="text-[10px] font-black uppercase tracking-wide text-[#66736b]">Sucursal</p><h3 className="mt-1 text-lg font-black">{store.name}</h3></div><span className="grid size-10 place-items-center rounded-2xl bg-[#356859]/10 text-[#356859]"><Store size={19} /></span></div><div className="mt-5 grid grid-cols-2 gap-3"><div><p className="text-[10px] font-black uppercase tracking-wide text-[#66736b]">Ventas</p><p className="mt-1 font-black">{money.format(store.total)}</p></div><div><p className="text-[10px] font-black uppercase tracking-wide text-[#66736b]">Ganancia</p><p className={`mt-1 font-black ${store.profit < 0 ? "text-red-700" : "text-[#356859]"}`}>{money.format(store.profit)}</p></div><div><p className="text-[10px] font-black uppercase tracking-wide text-[#66736b]">Costo</p><p className="mt-1 font-black">{money.format(store.totalCost)}</p></div><div><p className="text-[10px] font-black uppercase tracking-wide text-[#66736b]">Completadas</p><p className="mt-1 font-black">{store.salesCount}</p></div></div><Link href={`/ganancias?storeId=${encodeURIComponent(store.id)}`} className="mt-5 flex h-10 items-center justify-center rounded-xl border border-[#ded9cc] text-xs font-black text-[#356859] hover:bg-[#f4f1e8]">Ver detalle</Link></article>;
}

function SalesHistory({ title, subtitle, sales, loading, workingId, onCancel, canCancelSales, emptyText, icon: Icon = CalendarDays, action }) {
  return <section className="mb-4 overflow-hidden rounded-[28px] border border-[#ded9cc] bg-[#fffdf8] shadow-[0_12px_40px_rgb(23_34_29/6%)]"><div className="flex items-center justify-between gap-3 border-b border-[#ded9cc] px-5 py-4 sm:px-6"><div className="min-w-0"><h2 className="truncate font-black">{title}</h2><p className="mt-0.5 text-xs text-[#66736b]">{subtitle}</p></div><div className="flex shrink-0 items-center gap-3">{action}<Icon className="text-[#66736b]" size={21} /></div></div>{loading ? <div className="p-10 text-center text-sm font-bold text-[#66736b]">Cargando ventas...</div> : sales.length === 0 ? <div className="grid min-h-48 place-items-center p-8 text-center"><div><ReceiptText className="mx-auto mb-3 text-[#bbb8af]" size={36} /><p className="font-black">Sin movimientos</p><p className="mt-1 text-sm text-[#66736b]">{emptyText}</p></div></div> : <div className="divide-y divide-[#e5e0d5]">{sales.map((sale) => <SaleRow key={sale.id} sale={sale} working={workingId === sale.id} onCancel={onCancel} canCancelSales={canCancelSales} />)}</div>}</section>;
}

function SaleRow({ sale, working, onCancel, canCancelSales }) {
  const cancelled = sale.status === "cancelled";
  const units = sale.items?.reduce((sum, item) => sum + item.quantity, 0) || 0;
  const names = sale.items?.map((item) => item.product?.name || item.customName).filter(Boolean).join(", ");
  const customDetails = sale.items?.filter((item) => item.customName).map((item) => `${item.customName}: ${item.description}`).join(" · ");

  return <article className={`grid gap-4 p-5 sm:grid-cols-[minmax(0,1fr)_120px_130px_auto] sm:items-center sm:px-6 ${cancelled ? "bg-[#f4f1e8]/60 text-[#737a75]" : "hover:bg-white"}`}><div><div className="flex flex-wrap items-center gap-2"><p className="font-black">{dateTime.format(new Date(sale.createdAt))}</p><span className={`rounded-lg px-2 py-1 text-[10px] font-black uppercase tracking-wide ${cancelled ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-700"}`}>{cancelled ? "Cancelada" : "Completada"}</span>{customDetails && <span className="rounded-lg bg-[#e76532]/10 px-2 py-1 text-[10px] font-black uppercase tracking-wide text-[#bd4520]">Venta libre</span>}</div><p className="mt-1 line-clamp-1 text-xs font-semibold text-[#5f6b64]">{names || `${units} artículos`}</p>{customDetails && <p className="mt-1 line-clamp-2 text-[11px] text-[#5f6b64]">{customDetails}</p>}{cancelled && <div className="mt-2 rounded-xl border border-red-100 bg-red-50/70 px-3 py-2 text-[11px] text-red-800"><p><span className="font-black">Motivo:</span> {sale.cancellationReason || "No registrado"}</p>{sale.cancelledAt && <p className="mt-1 text-[10px] font-semibold text-red-700/80">Cancelada el {dateTime.format(new Date(sale.cancelledAt))}</p>}</div>}</div><div><p className="text-[10px] font-black uppercase tracking-wide text-[#5f6b64]">Total</p><p className="mt-1 font-black">{money.format(sale.total)}</p></div><div><p className="text-[10px] font-black uppercase tracking-wide text-[#5f6b64]">Ganancia</p><p className={`mt-1 font-black ${cancelled ? "" : "text-[#356859]"}`}>{cancelled ? "—" : money.format(sale.profit)}</p></div><div className="sm:text-right">{!cancelled && canCancelSales && <button type="button" disabled={working} onClick={() => onCancel(sale)} className="h-10 w-full rounded-xl border border-red-200 px-4 text-xs font-black text-[#9b4b3b] hover:bg-red-50 disabled:opacity-50 sm:w-auto">{working ? "Cancelando..." : "Cancelar venta"}</button>}</div></article>;
}

function CancellationModal({ sale, saving, onClose, onConfirm }) {
  const [reason, setReason] = useState("");

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose, saving]);

  const submit = (event) => {
    event.preventDefault();
    const trimmedReason = reason.trim();
    if (!trimmedReason || saving) return;
    onConfirm(sale, trimmedReason);
  };

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[#17221d]/55 backdrop-blur-sm sm:items-center sm:p-5" role="presentation" onMouseDown={(event) => { if (!saving && event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-labelledby="cancellation-title" className="w-full rounded-t-[28px] bg-[#fffdf8] shadow-2xl sm:max-w-lg sm:rounded-[28px]">
        <div className="flex items-center justify-between border-b border-[#ded9cc] px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3"><span className="grid size-10 place-items-center rounded-2xl bg-red-100 text-red-700"><MessageSquareWarning size={20} /></span><div><p className="text-[10px] font-black uppercase tracking-[0.18em] text-red-700">Cancelación</p><h2 id="cancellation-title" className="text-lg font-black">Indica qué ocurrió</h2></div></div>
          <button type="button" onClick={onClose} disabled={saving} aria-label="Cerrar cancelación" className="grid size-10 place-items-center rounded-xl hover:bg-[#f4f1e8] disabled:opacity-50"><X size={20} /></button>
        </div>
        <form onSubmit={submit} className="p-5 sm:p-6">
          <div className="rounded-2xl bg-[#f4f1e8] px-4 py-3"><p className="text-xs font-bold text-[#66736b]">Venta por cancelar</p><p className="mt-1 text-xl font-black">{money.format(sale.total)}</p><p className="mt-1 text-xs font-semibold text-[#66736b]">{dateTime.format(new Date(sale.createdAt))}</p></div>
          <label className="mt-5 block text-xs font-black uppercase tracking-wide text-[#66736b]">Motivo de la cancelación<textarea autoFocus required maxLength={300} rows={4} value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Ej. El cliente devolvió el producto porque recibió una presentación incorrecta." className="mt-2 w-full resize-none rounded-2xl border border-[#ded9cc] bg-white p-3.5 text-sm font-semibold normal-case tracking-normal text-[#17221d] outline-none focus:border-red-400 focus:ring-4 focus:ring-red-100" /></label>
          <div className="mt-1 flex justify-end text-[10px] font-semibold text-[#66736b]">{reason.length}/300</div>
          <p className="mt-3 text-xs text-[#66736b]">Las existencias de los productos regresarán al inventario.</p>
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button type="button" onClick={onClose} disabled={saving} className="h-11 rounded-xl px-5 text-sm font-black text-[#66736b] hover:bg-[#f4f1e8] disabled:opacity-50">Regresar</button><button type="submit" disabled={saving || !reason.trim()} className="h-11 rounded-xl bg-red-700 px-6 text-sm font-black text-white hover:bg-red-800 disabled:cursor-not-allowed disabled:opacity-50">{saving ? "Cancelando..." : "Confirmar cancelación"}</button></div>
        </form>
      </section>
    </div>,
    document.body,
  );
}
